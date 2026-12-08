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

export async function salesReport(days = 30): Promise<SalesReport> {
  const db = await getDb();
  const window = Math.max(1, Math.min(365, Number.isFinite(days) ? days : 30));
  const since = new Date(Date.now() - window * 24 * 60 * 60 * 1000).toISOString();

  const [totalsRows, byDay, byCategory, topProducts, byStatus] = await Promise.all([
    db
      .collection("orders")
      .aggregate<{ revenue: number; orders: number; discountGiven: number }>([
        { $match: { status: { $ne: "cancelled" }, created_at: { $gte: since } } },
        {
          $group: {
            _id: null,
            revenue: { $sum: "$total" },
            orders: { $sum: 1 },
            discountGiven: { $sum: "$discount" },
          },
        },
      ])
      .toArray(),
    db
      .collection("orders")
      .aggregate<RevenuePoint>([
        { $match: { status: { $ne: "cancelled" }, created_at: { $gte: since } } },
        {
          $group: {
            _id: { $substrCP: ["$created_at", 0, 10] },
            revenue: { $sum: "$total" },
            orders: { $sum: 1 },
          },
        },
        { $project: { _id: 0, day: "$_id", revenue: 1, orders: 1 } },
        { $sort: { day: 1 } },
      ])
      .toArray(),
    db
      .collection("orders")
      .aggregate<CategoryPoint>([
        { $match: { status: { $ne: "cancelled" }, created_at: { $gte: since } } },
        {
          $lookup: {
            from: "cart_items",
            localField: "_id",
            foreignField: "order_id",
            as: "lines",
          },
        },
        { $unwind: "$lines" },
        {
          $lookup: {
            from: "products",
            localField: "lines.product_id",
            foreignField: "_id",
            as: "product",
          },
        },
        { $unwind: "$product" },
        {
          $group: {
            _id: "$product.category",
            revenue: { $sum: { $multiply: ["$lines.price", "$lines.quantity"] } },
            units: { $sum: "$lines.quantity" },
          },
        },
        { $project: { _id: 0, category: "$_id", revenue: 1, units: 1 } },
        { $sort: { revenue: -1 } },
      ])
      .toArray(),
    db
      .collection("orders")
      .aggregate<TopProduct>([
        { $match: { status: { $ne: "cancelled" }, created_at: { $gte: since } } },
        {
          $lookup: {
            from: "cart_items",
            localField: "_id",
            foreignField: "order_id",
            as: "lines",
          },
        },
        { $unwind: "$lines" },
        {
          $lookup: {
            from: "products",
            localField: "lines.product_id",
            foreignField: "_id",
            as: "product",
          },
        },
        { $unwind: "$product" },
        {
          $group: {
            _id: "$lines.product_id",
            name: { $first: "$product.name" },
            units: { $sum: "$lines.quantity" },
            revenue: { $sum: { $multiply: ["$lines.price", "$lines.quantity"] } },
          },
        },
        { $project: { _id: 0, productId: "$_id", name: 1, units: 1, revenue: 1 } },
        { $sort: { revenue: -1 } },
        { $limit: 5 },
      ])
      .toArray(),
    db
      .collection("orders")
      .aggregate<StatusPoint>([
        { $match: { created_at: { $gte: since } } },
        { $group: { _id: "$status", count: { $sum: 1 } } },
        { $project: { _id: 0, status: "$_id", count: 1 } },
        { $sort: { count: -1 } },
      ])
      .toArray(),
  ]);

  const totals = totalsRows[0] ?? { revenue: 0, orders: 0, discountGiven: 0 };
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
