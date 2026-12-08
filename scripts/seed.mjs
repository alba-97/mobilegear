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
  DROP TABLE IF EXISTS product_variants;
  DROP TABLE IF EXISTS order_events;
  DROP TABLE IF EXISTS notifications;
  DROP TABLE IF EXISTS returns;
  DROP TABLE IF EXISTS addresses;
  DROP TABLE IF EXISTS coupons;
  DROP TABLE IF EXISTS reviews;
  DROP TABLE IF EXISTS wishlist_items;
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
  CREATE TABLE order_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    status TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );
  CREATE TABLE returns (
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
  CREATE TABLE notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL DEFAULT '',
    link TEXT NOT NULL DEFAULT '',
    read_at TEXT,
    created_at TEXT NOT NULL
  );
  CREATE TABLE addresses (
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
  CREATE TABLE product_variants (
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
  CREATE INDEX idx_product_variants_product_id ON product_variants(product_id);
  CREATE TABLE cart_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id),
    variant_id INTEGER REFERENCES product_variants(id),
    variant_label TEXT NOT NULL DEFAULT '',
    quantity INTEGER NOT NULL,
    price REAL NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE reviews (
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
  CREATE TABLE wishlist_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    UNIQUE(user_id, product_id)
  );
  CREATE TABLE coupons (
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
const insertVariant = db.prepare(
  "INSERT INTO product_variants (product_id, name, sku, price, stock, img, active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)",
);
const updateAggregate = db.prepare(
  "UPDATE products SET price = ?, stock = ?, updated_at = ? WHERE id = ?",
);
const productIds = [];
for (const item of productsJson) {
  const description = item.description || `${item.name} - A quality product from ${item.brand}`;
  const img = urlToFile.get(item.img);
  const id = Number(
    insertProduct.run(
      item.name,
      description,
      item.price,
      item.category,
      item.stock,
      img,
      stamp,
      stamp,
    ).lastInsertRowid,
  );
  const variants = [];
  const defaultName = productIds.length === 0 ? "Midnight Blue / 128GB" : "Default";
  const defaultId = Number(
    insertVariant.run(id, defaultName, `P${id}-DEFAULT`, item.price, item.stock, img, stamp, stamp)
      .lastInsertRowid,
  );
  variants.push({ id: defaultId, name: defaultName, price: item.price, stock: item.stock });
  if (productIds.length === 0) {
    // Give the first product two extra options so the manual two-variant check works.
    variants.push({
      id: Number(
        insertVariant.run(
          id,
          "Midnight Blue / 256GB",
          `P${id}-BLUE-256`,
          Math.round((item.price + 49) * 100) / 100,
          4,
          img,
          stamp,
          stamp,
        ).lastInsertRowid,
      ),
      name: "Midnight Blue / 256GB",
      price: Math.round((item.price + 49) * 100) / 100,
      stock: 4,
    });
    variants.push({
      id: Number(
        insertVariant.run(
          id,
          "Graphite / 512GB",
          `P${id}-GRAPHITE-512`,
          Math.round((item.price + 129) * 100) / 100,
          3,
          img,
          stamp,
          stamp,
        ).lastInsertRowid,
      ),
      name: "Graphite / 512GB",
      price: Math.round((item.price + 129) * 100) / 100,
      stock: 3,
    });
  }
  const aggregateStock = variants.reduce((sum, variant) => sum + variant.stock, 0);
  updateAggregate.run(item.price, aggregateStock, stamp, id);
  productIds.push({
    id,
    price: item.price,
    name: item.name,
    defaultVariantId: defaultId,
    defaultVariantLabel: defaultName,
    variants,
  });
}

const insertAddress = db.prepare(
  "INSERT INTO shipping_addresses (street, city, state, zip_code, country, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
);
const addressId = Number(
  insertAddress.run("Main Street 123", "Springfield", "SP", "10001", "USA", stamp, stamp)
    .lastInsertRowid,
);

const insertOrder = db.prepare(
  "INSERT INTO orders (user_id, status, total, payment_intent_id, shipping_address_id, coupon_code, discount, tracking_ref, guest_email, created_at, updated_at) VALUES (?, ?, ?, ?, ?, '', 0, '', ?, ?, ?)",
);
const insertItem = db.prepare(
  "INSERT INTO cart_items (order_id, product_id, variant_id, variant_label, quantity, price, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
);
const insertEvent = db.prepare(
  "INSERT INTO order_events (order_id, status, note, created_at) VALUES (?, ?, ?, ?)",
);
const decrementProduct = db.prepare(
  "UPDATE products SET stock = stock - ?, updated_at = ? WHERE id = ?",
);
const decrementVariant = db.prepare(
  "UPDATE product_variants SET stock = stock - ?, updated_at = ? WHERE id = ?",
);

const orders = [
  {
    user: userId,
    guestEmail: "",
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
    guestEmail: "",
    items: [[9, 1]],
    status: "completed",
    ref: "mock_pi_seed_a2_secret_mock",
    day: "2026-02-02T10:00:00.000Z",
  },
  {
    user: userId,
    guestEmail: "",
    items: [[2, 1]],
    status: "pending",
    ref: "mock_pi_seed_a3_secret_mock",
    day: "2026-02-08T10:00:00.000Z",
  },
  {
    user: adminId,
    guestEmail: "",
    items: [[4, 1]],
    status: "completed",
    ref: "mock_pi_seed_b1_secret_mock",
    day: "2026-01-25T10:00:00.000Z",
  },
  {
    user: adminId,
    guestEmail: "",
    items: [[1, 1]],
    status: "processing",
    ref: "mock_pi_seed_b2_secret_mock",
    day: "2026-02-09T10:00:00.000Z",
  },
  {
    user: null,
    guestEmail: "guest@example.com",
    items: [[3, 1]],
    status: "completed",
    ref: "mock_pi_seed_guest_secret_mock",
    day: "2026-02-10T10:00:00.000Z",
  },
];

for (const order of orders) {
  const total = order.items.reduce((sum, [index, qty]) => sum + productIds[index].price * qty, 0);
  const orderId = Number(
    insertOrder.run(
      order.user,
      order.status,
      total,
      order.ref,
      addressId,
      order.guestEmail,
      order.day,
      order.day,
    ).lastInsertRowid,
  );
  insertEvent.run(
    orderId,
    order.status === "pending" ? "pending" : "completed",
    "Order placed",
    order.day,
  );
  if (order.status !== "pending" && order.status !== "completed") {
    insertEvent.run(orderId, order.status, "Status updated by store", order.day);
  }
  for (const [index, qty] of order.items) {
    const product = productIds[index];
    insertItem.run(
      orderId,
      product.id,
      product.defaultVariantId,
      product.defaultVariantLabel,
      qty,
      product.price,
      order.day,
      order.day,
    );
    decrementVariant.run(qty, order.day, product.defaultVariantId);
    decrementProduct.run(qty, order.day, product.id);
  }
}

const insertReturn = db.prepare(
  "INSERT INTO returns (order_id, user_id, status, reason, items, total_refund, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
);
const returnItems1 = JSON.stringify([
  {
    productId: productIds[6].id,
    productName: productIds[6].name,
    variantId: productIds[6].defaultVariantId,
    variantLabel: productIds[6].defaultVariantLabel,
    quantity: 1,
    price: productIds[6].price,
  },
]);
insertReturn.run(
  1,
  userId,
  "approved",
  "Charger arrived with a faulty cable",
  returnItems1,
  productIds[6].price,
  "2026-02-04T10:00:00.000Z",
  "2026-02-04T10:00:00.000Z",
);
const returnItems2 = JSON.stringify([
  {
    productId: productIds[9].id,
    productName: productIds[9].name,
    variantId: productIds[9].defaultVariantId,
    variantLabel: productIds[9].defaultVariantLabel,
    quantity: 1,
    price: productIds[9].price,
  },
]);
insertReturn.run(
  2,
  userId,
  "requested",
  "Earbuds keep disconnecting on calls",
  returnItems2,
  productIds[9].price,
  "2026-02-09T10:00:00.000Z",
  "2026-02-09T10:00:00.000Z",
);

const insertReview = db.prepare(
  "INSERT INTO reviews (product_id, user_id, rating, title, body, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
);
const seedReviews = [
  [
    0,
    userId,
    5,
    "Battery for days",
    "Charges fast and the screen is superb outdoors.",
    "2026-01-28T10:00:00.000Z",
  ],
  [
    0,
    adminId,
    5,
    "Worth it",
    "Camera is consistent and the grip feels premium.",
    "2026-02-01T10:00:00.000Z",
  ],
  [
    1,
    userId,
    4,
    "Great value",
    "Solid performance for the price, speakers could be louder.",
    "2026-02-03T10:00:00.000Z",
  ],
  [
    4,
    userId,
    5,
    "Perfect for notes",
    "Stylus is precise and the display is easy on the eyes.",
    "2026-02-05T10:00:00.000Z",
  ],
  [
    6,
    adminId,
    4,
    "Fast charger",
    "Charges my laptop and phone at once, runs a bit warm.",
    "2026-02-06T10:00:00.000Z",
  ],
];
for (const [index, authorId, rating, title, body, day] of seedReviews) {
  insertReview.run(productIds[index].id, authorId, rating, title, body, day, day);
}

const insertWishlist = db.prepare(
  "INSERT OR IGNORE INTO wishlist_items (user_id, product_id, created_at) VALUES (?, ?, ?)",
);
insertWishlist.run(userId, productIds[0].id, stamp);
insertWishlist.run(userId, productIds[3].id, stamp);
insertWishlist.run(adminId, productIds[5].id, stamp);

const insertCoupon = db.prepare(
  "INSERT INTO coupons (code, kind, value, min_total, starts_at, ends_at, max_uses, uses, active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 1, ?, ?)",
);
insertCoupon.run(
  "WELCOME10",
  "percent",
  10,
  0,
  "2026-01-01T00:00:00.000Z",
  "2027-01-01T00:00:00.000Z",
  0,
  stamp,
  stamp,
);
insertCoupon.run(
  "GEAR20",
  "fixed",
  20,
  150,
  "2026-01-01T00:00:00.000Z",
  "2027-01-01T00:00:00.000Z",
  100,
  stamp,
  stamp,
);
insertCoupon.run(
  "FREESHIP",
  "freeship",
  1,
  50,
  "2026-01-01T00:00:00.000Z",
  "2026-06-01T00:00:00.000Z",
  0,
  stamp,
  stamp,
);

const insertNotification = db.prepare(
  "INSERT INTO notifications (user_id, kind, title, body, link, read_at, created_at) VALUES (?, ?, ?, ?, ?, NULL, ?)",
);
insertNotification.run(
  userId,
  "order_placed",
  "Order #1 confirmed",
  "Total $997.00.",
  "/orders",
  stamp,
);
insertNotification.run(
  userId,
  "order_shipped",
  "Order #1 shipped",
  "Tracking MG-000001-TRK.",
  "/orders",
  stamp,
);
insertNotification.run(
  adminId,
  "stock_low",
  "Pulse Pro Max is low on stock",
  "Only 4 left in inventory.",
  "/admin/inventory",
  stamp,
);

const insertSavedAddress = db.prepare(
  "INSERT INTO addresses (user_id, label, street, city, state, zip_code, country, is_default, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
);
insertSavedAddress.run(
  userId,
  "Home",
  "Main Street 123",
  "Springfield",
  "SP",
  "10001",
  "USA",
  1,
  stamp,
  stamp,
);
insertSavedAddress.run(
  userId,
  "Work",
  "Industrial Ave 456",
  "Springfield",
  "SP",
  "10002",
  "USA",
  0,
  stamp,
  stamp,
);
insertSavedAddress.run(
  adminId,
  "HQ",
  "Admin Blvd 1",
  "Springfield",
  "SP",
  "10001",
  "USA",
  1,
  stamp,
  stamp,
);

console.log(
  `Seeded ${target} with 2 users, ${productIds.length} products, ${orders.length} orders.`,
);
console.log("Login admin@test.com / admin123");
console.log("Login user@test.com / user123");
