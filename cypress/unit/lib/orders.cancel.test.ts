import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as orders from "@/lib/orders";
import * as notifications from "@/lib/notifications";
import {
  closeDatabase,
  countDocs,
  findDoc,
  insertDoc,
  openSecondClient,
  resetDatabase,
  testDb,
} from "../../support/mongo";

const TS = "2026-01-15T12:00:00.000Z";

async function insertUser(email: string): Promise<number> {
  return insertDoc("users", {
    email,
    password: "pw",
    first_name: "Test",
    last_name: "User",
    role: "user",
    created_at: TS,
    updated_at: TS,
  });
}

async function insertProduct(name: string, stock: number, price = 10): Promise<number> {
  const id = await insertDoc("products", {
    name,
    description: "desc",
    price,
    category: "gear",
    stock,
    img: "/img.jpg",
    created_at: TS,
    updated_at: TS,
  });
  await insertDoc("product_variants", {
    product_id: id,
    name: "Default",
    sku: `P${id}-DEFAULT`,
    price,
    stock,
    img: "/img.jpg",
    active: true,
    created_at: TS,
    updated_at: TS,
  });
  return id;
}

async function insertAddress(): Promise<number> {
  return insertDoc("shipping_addresses", {
    street: "Main 1",
    city: "Springfield",
    state: "SP",
    zip_code: "10001",
    country: "US",
    created_at: TS,
    updated_at: TS,
  });
}

interface SeedOrderOptions {
  status?: string;
  userId?: number;
  total?: number;
  discount?: number;
  couponCode?: string;
  shippingCost?: number;
}

async function insertOrder(
  userId: number,
  addressId: number,
  {
    status = "pending",
    total = 100,
    discount = 0,
    couponCode = "",
    shippingCost = 0,
  }: SeedOrderOptions = {},
): Promise<number> {
  return insertDoc("orders", {
    user_id: userId,
    status,
    total,
    payment_intent_id: "pi_test",
    shipping_address_id: addressId,
    coupon_code: couponCode,
    discount,
    tracking_ref: "",
    shipping_method: "standard",
    shipping_cost: shippingCost,
    guest_email: "",
    created_at: TS,
    updated_at: TS,
  });
}

async function insertItem(
  orderId: number,
  productId: number,
  quantity: number,
  price = 10,
): Promise<number> {
  return insertDoc("cart_items", {
    order_id: orderId,
    product_id: productId,
    variant_id: null,
    variant_label: "",
    quantity,
    price,
    created_at: TS,
    updated_at: TS,
  });
}

async function insertReturn(orderId: number, userId: number, status: string): Promise<number> {
  return insertDoc("returns", {
    order_id: orderId,
    user_id: userId,
    status,
    reason: "Because",
    items: [],
    total_refund: 0,
    created_at: TS,
    updated_at: TS,
  });
}

async function stockOf(productId: number): Promise<number> {
  const row = await findDoc<{ stock: number }>("products", { _id: productId });
  return row!.stock;
}

async function orderStatus(orderId: number): Promise<string> {
  const row = await findDoc<{ status: string }>("orders", { _id: orderId });
  return row!.status;
}

async function eventRows(orderId: number): Promise<Array<{ status: string; note: string }>> {
  const db = await testDb();
  return db
    .collection("order_events")
    .find({ order_id: orderId })
    .sort({ _id: 1 })
    .project({ _id: 0, status: 1, note: 1 })
    .toArray() as Promise<Array<{ status: string; note: string }>>;
}

async function cancellationNotifications(
  orderId: number,
): Promise<Array<{ title: string; body: string; link: string }>> {
  const db = await testDb();
  return db
    .collection("notifications")
    .find({ kind: "order_cancelled", title: `Order #${orderId} cancelled` })
    .project({ _id: 0, title: 1, body: 1, link: 1 })
    .toArray() as Promise<Array<{ title: string; body: string; link: string }>>;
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
  expect(thrown).toBeInstanceOf(orders.ShopError);
  expect((thrown as InstanceType<typeof orders.ShopError>).status).toBe(status);
  expect((thrown as Error).message).toBe(message);
}

beforeEach(resetDatabase);
afterAll(closeDatabase);

