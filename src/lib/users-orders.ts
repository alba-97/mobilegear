import { getDb } from "./db";
import type { Order, OrderItem, OrderStatus, ShippingAddress, User } from "./types";

interface UserRow {
  id: number;
  email: string;
  password_hash: string;
  first_name: string;
  last_name: string;
  role: string;
  created_at: string;
}

export function findUserByEmail(email: string): (User & { passwordHash: string }) | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM users WHERE email = ?").get(email.toLowerCase()) as unknown as UserRow | undefined;
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    firstName: row.first_name,
    lastName: row.last_name,
    role: row.role === "admin" ? "admin" : "user",
    createdAt: row.created_at,
    passwordHash: row.password_hash
  };
}

export function findUserById(id: number): User | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM users WHERE id = ?").get(id) as unknown as UserRow | undefined;
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    firstName: row.first_name,
    lastName: row.last_name,
    role: row.role === "admin" ? "admin" : "user",
    createdAt: row.created_at
  };
}

export function createUser(input: { email: string; passwordHash: string; firstName: string; lastName: string; role: "admin" | "user" }): User {
  const db = getDb();
  const now = new Date("2026-01-15T12:00:00.000Z").toISOString();
  const info = db
    .prepare("INSERT INTO users (email, password_hash, first_name, last_name, role, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .run(input.email.toLowerCase(), input.passwordHash, input.firstName, input.lastName, input.role, now);
  const created = findUserById(Number(info.lastInsertRowid));
  if (!created) throw new Error("Failed to create user");
  return created;
}

interface OrderRow {
  id: number;
  user_id: number;
  subtotal: number;
  shipping: number;
  tax: number;
  total: number;
  status: OrderStatus;
  payment_ref: string;
  street: string;
  city: string;
  state: string;
  zip_code: string;
  country: string;
  created_at: string;
  user_email: string;
}

function orderWithItems(row: OrderRow): Order {
  const db = getDb();
  const items = db.prepare("SELECT * FROM order_items WHERE order_id = ?").all(row.id) as unknown as Array<{
    id: number;
    order_id: number;
    product_id: number;
    product_name: string;
    quantity: number;
    price: number;
  }>;
  const address: ShippingAddress = {
    street: row.street,
    city: row.city,
    state: row.state,
    zipCode: row.zip_code,
    country: row.country
  };
  const mapped: OrderItem[] = items.map((item) => ({
    id: item.id,
    orderId: item.order_id,
    productId: item.product_id,
    productName: item.product_name,
    quantity: item.quantity,
    price: item.price
  }));
  return {
    id: row.id,
    userId: row.user_id,
    userEmail: row.user_email,
    subtotal: row.subtotal,
    shipping: row.shipping,
    tax: row.tax,
    total: row.total,
    status: row.status,
    paymentRef: row.payment_ref,
    shippingAddress: address,
    items: mapped,
    createdAt: row.created_at
  };
}

const ORDER_SELECT = `
  SELECT o.*, u.email AS user_email FROM orders o
  JOIN users u ON u.id = o.user_id
`;

export function listOrdersForUser(userId: number): Order[] {
  const db = getDb();
  const rows = db.prepare(`${ORDER_SELECT} WHERE o.user_id = ? ORDER BY o.id DESC`).all(userId) as unknown as OrderRow[];
  return rows.map(orderWithItems);
}

export function listAllOrders(): Order[] {
  const db = getDb();
  const rows = db.prepare(`${ORDER_SELECT} ORDER BY o.id DESC`).all() as unknown as OrderRow[];
  return rows.map(orderWithItems);
}

export function updateOrderStatus(id: number, status: OrderStatus): boolean {
  const db = getDb();
  const info = db.prepare("UPDATE orders SET status = ? WHERE id = ?").run(status, id);
  return Number(info.changes) > 0;
}

export function dashboardStats(): { revenue: number; orders: number; products: number; lowStock: number } {
  const db = getDb();
  const revenue = (db.prepare("SELECT COALESCE(SUM(total), 0) AS v FROM orders WHERE status != 'cancelled'").get() as unknown as { v: number }).v;
  const orders = (db.prepare("SELECT COUNT(*) AS v FROM orders").get() as unknown as { v: number }).v;
  const products = (db.prepare("SELECT COUNT(*) AS v FROM products").get() as unknown as { v: number }).v;
  const lowStock = (db.prepare("SELECT COUNT(*) AS v FROM products WHERE stock <= 5").get() as unknown as { v: number }).v;
  return { revenue, orders, products, lowStock };
}
