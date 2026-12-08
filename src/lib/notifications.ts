import { getDb } from "./db";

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

interface NotificationRow {
  id: number;
  kind: NotificationKind;
  title: string;
  body: string;
  link: string;
  read_at: string | null;
  created_at: string;
}

function toJson(row: NotificationRow): NotificationJson {
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    body: row.body,
    link: row.link,
    readAt: row.read_at,
    createdAt: row.created_at,
  };
}

export function notify(
  userId: number,
  kind: NotificationKind,
  title: string,
  body = "",
  link = "",
  at?: string,
): NotificationJson {
  const db = getDb();
  const now = at ?? new Date().toISOString();
  const id = Number(
    db
      .prepare(
        "INSERT INTO notifications (user_id, kind, title, body, link, read_at, created_at) VALUES (?, ?, ?, ?, ?, NULL, ?)",
      )
      .run(userId, kind, title, body, link, now).lastInsertRowid,
  );
  const row = db
    .prepare("SELECT * FROM notifications WHERE id = ?")
    .get(id) as unknown as NotificationRow;
  return toJson(row);
}

export function notifyOrderCancelled(
  userId: number | null | undefined,
  orderId: number,
  body: string,
  at?: string,
): NotificationJson | null {
  if (typeof userId !== "number" || !Number.isInteger(userId) || userId <= 0) return null;
  return notify(
    userId,
    "order_cancelled",
    `Order #${orderId} cancelled`,
    body,
    `/orders/${orderId}`,
    at,
  );
}

export function notifyAdmins(
  kind: NotificationKind,
  title: string,
  body = "",
  link = "",
  at?: string,
): void {
  const db = getDb();
  const admins = db.prepare("SELECT id FROM users WHERE role = 'admin'").all() as unknown as Array<{
    id: number;
  }>;
  for (const admin of admins) {
    notify(admin.id, kind, title, body, link, at);
  }
}

export function listNotifications(
  userId: number,
  unreadOnly = false,
): { notifications: NotificationJson[]; unread: number } {
  const db = getDb();
  const where = unreadOnly ? "WHERE user_id = ? AND read_at IS NULL" : "WHERE user_id = ?";
  const rows = db
    .prepare(`SELECT * FROM notifications ${where} ORDER BY id DESC LIMIT 100`)
    .all(userId) as unknown as NotificationRow[];
  const unreadRow = db
    .prepare("SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND read_at IS NULL")
    .get(userId) as unknown as { count: number };
  return { notifications: rows.map(toJson), unread: unreadRow.count };
}

export function markNotificationRead(userId: number, id: number): boolean {
  const result = getDb()
    .prepare("UPDATE notifications SET read_at = ? WHERE id = ? AND user_id = ?")
    .run(new Date().toISOString(), id, userId);
  return Number(result.changes) > 0;
}

export function markAllNotificationsRead(userId: number): number {
  const result = getDb()
    .prepare("UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL")
    .run(new Date().toISOString(), userId);
  return Number(result.changes);
}
