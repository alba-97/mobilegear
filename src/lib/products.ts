import type { DatabaseSync } from "node:sqlite";
import { getDb } from "./db";
import type { Product } from "./types";

interface ProductRow {
  id: number;
  name: string;
  brand: string;
  description: string;
  price: number;
  category: Product["category"];
  stock: number;
  img: string;
  rating: number;
  reviews: number;
  created_at: string;
}

function toProduct(row: ProductRow): Product {
  return {
    id: row.id,
    name: row.name,
    brand: row.brand,
    description: row.description,
    price: row.price,
    category: row.category,
    stock: row.stock,
    img: row.img,
    rating: row.rating,
    reviews: row.reviews,
    createdAt: row.created_at
  };
}

function asRows(db: DatabaseSync, sql: string, ...params: Array<string | number>): ProductRow[] {
  return db.prepare(sql).all(...params) as unknown as ProductRow[];
}

export function listProducts(): Product[] {
  return asRows(getDb(), "SELECT * FROM products ORDER BY id ASC").map(toProduct);
}

export function getProduct(id: number): Product | null {
  const row = getDb().prepare("SELECT * FROM products WHERE id = ?").get(id) as unknown as ProductRow | undefined;
  return row ? toProduct(row) : null;
}

export interface ProductInput {
  name: string;
  brand: string;
  description: string;
  price: number;
  category: Product["category"];
  stock: number;
  img: string;
}

export function createProduct(input: ProductInput): Product {
  const db = getDb();
  const now = new Date("2026-01-15T12:00:00.000Z").toISOString();
  const result = db
    .prepare(
      "INSERT INTO products (name, brand, description, price, category, stock, img, rating, reviews, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 4.2, 0, ?)"
    )
    .run(input.name, input.brand, input.description, input.price, input.category, input.stock, input.img, now);
  const created = getProduct(Number(result.lastInsertRowid));
  if (!created) throw new Error("Failed to create product");
  return created;
}

export function updateProduct(id: number, input: ProductInput): Product | null {
  getDb()
    .prepare(
      "UPDATE products SET name = ?, brand = ?, description = ?, price = ?, category = ?, stock = ?, img = ? WHERE id = ?"
    )
    .run(input.name, input.brand, input.description, input.price, input.category, input.stock, input.img, id);
  return getProduct(id);
}

export function deleteProduct(id: number): boolean {
  const result = getDb().prepare("DELETE FROM products WHERE id = ?").run(id);
  return Number(result.changes) > 0;
}

export function relatedProducts(product: Product, limit = 4): Product[] {
  return asRows(getDb(), "SELECT * FROM products WHERE category = ? AND id != ? ORDER BY rating DESC LIMIT ?", product.category, product.id, limit).map(toProduct);
}
