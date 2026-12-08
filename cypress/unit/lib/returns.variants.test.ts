// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

type DbModule = typeof import("@/lib/db");
type ProductsModule = typeof import("@/lib/products");
type VariantsModule = typeof import("@/lib/variants");
type OrdersModule = typeof import("@/lib/orders");
type ReturnsModule = typeof import("@/lib/returns");

let dir: string;
let dbModule: DbModule;
let products: ProductsModule;
let variants: VariantsModule;
let orders: OrdersModule;
let returns: ReturnsModule;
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

function orderPayload(
  items: Array<{ productId: number; variantId?: number; quantity: number }>,
  totalAmount: number,
) {
  return {
    items,
    totalAmount,
    paymentIntentId: "pi_returns",
    shippingMethod: "standard",
    shippingAddress: address,
  };
}

beforeEach(async () => {
  vi.resetModules();
  dir = mkdtempSync(join(tmpdir(), "mg-returns-variants-"));
  process.env.MG_DB_PATH = join(dir, "test.db");
  dbModule = await import("@/lib/db");
  products = await import("@/lib/products");
  variants = await import("@/lib/variants");
  orders = await import("@/lib/orders");
  returns = await import("@/lib/returns");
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

describe("return restock by variant", () => {
  it("refunds only the selected variant and recomputes the aggregate", () => {
    const product = buildProduct("Phone", 100, 5);
    const blue = variants.createVariant(product.id, {
      name: "Blue",
      sku: "PHONE-BLUE",
      price: 149,
      stock: 4,
    });
    const defaultVariant = product.variants[0];
    const order = orders.createOrder(
      userId,
      orderPayload(
        [
          { productId: product.id, variantId: defaultVariant.id, quantity: 2 },
          { productId: product.id, variantId: blue.id, quantity: 2 },
        ],
        2 * 100 + 2 * 149,
      ),
    );
    orders.updateOrderStatus(order.id, "delivered");
    expect(variants.getVariant(blue.id)?.stock).toBe(2);
    expect(products.getProduct(product.id)?.stock).toBe(5);

    const request = returns.requestReturn(order.id, userId, {
      items: [{ productId: product.id, variantId: blue.id, quantity: 1 }],
      reason: "The blue one has a dead pixel",
    });
    expect(request.items).toHaveLength(1);
    expect(request.items[0]).toMatchObject({
      productId: product.id,
      variantId: blue.id,
      variantLabel: "Blue",
      quantity: 1,
    });

    returns.decideReturn(request.id, "approved");
    returns.decideReturn(request.id, "refunded");

    expect(variants.getVariant(blue.id)?.stock).toBe(3);
    expect(variants.getVariant(defaultVariant.id)?.stock).toBe(3);
    expect(products.getProduct(product.id)?.stock).toBe(6);
  });

  it("tracks returned quantities per variant", () => {
    const product = buildProduct("Phone", 100, 5);
    const blue = variants.createVariant(product.id, {
      name: "Blue",
      sku: "PHONE-BLUE",
      price: 149,
      stock: 4,
    });
    const black = variants.createVariant(product.id, {
      name: "Black",
      sku: "PHONE-BLACK",
      price: 129,
      stock: 3,
    });
    const order = orders.createOrder(
      userId,
      orderPayload(
        [
          { productId: product.id, variantId: blue.id, quantity: 2 },
          { productId: product.id, variantId: black.id, quantity: 1 },
        ],
        2 * 149 + 129,
      ),
    );
    orders.updateOrderStatus(order.id, "delivered");

    returns.requestReturn(order.id, userId, {
      items: [{ productId: product.id, variantId: blue.id, quantity: 1 }],
      reason: "Wrong colour delivered to me",
    });

    expect(() =>
      returns.requestReturn(order.id, userId, {
        items: [{ productId: product.id, variantId: blue.id, quantity: 2 }],
        reason: "Trying to return too many units",
      }),
    ).toThrow(/Invalid quantity/);

    expect(() =>
      returns.requestReturn(order.id, userId, {
        items: [
          { productId: product.id, variantId: blue.id, quantity: 1 },
          { productId: product.id, variantId: blue.id, quantity: 1 },
        ],
        reason: "Duplicate entries should be merged and rejected",
      }),
    ).toThrow(/Invalid quantity/);

    const blackReturn = returns.requestReturn(order.id, userId, {
      items: [{ productId: product.id, variantId: black.id, quantity: 1 }],
      reason: "The black one does not fit",
    });
    expect(blackReturn.items[0]).toMatchObject({ variantId: black.id, quantity: 1 });
  });

  it("restocks the default variant for a legacy NULL order line", () => {
    const product = buildProduct("Phone", 100, 5);
    const defaultVariant = product.variants[0];
    const order = orders.createOrder(
      userId,
      orderPayload([{ productId: product.id, variantId: defaultVariant.id, quantity: 1 }], 100),
    );
    orders.updateOrderStatus(order.id, "delivered");
    const db = dbModule.getDb();
    db.prepare(
      "UPDATE cart_items SET variant_id = NULL, variant_label = '' WHERE order_id = ?",
    ).run(order.id);

    const request = returns.requestReturn(order.id, userId, {
      items: [{ productId: product.id, quantity: 1 }],
      reason: "Legacy order return for this item",
    });
    expect(request.items[0].variantId).toBeUndefined();

    returns.decideReturn(request.id, "approved");
    returns.decideReturn(request.id, "refunded");

    expect(variants.getVariant(defaultVariant.id)?.stock).toBe(5);
    expect(products.getProduct(product.id)?.stock).toBe(5);
  });
});
