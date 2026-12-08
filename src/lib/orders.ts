import { getDb } from "./db";
import { getProduct } from "./products";
import { quoteDiscount, consumeCoupon } from "./coupons";
import { notify, notifyAdmins, notifyOrderCancelled } from "./notifications";
import { shippingMethod } from "./shipping";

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

export interface OrderEventJson {
  id: number;
  status: string;
  note: string;
  createdAt: string;
}

export interface OrderJson {
  id: number;
  userId: number | null;
  status: string;
  total: number;
  paymentIntentId: string;
  shippingAddressId: number;
  couponCode: string;
  discount: number;
  trackingRef: string;
  shippingMethod: string;
  shippingCost: number;
  guestEmail?: string;
  createdAt: string;
  updatedAt: string;
  events: OrderEventJson[];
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

const CANCELLABLE_STATUSES = ["pending", "processing"];
const ORDER_STATUSES = ["pending", "processing", "shipped", "delivered", "cancelled", "completed"];
const STATUS_TRANSITIONS: Record<string, string[]> = {
  pending: ["processing", "shipped", "delivered", "cancelled"],
  processing: ["shipped", "delivered", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
  completed: [],
};

interface OrderRow {
  id: number;
  user_id: number | null;
  status: string;
  total: number;
  payment_intent_id: string;
  shipping_address_id: number;
  coupon_code: string;
  discount: number;
  tracking_ref: string;
  shipping_method: string;
  shipping_cost: number;
  guest_email: string;
  created_at: string;
  updated_at: string;
}

export function logOrderEvent(orderId: number, status: string, note = "", at?: string): void {
  getDb()
    .prepare("INSERT INTO order_events (order_id, status, note, created_at) VALUES (?, ?, ?, ?)")
    .run(orderId, status, note, at ?? new Date().toISOString());
}

export function listOrderEvents(orderId: number): OrderEventJson[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM order_events WHERE order_id = ? ORDER BY id ASC")
    .all(orderId) as unknown as Array<{
    id: number;
    status: string;
    note: string;
    created_at: string;
  }>;
  return rows.map((row) => ({
    id: row.id,
    status: row.status,
    note: row.note,
    createdAt: row.created_at,
  }));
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
    couponCode: row.coupon_code ?? "",
    discount: row.discount ?? 0,
    trackingRef: row.tracking_ref ?? "",
    shippingMethod: row.shipping_method ?? "standard",
    shippingCost: row.shipping_cost ?? 0,
    ...(row.user_id === null ? { guestEmail: row.guest_email ?? "" } : {}),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    events: listOrderEvents(row.id),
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
  couponCode?: string;
  shippingMethod?: string;
  shippingAddress: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
  };
}

export type OrderBuyer = { userId: number } | { userId: null; guestEmail: string };

const GUEST_EMAIL_ERROR = "A valid email address is required for guest checkout";
const ADDRESS_ERROR = "A complete shipping address is required";
const ADDRESS_FIELDS = ["street", "city", "state", "zipCode", "country"] as const;

export function normalizeGuestEmail(email: unknown): string | null {
  if (typeof email !== "string") return null;
  const normalized = email.trim().toLowerCase();
  if (normalized.length === 0 || normalized.length > 254) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) return null;
  return normalized;
}

export function isCompleteShippingAddress(address: unknown): boolean {
  if (!address || typeof address !== "object") return false;
  const record = address as Record<string, unknown>;
  return ADDRESS_FIELDS.every(
    (field) => typeof record[field] === "string" && (record[field] as string).trim().length > 0,
  );
}

