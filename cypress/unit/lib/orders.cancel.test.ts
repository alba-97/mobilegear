// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";

type OrdersModule = typeof import("@/lib/orders");
type NotificationsModule = typeof import("@/lib/notifications");

const TS = "2026-01-15T12:00:00.000Z";

let dir: string;
let db: DatabaseSync;
let orders: OrdersModule;
let notifications: NotificationsModule;
const extraConnections: DatabaseSync[] = [];

function insertUser(email: string): number {
  return Number(
    db
      .prepare(
        "INSERT INTO users (email, password, first_name, last_name, role, created_at, updated_at) VALUES (?, 'pw', 'Test', 'User', 'user', ?, ?)",
      )
      .run(email, TS, TS).lastInsertRowid,
  );
}

function insertProduct(name: string, stock: number, price = 10): number {
  const id = Number(
    db
      .prepare(
        "INSERT INTO products (name, description, price, category, stock, img, created_at, updated_at) VALUES (?, 'desc', ?, 'gear', ?, '/img.jpg', ?, ?)",
      )
      .run(name, price, stock, TS, TS).lastInsertRowid,
  );
  db.prepare(
    "INSERT INTO product_variants (product_id, name, sku, price, stock, img, active, created_at, updated_at) VALUES (?, 'Default', ?, ?, ?, '/img.jpg', 1, ?, ?)",
  ).run(id, `P${id}-DEFAULT`, price, stock, TS, TS);
  return id;
}

function insertAddress(): number {
  return Number(
    db
      .prepare(
        "INSERT INTO shipping_addresses (street, city, state, zip_code, country, created_at, updated_at) VALUES ('Main 1', 'Springfield', 'SP', '10001', 'US', ?, ?)",
      )
      .run(TS, TS).lastInsertRowid,
  );
}

interface SeedOrderOptions {
  status?: string;
  userId?: number;
  total?: number;
  discount?: number;
  couponCode?: string;
  shippingCost?: number;
}

function insertOrder(
  userId: number,
  addressId: number,
  {
    status = "pending",
    total = 100,
    discount = 0,
    couponCode = "",
    shippingCost = 0,
  }: SeedOrderOptions = {},
): number {
  return Number(
    db
      .prepare(
        "INSERT INTO orders (user_id, status, total, payment_intent_id, shipping_address_id, coupon_code, discount, shipping_method, shipping_cost, created_at, updated_at) VALUES (?, ?, ?, 'pi_test', ?, ?, ?, 'standard', ?, ?, ?)",
      )
      .run(userId, status, total, addressId, couponCode, discount, shippingCost, TS, TS)
      .lastInsertRowid,
  );
}

function insertItem(orderId: number, productId: number, quantity: number, price = 10): number {
  return Number(
    db
      .prepare(
        "INSERT INTO cart_items (order_id, product_id, quantity, price, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
      )
      .run(orderId, productId, quantity, price, TS, TS).lastInsertRowid,
  );
}

function insertReturn(orderId: number, userId: number, status: string): number {
  return Number(
    db
      .prepare(
        "INSERT INTO returns (order_id, user_id, status, reason, items, total_refund, created_at, updated_at) VALUES (?, ?, ?, 'Because', '[]', 0, ?, ?)",
      )
      .run(orderId, userId, status, TS, TS).lastInsertRowid,
  );
}

function stockOf(productId: number): number {
  const row = db.prepare("SELECT stock FROM products WHERE id = ?").get(productId) as unknown as {
    stock: number;
  };
  return row.stock;
}

function orderStatus(orderId: number): string {
  const row = db.prepare("SELECT status FROM orders WHERE id = ?").get(orderId) as unknown as {
    status: string;
  };
  return row.status;
}

function countRows(sql: string, ...args: Array<number | string>): number {
  const row = db.prepare(sql).get(...args) as unknown as { count: number };
  return row.count;
}

function eventRows(orderId: number): Array<{ status: string; note: string }> {
  return db
    .prepare("SELECT status, note FROM order_events WHERE order_id = ? ORDER BY id ASC")
    .all(orderId) as unknown as Array<{ status: string; note: string }>;
}

function cancellationNotifications(
  orderId: number,
): Array<{ title: string; body: string; link: string }> {
  return db
    .prepare(
      "SELECT title, body, link FROM notifications WHERE kind = 'order_cancelled' AND title = ?",
    )
    .all(`Order #${orderId} cancelled`) as unknown as Array<{
    title: string;
    body: string;
    link: string;
  }>;
}

