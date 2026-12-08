import { getDb } from "./db";
import { getProduct, type ProductJson } from "./products";

export interface WishlistItem {
  id: number;
  productId: number;
  createdAt: string;
  product: ProductJson | null;
}

export function listWishlist(userId: number): WishlistItem[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM wishlist_items WHERE user_id = ? ORDER BY id DESC")
    .all(userId) as unknown as Array<{ id: number; product_id: number; created_at: string }>;
  return rows.map((row) => ({
    id: row.id,
    productId: row.product_id,
    createdAt: row.created_at,
    product: getProduct(row.product_id),
  }));
}

export function wishlistIds(userId: number): number[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT product_id FROM wishlist_items WHERE user_id = ?")
    .all(userId) as unknown as Array<{
    product_id: number;
  }>;
  return rows.map((row) => row.product_id);
}

export function addWishlistItem(userId: number, productId: number): boolean {
  const db = getDb();
  const product = db.prepare("SELECT id FROM products WHERE id = ?").get(productId);
  if (!product) return false;
  db.prepare(
    "INSERT OR IGNORE INTO wishlist_items (user_id, product_id, created_at) VALUES (?, ?, ?)",
  ).run(userId, productId, new Date().toISOString());
  return true;
}

export function removeWishlistItem(userId: number, productId: number): boolean {
  const result = getDb()
    .prepare("DELETE FROM wishlist_items WHERE user_id = ? AND product_id = ?")
    .run(userId, productId);
  return Number(result.changes) > 0;
}
