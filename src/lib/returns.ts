export { RETURN_WINDOW_DAYS } from "./site";

import { getDb } from "./db";
import { ShopError, assembleOrder } from "./orders";
import { notify } from "./notifications";
import { defaultVariant, restockVariant } from "./variants";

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

interface ReturnRow {
  id: number;
  order_id: number;
  user_id: number;
  status: ReturnStatus;
  reason: string;
  items: string;
  total_refund: number;
  created_at: string;
  updated_at: string;
}

function parseItems(raw: string): ReturnItem[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ReturnItem[]) : [];
  } catch {
    return [];
  }
}

function toJson(row: ReturnRow, userEmail: string): ReturnJson {
  return {
    id: row.id,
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

function emailFor(userId: number): string {
  const db = getDb();
  const row = db.prepare("SELECT email FROM users WHERE id = ?").get(userId) as unknown as
    { email: string } | undefined;
  return row?.email ?? "";
}

export function listReturns(userId?: number, status?: string): ReturnJson[] {
  const db = getDb();
  const conditions: string[] = [];
  const args: Array<string | number> = [];
  if (userId !== undefined) {
    conditions.push("user_id = ?");
    args.push(userId);
  }
  if (status) {
    conditions.push("status = ?");
    args.push(status);
  }
  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const rows = db
    .prepare(`SELECT * FROM returns ${where} ORDER BY id DESC`)
    .all(...args) as unknown as ReturnRow[];
  return rows.map((row) => toJson(row, emailFor(row.user_id)));
}

export interface ReturnRequestInput {
  items: Array<{ productId: number; variantId?: number; quantity: number }>;
  reason: string;
}

function lineKey(productId: number, variantId?: number | null): string {
  return `${productId}:${variantId ?? 0}`;
}

const RETURNABLE = ["completed", "delivered"];

export function requestReturn(
  orderId: number,
  userId: number,
  input: ReturnRequestInput,
): ReturnJson {
  const db = getDb();
  const order = assembleOrder(orderId);
  if (!order || order.userId !== userId) throw new ShopError(404, "Order not found");
  if (!RETURNABLE.includes(order.status)) {
    throw new ShopError(400, "Only completed or delivered orders can be returned");
  }
  if (!input.items || input.items.length === 0)
    throw new ShopError(400, "Select at least one item");
  if (!input.reason || input.reason.trim().length < 10) {
    throw new ShopError(400, "Tell us why (at least 10 characters)");
  }

  const existing = db
    .prepare("SELECT items FROM returns WHERE order_id = ? AND status != 'rejected'")
    .all(orderId) as unknown as Array<{
    items: string;
  }>;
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
    const existing = requested.get(key);
    if (existing) {
      existing.quantity += item.quantity;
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
  const id = Number(
    db
      .prepare(
        "INSERT INTO returns (order_id, user_id, status, reason, items, total_refund, created_at, updated_at) VALUES (?, ?, 'requested', ?, ?, ?, ?, ?)",
      )
      .run(orderId, userId, input.reason.trim(), JSON.stringify(lines), totalRefund, now, now)
      .lastInsertRowid,
  );
  notify(
    userId,
    "order_placed",
    `Return #${id} requested`,
    `Order #${orderId} · refund $${totalRefund.toFixed(2)}.`,
    "/returns",
    now,
  );
  const row = db.prepare("SELECT * FROM returns WHERE id = ?").get(id) as unknown as ReturnRow;
  return toJson(row, emailFor(userId));
}

const TRANSITIONS: Record<ReturnStatus, ReturnStatus[]> = {
  requested: ["approved", "rejected"],
  approved: ["refunded"],
  rejected: [],
  refunded: [],
};

export function decideReturn(id: number, status: ReturnStatus): ReturnJson | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM returns WHERE id = ?").get(id) as unknown as
    ReturnRow | undefined;
  if (!row) return null;
  if (!TRANSITIONS[row.status].includes(status)) {
    throw new ShopError(400, `Cannot move return from ${row.status} to ${status}`);
  }
  const now = new Date().toISOString();
  db.exec("BEGIN;");
  try {
    db.prepare("UPDATE returns SET status = ?, updated_at = ? WHERE id = ?").run(status, now, id);
    if (status === "refunded") {
      for (const item of parseItems(row.items)) {
        const variant =
          item.variantId !== undefined && item.variantId !== null
            ? item.variantId
            : defaultVariant(item.productId)?.id;
        if (variant !== undefined) restockVariant(variant, item.quantity, { transaction: false });
      }
      notify(
        row.user_id,
        "order_delivered",
        `Return #${id} refunded`,
        `$${row.total_refund.toFixed(2)} back on your card.`,
        "/returns",
        now,
      );
    } else if (status === "approved") {
      notify(
        row.user_id,
        "order_shipped",
        `Return #${id} approved`,
        "Ship the items back with the label.",
        "/returns",
        now,
      );
    } else {
      notify(
        row.user_id,
        "order_cancelled",
        `Return #${id} rejected`,
        "Contact support for help.",
        "/returns",
        now,
      );
    }
    db.exec("COMMIT;");
  } catch (error) {
    db.exec("ROLLBACK;");
    throw error;
  }
  const updated = db.prepare("SELECT * FROM returns WHERE id = ?").get(id) as unknown as ReturnRow;
  return toJson(updated, emailFor(row.user_id));
}