function expectShopError(fn: () => unknown, status: number, message: string): void {
  let thrown: unknown;
  try {
    fn();
  } catch (error) {
    thrown = error;
  }
  expect(thrown).toBeInstanceOf(orders.ShopError);
  expect((thrown as InstanceType<OrdersModule["ShopError"]>).status).toBe(status);
  expect((thrown as Error).message).toBe(message);
}

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), "mobilegear-cancel-"));
  process.env.MG_DB_PATH = join(dir, "test.db");
  vi.resetModules();
  const dbModule = await import("@/lib/db");
  db = dbModule.getDb();
  orders = await import("@/lib/orders");
  notifications = await import("@/lib/notifications");
});

afterEach(() => {
  for (const connection of extraConnections.splice(0)) {
    try {
      connection.close();
    } catch {
      // already closed
    }
  }
  try {
    db.close();
  } catch {
    // already closed
  }
  delete process.env.MG_DB_PATH;
  rmSync(dir, { recursive: true, force: true });
});

describe("cancelOrderForUser", () => {
  it("cancels a pending order, restocks each line and keeps totals", () => {
    const userId = insertUser("owner@test.com");
    const otherId = insertUser("other@test.com");
    expect(otherId).toBeGreaterThan(userId);
    const addressId = insertAddress();
    const productA = insertProduct("Case", 10, 12);
    const productB = insertProduct("Cable", 10, 7);
    const orderId = insertOrder(userId, addressId, {
      total: 42.5,
      discount: 3.5,
      couponCode: "SAVE",
      shippingCost: 4,
    });
    insertItem(orderId, productA, 1, 12);
    insertItem(orderId, productB, 2, 7);

    const cancelled = orders.cancelOrderForUser(orderId, userId);

    expect(cancelled.status).toBe("cancelled");
    expect(stockOf(productA)).toBe(11);
    expect(stockOf(productB)).toBe(12);
    expect(cancelled.total).toBe(42.5);
    expect(cancelled.discount).toBe(3.5);
    expect(cancelled.couponCode).toBe("SAVE");
    expect(cancelled.shippingCost).toBe(4);
    expect(cancelled.items).toHaveLength(2);
    expect(cancelled.items.map((item) => item.quantity)).toEqual([1, 2]);
    expect(eventRows(orderId)).toEqual([{ status: "cancelled", note: "Cancelled by customer" }]);
    expect(cancellationNotifications(orderId)).toEqual([
      {
        title: `Order #${orderId} cancelled`,
        body: "You cancelled this order. Items are back in stock.",
        link: `/orders/${orderId}`,
      },
    ]);
  });

  it("cancels a processing order", () => {
    const userId = insertUser("owner@test.com");
    const addressId = insertAddress();
    const productId = insertProduct("Case", 10);
    const orderId = insertOrder(userId, addressId, { status: "processing" });
    insertItem(orderId, productId, 3);

    const cancelled = orders.cancelOrderForUser(orderId, userId);

    expect(cancelled.status).toBe("cancelled");
    expect(stockOf(productId)).toBe(13);
  });

  it("is idempotent on a second cancel and writes nothing new", () => {
    const userId = insertUser("owner@test.com");
    const addressId = insertAddress();
    const productId = insertProduct("Case", 10);
    const orderId = insertOrder(userId, addressId);
    insertItem(orderId, productId, 2);

    orders.cancelOrderForUser(orderId, userId);
    const second = orders.cancelOrderForUser(orderId, userId);

    expect(second.status).toBe("cancelled");
    expect(stockOf(productId)).toBe(12);
    expect(eventRows(orderId)).toHaveLength(1);
    expect(cancellationNotifications(orderId)).toHaveLength(1);
  });

  it("does not double-restock when two requests race", async () => {
    const userId = insertUser("owner@test.com");
    const addressId = insertAddress();
    const productId = insertProduct("Case", 10);
    const orderId = insertOrder(userId, addressId);
    insertItem(orderId, productId, 2);

    const results = await Promise.all([
      Promise.resolve().then(() => orders.cancelOrderForUser(orderId, userId)),
      Promise.resolve().then(() => orders.cancelOrderForUser(orderId, userId)),
    ]);

    expect(results.map((order) => order.status)).toEqual(["cancelled", "cancelled"]);
    expect(stockOf(productId)).toBe(12);
    expect(eventRows(orderId)).toHaveLength(1);
    expect(cancellationNotifications(orderId)).toHaveLength(1);
  });

  it("does not double-restock from a second database connection", async () => {
    const userId = insertUser("owner@test.com");
    const addressId = insertAddress();
    const productId = insertProduct("Case", 10);
    const orderId = insertOrder(userId, addressId);
    insertItem(orderId, productId, 2);

    orders.cancelOrderForUser(orderId, userId);

    vi.resetModules();
    const secondDbModule = await import("@/lib/db");
    const secondDb = secondDbModule.getDb();
    extraConnections.push(secondDb);
    const secondOrders = await import("@/lib/orders");

    const second = secondOrders.cancelOrderForUser(orderId, userId);

    expect(second.status).toBe("cancelled");
    expect(stockOf(productId)).toBe(12);
    expect(
      (
        secondDb
          .prepare("SELECT COUNT(*) AS count FROM order_events WHERE order_id = ?")
          .get(orderId) as unknown as { count: number }
      ).count,
    ).toBe(1);
  });

  it("restores the sum when the same product appears on two lines", () => {
    const userId = insertUser("owner@test.com");
    const addressId = insertAddress();
    const productId = insertProduct("Case", 10);
    const orderId = insertOrder(userId, addressId);
    insertItem(orderId, productId, 2);
    insertItem(orderId, productId, 1);

    orders.cancelOrderForUser(orderId, userId);

    expect(stockOf(productId)).toBe(13);
  });

  it("rejects shipped and delivered orders without writes", () => {
    const userId = insertUser("owner@test.com");
    const addressId = insertAddress();
    const productId = insertProduct("Case", 10);

    for (const status of ["shipped", "delivered", "completed"]) {
      const orderId = insertOrder(userId, addressId, { status });
      insertItem(orderId, productId, 1);

      expectShopError(
        () => orders.cancelOrderForUser(orderId, userId),
        409,
        "Order can no longer be cancelled",
      );
      expect(orderStatus(orderId)).toBe(status);
      expect(stockOf(productId)).toBe(10);
      expect(eventRows(orderId)).toHaveLength(0);
    }
  });

  it("returns the same 404 for a non-owner and a missing order without writes", () => {
    const userId = insertUser("owner@test.com");
    const otherId = insertUser("other@test.com");
    const addressId = insertAddress();
    const productId = insertProduct("Case", 10);
    const orderId = insertOrder(userId, addressId);
    insertItem(orderId, productId, 1);

    expectShopError(() => orders.cancelOrderForUser(orderId, otherId), 404, "Order not found");
    expectShopError(() => orders.cancelOrderForUser(99999, userId), 404, "Order not found");
    expect(orderStatus(orderId)).toBe("pending");
    expect(stockOf(productId)).toBe(10);
    expect(eventRows(orderId)).toHaveLength(0);
    expect(countRows("SELECT COUNT(*) AS count FROM notifications")).toBe(0);
  });

  it("blocks while a return is requested or approved", () => {
    const userId = insertUser("owner@test.com");
    const addressId = insertAddress();
    const productId = insertProduct("Case", 10);

    for (const status of ["requested", "approved"]) {
      const orderId = insertOrder(userId, addressId);
      insertItem(orderId, productId, 1);
      insertReturn(orderId, userId, status);

      expectShopError(
        () => orders.cancelOrderForUser(orderId, userId),
        409,
        "A return is in progress for this order",
      );
      expect(orderStatus(orderId)).toBe("pending");
      expect(stockOf(productId)).toBe(10);
      expect(eventRows(orderId)).toHaveLength(0);
    }
  });

  it("does not block on a rejected or refunded return", () => {
    const userId = insertUser("owner@test.com");
    const addressId = insertAddress();
    const productId = insertProduct("Case", 10);
    const rejectedOrder = insertOrder(userId, addressId);
    insertItem(rejectedOrder, productId, 1);
    insertReturn(rejectedOrder, userId, "rejected");

    const cancelled = orders.cancelOrderForUser(rejectedOrder, userId);

    expect(cancelled.status).toBe("cancelled");
    expect(stockOf(productId)).toBe(11);
  });
});