describe("cancelOrderForUser", () => {
  it("cancels a pending order, restocks each line and keeps totals", async () => {
    const userId = await insertUser("owner@test.com");
    const otherId = await insertUser("other@test.com");
    expect(otherId).toBeGreaterThan(userId);
    const addressId = await insertAddress();
    const productA = await insertProduct("Case", 10, 12);
    const productB = await insertProduct("Cable", 10, 7);
    const orderId = await insertOrder(userId, addressId, {
      total: 42.5,
      discount: 3.5,
      couponCode: "SAVE",
      shippingCost: 4,
    });
    await insertItem(orderId, productA, 1, 12);
    await insertItem(orderId, productB, 2, 7);

    const cancelled = await orders.cancelOrderForUser(orderId, userId);

    expect(cancelled.status).toBe("cancelled");
    expect(await stockOf(productA)).toBe(11);
    expect(await stockOf(productB)).toBe(12);
    expect(cancelled.total).toBe(42.5);
    expect(cancelled.discount).toBe(3.5);
    expect(cancelled.couponCode).toBe("SAVE");
    expect(cancelled.shippingCost).toBe(4);
    expect(cancelled.items).toHaveLength(2);
    expect(cancelled.items.map((item) => item.quantity)).toEqual([1, 2]);
    expect(await eventRows(orderId)).toEqual([
      { status: "cancelled", note: "Cancelled by customer" },
    ]);
    expect(await cancellationNotifications(orderId)).toEqual([
      {
        title: `Order #${orderId} cancelled`,
        body: "You cancelled this order. Items are back in stock.",
        link: `/orders/${orderId}`,
      },
    ]);
  });

  it("cancels a processing order", async () => {
    const userId = await insertUser("owner@test.com");
    const addressId = await insertAddress();
    const productId = await insertProduct("Case", 10);
    const orderId = await insertOrder(userId, addressId, { status: "processing" });
    await insertItem(orderId, productId, 3);

    const cancelled = await orders.cancelOrderForUser(orderId, userId);

    expect(cancelled.status).toBe("cancelled");
    expect(await stockOf(productId)).toBe(13);
  });

  it("is idempotent on a second cancel and writes nothing new", async () => {
    const userId = await insertUser("owner@test.com");
    const addressId = await insertAddress();
    const productId = await insertProduct("Case", 10);
    const orderId = await insertOrder(userId, addressId);
    await insertItem(orderId, productId, 2);

    await orders.cancelOrderForUser(orderId, userId);
    const second = await orders.cancelOrderForUser(orderId, userId);

    expect(second.status).toBe("cancelled");
    expect(await stockOf(productId)).toBe(12);
    expect(await eventRows(orderId)).toHaveLength(1);
    expect(await cancellationNotifications(orderId)).toHaveLength(1);
  });

  it("does not double-restock when two requests race", async () => {
    const userId = await insertUser("owner@test.com");
    const addressId = await insertAddress();
    const productId = await insertProduct("Case", 10);
    const orderId = await insertOrder(userId, addressId);
    await insertItem(orderId, productId, 2);

    const results = await Promise.all([
      orders.cancelOrderForUser(orderId, userId),
      orders.cancelOrderForUser(orderId, userId),
    ]);

    expect(results.map((order) => order.status)).toEqual(["cancelled", "cancelled"]);
    expect(await stockOf(productId)).toBe(12);
    expect(await eventRows(orderId)).toHaveLength(1);
    expect(await cancellationNotifications(orderId)).toHaveLength(1);
  });

  it("does not double-restock from a second service instance and client", async () => {
    const userId = await insertUser("owner@test.com");
    const addressId = await insertAddress();
    const productId = await insertProduct("Case", 10);
    const orderId = await insertOrder(userId, addressId);
    await insertItem(orderId, productId, 2);

    await orders.cancelOrderForUser(orderId, userId);

    vi.resetModules();
    const secondOrders = await import("@/lib/orders");
    const second = await secondOrders.cancelOrderForUser(orderId, userId);

    expect(second.status).toBe("cancelled");
    expect(await stockOf(productId)).toBe(12);

    const client = await openSecondClient();
    try {
      const db = client.db(process.env.MONGODB_DB);
      expect(await db.collection("order_events").countDocuments({ order_id: orderId })).toBe(1);
      expect(
        await db
          .collection("notifications")
          .countDocuments({ kind: "order_cancelled", title: `Order #${orderId} cancelled` }),
      ).toBe(1);
    } finally {
      await client.close();
    }
  });

  it("restores the sum when the same product appears on two lines", async () => {
    const userId = await insertUser("owner@test.com");
    const addressId = await insertAddress();
    const productId = await insertProduct("Case", 10);
    const orderId = await insertOrder(userId, addressId);
    await insertItem(orderId, productId, 2);
    await insertItem(orderId, productId, 1);

    await orders.cancelOrderForUser(orderId, userId);

    expect(await stockOf(productId)).toBe(13);
  });

  it("rejects shipped and delivered orders without writes", async () => {
    const userId = await insertUser("owner@test.com");
    const addressId = await insertAddress();
    const productId = await insertProduct("Case", 10);

    for (const status of ["shipped", "delivered", "completed"]) {
      const orderId = await insertOrder(userId, addressId, { status });
      await insertItem(orderId, productId, 1);

      await expectShopError(
        () => orders.cancelOrderForUser(orderId, userId),
        409,
        "Order can no longer be cancelled",
      );
      expect(await orderStatus(orderId)).toBe(status);
      expect(await stockOf(productId)).toBe(10);
      expect(await eventRows(orderId)).toHaveLength(0);
    }
  });

  it("returns the same 404 for a non-owner and a missing order without writes", async () => {
    const userId = await insertUser("owner@test.com");
    const otherId = await insertUser("other@test.com");
    const addressId = await insertAddress();
    const productId = await insertProduct("Case", 10);
    const orderId = await insertOrder(userId, addressId);
    await insertItem(orderId, productId, 1);

    await expectShopError(
      () => orders.cancelOrderForUser(orderId, otherId),
      404,
      "Order not found",
    );
    await expectShopError(() => orders.cancelOrderForUser(99999, userId), 404, "Order not found");
    expect(await orderStatus(orderId)).toBe("pending");
    expect(await stockOf(productId)).toBe(10);
    expect(await eventRows(orderId)).toHaveLength(0);
    expect(await countDocs("notifications")).toBe(0);
  });

  it("blocks while a return is requested or approved", async () => {
    const userId = await insertUser("owner@test.com");
    const addressId = await insertAddress();
    const productId = await insertProduct("Case", 10);

    for (const status of ["requested", "approved"]) {
      const orderId = await insertOrder(userId, addressId);
      await insertItem(orderId, productId, 1);
      await insertReturn(orderId, userId, status);

      await expectShopError(
        () => orders.cancelOrderForUser(orderId, userId),
        409,
        "A return is in progress for this order",
      );
      expect(await orderStatus(orderId)).toBe("pending");
      expect(await stockOf(productId)).toBe(10);
      expect(await eventRows(orderId)).toHaveLength(0);
    }
  });

  it("does not block on a rejected or refunded return", async () => {
    const userId = await insertUser("owner@test.com");
    const addressId = await insertAddress();
    const productId = await insertProduct("Case", 10);
    const rejectedOrder = await insertOrder(userId, addressId);
    await insertItem(rejectedOrder, productId, 1);
    await insertReturn(rejectedOrder, userId, "rejected");

    const cancelled = await orders.cancelOrderForUser(rejectedOrder, userId);

    expect(cancelled.status).toBe("cancelled");
    expect(await stockOf(productId)).toBe(11);
  });
});

