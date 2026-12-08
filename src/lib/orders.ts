import { getDb } from "./db";
import { getProduct } from "./products";
import { defaultVariant, getVariant, listVariants, recomputeProductStock } from "./variants";
import { quoteDiscount, consumeCoupon } from "./coupons";
import { notify, notifyAdmins, notifyOrderCancelled } from "./notifications";
import { shippingMethod } from "./shipping";

export interface OrderItemJson {
  id: number;
  orderId: number;
  productId: number;
  variantId: number | null;
  variantLabel: string;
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
    variants?: Array<{
      id: number;
      productId: number;
      name: string;
      sku: string;
      price: number;
      stock: number;
      img: string;
      active: boolean;
    }>;
    defaultVariantId?: number | null;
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
    variant_id: number | null;
    variant_label: string;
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
        variantId: item.variant_id ?? null,
        variantLabel: item.variant_label ?? "",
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
              variants: product.variants,
              defaultVariantId: product.defaultVariantId,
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

export interface CheckoutItemInput {
  productId: number;
  variantId?: number | null;
  quantity: number;
  price?: number;
}

export interface ResolvedCheckoutItem {
  productId: number;
  productName: string;
  variantId: number;
  variantLabel: string;
  quantity: number;
  price: number;
  subtotal: number;
}

/**
 * Resolve each cart line against the database. The client price is ignored and
 * a missing variantId only resolves when the product has exactly one active
 * variant. Shared by payment-intent and order creation.
 */
const MAX_CHECKOUT_LINES = 100;

export function resolveCheckoutItems(items: CheckoutItemInput[]): ResolvedCheckoutItem[] {
  if (!items || !Array.isArray(items) || items.length === 0) {
    throw new ShopError(400, "Invalid items array");
  }
  if (items.length > MAX_CHECKOUT_LINES) {
    throw new ShopError(400, `Too many items (max ${MAX_CHECKOUT_LINES})`);
  }

  // Merge duplicate (product, variant) lines before checking stock, otherwise
  // two lines of the same variant could each pass the check and oversell it.
  const merged = new Map<
    string,
    {
      productId: number;
      productName: string;
      variantId: number;
      variantLabel: string;
      price: number;
      stock: number;
      quantity: number;
    }
  >();

  for (const raw of items) {
    if (!raw || typeof raw !== "object") {
      throw new ShopError(400, "Invalid items array");
    }
    const item = raw as CheckoutItemInput;
    if (!Number.isInteger(item.productId) || item.productId <= 0) {
      throw new ShopError(400, `Product with id ${item.productId} not found`);
    }
    const product = getProduct(item.productId);
    if (!product) {
      throw new ShopError(400, `Product with id ${item.productId} not found`);
    }
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      throw new ShopError(400, `Invalid quantity for product ${item.productId}`);
    }
    let variant;
    if (item.variantId !== undefined && item.variantId !== null) {
      if (!Number.isInteger(item.variantId) || item.variantId <= 0) {
        throw new ShopError(400, `Invalid variant for product ${item.productId}`);
      }
      variant = getVariant(item.variantId);
      if (!variant || variant.productId !== item.productId) {
        throw new ShopError(400, `Invalid variant for product ${item.productId}`);
      }
      if (!variant.active) throw new ShopError(400, "Variant is not available");
    } else {
      const active = listVariants(item.productId, { activeOnly: true });
      if (active.length > 1) throw new ShopError(400, "Variant required");
      if (active.length === 0) throw new ShopError(400, "Variant is not available");
      variant = active[0];
    }
    const key = `${item.productId}:${variant.id}`;
    const existing = merged.get(key);
    if (existing) {
      existing.quantity += item.quantity;
    } else {
      merged.set(key, {
        productId: item.productId,
        productName: product.name,
        variantId: variant.id,
        variantLabel: variant.name,
        price: variant.price,
        stock: variant.stock,
        quantity: item.quantity,
      });
    }
  }

  return [...merged.values()].map((line) => {
    if (line.stock < line.quantity) {
      throw new ShopError(400, `Insufficient stock for product ${line.productId}`);
    }
    return {
      productId: line.productId,
      productName: line.productName,
      variantId: line.variantId,
      variantLabel: line.variantLabel,
      quantity: line.quantity,
      price: line.price,
      subtotal: Math.round(line.price * line.quantity * 100) / 100,
    };
  });
}

export interface CreateOrderInput {
  items: CheckoutItemInput[];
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

export function createOrder(buyerInput: OrderBuyer | number, input: CreateOrderInput): OrderJson {
  const db = getDb();
  // Accept a bare user id for call sites/tests written before guest checkout.
  const buyer: OrderBuyer =
    typeof buyerInput === "number" ? { userId: buyerInput } : buyerInput;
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
  const lines = resolveCheckoutItems(input.items);
  const now = new Date().toISOString();
  const address = input.shippingAddress ?? {};
  const subtotal = Math.round(lines.reduce((sum, line) => sum + line.subtotal, 0) * 100) / 100;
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
  const submittedTotal = Number(input.totalAmount);
  if (!Number.isFinite(submittedTotal) || Math.abs(submittedTotal - expectedTotal) > 0.01) {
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
      "INSERT INTO cart_items (order_id, product_id, variant_id, variant_label, quantity, price, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    );
    const decrementVariant = db.prepare(
      "UPDATE product_variants SET stock = stock - ?, updated_at = ? WHERE id = ? AND stock >= ?",
    );
    const touchedProducts = new Set<number>();
    for (const line of lines) {
      insertItem.run(
        orderId,
        line.productId,
        line.variantId,
        line.variantLabel,
        line.quantity,
        line.price,
        now,
        now,
      );
      const decrement = decrementVariant.run(line.quantity, now, line.variantId, line.quantity);
      if (Number(decrement.changes) !== 1) {
        throw new ShopError(400, `Insufficient stock for product ${line.productId}`);
      }
      touchedProducts.add(line.productId);
      const after = getVariant(line.variantId);
      if (after && after.stock <= 5 && after.stock + line.quantity > 5) {
        notifyAdmins(
          "stock_low",
          `${line.productName} — ${line.variantLabel} is low on stock`,
          `Only ${after.stock} left for this variant.`,
          "/admin/inventory",
          now,
        );
      }
    }
    for (const productId of touchedProducts) recomputeProductStock(productId);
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
      .prepare("SELECT product_id, variant_id, quantity FROM cart_items WHERE order_id = ?")
      .all(orderId) as unknown as Array<{
      product_id: number;
      variant_id: number | null;
      quantity: number;
    }>;
    const restockLegacy = db.prepare(
      "UPDATE products SET stock = stock + ?, updated_at = ? WHERE id = ?",
    );
    const restockVariantRow = db.prepare(
      "UPDATE product_variants SET stock = stock + ?, updated_at = ? WHERE id = ?",
    );
    for (const item of items) {
      if (!Number.isInteger(item.quantity) || item.quantity <= 0) continue;
      const variantId = item.variant_id ?? defaultVariant(item.product_id)?.id ?? null;
      if (variantId === null) {
        restockLegacy.run(item.quantity, now, item.product_id);
        continue;
      }
      restockVariantRow.run(item.quantity, now, variantId);
      recomputeProductStock(item.product_id);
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
