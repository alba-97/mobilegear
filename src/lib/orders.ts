import type { ClientSession, Filter } from "mongodb";
import { getDb } from "./db";
import { nextId } from "./ids";
import { productJson, getProduct, type ProductDoc } from "./products";
import {
  defaultVariant,
  getVariant,
  listVariants,
  recomputeProductStock,
  variantJson,
  type VariantDoc,
  type VariantJson,
} from "./variants";
import { quoteDiscount, consumeCoupon } from "./coupons";
import { notify, notifyOrderCancelled } from "./notifications";
import { shippingMethod } from "./shipping";
import { withTransaction } from "./tx";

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

export interface OrderDoc {
  _id: number;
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

interface CartItemDoc {
  _id: number;
  order_id: number;
  product_id: number;
  variant_id: number | null;
  variant_label: string;
  quantity: number;
  price: number;
  created_at: string;
  updated_at: string;
}

interface OrderEventDoc {
  _id: number;
  order_id: number;
  status: string;
  note: string;
  created_at: string;
}

interface ShippingAddressDoc {
  _id: number;
  street: string;
  city: string;
  state: string;
  zip_code: string;
  country: string;
  created_at: string;
  updated_at: string;
}

export async function logOrderEvent(
  orderId: number,
  status: string,
  note = "",
  at?: string,
  session?: ClientSession,
): Promise<void> {
  const db = await getDb();
  const _id = await nextId("order_events", session);
  await db.collection<OrderEventDoc>("order_events").insertOne(
    {
      _id,
      order_id: orderId,
      status,
      note,
      created_at: at ?? new Date().toISOString(),
    },
    { session },
  );
}

export async function listOrderEvents(orderId: number): Promise<OrderEventJson[]> {
  const db = await getDb();
  const rows = await db
    .collection<OrderEventDoc>("order_events")
    .find({ order_id: orderId })
    .sort({ _id: 1 })
    .toArray();
  return rows.map((row) => ({
    id: row._id,
    status: row.status,
    note: row.note,
    createdAt: row.created_at,
  }));
}

export async function assembleOrder(orderId: number): Promise<OrderJson | null> {
  const db = await getDb();
  const order = await db.collection<OrderDoc>("orders").findOne({ _id: orderId });
  if (!order) return null;

  const [items, events, address] = await Promise.all([
    db.collection<CartItemDoc>("cart_items").find({ order_id: orderId }).sort({ _id: 1 }).toArray(),
    db
      .collection<OrderEventDoc>("order_events")
      .find({ order_id: orderId })
      .sort({ _id: 1 })
      .toArray(),
    db
      .collection<ShippingAddressDoc>("shipping_addresses")
      .findOne({ _id: order.shipping_address_id }),
  ]);

  const productIds = [...new Set(items.map((item) => item.product_id))];
  const [productDocs, variantDocs] = await Promise.all([
    productIds.length
      ? db.collection<ProductDoc>("products").find({ _id: { $in: productIds } }).toArray()
      : Promise.resolve([] as ProductDoc[]),
    productIds.length
      ? db
          .collection<VariantDoc>("product_variants")
          .find({ product_id: { $in: productIds } })
          .sort({ _id: 1 })
          .toArray()
      : Promise.resolve([] as VariantDoc[]),
  ]);

  const variantsByProduct = new Map<number, VariantJson[]>();
  for (const doc of variantDocs) {
    const variant = variantJson(doc);
    const list = variantsByProduct.get(variant.productId) ?? [];
    list.push(variant);
    variantsByProduct.set(variant.productId, list);
  }
  const productMap = new Map(
    productDocs.map((doc) => [
      doc._id,
      productJson(doc, variantsByProduct.get(doc._id) ?? []),
    ]),
  );

  return {
    id: order._id,
    userId: order.user_id,
    status: order.status,
    total: order.total,
    paymentIntentId: order.payment_intent_id,
    shippingAddressId: order.shipping_address_id,
    couponCode: order.coupon_code ?? "",
    discount: order.discount ?? 0,
    trackingRef: order.tracking_ref ?? "",
    shippingMethod: order.shipping_method ?? "standard",
    shippingCost: order.shipping_cost ?? 0,
    ...(order.user_id === null ? { guestEmail: order.guest_email ?? "" } : {}),
    createdAt: order.created_at,
    updatedAt: order.updated_at,
    events: events.map((event) => ({
      id: event._id,
      status: event.status,
      note: event.note,
      createdAt: event.created_at,
    })),
    items: items.map((item) => {
      const product = productMap.get(item.product_id) ?? null;
      return {
        id: item._id,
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
          id: address._id,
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

export async function resolveCheckoutItems(
  items: CheckoutItemInput[],
): Promise<ResolvedCheckoutItem[]> {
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
    const product = await getProduct(item.productId);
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
      variant = await getVariant(item.variantId);
      if (!variant || variant.productId !== item.productId) {
        throw new ShopError(400, `Invalid variant for product ${item.productId}`);
      }
      if (!variant.active) throw new ShopError(400, "Variant is not available");
    } else {
      const active = await listVariants(item.productId, { activeOnly: true });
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

export async function createOrder(
  buyerInput: OrderBuyer | number,
  input: CreateOrderInput,
): Promise<OrderJson> {
  // Accept a bare user id for call sites/tests written before guest checkout.
  const buyer: OrderBuyer = typeof buyerInput === "number" ? { userId: buyerInput } : buyerInput;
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
  const lines = await resolveCheckoutItems(input.items);
  const now = new Date().toISOString();
  const address = input.shippingAddress ?? {};
  const subtotal = Math.round(lines.reduce((sum, line) => sum + line.subtotal, 0) * 100) / 100;
  let discount = 0;
  let couponCode = "";
  let couponKind = "";
  if (input.couponCode) {
    const quote = await quoteDiscount(input.couponCode, subtotal, new Date(now));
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

  let orderId = 0;
  await withTransaction(async (session) => {
    const db = await getDb();
    const addressId = await nextId("shipping_addresses", session);
    await db.collection<ShippingAddressDoc>("shipping_addresses").insertOne(
      {
        _id: addressId,
        street: address.street ?? "",
        city: address.city ?? "",
        state: address.state ?? "",
        zip_code: address.zipCode ?? "",
        country: address.country ?? "",
        created_at: now,
        updated_at: now,
      },
      { session },
    );

    orderId = await nextId("orders", session);
    await db.collection<OrderDoc>("orders").insertOne(
      {
        _id: orderId,
        user_id: buyer.userId,
        status: "pending",
        total: input.totalAmount,
        payment_intent_id: input.paymentIntentId ?? "",
        shipping_address_id: addressId,
        coupon_code: couponCode,
        discount,
        tracking_ref: "",
        shipping_method: method.id,
        shipping_cost: shipCost,
        guest_email: guestEmail ?? "",
        created_at: now,
        updated_at: now,
      },
      { session },
    );

    const admins = await db
      .collection<{ _id: number }>("users")
      .find({ role: "admin" }, { session, projection: { _id: 1 } })
      .toArray();
    const touchedProducts = new Set<number>();

    for (const line of lines) {
      const itemId = await nextId("cart_items", session);
      await db.collection<CartItemDoc>("cart_items").insertOne(
        {
          _id: itemId,
          order_id: orderId,
          product_id: line.productId,
          variant_id: line.variantId,
          variant_label: line.variantLabel,
          quantity: line.quantity,
          price: line.price,
          created_at: now,
          updated_at: now,
        },
        { session },
      );

      const before = await db
        .collection<VariantDoc>("product_variants")
        .findOne({ _id: line.variantId }, { session, projection: { stock: 1 } });
      const preStock = before?.stock ?? 0;

      const decrement = await db.collection<VariantDoc>("product_variants").updateOne(
        {
          _id: line.variantId,
          product_id: line.productId,
          active: true,
          stock: { $gte: line.quantity },
        },
        { $inc: { stock: -line.quantity }, $set: { updated_at: now } },
        { session },
      );
      if (decrement.modifiedCount !== 1) {
        throw new ShopError(400, `Insufficient stock for product ${line.productId}`);
      }
      touchedProducts.add(line.productId);

      const postStock = preStock - line.quantity;
      if (preStock > 5 && postStock <= 5) {
        for (const admin of admins) {
          await notify(
            admin._id,
            "stock_low",
            `${line.productName} — ${line.variantLabel} is low on stock`,
            `Only ${postStock} left for this variant.`,
            "/admin/inventory",
            now,
            session,
          );
        }
      }
    }

    for (const productId of touchedProducts) {
      await recomputeProductStock(productId, session);
    }
    if (couponCode) await consumeCoupon(couponCode, session);
    await logOrderEvent(
      orderId,
      "pending",
      couponCode ? `Coupon ${couponCode} applied` : "",
      now,
      session,
    );
  });

  const created = await assembleOrder(orderId);
  if (!created) throw new ShopError(500, "Failed to create order");
  if (buyer.userId !== null) {
    await notify(
      buyer.userId,
      "order_placed",
      `Order #${orderId} confirmed`,
      `Total $${created.total.toFixed(2)}.`,
      "/orders",
      now,
    );
  }
  return created;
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
  id: "_id",
  createdAt: "created_at",
  status: "status",
  total: "total",
};

export async function listOrders(query: OrderQuery): Promise<{
  orders: OrderJson[];
  pagination: { total: number; totalPages: number; page: number; limit: number };
}> {
  const db = await getDb();
  const filter: Filter<OrderDoc> = {};
  if (query.userId !== undefined) filter.user_id = query.userId;
  if (query.status) filter.status = query.status;
  if (query.minTotal !== undefined || query.maxTotal !== undefined) {
    const total: Record<string, number> = {};
    if (query.minTotal !== undefined) total.$gte = query.minTotal;
    if (query.maxTotal !== undefined) total.$lte = query.maxTotal;
    filter.total = total as Filter<OrderDoc>["total"];
  }
  if (query.startDate || query.endDate) {
    const createdAt: Record<string, string> = {};
    if (query.startDate) createdAt.$gte = query.startDate;
    if (query.endDate) createdAt.$lte = query.endDate;
    filter.created_at = createdAt as Filter<OrderDoc>["created_at"];
  }

  const pageNumber = Math.max(1, Number(query.page) || 1);
  const perPage = Math.max(1, Math.min(50, Number(query.limit) || 10));
  const offset = (pageNumber - 1) * perPage;
  const sortBy = query.sortBy && ALLOWED_SORT.includes(query.sortBy) ? query.sortBy : "createdAt";
  const direction = query.sortOrder === "asc" ? 1 : -1;
  const column = SORT_COLUMN[sortBy];
  const sort: Record<string, 1 | -1> =
    column === "_id" ? { _id: direction } : { [column]: direction, _id: direction };

  const [total, rows] = await Promise.all([
    db.collection<OrderDoc>("orders").countDocuments(filter),
    db
      .collection<OrderDoc>("orders")
      .find(filter)
      .sort(sort)
      .skip(offset)
      .limit(perPage)
      .toArray(),
  ]);

  const orders = await Promise.all(rows.map((row) => assembleOrder(row._id)));
  return {
    orders: orders.filter((order): order is OrderJson => order !== null),
    pagination: {
      total,
      totalPages: Math.ceil(total / perPage),
      page: pageNumber,
      limit: perPage,
    },
  };
}

export async function getOrderForUser(orderId: number, userId: number): Promise<OrderJson | null> {
  const db = await getDb();
  const row = await db.collection<OrderDoc>("orders").findOne({ _id: orderId, user_id: userId });
  if (!row) return null;
  return assembleOrder(row._id);
}

export async function getOrderById(orderId: number): Promise<OrderJson | null> {
  return assembleOrder(orderId);
}

class CancelRaceError extends Error {}

async function cancelOrderTransaction(
  orderId: number,
  expectedUserId: number | null,
  note?: string,
): Promise<OrderJson> {
  try {
    await withTransaction(async (session) => {
      const db = await getDb();
      const row = await db.collection<OrderDoc>("orders").findOne({ _id: orderId }, { session });
      if (!row || (expectedUserId !== null && row.user_id !== expectedUserId)) {
        throw new ShopError(404, "Order not found");
      }
      if (row.status === "cancelled") return;
      if (!CANCELLABLE_STATUSES.includes(row.status)) {
        throw new ShopError(409, "Order can no longer be cancelled");
      }
      const inFlight = await db
        .collection("returns")
        .findOne(
          { order_id: orderId, status: { $in: ["requested", "approved"] } },
          { session },
        );
      if (inFlight) throw new ShopError(409, "A return is in progress for this order");

      const now = new Date().toISOString();
      const updated = await db
        .collection<OrderDoc>("orders")
        .findOneAndUpdate(
          { _id: orderId, status: { $in: ["pending", "processing"] } },
          { $set: { status: "cancelled", updated_at: now } },
          { session, returnDocument: "after" },
        );
      if (!updated) throw new CancelRaceError("cancel-race");

      const items = await db
        .collection<CartItemDoc>("cart_items")
        .find({ order_id: orderId }, { session })
        .sort({ _id: 1 })
        .toArray();
      const touchedProducts = new Set<number>();
      for (const item of items) {
        if (!Number.isInteger(item.quantity) || item.quantity <= 0) continue;
        let variantId = item.variant_id ?? null;
        if (variantId === null) {
          const fallback = await defaultVariant(item.product_id, session);
          variantId = fallback?.id ?? null;
        }
        if (variantId === null) {
          await db
            .collection<ProductDoc>("products")
            .updateOne(
              { _id: item.product_id },
              { $inc: { stock: item.quantity }, $set: { updated_at: now } },
              { session },
            );
          continue;
        }
        await db
          .collection<VariantDoc>("product_variants")
          .updateOne(
            { _id: variantId },
            { $inc: { stock: item.quantity }, $set: { updated_at: now } },
            { session },
          );
        touchedProducts.add(item.product_id);
      }
      for (const productId of touchedProducts) {
        await recomputeProductStock(productId, session);
      }

      const adminNote = expectedUserId === null ? (note ?? "").trim().slice(0, 500) : "";
      const eventNote =
        expectedUserId === null ? adminNote || "Cancelled by store" : "Cancelled by customer";
      const notificationBody =
        expectedUserId === null
          ? adminNote || "Cancelled by the store."
          : "You cancelled this order. Items are back in stock.";
      await logOrderEvent(orderId, "cancelled", eventNote, now, session);
      await notifyOrderCancelled(row.user_id, orderId, notificationBody, now, session);
    });
  } catch (error) {
    if (error instanceof CancelRaceError) {
      const db = await getDb();
      const current = await db.collection<OrderDoc>("orders").findOne({ _id: orderId });
      if (current?.status === "cancelled") {
        const cancelled = await assembleOrder(orderId);
        if (cancelled) return cancelled;
      }
      throw new ShopError(409, "Order can no longer be cancelled");
    }
    throw error;
  }

  const result = await assembleOrder(orderId);
  if (!result) throw new ShopError(404, "Order not found");
  return result;
}

export async function cancelOrderForUser(
  orderId: number,
  userId: number,
  note?: string,
): Promise<OrderJson> {
  return cancelOrderTransaction(orderId, userId, note);
}

export async function cancelOrderAsAdmin(orderId: number, note?: string): Promise<OrderJson> {
  return cancelOrderTransaction(orderId, null, note);
}

export async function updateOrderStatus(
  orderId: number,
  status: string,
  note = "",
): Promise<OrderJson | null> {
  const db = await getDb();
  const row = await db.collection<OrderDoc>("orders").findOne({ _id: orderId });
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

  await withTransaction(async (session) => {
    const fresh = await db.collection<OrderDoc>("orders").findOne({ _id: orderId }, { session });
    if (!fresh) return;
    if (fresh.status === status) return;
    const freshAllowed = STATUS_TRANSITIONS[fresh.status] ?? [];
    if (!freshAllowed.includes(status)) {
      throw new ShopError(409, `Cannot move order from ${fresh.status} to ${status}`);
    }
    const now = new Date().toISOString();
    let trackingRef = fresh.tracking_ref ?? "";
    if (status === "shipped" && !trackingRef) {
      trackingRef = `MG-${String(orderId).padStart(6, "0")}-TRK`;
    }
    await db.collection<OrderDoc>("orders").updateOne(
      { _id: orderId },
      { $set: { status, tracking_ref: trackingRef, updated_at: now } },
      { session },
    );
    await logOrderEvent(orderId, status, note, now, session);
    if (fresh.user_id !== null) {
      if (status === "shipped") {
        await notify(
          fresh.user_id,
          "order_shipped",
          `Order #${orderId} shipped`,
          `Tracking ${trackingRef}.`,
          "/orders",
          now,
          session,
        );
      } else if (status === "delivered") {
        await notify(
          fresh.user_id,
          "order_delivered",
          `Order #${orderId} delivered`,
          "Enjoy your gear.",
          "/orders",
          now,
          session,
        );
      }
    }
  });
  return assembleOrder(orderId);
}