export function createOrder(buyer: OrderBuyer, input: CreateOrderInput): OrderJson {
  const db = getDb();
  if (!input.items || !Array.isArray(input.items) || input.items.length === 0) {
    throw new ShopError(400, "Invalid items array");
  }
  let guestEmail: string | null = null;
  if (buyer.userId === null) {
    guestEmail = normalizeGuestEmail(buyer.guestEmail);
    if (!guestEmail) throw new ShopError(400, GUEST_EMAIL_ERROR);
  }
  if (!isCompleteShippingAddress(input.shippingAddress)) {
    throw new ShopError(400, ADDRESS_ERROR);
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
  const subtotal = input.items.reduce((sum, item) => {
    const product = getProduct(item.productId);
    return sum + (product ? product.price * item.quantity : 0);
  }, 0);
  let discount = 0;
  let couponCode = "";
  let couponKind = "";
  if (input.couponCode) {
    const quote = quoteDiscount(input.couponCode, subtotal, new Date(now));
    discount = quote.discount;
    couponCode = quote.code;
    couponKind = quote.kind;
  }
  const method = shippingMethod(input.shippingMethod);
  const shipCost = couponKind === "freeship" ? 0 : method.cost;
  const expectedTotal = Math.round((subtotal - discount + shipCost) * 100) / 100;
  if (Math.abs(Number(input.totalAmount) - expectedTotal) > 0.01) {
    throw new ShopError(400, "Order total does not match");
  }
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
          "INSERT INTO orders (user_id, status, total, payment_intent_id, shipping_address_id, coupon_code, discount, shipping_method, shipping_cost, guest_email, created_at, updated_at) VALUES (?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .run(
          buyer.userId,
          input.totalAmount,
          input.paymentIntentId ?? "",
          addressId,
          couponCode,
          discount,
          method.id,
          shipCost,
          guestEmail ?? "",
          now,
          now,
        ).lastInsertRowid,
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
      const after = getProduct(item.productId);
      if (after && after.stock <= 5 && product.stock > 5) {
        notifyAdmins(
          "stock_low",
          `${product.name} is low on stock`,
          `Only ${after.stock} left in inventory.`,
          "/admin/inventory",
          now,
        );
      }
    }
    if (couponCode) consumeCoupon(couponCode);
    logOrderEvent(orderId, "pending", couponCode ? `Coupon ${couponCode} applied` : "", now);
    db.exec("COMMIT;");
    const created = assembleOrder(orderId);
    if (!created) throw new ShopError(500, "Failed to create order");
    if (buyer.userId !== null) {
      notify(
        buyer.userId,
        "order_placed",
        `Order #${orderId} confirmed`,
        `Total $${created.total.toFixed(2)}.`,
        "/orders",
        now,
      );
    }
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
  // Retained deliberately as the user-scoped read accessor (spec R1/R8); the
  // token-aware GET /api/orders/[id] route uses getOrderById instead.
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM orders WHERE id = ? AND user_id = ?")
    .get(orderId, userId) as unknown as OrderRow | undefined;
  if (!row) return null;
  return assembleOrder(row.id);
}

export function getOrderById(orderId: number): OrderJson | null {
  return assembleOrder(orderId);
}

