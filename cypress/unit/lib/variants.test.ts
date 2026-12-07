// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

type DbModule = typeof import("@/lib/db");
type ProductsModule = typeof import("@/lib/products");
type VariantsModule = typeof import("@/lib/variants");

let dir: string;
let dbModule: DbModule;
let products: ProductsModule;
let variants: VariantsModule;

function addProduct(name = "Phone", price = 100, stock = 5, img = "/phone.jpg"): number {
  const now = "2026-01-01T00:00:00.000Z";
  const result = dbModule
    .getDb()
    .prepare(
      "INSERT INTO products (name, description, price, category, stock, img, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .run(name, "desc", price, "smartphone", stock, img, now, now);
  return Number(result.lastInsertRowid);
}

beforeEach(async () => {
  vi.resetModules();
  dir = mkdtempSync(join(tmpdir(), "mg-variants-"));
  process.env.MG_DB_PATH = join(dir, "test.db");
  dbModule = await import("@/lib/db");
  products = await import("@/lib/products");
  variants = await import("@/lib/variants");
  dbModule.getDb();
});

afterEach(() => {
  delete process.env.MG_DB_PATH;
  rmSync(dir, { recursive: true, force: true });
});

describe("variant migration and backfill", () => {
  it("creates exactly one default variant per existing product and mirrors it", () => {
    const productId = addProduct("Legacy Phone", 99.5, 7, "/legacy.jpg");
    const db = dbModule.getDb();
    const before = db
      .prepare("SELECT COUNT(*) AS count FROM product_variants WHERE product_id = ?")
      .get(productId) as unknown as { count: number };
    expect(before.count).toBe(0);

    dbModule.backfillDefaultVariants(db);

    const rows = variants.listVariants(productId);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      name: "Default",
      sku: `P${productId}-DEFAULT`,
      price: 99.5,
      stock: 7,
      img: "/legacy.jpg",
      active: true,
    });
  });

  it("is idempotent on repeated boots and existing variant rows", () => {
    const productId = addProduct();
    const db = dbModule.getDb();
    dbModule.backfillDefaultVariants(db);
    dbModule.backfillDefaultVariants(db);
    dbModule.backfillDefaultVariants(db);
    expect(variants.listVariants(productId)).toHaveLength(1);
  });

  it("creates a default variant with the product through createProduct", () => {
    const product = products.createProduct({
      name: "New Phone",
      description: "desc",
      price: 500,
      category: "smartphone",
      stock: 12,
      img: "/new.jpg",
    });
    expect(product.variants).toHaveLength(1);
    expect(product.variantCount).toBe(1);
    expect(product.defaultVariantId).toBe(product.variants[0].id);
    expect(product.variants[0]).toMatchObject({ name: "Default", price: 500, stock: 12 });
  });

  it("does not duplicate variants on a second getDb call", () => {
    const productId = addProduct();
    const db = dbModule.getDb();
    dbModule.backfillDefaultVariants(db);
    const again = dbModule.getDb();
    dbModule.backfillDefaultVariants(again);
    expect(variants.listVariants(productId)).toHaveLength(1);
  });
});

describe("listVariants", () => {
  it("orders by ascending id and filters inactive variants", () => {
    const productId = addProduct();
    dbModule.backfillDefaultVariants(dbModule.getDb());
    const extra = variants.createVariant(productId, {
      name: "Blue",
      sku: "blue-1",
      price: 120,
      stock: 3,
    });
    expect(extra.sku).toBe("BLUE-1");
    variants.deactivateVariant(productId, extra.id);

    expect(variants.listVariants(productId).map((variant) => variant.id)).toEqual([
      variants.listVariants(productId)[0].id,
      extra.id,
    ]);
    expect(variants.listVariants(productId, { activeOnly: true })).toHaveLength(1);
  });
});

