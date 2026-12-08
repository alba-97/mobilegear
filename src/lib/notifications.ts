import type { ClientSession } from "mongodb";
import { getDb } from "./db";
import { nextId } from "./ids";

export type NotificationKind =
  | "order_placed"
  | "order_shipped"
  | "order_delivered"
  | "order_cancelled"
  | "stock_low"
  | "coupon_new";

export interface NotificationJson {
  id: number;
  kind: NotificationKind;
  title: string;
  body: string;
  link: string;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationDoc {
  _id: number;
  user_id: number;
  kind: NotificationKind;
  title: string;
  body: string;
  link: string;
  read_at: string | null;
  created_at: string;
}

function toJson(row: NotificationDoc): NotificationJson {
  return {
    id: row._id,
    kind: row.kind,
    title: row.title,
    body: row.body,
    link: row.link,
    readAt: row.read_at ?? null,
    createdAt: row.created_at,
  };
}

export async function notify(
  userId: number,
  kind: NotificationKind,
  title: string,
  body = "",
  link = "",
  at?: string,
  session?: ClientSession,
): Promise<NotificationJson> {
  const db = await getDb();
  const now = at ?? new Date().toISOString();
  const _id = await nextId("notifications", session);
  const doc: NotificationDoc = {
    _id,
    user_id: userId,
    kind,
    title,
    body,
    link,
    read_at: null,
    created_at: now,
  };
  await db.collection<NotificationDoc>("notifications").insertOne(doc, { session });
  return toJson(doc);
}

export async function notifyOrderCancelled(
  userId: number | null | undefined,
  orderId: number,
  body: string,
  at?: string,
  session?: ClientSession,
): Promise<NotificationJson | null> {
  if (typeof userId !== "number" || !Number.isInteger(userId) || userId <= 0) return null;
  return notify(
    userId,
    "order_cancelled",
    `Order #${orderId} cancelled`,
    body,
    `/orders/${orderId}`,
    at,
    session,
  );
}

export async function notifyAdmins(
  kind: NotificationKind,
  title: string,
  body = "",
  link = "",
  at?: string,
  session?: ClientSession,
): Promise<void> {
  const db = await getDb();
  const admins = await db
    .collection<{ _id: number }>("users")
    .find({ role: "admin" }, { session, projection: { _id: 1 } })
    .toArray();
  for (const admin of admins) {
    await notify(admin._id, kind, title, body, link, at, session);
  }
}

export async function listNotifications(
  userId: number,
  unreadOnly = false,
): Promise<{ notifications: NotificationJson[]; unread: number }> {
  const db = await getDb();
  const notifications = db.collection<NotificationDoc>("notifications");
  const filter: Record<string, unknown> = { user_id: userId };
  if (unreadOnly) filter.read_at = null;
  const [rows, unread] = await Promise.all([
    notifications.find(filter).sort({ _id: -1 }).limit(100).toArray(),
    notifications.countDocuments({ user_id: userId, read_at: null }),
  ]);
  return { notifications: rows.map(toJson), unread };
}

export async function markNotificationRead(userId: number, id: number): Promise<boolean> {
  const db = await getDb();
  const result = await db
    .collection<NotificationDoc>("notifications")
    .updateOne({ _id: id, user_id: userId }, { $set: { read_at: new Date().toISOString() } });
  return result.matchedCount > 0;
}

export async function markAllNotificationsRead(userId: number): Promise<number> {
  const db = await getDb();
  const result = await db
    .collection<NotificationDoc>("notifications")
    .updateMany(
      { user_id: userId, read_at: null },
      { $set: { read_at: new Date().toISOString() } },
    );
  return result.modifiedCount;
}
