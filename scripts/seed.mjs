import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import bcrypt from "bcryptjs";
import productsJson from "./products.json" with { type: "json" };

const target = process.argv[2] ?? join(process.cwd(), "data", "mobilegear.db");
mkdirSync(dirname(target), { recursive: true });

const db = new DatabaseSync(target);
db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA foreign_keys = ON;");

db.exec(`
  DROP TABLE IF EXISTS cart_items;
  DROP TABLE IF EXISTS orders;
  DROP TABLE IF EXISTS shipping_addresses;
  DROP TABLE IF EXISTS products;
  DROP TABLE IF EXISTS users;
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
`);

const stamp = "2026-01-15T12:00:00.000Z";
const insertUser = db.prepare(
  "INSERT INTO users (email, password, first_name, last_name, role, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
);
const adminId = Number(
  insertUser.run(
    "admin@test.com",
    bcrypt.hashSync("admin123", 10),
    "Admin",
    "User",
    "admin",
    stamp,
    stamp,
  ).lastInsertRowid,
);
const userId = Number(
  insertUser.run(
    "user@test.com",
    bcrypt.hashSync("user123", 10),
    "Regular",
    "User",
    "user",
    stamp,
    stamp,
  ).lastInsertRowid,
);

const urlToFile = new Map();
for (const item of productsJson) {
  if (!urlToFile.has(item.img)) {
    const ext = item.img.includes("PNG") ? "png" : "jpg";
    urlToFile.set(item.img, `/products/p${urlToFile.size}.${ext}`);
  }
}

const insertProduct = db.prepare(
  "INSERT INTO products (name, description, price, category, stock, img, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
);
const productIds = [];
for (const item of productsJson) {
  const description = item.description || `${item.name} - A quality product from ${item.brand}`;
  const id = Number(
    insertProduct.run(
      item.name,
      description,
      item.price,
      item.category,
      item.stock,
      urlToFile.get(item.img),
      stamp,
      stamp,
    ).lastInsertRowid,
  );
  productIds.push({ id, price: item.price, name: item.name });
}

const insertAddress = db.prepare(
  "INSERT INTO shipping_addresses (street, city, state, zip_code, country, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
);
const addressId = Number(
  insertAddress.run("Main Street 123", "Springfield", "SP", "10001", "USA", stamp, stamp)
    .lastInsertRowid,
);

const insertOrder = db.prepare(
  "INSERT INTO orders (user_id, status, total, payment_intent_id, shipping_address_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
);
const insertItem = db.prepare(
  "INSERT INTO cart_items (order_id, product_id, quantity, price, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
);
const decrement = db.prepare("UPDATE products SET stock = stock - ?, updated_at = ? WHERE id = ?");

const orders = [
  {
    user: userId,
    items: [
      [0, 1],
      [6, 2],
    ],
    status: "completed",
    ref: "mock_pi_seed_a1_secret_mock",
    day: "2026-01-20T10:00:00.000Z",
  },
  {
    user: userId,
    items: [[9, 1]],
    status: "completed",
    ref: "mock_pi_seed_a2_secret_mock",
    day: "2026-02-02T10:00:00.000Z",
  },
  {
    user: userId,
    items: [[2, 1]],
    status: "pending",
    ref: "mock_pi_seed_a3_secret_mock",
    day: "2026-02-08T10:00:00.000Z",
  },
  {
    user: adminId,
    items: [[4, 1]],
    status: "completed",
    ref: "mock_pi_seed_b1_secret_mock",
    day: "2026-01-25T10:00:00.000Z",
  },
  {
    user: adminId,
    items: [[1, 1]],
    status: "processing",
    ref: "mock_pi_seed_b2_secret_mock",
    day: "2026-02-09T10:00:00.000Z",
  },
];

for (const order of orders) {
  const total = order.items.reduce((sum, [index, qty]) => sum + productIds[index].price * qty, 0);
  const orderId = Number(
    insertOrder.run(order.user, order.status, total, order.ref, addressId, order.day, order.day)
      .lastInsertRowid,
  );
  for (const [index, qty] of order.items) {
    insertItem.run(
      orderId,
      productIds[index].id,
      qty,
      productIds[index].price,
      order.day,
      order.day,
    );
    decrement.run(qty, order.day, productIds[index].id);
  }
}

console.log(
  `Seeded ${target} with 2 users, ${productIds.length} products, ${orders.length} orders.`,
);
console.log("Login admin@test.com / admin123");
console.log("Login user@test.com / user123");
