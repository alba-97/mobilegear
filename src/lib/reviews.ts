import { getDb } from "./db";
import { ShopError } from "./orders";

export interface ReviewJson {
  id: number;
  productId: number;
  userId: number;
  author: string;
  rating: number;
  title: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

interface ReviewRow {
  id: number;
  product_id: number;
  user_id: number;
  author: string;
  rating: number;
  title: string;
  body: string;
  created_at: string;
  updated_at: string;
}

function toJson(row: ReviewRow): ReviewJson {
  return {
    id: row.id,
    productId: row.product_id,
    userId: row.user_id,
    author: row.author,
    rating: row.rating,
    title: row.title,
    body: row.body,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export interface ReviewSummary {
  avg: number;
  count: number;
  breakdown: Record<string, number>;
}

const EMPTY_SUMMARY: ReviewSummary = {
  avg: 0,
  count: 0,
  breakdown: { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 },
};

export function reviewSummary(productId: number): ReviewSummary {
  const db = getDb();
  const rows = db
    .prepare("SELECT rating, COUNT(*) AS count FROM reviews WHERE product_id = ? GROUP BY rating")
    .all(productId) as unknown as Array<{ rating: number; count: number }>;
  if (rows.length === 0) return { ...EMPTY_SUMMARY, breakdown: { ...EMPTY_SUMMARY.breakdown } };
  const breakdown: Record<string, number> = { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 };
  let total = 0;
  let count = 0;
  for (const row of rows) {
    breakdown[String(row.rating)] = row.count;
    total += row.rating * row.count;
    count += row.count;
  }
  return { avg: Math.round((total / count) * 10) / 10, count, breakdown };
}

export function listReviews(productId: number): { reviews: ReviewJson[]; summary: ReviewSummary } {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT r.*, u.first_name || ' ' || substr(u.last_name, 1, 1) || '.' AS author
       FROM reviews r JOIN users u ON u.id = r.user_id
       WHERE r.product_id = ? ORDER BY r.id DESC`,
    )
    .all(productId) as unknown as ReviewRow[];
  return { reviews: rows.map(toJson), summary: reviewSummary(productId) };
}

export interface ReviewInput {
  rating: number;
  title: string;
  body: string;
}

export function createReview(productId: number, userId: number, input: ReviewInput): ReviewJson {
  const db = getDb();
  const product = db.prepare("SELECT id FROM products WHERE id = ?").get(productId);
  if (!product) throw new ShopError(404, `Product with id ${productId} not found`);
  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) {
    throw new ShopError(400, "Rating must be an integer between 1 and 5");
  }
  if (!input.title || input.title.trim().length < 3) {
    throw new ShopError(400, "Title must be at least 3 characters");
  }
  if (!input.body || input.body.trim().length < 4) {
    throw new ShopError(400, "Review must be at least 4 characters");
  }
  const existing = db
    .prepare("SELECT id FROM reviews WHERE product_id = ? AND user_id = ?")
    .get(productId, userId);
  if (existing) throw new ShopError(409, "You already reviewed this product");
  const now = new Date().toISOString();
  const id = Number(
    db
      .prepare(
        "INSERT INTO reviews (product_id, user_id, rating, title, body, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      )
      .run(productId, userId, input.rating, input.title.trim(), input.body.trim(), now, now)
      .lastInsertRowid,
  );
  const created = db
    .prepare(
      `SELECT r.*, u.first_name || ' ' || substr(u.last_name, 1, 1) || '.' AS author
       FROM reviews r JOIN users u ON u.id = r.user_id WHERE r.id = ?`,
    )
    .get(id) as unknown as ReviewRow;
  return toJson(created);
}

export function deleteReview(reviewId: number, userId: number, isAdmin: boolean): boolean {
  const db = getDb();
  const row = db.prepare("SELECT * FROM reviews WHERE id = ?").get(reviewId) as unknown as
    { user_id: number } | undefined;
  if (!row) return false;
  if (!isAdmin && row.user_id !== userId) return false;
  const result = isAdmin
    ? db.prepare("DELETE FROM reviews WHERE id = ?").run(reviewId)
    : db.prepare("DELETE FROM reviews WHERE id = ? AND user_id = ?").run(reviewId, userId);
  return Number(result.changes) > 0;
}
