import { MongoClient, type Db, type Document, type Filter } from "mongodb";
import {
  APP_COLLECTIONS,
  closeDb,
  ensureIndexes,
  getDb,
  mongoUri,
} from "@/lib/db";
import { nextId } from "@/lib/ids";

export { APP_COLLECTIONS };

/** Loose document shape: `_id` is our numeric id, not an ObjectId. */
type LooseDoc = { _id: number; [key: string]: unknown };

/** Delete every document in every collection (including counters), keep indexes. */
export async function resetDatabase(): Promise<void> {
  const db = await getDb();
  const collections = await db.listCollections({}, { nameOnly: true }).toArray();
  await Promise.all(
    collections
      .filter((entry) => !entry.name.startsWith("system."))
      .map((entry) => db.collection(entry.name).deleteMany({})),
  );
  await ensureIndexes(db);
}

export async function closeDatabase(): Promise<void> {
  await closeDb();
}

export async function testDb(): Promise<Db> {
  return getDb();
}

/** Insert a raw fixture, allocating a numeric `_id` when one is not supplied. */
export async function insertDoc(
  collection: string,
  doc: Record<string, unknown>,
): Promise<number> {
  const db = await getDb();
  const _id = typeof doc._id === "number" ? doc._id : await nextId(collection);
  await db.collection<LooseDoc>(collection).insertOne({ ...doc, _id });
  return _id;
}

export async function findDoc<T = Document>(
  collection: string,
  filter: Filter<LooseDoc>,
): Promise<T | null> {
  const db = await getDb();
  return db.collection<LooseDoc>(collection).findOne(filter) as Promise<T | null>;
}

export async function countDocs(
  collection: string,
  filter: Filter<LooseDoc> = {},
): Promise<number> {
  const db = await getDb();
  return db.collection<LooseDoc>(collection).countDocuments(filter);
}

export async function updateDoc(
  collection: string,
  filter: Filter<LooseDoc>,
  update: Document,
): Promise<number> {
  const db = await getDb();
  const result = await db.collection<LooseDoc>(collection).updateOne(filter, update);
  return result.modifiedCount;
}

/** An independent client, for cross-connection race assertions. */
export async function openSecondClient(): Promise<MongoClient> {
  const client = new MongoClient(mongoUri(), { maxPoolSize: 2 });
  await client.connect();
  return client;
}