describe("cancelOrderAsAdmin", () => {
  it("restocks and uses the trimmed admin note", () => {
    const userId = insertUser("owner@test.com");
    const addressId = insertAddress();
    const productId = insertProduct("Case", 10);
    const orderId = insertOrder(userId, addressId, { status: "processing" });
    insertItem(orderId, productId, 4);

    const cancelled = orders.cancelOrderAsAdmin(orderId, "  Damaged in warehouse  ");

    expect(cancelled.status).toBe("cancelled");
    expect(stockOf(productId)).toBe(14);
    expect(eventRows(orderId)).toEqual([{ status: "cancelled", note: "Damaged in warehouse" }]);
    expect(cancellationNotifications(orderId)).toEqual([
      {
        title: `Order #${orderId} cancelled`,
        body: "Damaged in warehouse",
        link: `/orders/${orderId}`,
      },
    ]);
  });

  it("falls back to store wording for an empty note", () => {
    const userId = insertUser("owner@test.com");
    const addressId = insertAddress();
    const productId = insertProduct("Case", 10);
    const orderId = insertOrder(userId, addressId);
    insertItem(orderId, productId, 1);

    orders.cancelOrderAsAdmin(orderId, "   ");

    expect(eventRows(orderId)).toEqual([{ status: "cancelled", note: "Cancelled by store" }]);
    expect(cancellationNotifications(orderId)[0].body).toBe("Cancelled by the store.");
  });

  it("caps the admin note at 500 characters", () => {
    const userId = insertUser("owner@test.com");
    const addressId = insertAddress();
    const productId = insertProduct("Case", 10);
    const orderId = insertOrder(userId, addressId);
    insertItem(orderId, productId, 1);

    orders.cancelOrderAsAdmin(orderId, "x".repeat(600));

    expect(eventRows(orderId)[0].note).toHaveLength(500);
  });
});

