import { getDb } from "./db";
import { getProduct } from "./products";

export interface OrderItemJson {
  id: number;
  orderId: number;
  productId: number;
  quantity: number;
  price: number;
  createdAt: string;
  updatedAt: string;
  Product?: {
    id: number;
    name: string;
    description: string;
    price: number;
    category: string;
    stock: number;
    img: string;
  } | null;
}

export interface OrderJson {
  id: number;
  userId: number;
  status: string;
  total: number;
  paymentIntentId: string;
  shippingAddressId: number;
  createdAt: string;
  updatedAt: string;
  items: OrderItemJson[];
  shippingAddress: {
    id: number;
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
  } | null;
}

export class ShopError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

interface OrderRow {
  id: number;
  user_id: number;
  status: string;
  total: number;
  payment_intent_id: string;
  shipping_address_id: number;
  created_at: string;
  updated_at: string;
}

export function assembleOrder(orderId: number): OrderJson | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId) as unknown as
    OrderRow | undefined;
  if (!row) return null;
  const items = db
    .prepare("SELECT * FROM cart_items WHERE order_id = ?")
    .all(orderId) as unknown as Array<{
    id: number;
    order_id: number;
    product_id: number;
    quantity: number;
    price: number;
    created_at: string;
    updated_at: string;
  }>;
  const address = db
    .prepare("SELECT * FROM shipping_addresses WHERE id = ?")
    .get(row.shipping_address_id) as unknown as
    | {
        id: number;
        street: string;
        city: string;
        state: string;
        zip_code: string;
        country: string;
      }
    | undefined;

  return {
    id: row.id,
    userId: row.user_id,
    status: row.status,
    total: row.total,
    paymentIntentId: row.payment_intent_id,
    shippingAddressId: row.shipping_address_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    items: items.map((item) => {
      const product = getProduct(item.product_id);
      return {
        id: item.id,
        orderId: item.order_id,
        productId: item.product_id,
        quantity: item.quantity,
        price: item.price,
        createdAt: item.created_at,
        updatedAt: item.updated_at,
        Product: product
          ? {
              id: product.id,
              name: product.name,
              description: product.description,
              price: product.price,
              category: product.category,
              stock: product.stock,
              img: product.img,
            }
          : null,
      };
    }),
    shippingAddress: address
      ? {
          id: address.id,
          street: address.street,
          city: address.city,
          state: address.state,
          zipCode: address.zip_code,
          country: address.country,
        }
      : null,
  };
}

export interface CreateOrderInput {
  items: Array<{ productId: number; quantity: number; price?: number }>;
  totalAmount: number;
  paymentIntentId: string;
  shippingAddress: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
  };
}

