export { RETURN_WINDOW_DAYS } from "./site";

import { getDb } from "./db";
import { nextId } from "./ids";
import { ShopError, assembleOrder } from "./orders";
import { notify } from "./notifications";
import { defaultVariant, recomputeProductStock } from "./variants";
import { withTransaction } from "./tx";

export type ReturnStatus = "requested" | "approved" | "rejected" | "refunded";

export interface ReturnItem {
  productId: number;
  productName: string;
  variantId?: number;
  variantLabel?: string;
  quantity: number;
  price: number;
}

export interface ReturnJson {
  id: number;
  orderId: number;
  userId: number;
  userEmail: string;
  status: ReturnStatus;
  reason: string;
  items: ReturnItem[];
  totalRefund: number;
  createdAt: string;
  updatedAt: string;
}

export interface ReturnDoc {
  _id: number;
  order_id: number;
  user_id: number;
  status: ReturnStatus;
  reason: string;
  items: ReturnItem[];
  total_refund: number;
  created_at: string;
  updated_at: string;
}

function parseItems(raw: unknown): ReturnItem[] {
  return Array.isArray(raw) ? (raw as ReturnItem[]) : [];
}

function toJson(row: ReturnDoc, userEmail: string): ReturnJson {
  return {
    id: row._id,
    orderId: row.order_id,
    userId: row.user_id,
    userEmail,
    status: row.status,
    reason: row.reason,
    items: parseItems(row.items),
    totalRefund: row.total_refund,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function emailFor(userId: number): Promise<string> {
  const db = await getDb();
  const row = await db
    .collection<{ _id: number; email: string }>("users")
    .findOne({ _id: userId }, { projection: { email: 1 } });
  return row?.email ?? "";
}

export async function listReturns(userId?: number, status?: string): Promise<ReturnJson[]> {
  const db = await getDb();
  const filter: Record<string, unknown> = {};
  if (userId !== undefined) filter.user_id = userId;
  if (status) filter.status = status;
  const rows = await db
    .collection<ReturnDoc>("returns")
    .find(filter)
    .sort({ _id: -1 })
    .toArray();

  const userIds = [...new Set(rows.map((row) => row.user_id))];
  const users = userIds.length
    ? await db
        .collection<{ _id: number; email: string }>("users")
        .find({ _id: { $in: userIds } }, { projection: { email: 1 } })
        .toArray()
    : [];
  const emails = new Map(users.map((user) => [user._id, user.email]));
  return rows.map((row) => toJson(row, emails.get(row.user_id) ?? ""));
}

export interface ReturnRequestInput {
  items: Array<{ productId: number; variantId?: number; quantity: number }>;
  reason: string;
}

function lineKey(productId: number, variantId?: number | null): string {
  return `${productId}:${variantId ?? 0}`;
}

const RETURNABLE = ["completed", "delivered"];

export async function requestReturn(
  orderId: number,
  userId: number,
  input: ReturnRequestInput,
): Promise<ReturnJson> {
  const db = await getDb();
  const order = await assembleOrder(orderId);
  if (!order || order.userId !== userId) throw new ShopError(404, "Order not found");
  if (!RETURNABLE.includes(order.status)) {
    throw new ShopError(400, "Only completed or delivered orders can be returned");
  }
  if (!input.items || input.items.length === 0)
    throw new ShopError(400, "Select at least one item");
  if (!input.reason || input.reason.trim().length < 10) {
    throw new ShopError(400, "Tell us why (at least 10 characters)");
  }

  const existing = await db
    .collection<ReturnDoc>("returns")
    .find({ order_id: orderId, status: { $ne: "rejected" } }, { projection: { items: 1 } })
    .toArray();
  const returnedQty: Record<string, number> = {};
  for (const row of existing) {
    for (const item of parseItems(row.items)) {
      const key = lineKey(item.productId, item.variantId);
      returnedQty[key] = (returnedQty[key] ?? 0) + item.quantity;
    }
  }

  // Aggregate duplicate entries in the same request before checking quantities.
  const requested = new Map<string, { productId: number; variantId?: number; quantity: number }>();
  for (const item of input.items) {
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      throw new ShopError(400, `Invalid quantity for product ${item.productId}`);
    }
    const key = lineKey(item.productId, item.variantId);
    const existingLine = requested.get(key);
    if (existingLine) {
      existingLine.quantity += item.quantity;
    } else {
      requested.set(key, {
        productId: item.productId,
        variantId: item.variantId,
        quantity: item.quantity,
      });
    }
  }

  const lines: ReturnItem[] = [];
  for (const item of requested.values()) {
    const ordered = order.items.find(
      (entry) =>
        entry.productId === item.productId &&
        (item.variantId === undefined
          ? (entry.variantId ?? null) === null
          : entry.variantId === item.variantId),
    );
    if (!ordered) throw new ShopError(400, `Product ${item.productId} is not in this order`);
    const key = lineKey(item.productId, ordered.variantId);
    const available = ordered.quantity - (returnedQty[key] ?? 0);
    if (!Number.isInteger(item.quantity) || item.quantity <= 0 || item.quantity > available) {
      throw new ShopError(400, `Invalid quantity for product ${item.productId}`);
    }
    lines.push({
      productId: item.productId,
      productName: ordered.Product?.name ?? `Product #${item.productId}`,
      ...(ordered.variantId !== null
        ? { variantId: ordered.variantId, variantLabel: ordered.variantLabel }
        : {}),
      quantity: item.quantity,
      price: ordered.price,
    });
  }

  const totalRefund =
    Math.round(lines.reduce((sum, line) => sum + line.price * line.quantity, 0) * 100) / 100;
  const now = new Date().toISOString();
  const _id = await nextId("returns");
  const doc: ReturnDoc = {
    _id,
    order_id: orderId,
    user_id: userId,
    status: "requested",
    reason: input.reason.trim(),
    items: lines,
    total_refund: totalRefund,
    created_at: now,
    updated_at: now,
  };
  await db.collection<ReturnDoc>("returns").insertOne(doc);
  await notify(
    userId,
    "order_placed",
    `Return #${_id} requested`,
    `Order #${orderId} · refund $${totalRefund.toFixed(2)}.`,
    "/returns",
    now,
  );
  return toJson(doc, await emailFor(userId));
}

const TRANSITIONS: Record<ReturnStatus, ReturnStatus[]> = {
  requested: ["approved", "rejected"],
  approved: ["refunded"],
  rejected: [],
  refunded: [],
};

class ReturnRaceError extends Error {}

export async function decideReturn(id: number, status: ReturnStatus): Promise<ReturnJson | null> {
  const db = await getDb();
  const row = await db.collection<ReturnDoc>("returns").findOne({ _id: id });
  if (!row) return null;
  if (!TRANSITIONS[row.status]?.includes(status)) {
    // A duplicate refund/approve is idempotent: return the existing document.
    if (row.status === status) return toJson(row, await emailFor(row.user_id));
    throw new ShopError(400, `Cannot move return from ${row.status} to ${status}`);
  }

  try {
    await withTransaction(async (session) => {
      const now = new Date().toISOString();
      const updated = await db
        .collection<ReturnDoc>("returns")
        .findOneAndUpdate(
          { _id: id, status: row.status },
          { $set: { status, updated_at: now } },
          { session, returnDocument: "after" },
        );
      if (!updated) throw new ReturnRaceError("return-race");

      if (status === "refunded") {
        const touchedProducts = new Set<number>();
        for (const item of parseItems(row.items)) {
          if (!Number.isInteger(item.quantity) || item.quantity <= 0) continue;
          const variantId =
            item.variantId !== undefined && item.variantId !== null
              ? item.variantId
              : (await defaultVariant(item.productId, session))?.id;
          if (variantId === undefined || variantId === null) continue;
          await db
            .collection<{ _id: number; stock: number; updated_at: string }>("product_variants")
            .updateOne(
              { _id: variantId },
              { $inc: { stock: item.quantity }, $set: { updated_at: now } },
              { session },
            );
          touchedProducts.add(item.productId);
        }
        for (const productId of touchedProducts) {
          await recomputeProductStock(productId, session);
        }
        await notify(
          row.user_id,
          "order_delivered",
          `Return #${id} refunded`,
          `$${row.total_refund.toFixed(2)} back on your card.`,
          "/returns",
          now,
          session,
        );
      } else if (status === "approved") {
        await notify(
          row.user_id,
          "order_shipped",
          `Return #${id} approved`,
          "Ship the items back with the label.",
          "/returns",
          now,
          session,
        );
      } else {
        await notify(
          row.user_id,
          "order_cancelled",
          `Return #${id} rejected`,
          "Contact support for help.",
          "/returns",
          now,
          session,
        );
      }
    });
  } catch (error) {
    if (error instanceof ReturnRaceError) {
      const fresh = await db.collection<ReturnDoc>("returns").findOne({ _id: id });
      if (fresh && fresh.status === status) {
        return toJson(fresh, await emailFor(fresh.user_id));
      }
      throw new ShopError(400, `Cannot move return from ${row.status} to ${status}`);
    }
    throw error;
  }

  const updated = await db.collection<ReturnDoc>("returns").findOne({ _id: id });
  return updated ? toJson(updated, await emailFor(updated.user_id)) : null;
}