function cancelOrderTransaction(
  orderId: number,
  expectedUserId: number | null,
  note?: string,
): OrderJson {
  const db = getDb();
  let transactionOpen = true;
  const rollback = () => {
    if (transactionOpen) {
      db.exec("ROLLBACK;");
      transactionOpen = false;
    }
  };

  db.exec("BEGIN IMMEDIATE;");
  try {
    const row = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId) as unknown as
      OrderRow | undefined;
    if (!row || (expectedUserId !== null && row.user_id !== expectedUserId)) {
      throw new ShopError(404, "Order not found");
    }
    if (row.status === "cancelled") {
      rollback();
      const current = assembleOrder(orderId);
      if (!current) throw new ShopError(404, "Order not found");
      return current;
    }
    if (!CANCELLABLE_STATUSES.includes(row.status)) {
      throw new ShopError(409, "Order can no longer be cancelled");
    }
    const inFlight = db
      .prepare(
        "SELECT 1 AS found FROM returns WHERE order_id = ? AND status IN ('requested', 'approved') LIMIT 1",
      )
      .get(orderId);
    if (inFlight) throw new ShopError(409, "A return is in progress for this order");

    const now = new Date().toISOString();
    const updated = db
      .prepare(
        "UPDATE orders SET status = 'cancelled', updated_at = ? WHERE id = ? AND status IN ('pending', 'processing')",
      )
      .run(now, orderId);
    if (Number(updated.changes) !== 1) {
      rollback();
      const current = db
        .prepare("SELECT status FROM orders WHERE id = ?")
        .get(orderId) as unknown as { status: string } | undefined;
      if (current?.status === "cancelled") {
        const cancelled = assembleOrder(orderId);
        if (cancelled) return cancelled;
      }
      throw new ShopError(409, "Order can no longer be cancelled");
    }

    const items = db
      .prepare("SELECT product_id, quantity FROM cart_items WHERE order_id = ?")
      .all(orderId) as unknown as Array<{ product_id: number; quantity: number }>;
    const restock = db.prepare(
      "UPDATE products SET stock = stock + ?, updated_at = ? WHERE id = ?",
    );
    for (const item of items) {
      if (Number.isInteger(item.quantity) && item.quantity > 0) {
        restock.run(item.quantity, now, item.product_id);
      }
    }

    const adminNote = expectedUserId === null ? (note ?? "").trim().slice(0, 500) : "";
    const eventNote =
      expectedUserId === null ? adminNote || "Cancelled by store" : "Cancelled by customer";
    const notificationBody =
      expectedUserId === null
        ? adminNote || "Cancelled by the store."
        : "You cancelled this order. Items are back in stock.";
    logOrderEvent(orderId, "cancelled", eventNote, now);
    notifyOrderCancelled(row.user_id, orderId, notificationBody, now);

    db.exec("COMMIT;");
    transactionOpen = false;
    const result = assembleOrder(orderId);
    if (!result) throw new ShopError(404, "Order not found");
    return result;
  } catch (error) {
    rollback();
    throw error;
  }
}

export function cancelOrderForUser(orderId: number, userId: number, note?: string): OrderJson {
  return cancelOrderTransaction(orderId, userId, note);
}

export function cancelOrderAsAdmin(orderId: number, note?: string): OrderJson {
  return cancelOrderTransaction(orderId, null, note);
}

export function updateOrderStatus(orderId: number, status: string, note = ""): OrderJson | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId) as unknown as
    OrderRow | undefined;
  if (!row) return null;
  if (!ORDER_STATUSES.includes(status)) {
    throw new ShopError(400, `Unknown order status: ${status}`);
  }
  if (status === row.status) return assembleOrder(orderId);
  if (status === "cancelled" && CANCELLABLE_STATUSES.includes(row.status)) {
    return cancelOrderAsAdmin(orderId, note);
  }
  const allowed = STATUS_TRANSITIONS[row.status] ?? [];
  if (!allowed.includes(status)) {
    throw new ShopError(409, `Cannot move order from ${row.status} to ${status}`);
  }
  const now = new Date().toISOString();
  let trackingRef = row.tracking_ref ?? "";
  if (status === "shipped" && !trackingRef) {
    trackingRef = `MG-${String(orderId).padStart(6, "0")}-TRK`;
  }
  db.prepare("UPDATE orders SET status = ?, tracking_ref = ?, updated_at = ? WHERE id = ?").run(
    status,
    trackingRef,
    now,
    orderId,
  );
  logOrderEvent(orderId, status, note, now);
  const updated = assembleOrder(orderId);
  if (updated && row.user_id !== null) {
    if (status === "shipped") {
      notify(
        row.user_id,
        "order_shipped",
        `Order #${orderId} shipped`,
        `Tracking ${trackingRef}.`,
        "/orders",
        now,
      );
    } else if (status === "delivered") {
      notify(
        row.user_id,
        "order_delivered",
        `Order #${orderId} delivered`,
        "Enjoy your gear.",
        "/orders",
        now,
      );
    }
  }
  return updated;
}