describe("cancelOrderAsAdmin", () => {
  it("restocks and uses the trimmed admin note", async () => {
    const userId = await insertUser("owner@test.com");
    const addressId = await insertAddress();
    const productId = await insertProduct("Case", 10);
    const orderId = await insertOrder(userId, addressId, { status: "processing" });
    await insertItem(orderId, productId, 4);

    const cancelled = await orders.cancelOrderAsAdmin(orderId, "  Damaged in warehouse  ");

    expect(cancelled.status).toBe("cancelled");
    expect(await stockOf(productId)).toBe(14);
    expect(await eventRows(orderId)).toEqual([
      { status: "cancelled", note: "Damaged in warehouse" },
    ]);
    expect(await cancellationNotifications(orderId)).toEqual([
      {
        title: `Order #${orderId} cancelled`,
        body: "Damaged in warehouse",
        link: `/orders/${orderId}`,
      },
    ]);
  });

  it("falls back to store wording for an empty note", async () => {
    const userId = await insertUser("owner@test.com");
    const addressId = await insertAddress();
    const productId = await insertProduct("Case", 10);
    const orderId = await insertOrder(userId, addressId);
    await insertItem(orderId, productId, 1);

    await orders.cancelOrderAsAdmin(orderId, "   ");

    expect(await eventRows(orderId)).toEqual([{ status: "cancelled", note: "Cancelled by store" }]);
    expect((await cancellationNotifications(orderId))[0].body).toBe("Cancelled by the store.");
  });

  it("caps the admin note at 500 characters", async () => {
    const userId = await insertUser("owner@test.com");
    const addressId = await insertAddress();
    const productId = await insertProduct("Case", 10);
    const orderId = await insertOrder(userId, addressId);
    await insertItem(orderId, productId, 1);

    await orders.cancelOrderAsAdmin(orderId, "x".repeat(600));

    expect((await eventRows(orderId))[0].note).toHaveLength(500);
  });
});

