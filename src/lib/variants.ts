import { getDb } from "./db";

export interface VariantJson {
  id: number;
  productId: number;
  name: string;
  sku: string;
  price: number;
  stock: number;
  img: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

interface VariantRow {
  id: number;
  product_id: number;
  name: string;
  sku: string;
  price: number;
  stock: number;
  img: string;
  active: number;
  created_at: string;
  updated_at: string;
}

export interface VariantInput {
  name: string;
  sku: string;
  price: number;
  stock: number;
  img?: string;
  active?: boolean;
}

export interface VariantUpdateInput {
  name?: string;
  sku?: string;
  price?: number;
  stock?: number;
  img?: string;
  active?: boolean;
}

export const MAX_VARIANT_STOCK = 1_000_000;
const SKU_PATTERN = /^[A-Z0-9._-]{1,64}$/;

export class VariantError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function toJson(row: VariantRow): VariantJson {
  return {
    id: row.id,
    productId: row.product_id,
    name: row.name,
    sku: row.sku,
    price: row.price,
    stock: row.stock,
    img: row.img,
    active: row.active === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listVariants(
  productId: number,
  options: { activeOnly?: boolean } = {},
): VariantJson[] {
  const db = getDb();
  const sql = options.activeOnly
    ? "SELECT * FROM product_variants WHERE product_id = ? AND active = 1 ORDER BY id ASC"
    : "SELECT * FROM product_variants WHERE product_id = ? ORDER BY id ASC";
  const rows = db.prepare(sql).all(productId) as unknown as VariantRow[];
  return rows.map(toJson);
}

export function getVariant(id: number): VariantJson | null {
  const row = getDb().prepare("SELECT * FROM product_variants WHERE id = ?").get(id) as unknown as
    VariantRow | undefined;
  return row ? toJson(row) : null;
}

/** Lowest-id active variant, else the lowest-id variant of any state. */
export function defaultVariant(productId: number): VariantJson | null {
  const db = getDb();
  const row = (db
    .prepare(
      "SELECT * FROM product_variants WHERE product_id = ? AND active = 1 ORDER BY id ASC LIMIT 1",
    )
    .get(productId) ??
    db
      .prepare("SELECT * FROM product_variants WHERE product_id = ? ORDER BY id ASC LIMIT 1")
      .get(productId)) as unknown as VariantRow | undefined;
  return row ? toJson(row) : null;
}

/**
 * Single source of truth for the denormalised product columns:
 * stock is the sum of every variant (active or not) and price mirrors the
 * default variant. Nothing else should write products.stock/price directly.
 */
export function recomputeProductStock(productId: number): void {
  const db = getDb();
  const product = db
    .prepare("SELECT id, price FROM products WHERE id = ?")
    .get(productId) as unknown as { id: number; price: number } | undefined;
  if (!product) return;
  const total = db
    .prepare("SELECT COALESCE(SUM(stock), 0) AS stock FROM product_variants WHERE product_id = ?")
    .get(productId) as unknown as { stock: number };
  const fallback = defaultVariant(productId);
  const price = fallback ? fallback.price : product.price;
  db.prepare("UPDATE products SET stock = ?, price = ?, updated_at = ? WHERE id = ?").run(
    total.stock,
    price,
    new Date().toISOString(),
    productId,
  );
}

function fail(message: string, status = 400): never {
  throw new VariantError(status, message);
}

function validateName(value: unknown): string {
  if (typeof value !== "string") fail("Variant name is required");
  const name = value.trim();
  if (name.length < 1 || name.length > 60) {
    fail("Variant name must be between 1 and 60 characters");
  }
  return name;
}

function validateSku(value: unknown): string {
  if (typeof value !== "string") fail("Variant SKU is required");
  const sku = value.trim().toUpperCase();
  if (!SKU_PATTERN.test(sku)) fail("Variant SKU is invalid");
  return sku;
}

function validatePrice(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    fail("Variant price must be a non-negative number");
  }
  return Math.round(value * 100) / 100;
}

function validateStock(value: unknown): number {
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 0 ||
    value > MAX_VARIANT_STOCK
  ) {
    fail(`Variant stock must be an integer between 0 and ${MAX_VARIANT_STOCK}`);
  }
  return value;
}

function validateImg(value: unknown): string {
  if (value === undefined) return "";
  if (typeof value !== "string") fail("Variant image must be a string");
  return value;
}

function validateActive(value: unknown): boolean {
  if (typeof value !== "boolean") fail("Variant active must be a boolean");
  return value;
}

function normaliseCreate(input: VariantInput): Required<VariantInput> {
  return {
    name: validateName(input?.name),
    sku: validateSku(input?.sku),
    price: validatePrice(input?.price),
    stock: validateStock(input?.stock),
    img: validateImg(input?.img),
    active: input?.active === undefined ? true : validateActive(input.active),
  };
}

function normaliseUpdate(input: VariantUpdateInput): VariantUpdateInput {
  const update: VariantUpdateInput = {};
  if (input?.name !== undefined) update.name = validateName(input.name);
  if (input?.sku !== undefined) update.sku = validateSku(input.sku);
  if (input?.price !== undefined) update.price = validatePrice(input.price);
  if (input?.stock !== undefined) update.stock = validateStock(input.stock);
  if (input?.img !== undefined) update.img = validateImg(input.img);
  if (input?.active !== undefined) update.active = validateActive(input.active);
  return update;
}

function assertProduct(productId: number): void {
  const product = getDb()
    .prepare("SELECT id FROM products WHERE id = ?")
    .get(productId) as unknown as { id: number } | undefined;
  if (!product) fail("Product not found", 404);
}

function assertUniqueSku(productId: number, sku: string, excludeId?: number): void {
  const row = getDb()
    .prepare("SELECT id FROM product_variants WHERE product_id = ? AND sku = ?")
    .get(productId, sku) as unknown as { id: number } | undefined;
  if (row && row.id !== excludeId) fail("A variant with this SKU already exists", 409);
}

function activeCount(productId: number): number {
  const row = getDb()
    .prepare("SELECT COUNT(*) AS count FROM product_variants WHERE product_id = ? AND active = 1")
    .get(productId) as unknown as { count: number };
  return row.count;
}

export function createVariant(
  productId: number,
  input: VariantInput,
  options: { transaction?: boolean } = {},
): VariantJson {
  const db = getDb();
  const manage = options.transaction !== false;
  assertProduct(productId);
  const fields = normaliseCreate(input);
  assertUniqueSku(productId, fields.sku);
  const now = new Date().toISOString();
  let createdId = 0;
  if (manage) db.exec("BEGIN;");
  try {
    const result = db
      .prepare(
        "INSERT INTO product_variants (product_id, name, sku, price, stock, img, active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      )
      .run(
        productId,
        fields.name,
        fields.sku,
        fields.price,
        fields.stock,
        fields.img,
        fields.active ? 1 : 0,
        now,
        now,
      );
    createdId = Number(result.lastInsertRowid);
    recomputeProductStock(productId);
    if (manage) db.exec("COMMIT;");
  } catch (error) {
    if (manage) db.exec("ROLLBACK;");
    throw error;
  }
  const created = getVariant(createdId);
  if (!created) throw new VariantError(500, "Failed to create variant");
  return created;
}

export function updateVariant(
  productId: number,
  variantId: number,
  input: VariantUpdateInput,
  options: { transaction?: boolean } = {},
): VariantJson {
  const db = getDb();
  const manage = options.transaction !== false;
  assertProduct(productId);
  const current = getVariant(variantId);
  if (!current || current.productId !== productId) fail("Variant not found", 404);
  const update = normaliseUpdate(input);
  if (update.sku !== undefined && update.sku !== current.sku) {
    assertUniqueSku(productId, update.sku, variantId);
  }
  if (update.active === false && current.active && activeCount(productId) === 1) {
    fail("Cannot deactivate the last active variant", 409);
  }
  const columns: string[] = [];
  const values: Array<string | number> = [];
  const set = (column: string, value: string | number) => {
    columns.push(`${column} = ?`);
    values.push(value);
  };
  if (update.name !== undefined) set("name", update.name);
  if (update.sku !== undefined) set("sku", update.sku);
  if (update.price !== undefined) set("price", update.price);
  if (update.stock !== undefined) set("stock", update.stock);
  if (update.img !== undefined) set("img", update.img);
  if (update.active !== undefined) set("active", update.active ? 1 : 0);
  set("updated_at", new Date().toISOString());
  if (manage) db.exec("BEGIN;");
  try {
    db.prepare(`UPDATE product_variants SET ${columns.join(", ")} WHERE id = ?`).run(
      ...values,
      variantId,
    );
    recomputeProductStock(productId);
    if (manage) db.exec("COMMIT;");
  } catch (error) {
    if (manage) db.exec("ROLLBACK;");
    throw error;
  }
  const updated = getVariant(variantId);
  if (!updated) throw new VariantError(500, "Failed to update variant");
  return updated;
}

/** Soft delete: the only supported way to retire a variant. */
export function deactivateVariant(productId: number, variantId: number): VariantJson {
  const db = getDb();
  assertProduct(productId);
  const current = getVariant(variantId);
  if (!current || current.productId !== productId) fail("Variant not found", 404);
  if (current.active && activeCount(productId) === 1) {
    fail("Cannot deactivate the last active variant", 409);
  }
  db.exec("BEGIN;");
  try {
    db.prepare("UPDATE product_variants SET active = 0, updated_at = ? WHERE id = ?").run(
      new Date().toISOString(),
      variantId,
    );
    recomputeProductStock(productId);
    db.exec("COMMIT;");
  } catch (error) {
    db.exec("ROLLBACK;");
    throw error;
  }
  const updated = getVariant(variantId);
  if (!updated) throw new VariantError(500, "Failed to deactivate variant");
  return updated;
}

/** Add stock to one variant and recompute the product aggregate. */
export function restockVariant(
  variantId: number,
  quantity: number,
  options: { transaction?: boolean } = {},
): VariantJson | null {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    fail("Quantity must be a positive integer");
  }
  const db = getDb();
  const manage = options.transaction !== false;
  const current = getVariant(variantId);
  if (!current) return null;
  if (current.stock + quantity > MAX_VARIANT_STOCK) {
    fail(`Variant stock cannot exceed ${MAX_VARIANT_STOCK}`);
  }
  if (manage) db.exec("BEGIN;");
  try {
    db.prepare("UPDATE product_variants SET stock = stock + ?, updated_at = ? WHERE id = ?").run(
      quantity,
      new Date().toISOString(),
      variantId,
    );
    recomputeProductStock(current.productId);
    if (manage) db.exec("COMMIT;");
  } catch (error) {
    if (manage) db.exec("ROLLBACK;");
    throw error;
  }
  return getVariant(variantId);
}
