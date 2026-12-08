import type { ClientSession } from "mongodb";
import { getDb, isDuplicateKey } from "./db";
import { nextId } from "./ids";
import { withTransaction } from "./tx";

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

export interface VariantDoc {
  _id: number;
  product_id: number;
  name: string;
  sku: string;
  price: number;
  stock: number;
  img: string;
  active: boolean;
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

export interface VariantWriteOptions {
  session?: ClientSession;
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

export function variantJson(row: VariantDoc): VariantJson {
  return {
    id: row._id,
    productId: row.product_id,
    name: row.name,
    sku: row.sku,
    price: row.price,
    stock: row.stock,
    img: row.img,
    active: row.active === true,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function getVariantIn(id: number, session?: ClientSession): Promise<VariantJson | null> {
  const db = await getDb();
  const row = await db.collection<VariantDoc>("product_variants").findOne({ _id: id }, { session });
  return row ? variantJson(row) : null;
}

export async function listVariants(
  productId: number,
  options: { activeOnly?: boolean } = {},
): Promise<VariantJson[]> {
  const db = await getDb();
  const filter: Record<string, unknown> = { product_id: productId };
  if (options.activeOnly) filter.active = true;
  const rows = await db
    .collection<VariantDoc>("product_variants")
    .find(filter)
    .sort({ _id: 1 })
    .toArray();
  return rows.map(variantJson);
}

export async function getVariant(id: number): Promise<VariantJson | null> {
  return getVariantIn(id);
}

/** Lowest-id active variant, else the lowest-id variant of any state. */
export async function defaultVariant(
  productId: number,
  session?: ClientSession,
): Promise<VariantJson | null> {
  return defaultVariantIn(productId, session);
}

async function defaultVariantIn(
  productId: number,
  session?: ClientSession,
): Promise<VariantJson | null> {
  const db = await getDb();
  const collection = db.collection<VariantDoc>("product_variants");
  let row = await collection.findOne(
    { product_id: productId, active: true },
    { session, sort: { _id: 1 } },
  );
  if (!row) {
    row = await collection.findOne({ product_id: productId }, { session, sort: { _id: 1 } });
  }
  return row ? variantJson(row) : null;
}

/**
 * Single source of truth for the denormalised product fields: stock is the sum
 * of every variant (active or not) and price mirrors the default variant.
 */
export async function recomputeProductStock(
  productId: number,
  session?: ClientSession,
): Promise<void> {
  const db = await getDb();
  const product = await db
    .collection<{ _id: number; price: number }>("products")
    .findOne({ _id: productId }, { session, projection: { price: 1 } });
  if (!product) return;
  const totals = await db
    .collection<VariantDoc>("product_variants")
    .aggregate<{ _id: null; stock: number }>(
      [{ $match: { product_id: productId } }, { $group: { _id: null, stock: { $sum: "$stock" } } }],
      { session },
    )
    .toArray();
  const total = totals[0]?.stock ?? 0;
  const fallback = await defaultVariantIn(productId, session);
  const price = fallback ? fallback.price : product.price;
  await db
    .collection<{ _id: number; stock: number; price: number; updated_at: string }>("products")
    .updateOne(
      { _id: productId },
      { $set: { stock: total, price, updated_at: new Date().toISOString() } },
      { session },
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

async function assertProduct(productId: number, session?: ClientSession): Promise<void> {
  const db = await getDb();
  const product = await db
    .collection<{ _id: number }>("products")
    .findOne({ _id: productId }, { session, projection: { _id: 1 } });
  if (!product) fail("Product not found", 404);
}

async function assertUniqueSku(
  productId: number,
  sku: string,
  excludeId?: number,
  session?: ClientSession,
): Promise<void> {
  const db = await getDb();
  const row = await db
    .collection<VariantDoc>("product_variants")
    .findOne({ product_id: productId, sku }, { session });
  if (row && row._id !== excludeId) fail("A variant with this SKU already exists", 409);
}

async function activeCount(productId: number, session?: ClientSession): Promise<number> {
  const db = await getDb();
  return db
    .collection<VariantDoc>("product_variants")
    .countDocuments({ product_id: productId, active: true }, { session });
}

async function runInSession<T>(
  session: ClientSession | undefined,
  fn: (session: ClientSession | undefined) => Promise<T>,
): Promise<T> {
  if (session) return fn(session);
  return withTransaction((active) => fn(active));
}

export async function createVariant(
  productId: number,
  input: VariantInput,
  options: VariantWriteOptions = {},
): Promise<VariantJson> {
  return runInSession(options.session, async (session) => {
    const db = await getDb();
    await assertProduct(productId, session);
    const fields = normaliseCreate(input);
    await assertUniqueSku(productId, fields.sku, undefined, session);
    const now = new Date().toISOString();
    const _id = await nextId("product_variants", session);
    const doc: VariantDoc = {
      _id,
      product_id: productId,
      name: fields.name,
      sku: fields.sku,
      price: fields.price,
      stock: fields.stock,
      img: fields.img,
      active: fields.active,
      created_at: now,
      updated_at: now,
    };
    try {
      await db.collection<VariantDoc>("product_variants").insertOne(doc, { session });
    } catch (error) {
      if (isDuplicateKey(error)) fail("A variant with this SKU already exists", 409);
      throw error;
    }
    await recomputeProductStock(productId, session);
    const created = await getVariantIn(_id, session);
    if (!created) throw new VariantError(500, "Failed to create variant");
    return created;
  });
}

export async function updateVariant(
  productId: number,
  variantId: number,
  input: VariantUpdateInput,
  options: VariantWriteOptions = {},
): Promise<VariantJson> {
  return runInSession(options.session, async (session) => {
    const db = await getDb();
    await assertProduct(productId, session);
    const current = await getVariantIn(variantId, session);
    if (!current || current.productId !== productId) fail("Variant not found", 404);
    const update = normaliseUpdate(input);
    if (update.sku !== undefined && update.sku !== current.sku) {
      await assertUniqueSku(productId, update.sku, variantId, session);
    }
    if (update.active === false && current.active && (await activeCount(productId, session)) === 1) {
      fail("Cannot deactivate the last active variant", 409);
    }
    const set: Partial<VariantDoc> = { updated_at: new Date().toISOString() };
    if (update.name !== undefined) set.name = update.name;
    if (update.sku !== undefined) set.sku = update.sku;
    if (update.price !== undefined) set.price = update.price;
    if (update.stock !== undefined) set.stock = update.stock;
    if (update.img !== undefined) set.img = update.img;
    if (update.active !== undefined) set.active = update.active;
    try {
      await db
        .collection<VariantDoc>("product_variants")
        .updateOne({ _id: variantId }, { $set: set }, { session });
    } catch (error) {
      if (isDuplicateKey(error)) fail("A variant with this SKU already exists", 409);
      throw error;
    }
    await recomputeProductStock(productId, session);
    const updated = await getVariantIn(variantId, session);
    if (!updated) throw new VariantError(500, "Failed to update variant");
    return updated;
  });
}

/** Soft delete: the only supported way to retire a variant. */
export async function deactivateVariant(
  productId: number,
  variantId: number,
): Promise<VariantJson> {
  return withTransaction(async (session) => {
    const db = await getDb();
    await assertProduct(productId, session);
    const current = await getVariantIn(variantId, session);
    if (!current || current.productId !== productId) fail("Variant not found", 404);
    if (current.active && (await activeCount(productId, session)) === 1) {
      fail("Cannot deactivate the last active variant", 409);
    }
    await db
      .collection<VariantDoc>("product_variants")
      .updateOne(
        { _id: variantId },
        { $set: { active: false, updated_at: new Date().toISOString() } },
        { session },
      );
    await recomputeProductStock(productId, session);
    const updated = await getVariantIn(variantId, session);
    if (!updated) throw new VariantError(500, "Failed to deactivate variant");
    return updated;
  });
}

/** Add stock to one variant and recompute the product aggregate. */
export async function restockVariant(
  variantId: number,
  quantity: number,
  options: VariantWriteOptions = {},
): Promise<VariantJson | null> {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    fail("Quantity must be a positive integer");
  }
  return runInSession(options.session, async (session) => {
    const db = await getDb();
    const current = await getVariantIn(variantId, session);
    if (!current) return null;
    if (current.stock + quantity > MAX_VARIANT_STOCK) {
      fail(`Variant stock cannot exceed ${MAX_VARIANT_STOCK}`);
    }
    await db
      .collection<VariantDoc>("product_variants")
      .updateOne(
        { _id: variantId },
        { $inc: { stock: quantity }, $set: { updated_at: new Date().toISOString() } },
        { session },
      );
    await recomputeProductStock(current.productId, session);
    return getVariantIn(variantId, session);
  });
}

interface BackfillProduct {
  _id: number;
  price: number;
  stock: number;
  img: string;
  created_at: string;
  updated_at: string;
}

/**
 * Give every product without variants exactly one default variant mirroring its
 * current price/stock/image. Idempotent; run from seed, migration and tests.
 */
export async function ensureDefaultVariants(): Promise<void> {
  const db = await getDb();
  const products = await db
    .collection<BackfillProduct>("products")
    .aggregate<BackfillProduct>([
      {
        $lookup: {
          from: "product_variants",
          localField: "_id",
          foreignField: "product_id",
          as: "existing_variants",
        },
      },
      { $match: { existing_variants: { $size: 0 } } },
      {
        $project: {
          _id: 1,
          price: 1,
          stock: 1,
          img: 1,
          created_at: 1,
          updated_at: 1,
        },
      },
    ])
    .toArray();

  for (const product of products) {
    const _id = await nextId("product_variants");
    await db.collection<VariantDoc>("product_variants").insertOne({
      _id,
      product_id: product._id,
      name: "Default",
      sku: `P${product._id}-DEFAULT`,
      price: product.price,
      stock: product.stock,
      img: product.img,
      active: true,
      created_at: product.created_at,
      updated_at: product.updated_at,
    });
  }
}
