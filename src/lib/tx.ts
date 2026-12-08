import { MongoServerError, type ClientSession } from "mongodb";
import { getClient } from "./db";

const WRITE_CONFLICT = 112;
const MAX_WRITE_CONFLICT_RETRIES = 3;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Run `fn` inside a multi-document transaction on a replica set.
 *
 * The driver already retries `TransientTransactionError` and
 * `UnknownTransactionCommitResult`; we add a small bounded retry for explicit
 * `WriteConflict` (code 112) and let `ShopError`/`VariantError` propagate
 * without retrying.
 */
export async function withTransaction<T>(fn: (session: ClientSession) => Promise<T>): Promise<T> {
  const client = await getClient();
  const session = client.startSession();
  try {
    let writeConflictAttempts = 0;
    for (;;) {
      let result!: T;
      try {
        await session.withTransaction(
          async () => {
            result = await fn(session);
          },
          {
            readConcern: { level: "snapshot" },
            writeConcern: { w: "majority" },
          },
        );
        return result;
      } catch (error) {
        if (
          error instanceof MongoServerError &&
          error.code === WRITE_CONFLICT &&
          writeConflictAttempts < MAX_WRITE_CONFLICT_RETRIES
        ) {
          writeConflictAttempts += 1;
          await sleep(10 + Math.floor(Math.random() * 40));
          continue;
        }
        throw error;
      }
    }
  } finally {
    await session.endSession();
  }
}
