import { getDb } from "./db";

export interface RevenuePoint {
  day: string;
  revenue: number;
  orders: number;
}

export interface CategoryPoint {
  category: string;
  revenue: number;
  units: number;
}

export interface TopProduct {
  productId: number;
  name: string;
  units: number;
  revenue: number;
}

export interface StatusPoint {
  status: string;
  count: number;
}

export interface SalesReport {
  revenue: number;
  orders: number;
  avgTicket: number;
  discountGiven: number;
  byDay: RevenuePoint[];
  byCategory: CategoryPoint[];
  topProducts: TopProduct[];
  byStatus: StatusPoint[];
}

export function salesReport(days = 30): SalesReport {
  const db = getDb();
  const since = new Date(
    Date.now() - Math.max(1, Math.min(365, days)) * 24 * 60 * 60 * 1000,
  ).toISOString();

  const totals = db
    .prepare(
      "SELECT COALESCE(SUM(total), 0) AS revenue, COUNT(*) AS orders, COALESCE(SUM(discount), 0) AS discountGiven FROM orders WHERE status != 'cancelled' AND created_at >= ?",
    )
    .get(since) as unknown as { revenue: number; orders: number; discountGiven: number };

  const byDay = db
    .prepare(
      `SELECT substr(created_at, 1, 10) AS day, COALESCE(SUM(total), 0) AS revenue, COUNT(*) AS orders
       FROM orders WHERE status != 'cancelled' AND created_at >= ?
       GROUP BY day ORDER BY day ASC`,
    )
    .all(since) as unknown as RevenuePoint[];

  const byCategory = db
    .prepare(
      `SELECT p.category AS category, COALESCE(SUM(ci.price * ci.quantity), 0) AS revenue,
              COALESCE(SUM(ci.quantity), 0) AS units
       FROM cart_items ci
       JOIN orders o ON o.id = ci.order_id
       JOIN products p ON p.id = ci.product_id
       WHERE o.status != 'cancelled' AND o.created_at >= ?
       GROUP BY p.category ORDER BY revenue DESC`,
    )
    .all(since) as unknown as CategoryPoint[];

  const topProducts = db
    .prepare(
      `SELECT ci.product_id AS productId, p.name AS name,
              COALESCE(SUM(ci.quantity), 0) AS units,
              COALESCE(SUM(ci.price * ci.quantity), 0) AS revenue
       FROM cart_items ci
       JOIN orders o ON o.id = ci.order_id
       JOIN products p ON p.id = ci.product_id
       WHERE o.status != 'cancelled' AND o.created_at >= ?
       GROUP BY ci.product_id ORDER BY revenue DESC LIMIT 5`,
    )
    .all(since) as unknown as TopProduct[];

  const byStatus = db
    .prepare(
      "SELECT status, COUNT(*) AS count FROM orders WHERE created_at >= ? GROUP BY status ORDER BY count DESC",
    )
    .all(since) as unknown as StatusPoint[];

  return {
    revenue: Math.round(totals.revenue * 100) / 100,
    orders: totals.orders,
    avgTicket: totals.orders > 0 ? Math.round((totals.revenue / totals.orders) * 100) / 100 : 0,
    discountGiven: Math.round(totals.discountGiven * 100) / 100,
    byDay,
    byCategory,
    topProducts,
    byStatus,
  };
}
