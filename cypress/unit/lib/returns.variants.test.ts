// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import * as products from "@/lib/products";
import * as variants from "@/lib/variants";
import * as orders from "@/lib/orders";
import * as returns from "@/lib/returns";
import { closeDatabase, countDocs, insertDoc, resetDatabase, updateDoc } from "../../support/mongo";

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

describe("return restock by variant", () => {
  it("refunds only the selected variant and recomputes the aggregate", async () => {
    const product = await buildProduct("Phone", 100, 5);
    const blue = await variants.createVariant(product.id, {
      name: "Blue",
      sku: "PHONE-BLUE",
      price: 149,
      stock: 4,
    });
    const defaultVariant = product.variants[0];
    const order = await orders.createOrder(
      userId,
      orderPayload(
        [
          { productId: product.id, variantId: defaultVariant.id, quantity: 2 },
          { productId: product.id, variantId: blue.id, quantity: 2 },
        ],
        2 * 100 + 2 * 149,
      ),
    );
    await orders.updateOrderStatus(order.id, "delivered");
    expect((await variants.getVariant(blue.id))?.stock).toBe(2);
    expect((await products.getProduct(product.id))?.stock).toBe(5);

    const request = await returns.requestReturn(order.id, userId, {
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

    await returns.decideReturn(request.id, "approved");
    await returns.decideReturn(request.id, "refunded");

    expect((await variants.getVariant(blue.id))?.stock).toBe(3);
    expect((await variants.getVariant(defaultVariant.id))?.stock).toBe(3);
    expect((await products.getProduct(product.id))?.stock).toBe(6);
  });

  it("tracks returned quantities per variant", async () => {
    const product = await buildProduct("Phone", 100, 5);
    const blue = await variants.createVariant(product.id, {
      name: "Blue",
      sku: "PHONE-BLUE",
      price: 149,
      stock: 4,
    });
    const black = await variants.createVariant(product.id, {
      name: "Black",
      sku: "PHONE-BLACK",
      price: 129,
      stock: 3,
    });
    const order = await orders.createOrder(
      userId,
      orderPayload(
        [
          { productId: product.id, variantId: blue.id, quantity: 2 },
          { productId: product.id, variantId: black.id, quantity: 1 },
        ],
        2 * 149 + 129,
      ),
    );
    await orders.updateOrderStatus(order.id, "delivered");

    await returns.requestReturn(order.id, userId, {
      items: [{ productId: product.id, variantId: blue.id, quantity: 1 }],
      reason: "Wrong colour delivered to me",
    });

    await expect(
      returns.requestReturn(order.id, userId, {
        items: [{ productId: product.id, variantId: blue.id, quantity: 2 }],
        reason: "Trying to return too many units",
      }),
    ).rejects.toThrow(/Invalid quantity/);

    await expect(
      returns.requestReturn(order.id, userId, {
        items: [
          { productId: product.id, variantId: blue.id, quantity: 1 },
          { productId: product.id, variantId: blue.id, quantity: 1 },
        ],
        reason: "Duplicate entries should be merged and rejected",
      }),
    ).rejects.toThrow(/Invalid quantity/);

    const blackReturn = await returns.requestReturn(order.id, userId, {
      items: [{ productId: product.id, variantId: black.id, quantity: 1 }],
      reason: "The black one does not fit",
    });
    expect(blackReturn.items[0]).toMatchObject({ variantId: black.id, quantity: 1 });
  });

  it("restocks the default variant for a legacy NULL order line", async () => {
    const product = await buildProduct("Phone", 100, 5);
    const defaultVariant = product.variants[0];
    const order = await orders.createOrder(
      userId,
      orderPayload([{ productId: product.id, variantId: defaultVariant.id, quantity: 1 }], 100),
    );
    await orders.updateOrderStatus(order.id, "delivered");
    await updateDoc(
      "cart_items",
      { order_id: order.id },
      { $set: { variant_id: null, variant_label: "" } },
    );

    const request = await returns.requestReturn(order.id, userId, {
      items: [{ productId: product.id, quantity: 1 }],
      reason: "Legacy order return for this item",
    });
    expect(request.items[0].variantId).toBeUndefined();

    await returns.decideReturn(request.id, "approved");
    await returns.decideReturn(request.id, "refunded");

    expect((await variants.getVariant(defaultVariant.id))?.stock).toBe(5);
    expect((await products.getProduct(product.id))?.stock).toBe(5);
  });

  it("is idempotent on a duplicate refund without a second restock", async () => {
    const product = await buildProduct("Phone", 100, 5);
    const defaultVariant = product.variants[0];
    const order = await orders.createOrder(
      userId,
      orderPayload([{ productId: product.id, variantId: defaultVariant.id, quantity: 2 }], 200),
    );
    await orders.updateOrderStatus(order.id, "delivered");
    const request = await returns.requestReturn(order.id, userId, {
      items: [{ productId: product.id, variantId: defaultVariant.id, quantity: 1 }],
      reason: "Refund me once please",
    });
    await returns.decideReturn(request.id, "approved");
    const first = await returns.decideReturn(request.id, "refunded");
    expect(first?.status).toBe("refunded");
    const title = `Return #${request.id} refunded`;
    expect(await countDocs("notifications", { title })).toBe(1);

    const second = await returns.decideReturn(request.id, "refunded");

    expect(second).toMatchObject({ id: request.id, status: "refunded" });
    expect((await variants.getVariant(defaultVariant.id))?.stock).toBe(4);
    expect((await products.getProduct(product.id))?.stock).toBe(4);
    expect(await countDocs("notifications", { title })).toBe(1);
  });

  it("restocks once when two refunds race", async () => {
    const product = await buildProduct("Phone", 100, 5);
    const defaultVariant = product.variants[0];
    const order = await orders.createOrder(
      userId,
      orderPayload([{ productId: product.id, variantId: defaultVariant.id, quantity: 2 }], 200),
    );
    await orders.updateOrderStatus(order.id, "delivered");
    const request = await returns.requestReturn(order.id, userId, {
      items: [{ productId: product.id, variantId: defaultVariant.id, quantity: 1 }],
      reason: "Two refund clicks at once",
    });
    await returns.decideReturn(request.id, "approved");

    const results = await Promise.all([
      returns.decideReturn(request.id, "refunded"),
      returns.decideReturn(request.id, "refunded"),
    ]);

    expect(results.map((entry) => entry?.status)).toEqual(["refunded", "refunded"]);
    expect((await variants.getVariant(defaultVariant.id))?.stock).toBe(4);
    expect((await products.getProduct(product.id))?.stock).toBe(4);
    expect(await countDocs("notifications", { title: `Return #${request.id} refunded` })).toBe(1);
  });
});
