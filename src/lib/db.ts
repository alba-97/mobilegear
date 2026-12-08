import { MongoClient, type Db, type IndexDescription } from "mongodb";

/**
 * Mongo connection lifecycle.
 *
 * The client (and its in-flight connect promise) is cached on `globalThis` so
 * warm serverless invocations and Next hot reloads reuse a single pool. Nothing
 * connects at import time: the first `getDb()`/`getClient()` call is lazy, which
 * keeps `next build` working without `MONGODB_URI`.
 */

export const APP_COLLECTIONS = [
  "users",
  "products",
  "product_variants",
  "shipping_addresses",
  "orders",
  "cart_items",
  "order_events",
  "returns",
  "notifications",
  "addresses",
  "reviews",
  "wishlist_items",
  "coupons",
] as const;

export type AppCollection = (typeof APP_COLLECTIONS)[number];

interface MongoCache {
  client: MongoClient;
  clientPromise: Promise<MongoClient>;
}

type MongoGlobal = typeof globalThis & {
  __mobilegearMongo?: MongoCache;
  __mobilegearInit?: Map<string, Promise<void>>;
};

const mongoGlobal = globalThis as MongoGlobal;

export function mongoUri(): string {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  return uri;
}

export function mongoDbName(): string {
  return process.env.MONGODB_DB ?? "mobilegear";
}

export async function getClient(): Promise<MongoClient> {
  const cached = mongoGlobal.__mobilegearMongo;
  if (cached) return cached.clientPromise;

  const client = new MongoClient(mongoUri(), {
    maxPoolSize: 5,
    minPoolSize: 0,
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 5000,
    retryWrites: true,
    appName: "mobilegear",
  });
  const clientPromise = client.connect();
  mongoGlobal.__mobilegearMongo = { client, clientPromise };
  // If the first connect fails, drop the cache so the next call retries cleanly.
  clientPromise.catch(() => {
    if (mongoGlobal.__mobilegearMongo?.client === client) {
      mongoGlobal.__mobilegearMongo = undefined;
    }
  });
  return clientPromise;
}

async function ensureInitialised(db: Db): Promise<void> {
  const key = `${mongoUri()}|${db.databaseName}`;
  mongoGlobal.__mobilegearInit ??= new Map();
  let pending = mongoGlobal.__mobilegearInit.get(key);
  if (!pending) {
    pending = ensureIndexes(db);
    mongoGlobal.__mobilegearInit.set(key, pending);
    pending.catch(() => mongoGlobal.__mobilegearInit?.delete(key));
  }
  return pending;
}

export async function getDb(): Promise<Db> {
  const client = await getClient();
  const db = client.db(mongoDbName());
  await ensureInitialised(db);
  return db;
}

/**
 * Idempotent index creation. Callable on every boot, in seed/migration scripts
 * and after a test database reset. Names are explicit so repeated runs are a
 * no-op and never conflict on options.
 */
export async function ensureIndexes(db: Db): Promise<void> {
  const specs: Array<[string, IndexDescription[]]> = [
    [
      "users",
      [{ key: { email: 1 }, name: "users_email_unique", unique: true }],
    ],
    [
      "products",
      [
        { key: { category: 1, _id: 1 }, name: "products_category_id" },
        { key: { created_at: -1 }, name: "products_created_at" },
        { key: { price: 1 }, name: "products_price" },
        { key: { stock: 1 }, name: "products_stock" },
        { key: { name: 1 }, name: "products_name" },
      ],
    ],
    [
      "product_variants",
      [
        { key: { product_id: 1, _id: 1 }, name: "product_variants_product_id" },
        {
          key: { product_id: 1, sku: 1 },
          name: "product_variants_product_sku",
          unique: true,
        },
      ],
    ],
    [
      "orders",
      [
        { key: { user_id: 1, _id: -1 }, name: "orders_user_id" },
        { key: { status: 1, created_at: -1 }, name: "orders_status_created_at" },
        { key: { created_at: -1 }, name: "orders_created_at" },
      ],
    ],
    [
      "cart_items",
      [
        { key: { order_id: 1, _id: 1 }, name: "cart_items_order_id" },
        { key: { product_id: 1 }, name: "cart_items_product_id" },
      ],
    ],
    ["order_events", [{ key: { order_id: 1, _id: 1 }, name: "order_events_order_id" }]],
    [
      "returns",
      [
        { key: { order_id: 1 }, name: "returns_order_id" },
        { key: { user_id: 1, _id: -1 }, name: "returns_user_id" },
        { key: { status: 1 }, name: "returns_status" },
      ],
    ],
    [
      "notifications",
      [
        { key: { user_id: 1, _id: -1 }, name: "notifications_user_id" },
        { key: { user_id: 1, read_at: 1 }, name: "notifications_user_unread" },
      ],
    ],
    [
      "addresses",
      [{ key: { user_id: 1, is_default: -1, _id: 1 }, name: "addresses_user_default" }],
    ],
    [
      "reviews",
      [
        { key: { product_id: 1, _id: -1 }, name: "reviews_product_id" },
        { key: { product_id: 1, user_id: 1 }, name: "reviews_product_user", unique: true },
      ],
    ],
    [
      "wishlist_items",
      [
        { key: { user_id: 1, _id: -1 }, name: "wishlist_user_id" },
        { key: { user_id: 1, product_id: 1 }, name: "wishlist_user_product", unique: true },
      ],
    ],
    ["coupons", [{ key: { code: 1 }, name: "coupons_code_unique", unique: true }]],
  ];

  await Promise.all(specs.map(([name, indexes]) => db.collection(name).createIndexes(indexes)));
}

export async function closeDb(): Promise<void> {
  const cached = mongoGlobal.__mobilegearMongo;
  mongoGlobal.__mobilegearMongo = undefined;
  mongoGlobal.__mobilegearInit = undefined;
  if (!cached) return;
  try {
    const client = await cached.clientPromise;
    await client.close();
  } catch {
    // The connect itself failed; there is nothing to close.
  }
}

export function isDuplicateKey(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: number }).code === 11000
  );
}
