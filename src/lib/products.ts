import type { ClientSession, Filter } from "mongodb";
import { getDb } from "./db";
import { nextId } from "./ids";
import { searchRegex } from "./search";
import { withTransaction } from "./tx";
import {
  createVariant,
  defaultVariant,
  listVariants,
  recomputeProductStock,
  updateVariant,
  VariantError,
  variantJson,
  type VariantDoc,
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

export interface ProductDoc {
  _id: number;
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

const SORT_COLUMN: Record<string, string> = {
  id: "_id",
  name: "name",
  price: "price",
  category: "category",
  stock: "stock",
  createdAt: "created_at",
};

export function productJson(row: ProductDoc, allVariants: VariantJson[]): ProductJson {
  const active = allVariants.filter((variant) => variant.active);
  const fallback = active[0] ?? allVariants[0] ?? null;
  return {
    id: row._id,
    name: row.name,
    description: row.description,
    price: fallback ? fallback.price : row.price,
    category: row.category,
    stock: row.stock,
    img: row.img,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    variants: active,
    defaultVariantId: active[0]?.id ?? null,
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

async function variantsByProduct(
  productIds: number[],
  session?: ClientSession,
): Promise<Map<number, VariantJson[]>> {
  const grouped = new Map<number, VariantJson[]>();
  if (productIds.length === 0) return grouped;
  const db = await getDb();
  const rows = await db
    .collection<VariantDoc>("product_variants")
    .find({ product_id: { $in: productIds } }, { session })
    .sort({ _id: 1 })
    .toArray();
  for (const row of rows) {
    const variant = variantJson(row);
    const list = grouped.get(variant.productId) ?? [];
    list.push(variant);
    grouped.set(variant.productId, list);
  }
  return grouped;
}

function sortSpec(query: ProductQuery): Record<string, 1 | -1> {
  if (
    query.sortBy &&
    (VALID_SORT_FIELDS as readonly string[]).includes(query.sortBy) &&
    (query.sortOrder === "asc" || query.sortOrder === "desc")
  ) {
    return { [SORT_COLUMN[query.sortBy]]: query.sortOrder === "asc" ? 1 : -1 };
  }
  return { created_at: -1 };
}

function buildFilter(query: ProductQuery): Filter<ProductDoc> {
  const filter: Filter<ProductDoc> = {};
  if (query.category) filter.category = query.category;
  if (query.searchTerm) {
    const regex = searchRegex(query.searchTerm);
    if (regex) filter.name = regex;
  }
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    const price: Record<string, number> = {};
    if (query.minPrice !== undefined) price.$gte = query.minPrice;
    if (query.maxPrice !== undefined) price.$lte = query.maxPrice;
    filter.price = price as Filter<ProductDoc>["price"];
  }
  if (query.outOfStock === "yes") filter.stock = 0;
  else if (query.outOfStock === "no") filter.stock = { $gt: 0 };
  return filter;
}

export async function listProducts(query: ProductQuery): Promise<{
  products: ProductJson[];
  pagination: { count: number; limit: number; page: number };
}> {
  const db = await getDb();
  const pageNum = Math.max(1, query.page ?? 1);
  const limitNum = Math.max(1, Math.min(50, query.limit ?? 10));
  const offset = (pageNum - 1) * limitNum;
  const filter = buildFilter(query);
  const sort = sortSpec(query);

  let count: number;
  let rows: ProductDoc[];

  if (query.minRating !== undefined) {
    const facet = await db
      .collection<ProductDoc>("products")
      .aggregate<{ rows: ProductDoc[]; count: Array<{ count: number }> }>([
        { $match: filter },
        {
          $lookup: {
            from: "reviews",
            localField: "_id",
            foreignField: "product_id",
            as: "__reviews",
          },
        },
        { $addFields: { __avgRating: { $ifNull: [{ $avg: "$__reviews.rating" }, 0] } } },
        { $match: { __avgRating: { $gte: query.minRating } } },
        { $sort: sort },
        {
          $facet: {
            rows: [{ $skip: offset }, { $limit: limitNum }],
            count: [{ $count: "count" }],
          },
        },
      ])
      .toArray();
    rows = facet[0]?.rows ?? [];
    count = facet[0]?.count[0]?.count ?? 0;
  } else {
    [count, rows] = await Promise.all([
      db.collection<ProductDoc>("products").countDocuments(filter),
      db
        .collection<ProductDoc>("products")
        .find(filter)
        .sort(sort)
        .skip(offset)
        .limit(limitNum)
        .toArray(),
    ]);
  }

  const grouped = await variantsByProduct(rows.map((row) => row._id));
  return {
    products: rows.map((row) => productJson(row, grouped.get(row._id) ?? [])),
    pagination: { count, limit: limitNum, page: pageNum },
  };
}

export async function getProduct(id: number): Promise<ProductJson | null> {
  const db = await getDb();
  const row = await db.collection<ProductDoc>("products").findOne({ _id: id });
  if (!row) return null;
  const variants = await listVariants(id);
  return productJson(row, variants);
}

export async function getProductsByIds(
  ids: number[],
  session?: ClientSession,
): Promise<Map<number, ProductJson>> {
  if (ids.length === 0) return new Map();
  const db = await getDb();
  const [rows, grouped] = await Promise.all([
    db.collection<ProductDoc>("products").find({ _id: { $in: ids } }, { session }).toArray(),
    variantsByProduct(ids, session),
  ]);
  return new Map(rows.map((row) => [row._id, productJson(row, grouped.get(row._id) ?? [])]));
}

export interface ProductInput {
  name: string;
  description: string;
  price: number;
  category: string;
  stock: number;
  img: string;
}

export async function createProduct(input: ProductInput): Promise<ProductJson> {
  const now = new Date().toISOString();
  let productId = 0;
  await withTransaction(async (session) => {
    const db = await getDb();
    productId = await nextId("products", session);
    const doc: ProductDoc = {
      _id: productId,
      name: input.name,
      description: input.description,
      price: input.price,
      category: input.category,
      stock: input.stock,
      img: input.img,
      created_at: now,
      updated_at: now,
    };
    await db.collection<ProductDoc>("products").insertOne(doc, { session });
    await createVariant(
      productId,
      {
        name: "Default",
        sku: `P${productId}-DEFAULT`,
        price: input.price,
        stock: input.stock,
        img: input.img,
      },
      { session },
    );
    await recomputeProductStock(productId, session);
  });
  const created = await getProduct(productId);
  if (!created) throw new Error("Failed to create product");
  return created;
}

export async function updateProduct(
  id: number,
  input: Partial<ProductInput>,
): Promise<ProductJson | null> {
  const existing = await getProduct(id);
  if (!existing) return null;
  const next = { ...existing, ...input };
  const now = new Date().toISOString();
  const fallback = await defaultVariant(id);
  const variantCount = (await listVariants(id)).length;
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

  await withTransaction(async (session) => {
    const db = await getDb();
    await db.collection<ProductDoc>("products").updateOne(
      { _id: id },
      {
        $set: {
          name: next.name,
          description: next.description,
          category: next.category,
          img: next.img,
          updated_at: now,
        },
      },
      { session },
    );
    if (fallback && Object.keys(variantUpdate).length > 0) {
      await updateVariant(id, fallback.id, variantUpdate, { session });
    }
    await recomputeProductStock(id, session);
  });
  return getProduct(id);
}

export async function deleteProduct(
  id: number,
): Promise<"deleted" | "missing" | "conflict"> {
  const db = await getDb();
  const existing = await getProduct(id);
  if (!existing) return "missing";
  const used = await db.collection("cart_items").countDocuments({ product_id: id });
  if (used > 0) return "conflict";
  await withTransaction(async (session) => {
    await db.collection<ProductDoc>("products").deleteOne({ _id: id }, { session });
    await db
      .collection<VariantDoc>("product_variants")
      .deleteMany({ product_id: id }, { session });
    await db.collection("reviews").deleteMany({ product_id: id }, { session });
    await db.collection("wishlist_items").deleteMany({ product_id: id }, { session });
  });
  return "deleted";
}

export interface Suggestion {
  id: number;
  name: string;
  price: number;
  category: string;
  img: string;
}

export async function suggestProducts(term: string, limit = 8): Promise<Suggestion[]> {
  const regex = searchRegex(term);
  const trimmed = term.trim();
  if (!regex || trimmed.length < 2) return [];
  const db = await getDb();
  const rows = await db
    .collection<ProductDoc>("products")
    .find({ name: regex }, { projection: { _id: 1, name: 1, price: 1, category: 1, img: 1 } })
    .sort({ _id: 1 })
    .limit(Math.max(1, Math.min(20, limit)))
    .toArray();
  return rows.map((row) => ({
    id: row._id,
    name: row.name,
    price: row.price,
    category: row.category,
    img: row.img,
  }));
}

export interface InventorySnapshot {
  lowStock: Array<{
    id: number;
    name: string;
    description: string;
    price: number;
    category: string;
    stock: number;
    img: string;
    createdAt: string;
    updatedAt: string;
  }>;
  stats: {
    products: number;
    units: number;
    outOfStock: number;
    inventoryValue: number;
  };
}

export async function inventorySnapshot(threshold: number): Promise<InventorySnapshot> {
  const db = await getDb();
  const products = db.collection<ProductDoc>("products");
  const [rows, grouped, outOfStock] = await Promise.all([
    products
      .find(
        { stock: { $lte: threshold } },
        {
          projection: {
            _id: 1,
            name: 1,
            description: 1,
            price: 1,
            category: 1,
            stock: 1,
            img: 1,
            created_at: 1,
            updated_at: 1,
          },
        },
      )
      .sort({ stock: 1, _id: 1 })
      .toArray(),
    products
      .aggregate<{
        _id: null;
        products: number;
        units: number;
        inventoryValue: number;
      }>([
        {
          $group: {
            _id: null,
            products: { $sum: 1 },
            units: { $sum: "$stock" },
            inventoryValue: { $sum: { $multiply: ["$price", "$stock"] } },
          },
        },
      ])
      .toArray(),
    products.countDocuments({ stock: 0 }),
  ]);
  const stats = grouped[0] ?? { products: 0, units: 0, inventoryValue: 0 };
  return {
    lowStock: rows.map((row) => ({
      id: row._id,
      name: row.name,
      description: row.description,
      price: row.price,
      category: row.category,
      stock: row.stock,
      img: row.img,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    })),
    stats: {
      products: stats.products,
      units: stats.units,
      outOfStock,
      inventoryValue: Math.round(stats.inventoryValue * 100) / 100,
    },
  };
}
