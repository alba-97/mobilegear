import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import bcrypt from "bcryptjs";

const target = process.argv[2] ?? join(process.cwd(), "data", "mobilegear.db");
mkdirSync(dirname(target), { recursive: true });

const db = new DatabaseSync(target);
db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA foreign_keys = ON;");

db.exec(`
  DROP TABLE IF EXISTS reviews;
  DROP TABLE IF EXISTS order_items;
  DROP TABLE IF EXISTS orders;
  DROP TABLE IF EXISTS products;
  DROP TABLE IF EXISTS users;
  CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user',
    created_at TEXT NOT NULL
  );
  CREATE TABLE products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    brand TEXT NOT NULL,
    description TEXT NOT NULL,
    price REAL NOT NULL,
    category TEXT NOT NULL,
    stock INTEGER NOT NULL,
    img TEXT NOT NULL,
    rating REAL NOT NULL DEFAULT 4.2,
    reviews INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );
  CREATE TABLE orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    subtotal REAL NOT NULL,
    shipping REAL NOT NULL,
    tax REAL NOT NULL,
    total REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    payment_ref TEXT NOT NULL,
    street TEXT NOT NULL,
    city TEXT NOT NULL,
    state TEXT NOT NULL,
    zip_code TEXT NOT NULL,
    country TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id),
    product_name TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    price REAL NOT NULL
  );
  CREATE TABLE reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    author TEXT NOT NULL,
    rating INTEGER NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
`);

const stamp = "2026-01-15T12:00:00.000Z";
const adminHash = bcrypt.hashSync("Admin123!", 10);
const userHash = bcrypt.hashSync("User123!", 10);

const insertUser = db.prepare(
  "INSERT INTO users (email, password_hash, first_name, last_name, role, created_at) VALUES (?, ?, ?, ?, ?, ?)"
);
const adminId = Number(insertUser.run("admin@mobilegear.local", adminHash, "Ada", "Mendez", "admin", stamp).lastInsertRowid);
const userId = Number(insertUser.run("maria@mobilegear.local", userHash, "Maria", "Lopez", "user", stamp).lastInsertRowid);

const products = [
  ["Nova X1 Phone", "Nova", "Flagship phone with 120Hz OLED display, 256GB storage and all-day battery.", 899, "smartphone", 24, "/img/nova-x1.svg", 4.8],
  ["Nova Lite 5G", "Nova", "Lightweight 5G phone with dual camera and fast charging.", 449, "smartphone", 40, "/img/nova-lite.svg", 4.5],
  ["Pulse Pro Max", "Pulse", "Pro camera system, titanium frame and 512GB storage.", 1099, "smartphone", 12, "/img/pulse-pro.svg", 4.9],
  ["Orbit Mini", "Orbit", "Compact phone for one-hand use with eSIM and wireless charging.", 599, "smartphone", 30, "/img/orbit-mini.svg", 4.4],
  ["Slate Tab 11", "Slate", "11 inch tablet with stylus support, ideal for notes and sketching.", 529, "tablets", 18, "/img/slate-11.svg", 4.6],
  ["Slate Tab Pro 13", "Slate", "13 inch pro tablet with keyboard cover and desktop mode.", 949, "tablets", 9, "/img/slate-pro.svg", 4.7],
  ["Volt 65W Charger", "Volt", "GaN 65W dual-port charger for phone, tablet and laptop.", 49, "accessories", 120, "/img/volt-65.svg", 4.8],
  ["Volt MagDock", "Volt", "Magnetic wireless dock with 15W fast charge and cable included.", 39, "accessories", 85, "/img/volt-dock.svg", 4.5],
  ["Armor Clear Case", "Armor", "Military-grade clear case with raised camera protection.", 29, "accessories", 200, "/img/armor-case.svg", 4.3],
  ["Bass Buds 2", "Bass", "Noise-cancelling earbuds with 32h case battery and multipoint.", 129, "accessories", 64, "/img/bass-buds.svg", 4.6],
  ["Bass Over-Ear", "Bass", "Studio over-ear headphones with LDAC and comfort fit.", 249, "accessories", 27, "/img/bass-over.svg", 4.7],
  ["Grip Stand Pro", "Grip", "Aluminum phone stand with adjustable angle for desk and video.", 25, "accessories", 150, "/img/grip-stand.svg", 4.4],
  ["Orbit Watch S", "Orbit", "AMOLED smartwatch with GPS, heart-rate and 10-day battery.", 199, "wearables", 33, "/img/orbit-watch.svg", 4.5],
  ["Pulse Band 6", "Pulse", "Fitness band with sleep tracking and 50m water resistance.", 59, "wearables", 90, "/img/pulse-band.svg", 4.2],
  ["Slate Pencil 2", "Slate", "Pressure-sensitive stylus with magnetic attach and palm rejection.", 79, "accessories", 45, "/img/slate-pencil.svg", 4.6],
  ["Volt PowerBank 20K", "Volt", "20000mAh power bank with 65W output and flight-safe design.", 69, "accessories", 70, "/img/volt-bank.svg", 4.7]
];

