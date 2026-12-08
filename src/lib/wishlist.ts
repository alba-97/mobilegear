import { getDb, isDuplicateKey } from "./db";
import { nextId } from "./ids";
import { getProductsByIds, type ProductJson } from "./products";

export interface WishlistItem {
  id: number;
  productId: number;
  createdAt: string;
  product: ProductJson | null;
}

interface WishlistDoc {
  _id: number;
  user_id: number;
  product_id: number;
  created_at: string;
}

export async function listWishlist(userId: number): Promise<WishlistItem[]> {
  const db = await getDb();
  const rows = await db
    .collection<WishlistDoc>("wishlist_items")
    .find({ user_id: userId })
    .sort({ _id: -1 })
    .toArray();
  const products = await getProductsByIds(rows.map((row) => row.product_id));
  return rows.map((row) => ({
    id: row._id,
    productId: row.product_id,
    createdAt: row.created_at,
    product: products.get(row.product_id) ?? null,
  }));
}

export async function wishlistIds(userId: number): Promise<number[]> {
  const db = await getDb();
  const rows = await db
    .collection<WishlistDoc>("wishlist_items")
    .find({ user_id: userId }, { projection: { product_id: 1 } })
    .toArray();
  return rows.map((row) => row.product_id);
}

export async function addWishlistItem(userId: number, productId: number): Promise<boolean> {
  const db = await getDb();
  const product = await db
    .collection<{ _id: number }>("products")
    .findOne({ _id: productId }, { projection: { _id: 1 } });
  if (!product) return false;
  const _id = await nextId("wishlist_items");
  try {
    await db.collection<WishlistDoc>("wishlist_items").insertOne({
      _id,
      user_id: userId,
      product_id: productId,
      created_at: new Date().toISOString(),
    });
  } catch (error) {
    // A duplicate wishlist row is a silent no-op (matches INSERT OR IGNORE).
    if (!isDuplicateKey(error)) throw error;
  }
  return true;
}

export async function removeWishlistItem(userId: number, productId: number): Promise<boolean> {
  const db = await getDb();
  const result = await db
    .collection<WishlistDoc>("wishlist_items")
    .deleteOne({ user_id: userId, product_id: productId });
  return result.deletedCount > 0;
}
