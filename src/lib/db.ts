import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";

let cached: DatabaseSync | null = null;

export function dbPath(): string {
  if (process.env.MG_DB_PATH) return process.env.MG_DB_PATH;
  return join(process.cwd(), "data", "mobilegear.db");
}

export function getDb(): DatabaseSync {
  if (cached) return cached;
  const path = dbPath();
  mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  migrate(db);
  ensureColumn(db, "orders", "coupon_code", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "orders", "discount", "REAL NOT NULL DEFAULT 0");
  ensureColumn(db, "orders", "tracking_ref", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "orders", "shipping_method", "TEXT NOT NULL DEFAULT 'standard'");
  ensureColumn(db, "orders", "shipping_cost", "REAL NOT NULL DEFAULT 0");
  ensureColumn(db, "orders", "guest_email", "TEXT NOT NULL DEFAULT ''");
  rebuildOrdersForGuestCheckout(db);
  ensureColumn(db, "cart_items", "variant_id", "INTEGER REFERENCES product_variants(id)");
  ensureColumn(db, "cart_items", "variant_label", "TEXT NOT NULL DEFAULT ''");
  backfillDefaultVariants(db);
  cached = db;
  return db;
}

function rebuildOrdersForGuestCheckout(db: DatabaseSync): void {
  const columns = db.prepare("PRAGMA table_info(orders)").all() as unknown as Array<{
    name: string;
    notnull: number;
  }>;
  const userIdColumn = columns.find((col) => col.name === "user_id");
  if (!userIdColumn || userIdColumn.notnull === 0) return;

  db.exec("PRAGMA foreign_keys = OFF;");
  db.exec("BEGIN;");
  try {
    db.exec(`
      CREATE TABLE orders_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        status TEXT NOT NULL,
        total REAL NOT NULL,
        payment_intent_id TEXT NOT NULL,
        shipping_address_id INTEGER NOT NULL REFERENCES shipping_addresses(id),
        coupon_code TEXT NOT NULL DEFAULT '',
        discount REAL NOT NULL DEFAULT 0,
        tracking_ref TEXT NOT NULL DEFAULT '',
        shipping_method TEXT NOT NULL DEFAULT 'standard',
        shipping_cost REAL NOT NULL DEFAULT 0,
        guest_email TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      INSERT INTO orders_new (
        id, user_id, status, total, payment_intent_id, shipping_address_id,
        coupon_code, discount, tracking_ref, shipping_method, shipping_cost,
        guest_email, created_at, updated_at
      )
      SELECT
        id, user_id, status, total, payment_intent_id, shipping_address_id,
        coupon_code, discount, tracking_ref, shipping_method, shipping_cost,
        '', created_at, updated_at
      FROM orders;
      DROP TABLE orders;
      ALTER TABLE orders_new RENAME TO orders;
    `);
    db.exec("COMMIT;");
  } catch (error) {
    db.exec("ROLLBACK;");
    db.exec("PRAGMA foreign_keys = ON;");
    throw error;
  }
  db.exec("PRAGMA foreign_keys = ON;");
  const violations = db.prepare("PRAGMA foreign_key_check").all() as unknown as unknown[];
  if (violations.length > 0) {
    throw new Error("Foreign key check failed after rebuilding orders for guest checkout");
  }
}

/**
 * Give every product that has no variants exactly one default variant that
 * mirrors its current price/stock/image. Safe to run on every boot: the
 * NOT EXISTS guard means existing variant rows are never updated or
 * duplicated.
 */
export function backfillDefaultVariants(db: DatabaseSync): void {
  db.exec(`
    INSERT INTO product_variants
      (product_id, name, sku, price, stock, img, active, created_at, updated_at)
    SELECT
      p.id,
      'Default',
      'P' || p.id || '-DEFAULT',
      p.price,
      p.stock,
      p.img,
      1,
      p.created_at,
      p.updated_at
    FROM products p
    WHERE NOT EXISTS (
      SELECT 1 FROM product_variants v WHERE v.product_id = p.id
    );
  `);
}

function ensureColumn(db: DatabaseSync, table: string, column: string, definition: string): void {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all() as unknown as Array<{
    name: string;
  }>;
  if (!columns.some((col) => col.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function migrate(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS products (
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
    CREATE TABLE IF NOT EXISTS shipping_addresses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      street TEXT NOT NULL,
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      zip_code TEXT NOT NULL,
      country TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL,
      total REAL NOT NULL,
      payment_intent_id TEXT NOT NULL,
      shipping_address_id INTEGER NOT NULL REFERENCES shipping_addresses(id),
      guest_email TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS cart_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id),
      quantity INTEGER NOT NULL,
      price REAL NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      rating INTEGER NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(product_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS wishlist_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      UNIQUE(user_id, product_id)
    );
    CREATE TABLE IF NOT EXISTS coupons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      kind TEXT NOT NULL,
      value REAL NOT NULL,
      min_total REAL NOT NULL DEFAULT 0,
      starts_at TEXT NOT NULL,
      ends_at TEXT NOT NULL,
      max_uses INTEGER NOT NULL DEFAULT 0,
      uses INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS order_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      status TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL DEFAULT '',
      link TEXT NOT NULL DEFAULT '',
      read_at TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS addresses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      label TEXT NOT NULL DEFAULT '',
      street TEXT NOT NULL,
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      zip_code TEXT NOT NULL,
      country TEXT NOT NULL,
      is_default INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS returns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'requested',
      reason TEXT NOT NULL,
      items TEXT NOT NULL DEFAULT '[]',
      total_refund REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS product_variants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      sku TEXT NOT NULL,
      price REAL NOT NULL,
      stock INTEGER NOT NULL DEFAULT 0,
      img TEXT NOT NULL DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(product_id, sku)
    );
    CREATE INDEX IF NOT EXISTS idx_product_variants_product_id
      ON product_variants(product_id);
  `);
}
