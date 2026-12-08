import { MongoClient } from "mongodb";

/** Shared MongoDB helpers for the seed and SQLite-import scripts. */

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
];

// Kept in sync with src/lib/db.ts. Scripts are plain ESM and cannot import the
// TypeScript module at runtime, so the index specs are mirrored here.
const INDEX_SPECS = [
  ["users", [{ key: { email: 1 }, name: "users_email_unique", unique: true }]],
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
      { key: { product_id: 1, sku: 1 }, name: "product_variants_product_sku", unique: true },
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
  ["addresses", [{ key: { user_id: 1, is_default: -1, _id: 1 }, name: "addresses_user_default" }]],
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

export async function ensureIndexes(db) {
  for (const [name, indexes] of INDEX_SPECS) {
    await db.collection(name).createIndexes(indexes);
  }
}

export function requireUri() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  return uri;
}

export function dbName() {
  return process.env.MONGODB_DB ?? "mobilegear";
}

export async function connect(uri = requireUri()) {
  const client = new MongoClient(uri, {
    maxPoolSize: 5,
    minPoolSize: 0,
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 5000,
    retryWrites: true,
    appName: "mobilegear-script",
  });
  await client.connect();
  return client;
}

export async function nextId(db, collection, session) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const result = await db.collection("counters").findOneAndUpdate(
        { _id: collection },
        { $inc: { seq: 1 } },
        { upsert: true, returnDocument: "after", session },
      );
      return result.seq;
    } catch (error) {
      if (error && error.code === 11000 && attempt === 0) continue;
      throw error;
    }
  }
  throw new Error(`Failed to allocate an id for ${collection}`);
}

export async function syncCounters(db, session) {
  for (const name of APP_COLLECTIONS) {
    const top = await db
      .collection(name)
      .find({}, { projection: { _id: 1 }, session })
      .sort({ _id: -1 })
      .limit(1)
      .next();
    const maxId = top && typeof top._id === "number" ? top._id : 0;
    await db
      .collection("counters")
      .updateOne({ _id: name }, { $max: { seq: maxId } }, { upsert: true, session });
  }
}

export async function clearCollections(db) {
  for (const name of [...APP_COLLECTIONS, "counters"]) {
    await db.collection(name).deleteMany({});
  }
}

export async function ensureDefaultVariants(db) {
  const products = await db
    .collection("products")
    .aggregate([
      {
        $lookup: {
          from: "product_variants",
          localField: "_id",
          foreignField: "product_id",
          as: "existing_variants",
        },
      },
      { $match: { existing_variants: { $size: 0 } } },
      {
        $project: {
          _id: 1,
          price: 1,
          stock: 1,
          img: 1,
          created_at: 1,
          updated_at: 1,
        },
      },
    ])
    .toArray();
  for (const product of products) {
    const _id = await nextId(db, "product_variants");
    await db.collection("product_variants").insertOne({
      _id,
      product_id: product._id,
      name: "Default",
      sku: `P${product._id}-DEFAULT`,
      price: product.price,
      stock: product.stock,
      img: product.img,
      active: true,
      created_at: product.created_at,
      updated_at: product.updated_at,
    });
  }
  return products.length;
}
