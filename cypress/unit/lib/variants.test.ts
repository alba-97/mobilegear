// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import * as products from "@/lib/products";
import * as variants from "@/lib/variants";
import { closeDatabase, insertDoc, resetDatabase } from "../../support/mongo";

const TS = "2026-01-01T00:00:00.000Z";

async function addProduct(name = "Phone", price = 100, stock = 5, img = "/phone.jpg") {
  return insertDoc("products", {
    name,
    description: "desc",
    price,
    category: "smartphone",
    stock,
    img,
    created_at: TS,
    updated_at: TS,
  });
}

beforeEach(resetDatabase);
afterAll(closeDatabase);

describe("variant migration and backfill", () => {
  it("creates exactly one default variant per existing product and mirrors it", async () => {
    const productId = await addProduct("Legacy Phone", 99.5, 7, "/legacy.jpg");
    expect(await variants.listVariants(productId)).toHaveLength(0);

    await variants.ensureDefaultVariants();

    const rows = await variants.listVariants(productId);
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

  it("is idempotent on repeated boots and existing variant rows", async () => {
    const productId = await addProduct();
    await variants.ensureDefaultVariants();
    await variants.ensureDefaultVariants();
    await variants.ensureDefaultVariants();
    expect(await variants.listVariants(productId)).toHaveLength(1);
  });

  it("creates a default variant with the product through createProduct", async () => {
    const product = await products.createProduct({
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

  it("does not duplicate variants on a second getDb call", async () => {
    const productId = await addProduct();
    await variants.ensureDefaultVariants();
    const again = await products.getProduct(productId);
    expect(again?.variantCount).toBe(1);
    await variants.ensureDefaultVariants();
    expect(await variants.listVariants(productId)).toHaveLength(1);
  });
});

describe("listVariants", () => {
  it("orders by ascending id and filters inactive variants", async () => {
    const productId = await addProduct();
    await variants.ensureDefaultVariants();
    const extra = await variants.createVariant(productId, {
      name: "Blue",
      sku: "blue-1",
      price: 120,
      stock: 3,
    });
    expect(extra.sku).toBe("BLUE-1");
    await variants.deactivateVariant(productId, extra.id);

    const ids = (await variants.listVariants(productId)).map((variant) => variant.id);
    expect(ids).toEqual([...ids].sort((a, b) => a - b));
    expect(await variants.listVariants(productId, { activeOnly: true })).toHaveLength(1);
  });
});

describe("variant validation", () => {
  let productId: number;

  beforeEach(async () => {
    productId = await addProduct();
    await variants.ensureDefaultVariants();
  });

  it("rejects invalid names, SKUs, prices and stock", async () => {
    const base = { name: "Blue", sku: "BLUE", price: 10, stock: 1 };
    await expect(
      variants.createVariant(productId, { ...base, name: "  " }),
    ).rejects.toBeInstanceOf(variants.VariantError);
    await expect(
      variants.createVariant(productId, { ...base, name: "x".repeat(61) }),
    ).rejects.toThrow(/name/i);
    await expect(
      variants.createVariant(productId, { ...base, sku: "bad sku!" }),
    ).rejects.toThrow(/SKU/);
    await expect(
      variants.createVariant(productId, { ...base, price: -1 }),
    ).rejects.toThrow(/price/i);
    await expect(
      variants.createVariant(productId, { ...base, stock: -1 }),
    ).rejects.toThrow(/stock/i);
    await expect(
      variants.createVariant(productId, { ...base, stock: 1.5 }),
    ).rejects.toThrow(/stock/i);
  });

  it("rejects duplicate SKUs case-insensitively with a 409", async () => {
    await variants.createVariant(productId, {
      name: "Blue",
      sku: "blue-1",
      price: 10,
      stock: 1,
    });
    let status = 0;
    try {
      await variants.createVariant(productId, {
        name: "Blue 2",
        sku: "BLUE-1",
        price: 10,
        stock: 1,
      });
    } catch (error) {
      status = (error as InstanceType<typeof variants.VariantError>).status;
    }
    expect(status).toBe(409);
  });

  it("refuses to deactivate the last active variant", async () => {
    const defaultVariant = (await variants.listVariants(productId))[0];
    await expect(
      variants.deactivateVariant(productId, defaultVariant.id),
    ).rejects.toThrow(/last active variant/i);
  });

  it("rejects cross-product ownership", async () => {
    const otherProduct = await addProduct("Other", 50, 3);
    const variant = await variants.createVariant(productId, {
      name: "Blue",
      sku: "BLUE-2",
      price: 10,
      stock: 1,
    });
    await expect(
      variants.updateVariant(otherProduct, variant.id, { stock: 4 }),
    ).rejects.toThrow(/not found/i);
  });
});

describe("aggregate recompute", () => {
  it("keeps products.stock as the sum of all variants and price as default", async () => {
    const productId = await addProduct("Phone", 100, 5);
    await variants.ensureDefaultVariants();
    const extra = await variants.createVariant(productId, {
      name: "Blue",
      sku: "BLUE-3",
      price: 149,
      stock: 10,
    });

    let product = (await products.getProduct(productId))!;
    expect(product.stock).toBe(15);
    expect(product.price).toBe(100);

    await variants.updateVariant(productId, extra.id, { stock: 8 });
    product = (await products.getProduct(productId))!;
    expect(product.stock).toBe(13);

    // Deactivating keeps the stock in the aggregate.
    await variants.deactivateVariant(productId, extra.id);
    product = (await products.getProduct(productId))!;
    expect(product.stock).toBe(13);
    // variantCount counts retired options too; the public list only has active ones.
    expect(product.variants).toHaveLength(1);
    expect(product.variantCount).toBe(2);
    expect(product.variantCount).not.toBe(product.variants.length);

    const listed = (await products.listProducts({ page: 1, limit: 50 })).products.find(
      (entry) => entry.id === productId,
    )!;
    expect(listed.variants).toHaveLength(1);
    expect(listed.variantCount).toBe(2);
    expect(listed.variantCount).not.toBe(listed.variants.length);
  });

  it("does not inflate the default variant on a partial product update", async () => {
    const productId = await addProduct("Phone", 100, 5);
    await variants.ensureDefaultVariants();
    await variants.createVariant(productId, {
      name: "Blue",
      sku: "BLUE-PARTIAL",
      price: 120,
      stock: 10,
    });
    const before = (await variants.listVariants(productId)).map((variant) => variant.stock);

    const updated = (await products.updateProduct(productId, { name: "Renamed Phone" }))!;
    const after = (await variants.listVariants(productId)).map((variant) => variant.stock);

    expect(updated.name).toBe("Renamed Phone");
    expect(after).toEqual(before);
    expect(updated.stock).toBe(15);
    expect(updated.variantCount).toBe(2);
  });

  it("rejects legacy price or stock changes for a multi-variant product", async () => {
    const productId = await addProduct("Phone", 100, 5);
    await variants.ensureDefaultVariants();
    await variants.createVariant(productId, {
      name: "Blue",
      sku: "BLUE-409",
      price: 120,
      stock: 10,
    });

    let status = 0;
    try {
      await products.updateProduct(productId, { stock: 99 });
    } catch (error) {
      status = (error as InstanceType<typeof variants.VariantError>).status;
    }
    expect(status).toBe(409);
    expect((await products.getProduct(productId))?.stock).toBe(15);
  });

  it("still applies a legacy stock change to a single-variant product", async () => {
    const productId = await addProduct("Phone", 100, 5);
    await variants.ensureDefaultVariants();

    await products.updateProduct(productId, { stock: 8 });

    expect((await products.getProduct(productId))?.stock).toBe(8);
    expect((await variants.listVariants(productId))[0].stock).toBe(8);
  });

  it("restockVariant updates both the variant and the product aggregate", async () => {
    const productId = await addProduct("Phone", 100, 5);
    await variants.ensureDefaultVariants();
    const defaultVariant = (await variants.listVariants(productId))[0];

    const updated = await variants.restockVariant(defaultVariant.id, 6);
    expect(updated?.stock).toBe(11);
    expect((await products.getProduct(productId))?.stock).toBe(11);
  });
});
