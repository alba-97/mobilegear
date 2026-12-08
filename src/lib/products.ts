import { getDb } from "./db";
import {
  createVariant,
  defaultVariant,
  listVariants,
  recomputeProductStock,
  updateVariant,
  VariantError,
  type VariantJson,
} from "./variants";

export interface ProductJson {
  id: number;
  name: string;
  description: string;
  price: number;
  category: string;
  stock: number;
  img: string;
  createdAt: string;
  updatedAt: string;
  variants: VariantJson[];
  defaultVariantId: number | null;
  variantCount: number;
}

interface ProductRow {
  id: number;
  name: string;
  description: string;
  price: number;
  category: string;
  stock: number;
  img: string;
  created_at: string;
  updated_at: string;
}

const VALID_SORT_FIELDS = ["id", "name", "price", "category", "stock", "createdAt"] as const;

function toJson(row: ProductRow): ProductJson {
  const allVariants = listVariants(row.id);
  const variants = allVariants.filter((variant) => variant.active);
  const fallback = variants[0] ?? allVariants[0] ?? null;
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    price: fallback ? fallback.price : row.price,
    category: row.category,
    stock: row.stock,
    img: row.img,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    variants,
    defaultVariantId: variants[0]?.id ?? null,
    variantCount: allVariants.length,
  };
}

export interface ProductQuery {
  category?: string;
  searchTerm?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  outOfStock?: string;
  sortBy?: string;
  sortOrder?: string;
  page?: number;
  limit?: number;
}

export function parseProductQuery(params: URLSearchParams): ProductQuery {
  const num = (key: string): number | undefined => {
    const raw = params.get(key);
    if (!raw) return undefined;
    const n = Number(raw);
    return Number.isFinite(n) ? n : undefined;
  };
  const page = num("page");
  const limit = num("limit");
  const minRating = num("minRating");
  return {
    category: params.get("category") ?? undefined,
    searchTerm: params.get("searchTerm") ?? undefined,
    minPrice: num("minPrice"),
    maxPrice: num("maxPrice"),
    minRating: minRating === undefined ? undefined : Math.max(1, Math.min(5, minRating)),
    outOfStock: params.get("outOfStock") ?? undefined,
    sortBy: params.get("sortBy") ?? undefined,
    sortOrder: params.get("sortOrder") ?? undefined,
    page: page === undefined ? 1 : page,
    limit: limit === undefined ? 10 : limit,
  };
}

const SORT_COLUMN: Record<string, string> = {
  id: "id",
  name: "name",
  price: "price",
  category: "category",
  stock: "stock",
  createdAt: "created_at",
};

export function listProducts(query: ProductQuery): {
  products: ProductJson[];
  pagination: { count: number; limit: number; page: number };
} {
  const db = getDb();
  const conditions: string[] = [];
  const args: Array<string | number> = [];

  if (query.category) {
    conditions.push("category = ?");
    args.push(query.category);
  }
  if (query.searchTerm) {
    conditions.push("name LIKE ?");
    args.push(`%${query.searchTerm}%`);
  }
  if (query.minPrice !== undefined) {
    conditions.push("price >= ?");
    args.push(query.minPrice);
  }
  if (query.maxPrice !== undefined) {
    conditions.push("price <= ?");
    args.push(query.maxPrice);
  }
  if (query.minRating !== undefined) {
    conditions.push(
      "(SELECT COALESCE(AVG(rating), 0) FROM reviews WHERE reviews.product_id = products.id) >= ?",
    );
    args.push(query.minRating);
  }
  if (query.outOfStock === "yes") conditions.push("stock = 0");
  if (query.outOfStock === "no") conditions.push("stock > 0");

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  let order = "created_at DESC";
  if (
    query.sortBy &&
    (VALID_SORT_FIELDS as readonly string[]).includes(query.sortBy) &&
    (query.sortOrder === "asc" || query.sortOrder === "desc")
  ) {
    order = `${SORT_COLUMN[query.sortBy]} ${query.sortOrder.toUpperCase()}`;
  }

  const pageNum = Math.max(1, query.page ?? 1);
  const limitNum = Math.max(1, Math.min(50, query.limit ?? 10));
  const offset = (pageNum - 1) * limitNum;

  const countRow = db
    .prepare(`SELECT COUNT(*) AS count FROM products ${where}`)
    .get(...args) as unknown as { count: number };
  const rows = db
    .prepare(`SELECT * FROM products ${where} ORDER BY ${order} LIMIT ? OFFSET ?`)
    .all(...args, limitNum, offset) as unknown as ProductRow[];

  return {
    products: rows.map(toJson),
    pagination: { count: countRow.count, limit: limitNum, page: pageNum },
  };
}