describe("notifyOrderCancelled", () => {
  it("does not insert a notification for a missing owner", async () => {
    const result = await notifications.notifyOrderCancelled(null, 7, "body");
    const undefinedResult = await notifications.notifyOrderCancelled(undefined, 7, "body");
    const zeroResult = await notifications.notifyOrderCancelled(0, 7, "body");

    expect(result).toBeNull();
    expect(undefinedResult).toBeNull();
    expect(zeroResult).toBeNull();
    expect(await countDocs("notifications")).toBe(0);
  });
});

describe("updateOrderStatus", () => {
  it("delegates cancellation to the restock core", async () => {
    const userId = await insertUser("owner@test.com");
    const addressId = await insertAddress();
    const productId = await insertProduct("Case", 10);
    const orderId = await insertOrder(userId, addressId, { status: "pending" });
    await insertItem(orderId, productId, 2);

    const updated = await orders.updateOrderStatus(orderId, "cancelled", "Admin cancelled");

    expect(updated?.status).toBe("cancelled");
    expect(await stockOf(productId)).toBe(12);
    expect(await eventRows(orderId)).toEqual([{ status: "cancelled", note: "Admin cancelled" }]);
    expect((await cancellationNotifications(orderId))[0].body).toBe("Admin cancelled");
  });

  it("allows shipped to delivered and writes the notification", async () => {
    const userId = await insertUser("owner@test.com");
    const addressId = await insertAddress();
    const orderId = await insertOrder(userId, addressId, { status: "shipped" });

    const updated = await orders.updateOrderStatus(orderId, "delivered");

    expect(updated?.status).toBe("delivered");
    expect(await eventRows(orderId)).toEqual([{ status: "delivered", note: "" }]);
    expect(
      await countDocs("notifications", { user_id: userId, kind: "order_delivered" }),
    ).toBe(1);
  });

  it("rejects forbidden transitions", async () => {
    const userId = await insertUser("owner@test.com");
    const addressId = await insertAddress();
    const delivered = await insertOrder(userId, addressId, { status: "delivered" });
    const cancelled = await insertOrder(userId, addressId, { status: "cancelled" });

    await expectShopError(
      () => orders.updateOrderStatus(delivered, "pending"),
      409,
      "Cannot move order from delivered to pending",
    );
    await expectShopError(
      () => orders.updateOrderStatus(delivered, "cancelled"),
      409,
      "Cannot move order from delivered to cancelled",
    );
    await expectShopError(
      () => orders.updateOrderStatus(cancelled, "shipped"),
      409,
      "Cannot move order from cancelled to shipped",
    );
  });

  it("rejects unknown statuses with 400", async () => {
    const userId = await insertUser("owner@test.com");
    const addressId = await insertAddress();
    const orderId = await insertOrder(userId, addressId);

    await expectShopError(
      () => orders.updateOrderStatus(orderId, "teleported"),
      400,
      "Unknown order status: teleported",
    );
  });

  it("treats the current status as a side-effect free no-op", async () => {
    const userId = await insertUser("owner@test.com");
    const addressId = await insertAddress();
    const productId = await insertProduct("Case", 10);
    const orderId = await insertOrder(userId, addressId, { status: "pending" });
    await insertItem(orderId, productId, 1);

    const updated = await orders.updateOrderStatus(orderId, "pending");

    expect(updated?.status).toBe("pending");
    expect(await eventRows(orderId)).toHaveLength(0);
    expect(await stockOf(productId)).toBe(10);
    expect(await countDocs("notifications")).toBe(0);
  });
});

describe("createOrder", () => {
  it("creates new orders as pending with a pending event", async () => {
    const userId = await insertUser("owner@test.com");
    const productId = await insertProduct("Case", 10, 15);

    const created = await orders.createOrder({ userId }, {
      items: [{ productId, quantity: 2 }],
      totalAmount: 30,
      paymentIntentId: "pi_new",
      shippingMethod: "standard",
      shippingAddress: {
        street: "Main 1",
        city: "Springfield",
        state: "SP",
        zipCode: "10001",
        country: "US",
      },
    });

    expect(created.status).toBe("pending");
    expect(created.events.map((event) => event.status)).toEqual(["pending"]);
    expect(await stockOf(productId)).toBe(8);
    expect(await orderStatus(created.id)).toBe("pending");
  });
});
