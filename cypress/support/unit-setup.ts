import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import "@testing-library/jest-dom/vitest";
import { configure } from "@testing-library/react";

configure({ testIdAttribute: "data-test" });

// Hand the in-memory replica-set URI from global setup to this worker. This file
// runs for jsdom suites too, so it must not import the MongoDB driver.
const infoFile = join(tmpdir(), "mobilegear-vitest-mongo.json");
try {
  const info = JSON.parse(readFileSync(infoFile, "utf8")) as { uri?: string; runId?: string };
  if (info.uri && !process.env.MONGODB_URI) process.env.MONGODB_URI = info.uri;
  if (!process.env.MONGODB_DB) {
    const worker = process.env.VITEST_WORKER_ID ?? "1";
    process.env.MONGODB_DB = `mobilegear_test_${info.runId ?? "local"}_${worker}`;
  }
} catch {
  // No global Mongo (e.g. a single jsdom file run) — DB tests will fail loudly
  // with "MONGODB_URI is not set", which is the intended signal.
}

global.IntersectionObserver = class IntersectionObserver {
  readonly root = null;
  readonly rootMargin = "";
  readonly thresholds: readonly number[] = [];
  constructor(private cb: IntersectionObserverCallback) {}
  observe() {
    this.cb([], this as unknown as IntersectionObserver);
  }
  unobserve() {}
  disconnect() {}
  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
};