export function createOrder(userId: number, input: CreateOrderInput): OrderJson {
  const db = getDb();
  if (!input.items || !Array.isArray(input.items) || input.items.length === 0) {
    throw new ShopError(400, "Invalid items array");
  }
  for (const item of input.items) {
    const product = getProduct(item.productId);
    if (!product) throw new ShopError(400, `Product with id ${item.productId} not found`);
    if (!item.quantity || item.quantity <= 0)
      throw new ShopError(400, `Invalid quantity for product ${item.productId}`);
    if (product.stock < item.quantity)
      throw new ShopError(400, `Insufficient stock for product ${item.productId}`);
  }
  const now = new Date().toISOString();
  const address = input.shippingAddress ?? {};
  db.exec("BEGIN;");
  try {
    const addressId = Number(
      db
        .prepare(
          "INSERT INTO shipping_addresses (street, city, state, zip_code, country, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        )
        .run(
          address.street ?? "",
          address.city ?? "",
          address.state ?? "",
          address.zipCode ?? "",
          address.country ?? "",
          now,
          now,
        ).lastInsertRowid,
    );
    const orderId = Number(
      db
        .prepare(
          "INSERT INTO orders (user_id, status, total, payment_intent_id, shipping_address_id, created_at, updated_at) VALUES (?, 'completed', ?, ?, ?, ?, ?)",
        )
        .run(userId, input.totalAmount, input.paymentIntentId ?? "", addressId, now, now)
        .lastInsertRowid,
    );
    const insertItem = db.prepare(
      "INSERT INTO cart_items (order_id, product_id, quantity, price, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
    );
    const decrement = db.prepare(
      "UPDATE products SET stock = stock - ?, updated_at = ? WHERE id = ?",
    );
    for (const item of input.items) {
      const product = getProduct(item.productId);
      if (!product) throw new ShopError(400, `Product with id ${item.productId} not found`);
      insertItem.run(orderId, item.productId, item.quantity, product.price, now, now);
      decrement.run(item.quantity, now, item.productId);
    }
    db.exec("COMMIT;");
    const created = assembleOrder(orderId);
    if (!created) throw new ShopError(500, "Failed to create order");
    return created;
  } catch (error) {
    db.exec("ROLLBACK;");
    throw error;
  }
}

export interface OrderQuery {
  userId?: number;
  status?: string;
  minTotal?: number;
  maxTotal?: number;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: string;
}

const ALLOWED_SORT = ["id", "createdAt", "status", "total"];
const SORT_COLUMN: Record<string, string> = {
  id: "id",
  createdAt: "created_at",
  status: "status",
  total: "total",
};

export function listOrders(query: OrderQuery): {
  orders: OrderJson[];
  pagination: { total: number; totalPages: number; page: number; limit: number };
} {
  const db = getDb();
  const conditions: string[] = [];
  const args: Array<string | number> = [];
  if (query.userId !== undefined) {
    conditions.push("user_id = ?");
    args.push(query.userId);
  }
  if (query.status) {
    conditions.push("status = ?");
    args.push(query.status);
  }
  if (query.minTotal !== undefined) {
    conditions.push("total >= ?");
    args.push(query.minTotal);
  }
  if (query.maxTotal !== undefined) {
    conditions.push("total <= ?");
    args.push(query.maxTotal);
  }
  if (query.startDate) {
    conditions.push("created_at >= ?");
    args.push(query.startDate);
  }
  if (query.endDate) {
    conditions.push("created_at <= ?");
    args.push(query.endDate);
  }
  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const pageNumber = Math.max(1, Number(query.page) || 1);
  const perPage = Math.max(1, Math.min(50, Number(query.limit) || 10));
  const offset = (pageNumber - 1) * perPage;
  const sortBy = query.sortBy && ALLOWED_SORT.includes(query.sortBy) ? query.sortBy : "createdAt";
  const direction = query.sortOrder === "asc" ? "ASC" : "DESC";

  const countRow = db
    .prepare(`SELECT COUNT(*) AS total FROM orders ${where}`)
    .get(...args) as unknown as { total: number };
  const rows = db
    .prepare(
      `SELECT * FROM orders ${where} ORDER BY ${SORT_COLUMN[sortBy]} ${direction} LIMIT ? OFFSET ?`,
    )
    .all(...args, perPage, offset) as unknown as OrderRow[];

  return {
    orders: rows
      .map((row) => assembleOrder(row.id))
      .filter((order): order is OrderJson => order !== null),
    pagination: {
      total: countRow.total,
      totalPages: Math.ceil(countRow.total / perPage),
      page: pageNumber,
      limit: perPage,
    },
  };
}

export function getOrderForUser(orderId: number, userId: number): OrderJson | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM orders WHERE id = ? AND user_id = ?")
    .get(orderId, userId) as unknown as OrderRow | undefined;
  if (!row) return null;
  return assembleOrder(row.id);
}

export function updateOrderStatus(orderId: number, status: string): OrderJson | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId) as unknown as
    OrderRow | undefined;
  if (!row) return null;
  db.prepare("UPDATE orders SET status = ?, updated_at = ? WHERE id = ?").run(
    status,
    new Date().toISOString(),
    orderId,
  );
  return assembleOrder(orderId);
}