const insertProduct = db.prepare(
  "INSERT INTO products (name, brand, description, price, category, stock, img, rating, reviews, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 3, ?)"
);
const productIds = products.map((p) => Number(insertProduct.run(...p, stamp).lastInsertRowid));

const insertOrder = db.prepare(
  "INSERT INTO orders (user_id, subtotal, shipping, tax, total, status, payment_ref, street, city, state, zip_code, country, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
);
const insertItem = db.prepare(
  "INSERT INTO order_items (order_id, product_id, product_name, quantity, price) VALUES (?, ?, ?, ?, ?)"
);

const orders = [
  { user: userId, items: [[productIds[0], 1, 899], [productIds[6], 2, 49]], status: "delivered", ref: "MG-MOCK-A1", day: "2026-01-20T10:00:00.000Z" },
  { user: userId, items: [[productIds[9], 1, 129]], status: "shipped", ref: "MG-MOCK-A2", day: "2026-02-02T10:00:00.000Z" },
  { user: userId, items: [[productIds[12], 1, 199], [productIds[8], 1, 29]], status: "processing", ref: "MG-MOCK-A3", day: "2026-02-08T10:00:00.000Z" },
  { user: adminId, items: [[productIds[4], 1, 529]], status: "delivered", ref: "MG-MOCK-B1", day: "2026-01-25T10:00:00.000Z" },
  { user: adminId, items: [[productIds[2], 1, 1099]], status: "pending", ref: "MG-MOCK-B2", day: "2026-02-09T10:00:00.000Z" }
];

for (const order of orders) {
  const subtotal = Math.round(order.items.reduce((sum, [, qty, price]) => sum + qty * price, 0) * 100) / 100;
  const shipping = subtotal >= 99 ? 0 : 6.9;
  const tax = Math.round(subtotal * 0.08 * 100) / 100;
  const total = Math.round((subtotal + shipping + tax) * 100) / 100;
  const orderId = Number(
    insertOrder.run(order.user, subtotal, shipping, tax, total, order.status, order.ref, "Calle Falsa 123", "Springfield", "SP", "10001", "USA", order.day).lastInsertRowid
  );
  for (const [productId, qty, price] of order.items) {
    const name = db.prepare("SELECT name FROM products WHERE id = ?").get(productId).name;
    insertItem.run(orderId, productId, name, qty, price);
  }
}

const insertReview = db.prepare(
  "INSERT INTO reviews (product_id, author, rating, title, body, created_at) VALUES (?, ?, ?, ?, ?, ?)"
);
insertReview.run(productIds[0], "Maria L.", 5, "Battery for days", "Charges fast and the screen is superb outdoors.", "2026-01-28T10:00:00.000Z");
insertReview.run(productIds[0], "Ada M.", 5, "Worth it", "Camera is consistent and the grip feels premium.", "2026-02-01T10:00:00.000Z");
insertReview.run(productIds[9], "Maria L.", 4, "Great buds", "ANC is solid for commuting, case feels sturdy.", "2026-02-05T10:00:00.000Z");

console.log(`Seeded ${target} with 2 users, ${products.length} products, ${orders.length} orders.`);
console.log("Login admin@mobilegear.local / Admin123!");
console.log("Login maria@mobilegear.local / User123!");
