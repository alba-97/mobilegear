// @vitest-environment node
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

type DbModule = typeof import("@/lib/db");
type OrdersModule = typeof import("@/lib/orders");

let dir: string;
let dbModule: DbModule;
let ordersModule: OrdersModule;
let userId: number;

const stamp = "2026-01-01T00:00:00.000Z";

const address = {
  street: "1 Main St",
  city: "Springfield",
  state: "SP",
  zipCode: "10001",
  country: "USA",
};

function makeProduct(price: number, stock: number): number {
  const db = dbModule.getDb();
  const id = Number(
    db
      .prepare(
        "INSERT INTO products (name, description, price, category, stock, img, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      )
      .run(
        `Product ${price}-${stock}`,
        "Test product",
        price,
        "cases",
        stock,
        "/p.jpg",
        stamp,
        stamp,
      ).lastInsertRowid,
  );
  db.prepare(
    "INSERT INTO product_variants (product_id, name, sku, price, stock, img, active, created_at, updated_at) VALUES (?, 'Default', ?, ?, ?, '/p.jpg', 1, ?, ?)",
  ).run(id, `P${id}-DEFAULT`, price, stock, stamp, stamp);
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

function expectShopError(fn: () => unknown, status: number, message: string): void {
  try {
    fn();
    throw new Error("Expected ShopError to be thrown");
  } catch (error) {
    expect(error).toMatchObject({ status, message });
  }
}

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "mg-guest-orders-"));
  process.env.MG_DB_PATH = join(dir, "guest.db");
  vi.resetModules();
  dbModule = await import("@/lib/db");
  ordersModule = await import("@/lib/orders");
  const db = dbModule.getDb();
  userId = Number(
    db
      .prepare(
        "INSERT INTO users (email, password, first_name, last_name, role, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      )
      .run("buyer@example.com", "hash", "Buyer", "One", "user", stamp, stamp).lastInsertRowid,
  );
});

afterAll(() => {
  delete process.env.MG_DB_PATH;
  if (dir) rmSync(dir, { recursive: true, force: true });
});

describe("createOrder guest buyer", () => {
  it("creates a guest order with a normalized email and decremented stock", () => {
    const productId = makeProduct(19.99, 20);
    const order = ordersModule.createOrder(
      { userId: null, guestEmail: "  Guest@Example.COM " },
      input(productId, 2, 39.98),
    );

    expect(order.userId).toBeNull();
    expect(order.guestEmail).toBe("guest@example.com");
    expect(order.total).toBeCloseTo(39.98, 2);

    const row = dbModule
      .getDb()
      .prepare("SELECT user_id, guest_email, total FROM orders WHERE id = ?")
      .get(order.id) as { user_id: number | null; guest_email: string; total: number };
    expect(row.user_id).toBeNull();
    expect(row.guest_email).toBe("guest@example.com");
    expect(row.total).toBeCloseTo(39.98, 2);

    const product = dbModule
      .getDb()
      .prepare("SELECT stock FROM products WHERE id = ?")
      .get(productId) as { stock: number };
    expect(product.stock).toBe(18);
  });

  it("creates an authenticated order without a guest email", () => {
    const productId = makeProduct(10, 20);
    const order = ordersModule.createOrder({ userId }, input(productId, 1, 10));

    expect(order.userId).toBe(userId);
    expect("guestEmail" in order).toBe(false);

    const row = dbModule
      .getDb()
      .prepare("SELECT user_id, guest_email FROM orders WHERE id = ?")
      .get(order.id) as { user_id: number | null; guest_email: string };
    expect(row.user_id).toBe(userId);
    expect(row.guest_email).toBe("");
  });

  it("rejects an invalid guest email", () => {
    const productId = makeProduct(10, 20);
    expectShopError(
      () =>
        ordersModule.createOrder(
          { userId: null, guestEmail: "not-an-email" },
          input(productId, 1, 10),
        ),
      400,
      "A valid email address is required for guest checkout",
    );
  });

  it("rejects a missing guest email", () => {
    const productId = makeProduct(10, 20);
    expectShopError(
      () => ordersModule.createOrder({ userId: null, guestEmail: "  " }, input(productId, 1, 10)),
      400,
      "A valid email address is required for guest checkout",
    );
  });

  it("rejects an incomplete shipping address for any buyer", () => {
    const productId = makeProduct(10, 20);
    const guestInput = {
      ...input(productId, 1, 10),
      shippingAddress: { ...address, city: "  " },
    };
    expectShopError(
      () => ordersModule.createOrder({ userId: null, guestEmail: "guest@example.com" }, guestInput),
      400,
      "A complete shipping address is required",
    );
    expectShopError(
      () => ordersModule.createOrder({ userId }, guestInput),
      400,
      "A complete shipping address is required",
    );
  });

  it("rejects a client total that does not match the computed total", () => {
    const productId = makeProduct(10, 20);
    expectShopError(
      () =>
        ordersModule.createOrder(
          { userId: null, guestEmail: "guest@example.com" },
          input(productId, 1, 1),
        ),
      400,
      "Order total does not match",
    );
  });

  it("rejects a quantity above available stock", () => {
    const productId = makeProduct(10, 1);
    expectShopError(
      () =>
        ordersModule.createOrder(
          { userId: null, guestEmail: "guest@example.com" },
          input(productId, 2, 20),
        ),
      400,
      `Insufficient stock for product ${productId}`,
    );
  });

  it("writes no notification row for a guest order", () => {
    const productId = makeProduct(10, 20);
    const before = dbModule
      .getDb()
      .prepare("SELECT COUNT(*) AS count FROM notifications")
      .get() as {
      count: number;
    };
    ordersModule.createOrder(
      { userId: null, guestEmail: "guest@example.com" },
      input(productId, 1, 10),
    );
    const after = dbModule.getDb().prepare("SELECT COUNT(*) AS count FROM notifications").get() as {
      count: number;
    };
    expect(after.count).toBe(before.count);
  });

  it("lists guest orders for admin queries but not user-scoped ones", () => {
    const productId = makeProduct(10, 20);
    const created = ordersModule.createOrder(
      { userId: null, guestEmail: "guest@example.com" },
      input(productId, 1, 10),
    );

    const adminList = ordersModule.listOrders({});
    expect(adminList.orders.some((order) => order.id === created.id)).toBe(true);
    expect(adminList.orders.find((order) => order.id === created.id)?.guestEmail).toBe(
      "guest@example.com",
    );

    const userList = ordersModule.listOrders({ userId });
    expect(userList.orders.some((order) => order.id === created.id)).toBe(false);
  });

  it("updates guest order status without a notification and without crashing", () => {
    const productId = makeProduct(10, 20);
    const created = ordersModule.createOrder(
      { userId: null, guestEmail: "guest@example.com" },
      input(productId, 1, 10),
    );
    const before = dbModule
      .getDb()
      .prepare("SELECT COUNT(*) AS count FROM notifications")
      .get() as {
      count: number;
    };

    const updated = ordersModule.updateOrderStatus(created.id, "shipped", "Left warehouse");

    expect(updated?.status).toBe("shipped");
    expect(updated?.trackingRef).toBeTruthy();
    expect(ordersModule.listOrderEvents(created.id).map((event) => event.status)).toContain(
      "shipped",
    );
    const after = dbModule.getDb().prepare("SELECT COUNT(*) AS count FROM notifications").get() as {
      count: number;
    };
    expect(after.count).toBe(before.count);
  });
});
