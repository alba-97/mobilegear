import { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";
import {
  connect,
  dbName,
  ensureDefaultVariants,
  ensureIndexes,
  clearCollections,
  requireUri,
  syncCounters,
} from "./mongo-common.mjs";

/**
 * One-off SQLite → MongoDB importer. `_id` stays the original numeric id and
 * every document is written with `replaceOne({_id}, doc, {upsert:true})`, so
 * running it twice never duplicates rows.
 *
 * Usage: node scripts/migrate-sqlite-to-mongo.mjs [path=data/mobilegear.db] [--wipe]
 */

const TABLE_ORDER = [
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

function tableExists(sqlite, table) {
  const row = sqlite
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?")
    .get(table);
  return Boolean(row);
}

function columnsOf(sqlite, table) {
  return new Set(
    sqlite
      .prepare(`PRAGMA table_info(${table})`)
      .all()
      .map((row) => row.name),
  );
}

function bool(value) {
  return value === 1 || value === true || value === "1";
}

function parseItems(value) {
  if (Array.isArray(value)) return value;
  if (typeof value !== "string" || value.length === 0) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function rowToDoc(table, row, columns) {
  const value = (name, fallback) => (columns.has(name) && row[name] !== undefined ? row[name] : fallback);
  const base = {
    _id: row.id,
    created_at: value("created_at", new Date(0).toISOString()),
    updated_at: value("updated_at", value("created_at", new Date(0).toISOString())),
  };
  switch (table) {
    case "users":
      return {
        ...base,
        email: row.email,
        password: row.password,
        first_name: row.first_name,
        last_name: row.last_name,
        role: value("role", "user"),
      };
    case "products":
      return {
        ...base,
        name: row.name,
        description: row.description,
        price: row.price,
        category: row.category,
        stock: row.stock,
        img: row.img,
      };
    case "product_variants":
      return {
        ...base,
        product_id: row.product_id,
        name: row.name,
        sku: row.sku,
        price: row.price,
        stock: row.stock,
        img: value("img", ""),
        active: bool(value("active", 1)),
      };
    case "shipping_addresses":
      return {
        ...base,
        street: row.street,
        city: row.city,
        state: row.state,
        zip_code: row.zip_code,
        country: row.country,
      };
    case "orders":
      return {
        ...base,
        user_id: row.user_id === undefined ? null : row.user_id,
        status: row.status,
        total: row.total,
        payment_intent_id: value("payment_intent_id", ""),
        shipping_address_id: row.shipping_address_id,
        coupon_code: value("coupon_code", ""),
        discount: value("discount", 0),
        tracking_ref: value("tracking_ref", ""),
        shipping_method: value("shipping_method", "standard"),
        shipping_cost: value("shipping_cost", 0),
        guest_email: value("guest_email", ""),
      };
    case "cart_items":
      return {
        ...base,
        order_id: row.order_id,
        product_id: row.product_id,
        variant_id: value("variant_id", null),
        variant_label: value("variant_label", ""),
        quantity: row.quantity,
        price: row.price,
      };
    case "order_events":
      return {
        _id: row.id,
        order_id: row.order_id,
        status: row.status,
        note: value("note", ""),
        created_at: value("created_at", new Date(0).toISOString()),
      };
    case "returns":
      return {
        ...base,
        order_id: row.order_id,
        user_id: row.user_id,
        status: value("status", "requested"),
        reason: row.reason,
        items: parseItems(row.items),
        total_refund: value("total_refund", 0),
      };
    case "notifications":
      return {
        _id: row.id,
        user_id: row.user_id,
        kind: row.kind,
        title: row.title,
        body: value("body", ""),
        link: value("link", ""),
        read_at: value("read_at", null),
        created_at: value("created_at", new Date(0).toISOString()),
      };
    case "addresses":
      return {
        ...base,
        user_id: row.user_id,
        label: value("label", ""),
        street: row.street,
        city: row.city,
        state: row.state,
        zip_code: row.zip_code,
        country: row.country,
        is_default: bool(value("is_default", 0)),
      };
    case "reviews":
      return {
        ...base,
        product_id: row.product_id,
        user_id: row.user_id,
        rating: row.rating,
        title: row.title,
        body: row.body,
      };
    case "wishlist_items":
      return {
        _id: row.id,
        user_id: row.user_id,
        product_id: row.product_id,
        created_at: value("created_at", new Date(0).toISOString()),
      };
    case "coupons":
      return {
        ...base,
        code: String(row.code).toUpperCase(),
        kind: row.kind,
        value: row.value,
        min_total: value("min_total", 0),
        starts_at: row.starts_at,
        ends_at: row.ends_at,
        max_uses: value("max_uses", 0),
        uses: value("uses", 0),
        active: bool(value("active", 1)),
      };
    default:
      throw new Error(`Unknown table ${table}`);
  }
}

export async function migrateSqliteToMongo({
  sqlitePath = "data/mobilegear.db",
  uri,
  dbName: databaseName,
  wipe = false,
} = {}) {
  const sqlite = new DatabaseSync(sqlitePath);
  const client = await connect(uri ?? requireUri());
  const summary = {};
  try {
    const db = client.db(databaseName ?? dbName());
    await ensureIndexes(db);
    if (wipe) await clearCollections(db);

    for (const table of TABLE_ORDER) {
      if (!tableExists(sqlite, table)) {
        summary[table] = { read: 0, imported: 0, mongo: 0 };
        continue;
      }
      const columns = columnsOf(sqlite, table);
      const rows = sqlite.prepare(`SELECT * FROM ${table}`).all();
      let imported = 0;
      let maxId = 0;
      for (const row of rows) {
        const doc = rowToDoc(table, row, columns);
        await db.collection(table).replaceOne({ _id: doc._id }, doc, { upsert: true });
        imported += 1;
        if (typeof doc._id === "number" && doc._id > maxId) maxId = doc._id;
      }
      // Raise the counter to the highest id in the *target* collection too, so a
      // non-wipe import into an existing database cannot collide with later inserts.
      const top = await db
        .collection(table)
        .find({}, { projection: { _id: 1 } })
        .sort({ _id: -1 })
        .limit(1)
        .next();
      const targetMax = top && typeof top._id === "number" ? top._id : 0;
      const counterMax = Math.max(maxId, targetMax);
      if (counterMax > 0) {
        await db
          .collection("counters")
          .updateOne({ _id: table }, { $max: { seq: counterMax } }, { upsert: true });
      }
      const mongo = await db.collection(table).countDocuments();
      summary[table] = { read: rows.length, imported, mongo };
      console.log(`${table}: read ${rows.length}, imported ${imported}, mongo ${mongo}`);
      if (imported !== rows.length || mongo < rows.length) {
        throw new Error(`Count mismatch for ${table}`);
      }
    }

    const added = await ensureDefaultVariants(db);
    if (added > 0) console.log(`Added ${added} default variant(s) for legacy products.`);
    await syncCounters(db);
    console.log(`Migration complete into ${databaseName ?? dbName()}.`);
    return summary;
  } finally {
    sqlite.close();
    await client.close();
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const args = process.argv.slice(2);
  const wipe = args.includes("--wipe");
  const sqlitePath = args.find((arg) => !arg.startsWith("--")) ?? "data/mobilegear.db";
  migrateSqliteToMongo({ sqlitePath, wipe }).catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