describe("variant validation", () => {
  let productId: number;

  beforeEach(() => {
    productId = addProduct();
    dbModule.backfillDefaultVariants(dbModule.getDb());
  });

  it("rejects invalid names, SKUs, prices and stock", () => {
    const base = { name: "Blue", sku: "BLUE", price: 10, stock: 1 };
    expect(() => variants.createVariant(productId, { ...base, name: "  " })).toThrow(
      variants.VariantError,
    );
    expect(() => variants.createVariant(productId, { ...base, name: "x".repeat(61) })).toThrow(
      /name/i,
    );
    expect(() => variants.createVariant(productId, { ...base, sku: "bad sku!" })).toThrow(/SKU/);
    expect(() => variants.createVariant(productId, { ...base, price: -1 })).toThrow(/price/i);
    expect(() => variants.createVariant(productId, { ...base, stock: -1 })).toThrow(/stock/i);
    expect(() => variants.createVariant(productId, { ...base, stock: 1.5 })).toThrow(/stock/i);
  });

  it("rejects duplicate SKUs case-insensitively with a 409", () => {
    variants.createVariant(productId, { name: "Blue", sku: "blue-1", price: 10, stock: 1 });
    let status = 0;
    try {
      variants.createVariant(productId, { name: "Blue 2", sku: "BLUE-1", price: 10, stock: 1 });
    } catch (error) {
      status = (error as InstanceType<typeof variants.VariantError>).status;
    }
    expect(status).toBe(409);
  });

  it("refuses to deactivate the last active variant", () => {
    const defaultVariant = variants.listVariants(productId)[0];
    expect(() => variants.deactivateVariant(productId, defaultVariant.id)).toThrow(
      /last active variant/i,
    );
  });

  it("rejects cross-product ownership", () => {
    const otherProduct = addProduct("Other", 50, 3);
    const variant = variants.createVariant(productId, {
      name: "Blue",
      sku: "BLUE-2",
      price: 10,
      stock: 1,
    });
    expect(() => variants.updateVariant(otherProduct, variant.id, { stock: 4 })).toThrow(
      /not found/i,
    );
  });
});

describe("aggregate recompute", () => {
  it("keeps products.stock as the sum of all variants and price as default", () => {
    const productId = addProduct("Phone", 100, 5);
    dbModule.backfillDefaultVariants(dbModule.getDb());
    const extra = variants.createVariant(productId, {
      name: "Blue",
      sku: "BLUE-3",
      price: 149,
      stock: 10,
    });

    let product = products.getProduct(productId)!;
    expect(product.stock).toBe(15);
    expect(product.price).toBe(100);

    variants.updateVariant(productId, extra.id, { stock: 8 });
    product = products.getProduct(productId)!;
    expect(product.stock).toBe(13);

    // Deactivating keeps the stock in the aggregate.
    variants.deactivateVariant(productId, extra.id);
    product = products.getProduct(productId)!;
    expect(product.stock).toBe(13);
    // variantCount counts retired options too; the public list only has active ones.
    expect(product.variants).toHaveLength(1);
    expect(product.variantCount).toBe(2);
    expect(product.variantCount).not.toBe(product.variants.length);

    const listed = products
      .listProducts({ page: 1, limit: 50 })
      .products.find((entry) => entry.id === productId)!;
    expect(listed.variants).toHaveLength(1);
    expect(listed.variantCount).toBe(2);
    expect(listed.variantCount).not.toBe(listed.variants.length);
  });

  it("does not inflate the default variant on a partial product update", () => {
    const productId = addProduct("Phone", 100, 5);
    dbModule.backfillDefaultVariants(dbModule.getDb());
    variants.createVariant(productId, {
      name: "Blue",
      sku: "BLUE-PARTIAL",
      price: 120,
      stock: 10,
    });
    const before = variants.listVariants(productId).map((variant) => variant.stock);

    const updated = products.updateProduct(productId, { name: "Renamed Phone" })!;
    const after = variants.listVariants(productId).map((variant) => variant.stock);

    expect(updated.name).toBe("Renamed Phone");
    expect(after).toEqual(before);
    expect(updated.stock).toBe(15);
    expect(updated.variantCount).toBe(2);
  });

  it("rejects legacy price or stock changes for a multi-variant product", () => {
    const productId = addProduct("Phone", 100, 5);
    dbModule.backfillDefaultVariants(dbModule.getDb());
    variants.createVariant(productId, {
      name: "Blue",
      sku: "BLUE-409",
      price: 120,
      stock: 10,
    });

    let status = 0;
    try {
      products.updateProduct(productId, { stock: 99 });
    } catch (error) {
      status = (error as InstanceType<typeof variants.VariantError>).status;
    }
    expect(status).toBe(409);
    expect(products.getProduct(productId)?.stock).toBe(15);
  });

  it("still applies a legacy stock change to a single-variant product", () => {
    const productId = addProduct("Phone", 100, 5);
    dbModule.backfillDefaultVariants(dbModule.getDb());

    products.updateProduct(productId, { stock: 8 });

    expect(products.getProduct(productId)?.stock).toBe(8);
    expect(variants.listVariants(productId)[0].stock).toBe(8);
  });

  it("restockVariant updates both the variant and the product aggregate", () => {
    const productId = addProduct("Phone", 100, 5);
    dbModule.backfillDefaultVariants(dbModule.getDb());
    const defaultVariant = variants.listVariants(productId)[0];

    const updated = variants.restockVariant(defaultVariant.id, 6);
    expect(updated?.stock).toBe(11);
    expect(products.getProduct(productId)?.stock).toBe(11);
  });
});
