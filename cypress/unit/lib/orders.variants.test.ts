// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import * as products from "@/lib/products";
import * as variants from "@/lib/variants";
import * as orders from "@/lib/orders";
import { closeDatabase, insertDoc, resetDatabase } from "../../support/mongo";

const TS = "2026-01-01T00:00:00.000Z";

let userId: number;

const address = {
  street: "Main 1",
  city: "Springfield",
  state: "SP",
  zipCode: "10001",
  country: "US",
};

async function buildProduct(name: string, price: number, stock: number) {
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
  await resetDatabase();
  userId = await insertDoc("users", {
    email: "user@test.com",
    password: "hash",
    first_name: "Test",
    last_name: "User",
    role: "user",
    created_at: TS,
    updated_at: TS,
  });
});

afterAll(closeDatabase);

describe("createOrder with variants", () => {
  it("creates two order lines for two variants and decrements only their stock", async () => {
    const product = await buildProduct("Phone", 100, 5);
    const blue = await variants.createVariant(product.id, {
      name: "Blue",
      sku: "PHONE-BLUE",
      price: 149.5,
      stock: 4,
    });
    const defaultVariant = product.variants[0];

    const order = await orders.createOrder(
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

    expect((await variants.getVariant(defaultVariant.id))?.stock).toBe(4);
    expect((await variants.getVariant(blue.id))?.stock).toBe(2);
    expect((await products.getProduct(product.id))?.stock).toBe(6);
  });

  it("merges duplicate lines of the same variant and rejects when their sum exceeds stock", async () => {
    const product = await buildProduct("Phone", 100, 5);
    const defaultVariant = product.variants[0];

    await expect(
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
    ).rejects.toThrow(/Insufficient stock/);

    expect((await variants.getVariant(defaultVariant.id))?.stock).toBe(5);
    expect((await products.getProduct(product.id))?.stock).toBe(5);
  });

  it("merges duplicate lines of the same variant when their sum fits", async () => {
    const product = await buildProduct("Phone", 100, 5);
    const defaultVariant = product.variants[0];

    const order = await orders.createOrder(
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
    expect((await variants.getVariant(defaultVariant.id))?.stock).toBe(2);
    expect((await products.getProduct(product.id))?.stock).toBe(2);
  });

  it("rejects a variant that belongs to another product", async () => {
    const phone = await buildProduct("Phone", 100, 5);
    const other = await buildProduct("Other", 50, 5);
    const otherVariant = other.variants[0];
    await expect(
      orders.createOrder(
        userId,
        createOrderPayload([{ productId: phone.id, variantId: otherVariant.id, quantity: 1 }], 100),
      ),
    ).rejects.toThrow(/Invalid variant/);
  });

  it("rejects an inactive variant as unavailable", async () => {
    const product = await buildProduct("Phone", 100, 5);
    const extra = await variants.createVariant(product.id, {
      name: "Blue",
      sku: "PHONE-BLUE",
      price: 120,
      stock: 4,
    });
    await variants.deactivateVariant(product.id, extra.id);
    await expect(
      orders.createOrder(
        userId,
        createOrderPayload([{ productId: product.id, variantId: extra.id, quantity: 1 }], 120),
      ),
    ).rejects.toThrow(/not available/);
  });

  it("ignores a tampered client price and charges the variant price", async () => {
    const product = await buildProduct("Phone", 100, 5);
    const extra = await variants.createVariant(product.id, {
      name: "Blue",
      sku: "PHONE-BLUE",
      price: 149,
      stock: 4,
    });
    const order = await orders.createOrder(
      userId,
      createOrderPayload(
        [{ productId: product.id, variantId: extra.id, quantity: 1, price: 1 }],
        149,
      ),
    );
    expect(order.items[0].price).toBe(149);
  });

  it("rejects insufficient variant stock even when the product aggregate is high", async () => {
    const product = await buildProduct("Phone", 100, 5);
    const extra = await variants.createVariant(product.id, {
      name: "Blue",
      sku: "PHONE-BLUE",
      price: 120,
      stock: 1,
    });
    await expect(
      orders.createOrder(
        userId,
        createOrderPayload([{ productId: product.id, variantId: extra.id, quantity: 2 }], 240),
      ),
    ).rejects.toThrow(/Insufficient stock/);
  });

  it("requires a variantId when a product has several active variants", async () => {
    const product = await buildProduct("Phone", 100, 5);
    await variants.createVariant(product.id, {
      name: "Blue",
      sku: "PHONE-BLUE",
      price: 120,
      stock: 4,
    });
    await expect(
      orders.createOrder(userId, createOrderPayload([{ productId: product.id, quantity: 1 }], 100)),
    ).rejects.toThrow(/Variant required/);
  });

  it("resolves a missing variantId to the single active variant", async () => {
    const product = await buildProduct("Phone", 100, 5);
    const order = await orders.createOrder(
      userId,
      createOrderPayload([{ productId: product.id, quantity: 1 }], 100),
    );
    expect(order.items[0].variantId).toBe(product.variants[0].id);
    expect(order.items[0].variantLabel).toBe("Default");
  });

  it("rejects a tampered total amount", async () => {
    const product = await buildProduct("Phone", 100, 5);
    await expect(
      orders.createOrder(userId, createOrderPayload([{ productId: product.id, quantity: 1 }], 1)),
    ).rejects.toThrow(/Order total does not match/);
  });

  it("resolves checkout items for the payment intent with variant data", async () => {
    const product = await buildProduct("Phone", 100, 5);
    const resolved = await orders.resolveCheckoutItems([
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

  it("rejects non-integer variant ids", async () => {
    const product = await buildProduct("Phone", 100, 5);
    await expect(
      orders.resolveCheckoutItems([{ productId: product.id, variantId: 1.5, quantity: 1 }]),
    ).rejects.toThrow(/Invalid variant/);
  });
});
