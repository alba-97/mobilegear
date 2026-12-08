import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MongoMemoryReplSet } from "mongodb-memory-server";

/**
 * Vitest global setup: start one in-memory replica set for the whole run.
 * Transactions require a replica set, so a standalone MongoMemoryServer is not
 * enough. The URI is handed to test workers through a small temp file (the
 * setup process and workers do not share env vars).
 */

export const MONGO_INFO_FILE = join(tmpdir(), "mobilegear-vitest-mongo.json");

export default async function setup() {
  // Pin the server version so the ~100 MB binary is cached consistently.
  process.env.MONGOMS_VERSION ??= "7.0.14";
  const cacheDir = process.env.MONGOMS_DOWNLOAD_DIR ?? join(tmpdir(), "mobilegear-mongo-binaries");
  mkdirSync(cacheDir, { recursive: true });

  const replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: "wiredTiger" },
    binary: {
      version: process.env.MONGOMS_VERSION,
      downloadDir: cacheDir,
    },
  });

  const uri = replSet.getUri();
  const runId = `${Date.now()}-${process.pid}`;
  writeFileSync(MONGO_INFO_FILE, JSON.stringify({ uri, runId }), "utf8");

  return async () => {
    await replSet.stop();
    rmSync(MONGO_INFO_FILE, { force: true });
  };
}
