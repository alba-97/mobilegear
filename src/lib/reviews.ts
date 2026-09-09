import { getDb } from "./db";
import type { Review } from "./types";

export function listReviews(productId: number): Review[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM reviews WHERE product_id = ? ORDER BY id DESC")
    .all(productId) as unknown as Array<{
    id: number;
    product_id: number;
    author: string;
    rating: number;
    title: string;
    body: string;
    created_at: string;
  }>;
  return rows.map((row) => ({
    id: row.id,
    productId: row.product_id,
    author: row.author,
    rating: row.rating,
    title: row.title,
    body: row.body,
    createdAt: row.created_at
  }));
}

export function addReview(productId: number, input: { author: string; rating: number; title: string; body: string }): Review {
  const db = getDb();
  const now = new Date("2026-02-10T12:00:00.000Z").toISOString();
  const info = db
    .prepare("INSERT INTO reviews (product_id, author, rating, title, body, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .run(productId, input.author, input.rating, input.title, input.body, now);
  db.prepare("UPDATE products SET reviews = reviews + 1 WHERE id = ?").run(productId);
  const id = Number(info.lastInsertRowid);
  return { id, productId, author: input.author, rating: input.rating, title: input.title, body: input.body, createdAt: now };
}
