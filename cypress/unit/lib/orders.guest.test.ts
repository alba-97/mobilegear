// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import * as orders from "@/lib/orders";
import { closeDatabase, countDocs, findDoc, insertDoc, resetDatabase } from "../../support/mongo";

const stamp = "2026-01-01T00:00:00.000Z";
const address = {
  street: "1 Main St",
  city: "Springfield",
  state: "SP",
  zipCode: "10001",
  country: "USA",
};

let userId = 0;

beforeEach(async () => {
  await resetDatabase();
  userId = await insertDoc("users", {
    email: "buyer@example.com",
    password: "hash",
    first_name: "Buyer",
    last_name: "One",
    role: "user",
    created_at: stamp,
    updated_at: stamp,
  });
});

afterAll(closeDatabase);

async function makeProduct(price: number, stock: number): Promise<number> {
  const id = await insertDoc("products", {
    name: `Product ${price}-${stock}`,
    description: "Test product",
    price,
    category: "cases",
    stock,
    img: "/p.jpg",
    created_at: stamp,
    updated_at: stamp,
  });
  await insertDoc("product_variants", {
    product_id: id,
    name: "Default",
    sku: `P${id}-DEFAULT`,
    price,
    stock,
    img: "/p.jpg",
    active: true,
    created_at: stamp,
    updated_at: stamp,
  });
  return id;
}

function input(productId: number, quantity: number, totalAmount: number) {
  return {
    items: [{ productId, quantity }],
    totalAmount,
    paymentIntentId: "pi_guest_test",
    shippingAddress: address,
  };
}

async function expectShopError(
  fn: () => Promise<unknown>,
  status: number,
  message: string,
): Promise<void> {
  let thrown: unknown;
  try {
    await fn();
  } catch (error) {
    thrown = error;
  }
  expect(thrown).toMatchObject({ status, message });
}

describe("createOrder guest buyer", () => {
  it("creates a guest order with a normalized email and decremented stock", async () => {
    const productId = await makeProduct(19.99, 20);
    const order = await orders.createOrder(
      { userId: null, guestEmail: "  Guest@Example.COM " },
      input(productId, 2, 39.98),
    );

    expect(order.userId).toBeNull();
    expect(order.guestEmail).toBe("guest@example.com");
    expect(order.total).toBeCloseTo(39.98, 2);

    const row = await findDoc<{ user_id: number | null; guest_email: string; total: number }>(
      "orders",
      { _id: order.id },
    );
    expect(row!.user_id).toBeNull();
    expect(row!.guest_email).toBe("guest@example.com");
    expect(row!.total).toBeCloseTo(39.98, 2);

    const product = await findDoc<{ stock: number }>("products", { _id: productId });
    expect(product!.stock).toBe(18);
  });

  it("creates an authenticated order without a guest email", async () => {
    const productId = await makeProduct(10, 20);
    const order = await orders.createOrder({ userId }, input(productId, 1, 10));

    expect(order.userId).toBe(userId);
    expect("guestEmail" in order).toBe(false);

    const row = await findDoc<{ user_id: number | null; guest_email: string }>("orders", {
      _id: order.id,
    });
    expect(row!.user_id).toBe(userId);
    expect(row!.guest_email).toBe("");
  });

  it("rejects an invalid guest email", async () => {
    const productId = await makeProduct(10, 20);
    await expectShopError(
      () =>
        orders.createOrder(
          { userId: null, guestEmail: "not-an-email" },
          input(productId, 1, 10),
        ),
      400,
      "A valid email address is required for guest checkout",
    );
  });

  it("rejects a missing guest email", async () => {
    const productId = await makeProduct(10, 20);
    await expectShopError(
      () => orders.createOrder({ userId: null, guestEmail: "  " }, input(productId, 1, 10)),
      400,
      "A valid email address is required for guest checkout",
    );
  });

  it("rejects an incomplete shipping address for any buyer", async () => {
    const productId = await makeProduct(10, 20);
    const guestInput = {
      ...input(productId, 1, 10),
      shippingAddress: { ...address, city: "  " },
    };
    await expectShopError(
      () => orders.createOrder({ userId: null, guestEmail: "guest@example.com" }, guestInput),
      400,
      "A complete shipping address is required",
    );
    await expectShopError(
      () => orders.createOrder({ userId }, guestInput),
      400,
      "A complete shipping address is required",
    );
  });

  it("rejects a client total that does not match the computed total", async () => {
    const productId = await makeProduct(10, 20);
    await expectShopError(
      () =>
        orders.createOrder(
          { userId: null, guestEmail: "guest@example.com" },
          input(productId, 1, 1),
        ),
      400,
      "Order total does not match",
    );
  });

  it("rejects a quantity above available stock", async () => {
    const productId = await makeProduct(10, 1);
    await expectShopError(
      () =>
        orders.createOrder(
          { userId: null, guestEmail: "guest@example.com" },
          input(productId, 2, 20),
        ),
      400,
      `Insufficient stock for product ${productId}`,
    );
  });

  it("writes no notification row for a guest order", async () => {
    const productId = await makeProduct(10, 20);
    const before = await countDocs("notifications");
    await orders.createOrder(
      { userId: null, guestEmail: "guest@example.com" },
      input(productId, 1, 10),
    );
    const after = await countDocs("notifications");
    expect(after).toBe(before);
  });

  it("lists guest orders for admin queries but not user-scoped ones", async () => {
    const productId = await makeProduct(10, 20);
    const created = await orders.createOrder(
      { userId: null, guestEmail: "guest@example.com" },
      input(productId, 1, 10),
    );

    const adminList = await orders.listOrders({});
    expect(adminList.orders.some((order) => order.id === created.id)).toBe(true);
    expect(adminList.orders.find((order) => order.id === created.id)?.guestEmail).toBe(
      "guest@example.com",
    );

    const userList = await orders.listOrders({ userId });
    expect(userList.orders.some((order) => order.id === created.id)).toBe(false);
  });

  it("updates guest order status without a notification and without crashing", async () => {
    const productId = await makeProduct(10, 20);
    const created = await orders.createOrder(
      { userId: null, guestEmail: "guest@example.com" },
      input(productId, 1, 10),
    );
    const before = await countDocs("notifications");

    const updated = await orders.updateOrderStatus(created.id, "shipped", "Left warehouse");

    expect(updated?.status).toBe("shipped");
    expect(updated?.trackingRef).toBeTruthy();
    expect((await orders.listOrderEvents(created.id)).map((event) => event.status)).toContain(
      "shipped",
    );
    const after = await countDocs("notifications");
    expect(after).toBe(before);
  });
});