export function getProduct(id: number): ProductJson | null {
  const row = getDb().prepare("SELECT * FROM products WHERE id = ?").get(id) as unknown as
    ProductRow | undefined;
  return row ? toJson(row) : null;
}

export interface ProductInput {
  name: string;
  description: string;
  price: number;
  category: string;
  stock: number;
  img: string;
}

export function createProduct(input: ProductInput): ProductJson {
  const db = getDb();
  const now = new Date().toISOString();
  let productId = 0;
  db.exec("BEGIN;");
  try {
    const result = db
      .prepare(
        "INSERT INTO products (name, description, price, category, stock, img, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      )
      .run(
        input.name,
        input.description,
        input.price,
        input.category,
        input.stock,
        input.img,
        now,
        now,
      );
    productId = Number(result.lastInsertRowid);
    createVariant(
      productId,
      {
        name: "Default",
        sku: `P${productId}-DEFAULT`,
        price: input.price,
        stock: input.stock,
        img: input.img,
      },
      { transaction: false },
    );
    db.exec("COMMIT;");
  } catch (error) {
    db.exec("ROLLBACK;");
    throw error;
  }
  const created = getProduct(productId);
  if (!created) throw new Error("Failed to create product");
  return created;
}

export function updateProduct(id: number, input: Partial<ProductInput>): ProductJson | null {
  const db = getDb();
  const existing = getProduct(id);
  if (!existing) return null;
  const next = { ...existing, ...input };
  const now = new Date().toISOString();
  const fallback = defaultVariant(id);
  const variantCount = listVariants(id).length;
  if (variantCount > 1 && (input.price !== undefined || input.stock !== undefined)) {
    throw new VariantError(
      409,
      "Product has multiple variants; update price or stock through the variant endpoints",
    );
  }
  const variantUpdate: { price?: number; stock?: number; img?: string } = {};
  if (input.price !== undefined) variantUpdate.price = input.price;
  if (input.stock !== undefined) variantUpdate.stock = input.stock;
  // For multi-variant products the image is product-level only; never overwrite
  // a per-variant image from the legacy product form.
  if (input.img !== undefined && variantCount <= 1) variantUpdate.img = input.img;
  db.exec("BEGIN;");
  try {
    db.prepare(
      "UPDATE products SET name = ?, description = ?, category = ?, img = ?, updated_at = ? WHERE id = ?",
    ).run(next.name, next.description, next.category, next.img, now, id);
    if (fallback && Object.keys(variantUpdate).length > 0) {
      updateVariant(id, fallback.id, variantUpdate, { transaction: false });
    }
    recomputeProductStock(id);
    db.exec("COMMIT;");
  } catch (error) {
    db.exec("ROLLBACK;");
    throw error;
  }
  return getProduct(id);
}

export function deleteProduct(id: number): "deleted" | "missing" | "conflict" {
  const db = getDb();
  const existing = getProduct(id);
  if (!existing) return "missing";
  const used = db
    .prepare("SELECT COUNT(*) AS count FROM cart_items WHERE product_id = ?")
    .get(id) as unknown as { count: number };
  if (used.count > 0) return "conflict";
  db.prepare("DELETE FROM products WHERE id = ?").run(id);
  return "deleted";
}

export interface Suggestion {
  id: number;
  name: string;
  price: number;
  category: string;
  img: string;
}

export function suggestProducts(term: string, limit = 8): Suggestion[] {
  const trimmed = term.trim();
  if (trimmed.length < 2) return [];
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT id, name, price, category, img FROM products WHERE name LIKE ? ORDER BY id ASC LIMIT ?",
    )
    .all(`%${trimmed}%`, Math.max(1, Math.min(20, limit))) as unknown as Suggestion[];
  return rows;
}
