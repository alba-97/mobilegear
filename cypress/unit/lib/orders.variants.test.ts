// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

type DbModule = typeof import("@/lib/db");
type ProductsModule = typeof import("@/lib/products");
type VariantsModule = typeof import("@/lib/variants");
type OrdersModule = typeof import("@/lib/orders");

let dir: string;
let dbModule: DbModule;
let products: ProductsModule;
let variants: VariantsModule;
let orders: OrdersModule;
let userId: number;

const address = {
  street: "Main 1",
  city: "Springfield",
  state: "SP",
  zipCode: "10001",
  country: "US",
};

function buildProduct(name: string, price: number, stock: number) {
  return products.createProduct({
    name,
    description: `${name} desc`,
    price,
    category: "smartphone",
    stock,
    img: "/img.jpg",
  });
}

function createOrderPayload(
  items: Array<{ productId: number; variantId?: number; quantity: number; price?: number }>,
  totalAmount: number,
) {
  return {
    items,
    totalAmount,
    paymentIntentId: "pi_test",
    shippingMethod: "standard",
    shippingAddress: address,
  };
}

beforeEach(async () => {
  vi.resetModules();
  dir = mkdtempSync(join(tmpdir(), "mg-orders-variants-"));
  process.env.MG_DB_PATH = join(dir, "test.db");
  dbModule = await import("@/lib/db");
  products = await import("@/lib/products");
  variants = await import("@/lib/variants");
  orders = await import("@/lib/orders");
  const db = dbModule.getDb();
  const now = "2026-01-01T00:00:00.000Z";
  userId = Number(
    db
      .prepare(
        "INSERT INTO users (email, password, first_name, last_name, role, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      )
      .run("user@test.com", "hash", "Test", "User", "user", now, now).lastInsertRowid,
  );
});

afterEach(() => {
  delete process.env.MG_DB_PATH;
  rmSync(dir, { recursive: true, force: true });
});

describe("createOrder with variants", () => {
  it("creates two order lines for two variants and decrements only their stock", () => {
    const product = buildProduct("Phone", 100, 5);
    const blue = variants.createVariant(product.id, {
      name: "Blue",
      sku: "PHONE-BLUE",
      price: 149.5,
      stock: 4,
    });
    const defaultVariant = product.variants[0];

    const order = orders.createOrder(
      userId,
      createOrderPayload(
        [
          { productId: product.id, variantId: defaultVariant.id, quantity: 1 },
          { productId: product.id, variantId: blue.id, quantity: 2 },
        ],
        100 + 149.5 * 2,
      ),
    );

    expect(order.items).toHaveLength(2);
    const byVariant = new Map(order.items.map((item) => [item.variantId, item]));
    expect(byVariant.get(defaultVariant.id)).toMatchObject({
      variantLabel: "Default",
      quantity: 1,
      price: 100,
    });
    expect(byVariant.get(blue.id)).toMatchObject({
      variantLabel: "Blue",
      quantity: 2,
      price: 149.5,
    });

    expect(variants.getVariant(defaultVariant.id)?.stock).toBe(4);
    expect(variants.getVariant(blue.id)?.stock).toBe(2);
    expect(products.getProduct(product.id)?.stock).toBe(6);
  });

  it("merges duplicate lines of the same variant and rejects when their sum exceeds stock", () => {
    const product = buildProduct("Phone", 100, 5);
    const defaultVariant = product.variants[0];

    expect(() =>
      orders.createOrder(
        userId,
        createOrderPayload(
          [
            { productId: product.id, variantId: defaultVariant.id, quantity: 3 },
            { productId: product.id, variantId: defaultVariant.id, quantity: 3 },
          ],
          600,
        ),
      ),
    ).toThrow(/Insufficient stock/);

    expect(variants.getVariant(defaultVariant.id)?.stock).toBe(5);
    expect(products.getProduct(product.id)?.stock).toBe(5);
  });

  it("merges duplicate lines of the same variant when their sum fits", () => {
    const product = buildProduct("Phone", 100, 5);
    const defaultVariant = product.variants[0];

    const order = orders.createOrder(
      userId,
      createOrderPayload(
        [
          { productId: product.id, variantId: defaultVariant.id, quantity: 2 },
          { productId: product.id, variantId: defaultVariant.id, quantity: 1 },
        ],
        300,
      ),
    );

    expect(order.items).toHaveLength(1);
    expect(order.items[0].quantity).toBe(3);
    expect(variants.getVariant(defaultVariant.id)?.stock).toBe(2);
    expect(products.getProduct(product.id)?.stock).toBe(2);
  });

  it("rejects a variant that belongs to another product", () => {
    const phone = buildProduct("Phone", 100, 5);
    const other = buildProduct("Other", 50, 5);
    const otherVariant = other.variants[0];
    expect(() =>
      orders.createOrder(
        userId,
        createOrderPayload([{ productId: phone.id, variantId: otherVariant.id, quantity: 1 }], 100),
      ),
    ).toThrow(/Invalid variant/);
  });

  it("rejects an inactive variant as unavailable", () => {
    const product = buildProduct("Phone", 100, 5);
    const extra = variants.createVariant(product.id, {
      name: "Blue",
      sku: "PHONE-BLUE",
      price: 120,
      stock: 4,
    });
    variants.deactivateVariant(product.id, extra.id);
    expect(() =>
      orders.createOrder(
        userId,
        createOrderPayload([{ productId: product.id, variantId: extra.id, quantity: 1 }], 120),
      ),
    ).toThrow(/not available/);
  });

  it("ignores a tampered client price and charges the variant price", () => {
    const product = buildProduct("Phone", 100, 5);
    const extra = variants.createVariant(product.id, {
      name: "Blue",
      sku: "PHONE-BLUE",
      price: 149,
      stock: 4,
    });
    const order = orders.createOrder(
      userId,
      createOrderPayload(
        [{ productId: product.id, variantId: extra.id, quantity: 1, price: 1 }],
        149,
      ),
    );
    expect(order.items[0].price).toBe(149);
  });

  it("rejects insufficient variant stock even when the product aggregate is high", () => {
    const product = buildProduct("Phone", 100, 5);
    const extra = variants.createVariant(product.id, {
      name: "Blue",
      sku: "PHONE-BLUE",
      price: 120,
      stock: 1,
    });
    expect(() =>
      orders.createOrder(
        userId,
        createOrderPayload([{ productId: product.id, variantId: extra.id, quantity: 2 }], 240),
      ),
    ).toThrow(/Insufficient stock/);
  });

  it("requires a variantId when a product has several active variants", () => {
    const product = buildProduct("Phone", 100, 5);
    variants.createVariant(product.id, {
      name: "Blue",
      sku: "PHONE-BLUE",
      price: 120,
      stock: 4,
    });
    expect(() =>
      orders.createOrder(userId, createOrderPayload([{ productId: product.id, quantity: 1 }], 100)),
    ).toThrow(/Variant required/);
  });

  it("resolves a missing variantId to the single active variant", () => {
    const product = buildProduct("Phone", 100, 5);
    const order = orders.createOrder(
      userId,
      createOrderPayload([{ productId: product.id, quantity: 1 }], 100),
    );
    expect(order.items[0].variantId).toBe(product.variants[0].id);
    expect(order.items[0].variantLabel).toBe("Default");
  });

  it("rejects a tampered total amount", () => {
    const product = buildProduct("Phone", 100, 5);
    expect(() =>
      orders.createOrder(userId, createOrderPayload([{ productId: product.id, quantity: 1 }], 1)),
    ).toThrow(/Order total does not match/);
  });

  it("resolves checkout items for the payment intent with variant data", () => {
    const product = buildProduct("Phone", 100, 5);
    const resolved = orders.resolveCheckoutItems([
      { productId: product.id, variantId: product.variants[0].id, quantity: 2 },
    ]);
    expect(resolved).toEqual([
      {
        productId: product.id,
        productName: "Phone",
        variantId: product.variants[0].id,
        variantLabel: "Default",
        quantity: 2,
        price: 100,
        subtotal: 200,
      },
    ]);
  });

  it("rejects non-integer variant ids", () => {
    const product = buildProduct("Phone", 100, 5);
    expect(() =>
      orders.resolveCheckoutItems([{ productId: product.id, variantId: 1.5, quantity: 1 }]),
    ).toThrow(/Invalid variant/);
  });
});
