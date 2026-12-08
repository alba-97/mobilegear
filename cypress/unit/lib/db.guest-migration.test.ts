// @vitest-environment node
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterAll, describe, expect, it, vi } from "vitest";

const dir = mkdtempSync(join(tmpdir(), "mg-guest-migration-"));
const stamp = "2026-01-01T00:00:00.000Z";

afterAll(() => {
  delete process.env.MG_DB_PATH;
  rmSync(dir, { recursive: true, force: true });
});

function createLegacyDatabase(file: string): void {
  const db = new DatabaseSync(file);
  db.exec("PRAGMA foreign_keys = ON;");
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
  db.close();
}

describe("orders guest checkout migration", () => {
  it("rebuilds a legacy orders table without losing rows or dependents", async () => {
    const file = join(dir, "legacy.db");
    createLegacyDatabase(file);
    process.env.MG_DB_PATH = file;
    vi.resetModules();
    const { getDb } = await import("@/lib/db");
    const db = getDb();

    const columns = db.prepare("PRAGMA table_info(orders)").all() as unknown as Array<{
      name: string;
      notnull: number;
    }>;
    const userIdColumn = columns.find((column) => column.name === "user_id");
    expect(userIdColumn?.notnull).toBe(0);
    expect(columns.some((column) => column.name === "guest_email")).toBe(true);
    for (const column of [
      "coupon_code",
      "discount",
      "tracking_ref",
      "shipping_method",
      "shipping_cost",
      "guest_email",
    ]) {
      expect(columns.some((entry) => entry.name === column)).toBe(true);
    }
    expect((db.prepare("PRAGMA foreign_keys").get() as { foreign_keys: number }).foreign_keys).toBe(
      1,
    );

    const order = db.prepare("SELECT * FROM orders WHERE id = 1").get() as {
      id: number;
      user_id: number | null;
      guest_email: string;
      total: number;
    };
    expect(order).toMatchObject({ id: 1, user_id: 1, guest_email: "", total: 12.5 });

    const cartItems = db.prepare("SELECT COUNT(*) AS count FROM cart_items").get() as {
      count: number;
    };
    const events = db.prepare("SELECT COUNT(*) AS count FROM order_events").get() as {
      count: number;
    };
    expect(cartItems.count).toBe(1);
    expect(events.count).toBe(1);

    const violations = db.prepare("PRAGMA foreign_key_check").all() as unknown as unknown[];
    expect(violations).toHaveLength(0);
  });

  it("skips the rebuild for a fresh database and accepts null user ids", async () => {
    process.env.MG_DB_PATH = join(dir, "fresh.db");
    vi.resetModules();
    const { getDb } = await import("@/lib/db");
    const db = getDb();

    const columns = db.prepare("PRAGMA table_info(orders)").all() as unknown as Array<{
      name: string;
      notnull: number;
    }>;
    expect(columns.find((column) => column.name === "user_id")?.notnull).toBe(0);
    expect(columns.some((column) => column.name === "guest_email")).toBe(true);

    db.prepare(
      "INSERT INTO shipping_addresses (street, city, state, zip_code, country, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).run("1 Main St", "Springfield", "SP", "10001", "USA", stamp, stamp);
    expect(() =>
      db
        .prepare(
          "INSERT INTO orders (user_id, status, total, payment_intent_id, shipping_address_id, guest_email, created_at, updated_at) VALUES (NULL, 'completed', 0, 'pi', 1, 'guest@example.com', ?, ?)",
        )
        .run(stamp, stamp),
    ).not.toThrow();
  });
});