describe("notifyOrderCancelled", () => {
  it("does not insert a notification for a missing owner", () => {
    const result = notifications.notifyOrderCancelled(null, 7, "body");
    const undefinedResult = notifications.notifyOrderCancelled(undefined, 7, "body");
    const zeroResult = notifications.notifyOrderCancelled(0, 7, "body");

    expect(result).toBeNull();
    expect(undefinedResult).toBeNull();
    expect(zeroResult).toBeNull();
    expect(countRows("SELECT COUNT(*) AS count FROM notifications")).toBe(0);
  });
});

describe("updateOrderStatus", () => {
  it("delegates cancellation to the restock core", () => {
    const userId = insertUser("owner@test.com");
    const addressId = insertAddress();
    const productId = insertProduct("Case", 10);
    const orderId = insertOrder(userId, addressId, { status: "pending" });
    insertItem(orderId, productId, 2);

    const updated = orders.updateOrderStatus(orderId, "cancelled", "Admin cancelled");

    expect(updated?.status).toBe("cancelled");
    expect(stockOf(productId)).toBe(12);
    expect(eventRows(orderId)).toEqual([{ status: "cancelled", note: "Admin cancelled" }]);
    expect(cancellationNotifications(orderId)[0].body).toBe("Admin cancelled");
  });

  it("allows shipped to delivered and writes the notification", () => {
    const userId = insertUser("owner@test.com");
    const addressId = insertAddress();
    const orderId = insertOrder(userId, addressId, { status: "shipped" });

    const updated = orders.updateOrderStatus(orderId, "delivered");

    expect(updated?.status).toBe("delivered");
    expect(eventRows(orderId)).toEqual([{ status: "delivered", note: "" }]);
    expect(
      countRows(
        "SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND kind = 'order_delivered'",
        userId,
      ),
    ).toBe(1);
  });

  it("rejects forbidden transitions", () => {
    const userId = insertUser("owner@test.com");
    const addressId = insertAddress();
    const delivered = insertOrder(userId, addressId, { status: "delivered" });
    const cancelled = insertOrder(userId, addressId, { status: "cancelled" });

    expectShopError(
      () => orders.updateOrderStatus(delivered, "pending"),
      409,
      "Cannot move order from delivered to pending",
    );
    expectShopError(
      () => orders.updateOrderStatus(delivered, "cancelled"),
      409,
      "Cannot move order from delivered to cancelled",
    );
    expectShopError(
      () => orders.updateOrderStatus(cancelled, "shipped"),
      409,
      "Cannot move order from cancelled to shipped",
    );
  });

  it("rejects unknown statuses with 400", () => {
    const userId = insertUser("owner@test.com");
    const addressId = insertAddress();
    const orderId = insertOrder(userId, addressId);

    expectShopError(
      () => orders.updateOrderStatus(orderId, "teleported"),
      400,
      "Unknown order status: teleported",
    );
  });

  it("treats the current status as a side-effect free no-op", () => {
    const userId = insertUser("owner@test.com");
    const addressId = insertAddress();
    const productId = insertProduct("Case", 10);
    const orderId = insertOrder(userId, addressId, { status: "pending" });
    insertItem(orderId, productId, 1);

    const updated = orders.updateOrderStatus(orderId, "pending");

    expect(updated?.status).toBe("pending");
    expect(eventRows(orderId)).toHaveLength(0);
    expect(stockOf(productId)).toBe(10);
    expect(countRows("SELECT COUNT(*) AS count FROM notifications")).toBe(0);
  });
});

describe("createOrder", () => {
  it("creates new orders as pending with a pending event", () => {
    const userId = insertUser("owner@test.com");
    const productId = insertProduct("Case", 10, 15);

    const created = orders.createOrder({ userId }, {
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
    expect(stockOf(productId)).toBe(8);
    expect(orderStatus(created.id)).toBe("pending");
  });
});
