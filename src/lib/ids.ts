import type { ClientSession } from "mongodb";
import { APP_COLLECTIONS, getDb, isDuplicateKey } from "./db";

/**
 * Numeric id allocation.
 *
 * Every public id is a number and `_id` is that number. A `counters` collection
 * holds one document per domain collection (`{ _id: "<collection>", seq }`).
 * Gaps after an aborted transaction are allowed; duplicates are not.
 */

export const COUNTER_COLLECTIONS = APP_COLLECTIONS;

interface CounterDoc {
  _id: string;
  seq: number;
}

async function incrementCounter(
  collection: string,
  amount: number,
  session?: ClientSession,
): Promise<number> {
  const db = await getDb();
  const result = await db
    .collection<CounterDoc>("counters")
    .findOneAndUpdate(
      { _id: collection },
      { $inc: { seq: amount } },
      { upsert: true, returnDocument: "after", session },
    );
  // Never fabricate an id: a missing counter document would hand out a
  // duplicate (`1`) and break the "ids never repeat" invariant.
  if (!result || typeof result.seq !== "number") {
    throw new Error(`Failed to allocate an id for ${collection}`);
  }
  return result.seq;
}

export async function nextId(collection: string, session?: ClientSession): Promise<number> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      return await incrementCounter(collection, 1, session);
    } catch (error) {
      // Two concurrent first-ever upserts can race; one gets 11000. The
      // counter now exists, so a single retry always succeeds.
      if (isDuplicateKey(error) && attempt === 0) continue;
      throw error;
    }
  }
  throw new Error(`Failed to allocate an id for ${collection}`);
}

/**
 * Reserve a contiguous block of ids in one round trip. Used for bulk inserts
 * such as the new-coupon broadcast so we do not issue one query per document.
 */
export async function nextIdBlock(
  collection: string,
  count: number,
  session?: ClientSession,
): Promise<number> {
  if (!Number.isInteger(count) || count <= 0) return 0;
  const end = await incrementCounter(collection, count, session);
  return end - count + 1;
}

/** Raise every counter to the highest `_id` present, never lowering it. */
export async function syncCounters(session?: ClientSession): Promise<void> {
  const db = await getDb();
  for (const name of COUNTER_COLLECTIONS) {
    const top = await db
      .collection(name)
      .find({}, { projection: { _id: 1 }, session })
      .sort({ _id: -1 })
      .limit(1)
      .next();
    const maxId = top && typeof top._id === "number" ? top._id : 0;
    await db
      .collection<CounterDoc>("counters")
      .updateOne({ _id: name }, { $max: { seq: maxId } }, { upsert: true, session });
  }
}
