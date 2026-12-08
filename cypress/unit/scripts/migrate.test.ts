// @vitest-environment node
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { migrateSqliteToMongo } from "../../../scripts/migrate-sqlite-to-mongo.mjs";
import {
  closeDatabase,
  countDocs,
  findDoc,
  resetDatabase,
  testDb,
} from "../../support/mongo";

const stamp = "2026-01-01T00:00:00.000Z";

let dir: string;
let sqlitePath: string;

function createLegacyDatabase(file: string): void {
  const db = new DatabaseSync(file);
  db.exec(`
    CREATE TABLE users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      price REAL NOT NULL,
      category TEXT NOT NULL,
      stock INTEGER NOT NULL DEFAULT 0,
      img TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE shipping_addresses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      street TEXT NOT NULL,
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      zip_code TEXT NOT NULL,
      country TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL,
      total REAL NOT NULL,
      payment_intent_id TEXT NOT NULL,
      shipping_address_id INTEGER NOT NULL REFERENCES shipping_addresses(id),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE cart_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id),
      quantity INTEGER NOT NULL,
      price REAL NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE order_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      status TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );
    CREATE TABLE returns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      status TEXT NOT NULL,
      reason TEXT NOT NULL,
      items TEXT NOT NULL,
      total_refund REAL NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      kind TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT,
      link TEXT,
      read_at TEXT,
      created_at TEXT NOT NULL
    );
  `);
  db.prepare(
    "INSERT INTO users (email, password, first_name, last_name, role, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
  ).run("legacy@example.com", "hash", "Legacy", "User", "user", stamp, stamp);
  db.prepare(
    "INSERT INTO products (name, description, price, category, stock, img, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
  ).run("Legacy product", "desc", 12.5, "cases", 10, "/p.jpg", stamp, stamp);
  db.prepare(
    "INSERT INTO shipping_addresses (street, city, state, zip_code, country, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
  ).run("1 Main St", "Springfield", "SP", "10001", "USA", stamp, stamp);
  db.prepare(
    "INSERT INTO orders (user_id, status, total, payment_intent_id, shipping_address_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
  ).run(1, "completed", 12.5, "pi_legacy", 1, stamp, stamp);
  db.prepare(
    "INSERT INTO cart_items (order_id, product_id, quantity, price, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
  ).run(1, 1, 1, 12.5, stamp, stamp);
  db.prepare(
    "INSERT INTO order_events (order_id, status, note, created_at) VALUES (?, ?, ?, ?)",
  ).run(1, "completed", "Order placed", stamp);
  // Malformed items JSON must import as an empty array, never throw.
  db.prepare(
    "INSERT INTO returns (order_id, user_id, status, reason, items, total_refund, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
  ).run(1, 1, "requested", "Broken", "{not json", 0, stamp, stamp);
  db.prepare(
    "INSERT INTO notifications (user_id, kind, title, body, link, read_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
  ).run(1, "order_placed", "Order #1 confirmed", "Thanks", "/orders", null, stamp);
  db.close();
}

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "mg-migrate-"));
  sqlitePath = join(dir, "legacy.db");
  createLegacyDatabase(sqlitePath);
  await resetDatabase();
});

afterAll(async () => {
  await closeDatabase();
  rmSync(dir, { recursive: true, force: true });
});

describe("migrate-sqlite-to-mongo", () => {
  it("imports legacy rows with their numeric ids and maps old schemas", async () => {
    const summary = await migrateSqliteToMongo({
      sqlitePath,
      uri: process.env.MONGODB_URI,
      dbName: process.env.MONGODB_DB,
      wipe: true,
    });

    expect(summary.users).toMatchObject({ read: 1, imported: 1, mongo: 1 });
    expect(summary.orders).toMatchObject({ read: 1, imported: 1, mongo: 1 });
    expect(summary.cart_items).toMatchObject({ read: 1, imported: 1, mongo: 1 });

    const order = await findDoc<{
      _id: number;
      guest_email: string;
      coupon_code: string;
      shipping_method: string;
      read_at?: unknown;
    }>("orders", { _id: 1 });
    expect(order).toMatchObject({
      _id: 1,
      guest_email: "",
      coupon_code: "",
      shipping_method: "standard",
    });

    const notification = await findDoc<{ read_at: string | null }>("notifications", { _id: 1 });
    expect(notification?.read_at).toBeNull();

    const legacyReturn = await findDoc<{ items: unknown[] }>("returns", { _id: 1 });
    expect(legacyReturn?.items).toEqual([]);

    // A product without variants gets the default one after import.
    const variant = await findDoc<{ sku: string; stock: number }>("product_variants", {
      product_id: 1,
    });
    expect(variant).toMatchObject({ sku: "P1-DEFAULT", stock: 10 });

    const db = await testDb();
    const counter = await db
      .collection<{ _id: string; seq: number }>("counters")
      .findOne({ _id: "orders" });
    expect(counter?.seq).toBe(1);
  });

  it("is idempotent on a second run without duplicates", async () => {
    const first = {
      users: await countDocs("users"),
      products: await countDocs("products"),
      variants: await countDocs("product_variants"),
      orders: await countDocs("orders"),
      cartItems: await countDocs("cart_items"),
      returns: await countDocs("returns"),
      notifications: await countDocs("notifications"),
    };

    const summary = await migrateSqliteToMongo({
      sqlitePath,
      uri: process.env.MONGODB_URI,
      dbName: process.env.MONGODB_DB,
      wipe: false,
    });

    expect(summary.orders).toMatchObject({ read: 1, imported: 1, mongo: 1 });
    // The source has no variant table; the backfilled default must not be duplicated.
    expect(summary.product_variants).toMatchObject({ read: 0, imported: 0 });

    expect({
      users: await countDocs("users"),
      products: await countDocs("products"),
      variants: await countDocs("product_variants"),
      orders: await countDocs("orders"),
      cartItems: await countDocs("cart_items"),
      returns: await countDocs("returns"),
      notifications: await countDocs("notifications"),
    }).toEqual(first);
  });
});
