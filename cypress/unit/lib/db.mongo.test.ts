// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { MongoServerError } from "mongodb";
import { ensureIndexes, isDuplicateKey, mongoDbName } from "@/lib/db";
import { nextId } from "@/lib/ids";
import { withTransaction } from "@/lib/tx";
import * as orders from "@/lib/orders";
import * as products from "@/lib/products";
import * as users from "@/lib/users";
import * as variants from "@/lib/variants";
import {
  closeDatabase,
  countDocs,
  findDoc,
  insertDoc,
  resetDatabase,
  testDb,
} from "../../support/mongo";

const TS = "2026-01-01T00:00:00.000Z";
const address = {
  street: "1 Main St",
  city: "Springfield",
  state: "SP",
  zipCode: "10001",
  country: "USA",
};

beforeEach(resetDatabase);
afterAll(closeDatabase);

async function makeProduct(price: number, stock: number): Promise<number> {
  const id = await insertDoc("products", {
    name: `Product ${price}`,
    description: "Test product",
    price,
    category: "cases",
    stock,
    img: "/p.jpg",
    created_at: TS,
    updated_at: TS,
  });
  await insertDoc("product_variants", {
    product_id: id,
    name: "Default",
    sku: `P${id}-DEFAULT`,
    price,
    stock,
    img: "/p.jpg",
    active: true,
    created_at: TS,
    updated_at: TS,
  });
  return id;
}

describe("Mongo connection foundation", () => {
  it("creates the documented indexes idempotently", async () => {
    const db = await testDb();
    await ensureIndexes(db);
    const first = await Promise.all(
      ["users", "orders", "cart_items", "coupons"].map(async (name) =>
        (await db.collection(name).indexes()).map((index) => index.name).sort(),
      ),
    );
    await ensureIndexes(db);
    const second = await Promise.all(
      ["users", "orders", "cart_items", "coupons"].map(async (name) =>
        (await db.collection(name).indexes()).map((index) => index.name).sort(),
      ),
    );
    expect(second).toEqual(first);

    const userIndexes = await db.collection("users").indexes();
    const email = userIndexes.find((index) => index.name === "users_email_unique");
    expect(email).toMatchObject({ unique: true, key: { email: 1 } });
    expect(mongoDbName()).toMatch(/^mobilegear_test_/);
  });

  it("allocates monotonic, unique numeric ids", async () => {
    const first = await nextId("orders");
    const second = await nextId("orders");
    const third = await nextId("orders");
    expect(second).toBeGreaterThan(first);
    expect(third).toBeGreaterThan(second);

    const raced = await Promise.all(Array.from({ length: 10 }, () => nextId("orders")));
    expect(new Set(raced).size).toBe(raced.length);
    expect(Math.min(...raced)).toBeGreaterThan(third);
  });

  it("accepts and assembles a guest order with a null user id", async () => {
    const productId = await makeProduct(19.99, 10);
    const created = await orders.createOrder(
      { userId: null, guestEmail: "Legacy@Example.com" },
      {
        items: [{ productId, quantity: 1 }],
        totalAmount: 19.99,
        paymentIntentId: "pi_legacy",
        shippingAddress: address,
      },
    );

    expect(created.userId).toBeNull();
    expect(created.guestEmail).toBe("legacy@example.com");

    const row = await findDoc<{ user_id: number | null; guest_email: string }>("orders", {
      _id: created.id,
    });
    expect(row).toMatchObject({ user_id: null, guest_email: "legacy@example.com" });

    const assembled = await orders.getOrderById(created.id);
    expect(assembled?.id).toBe(created.id);
    expect(assembled?.guestEmail).toBe("legacy@example.com");
    expect(assembled?.items).toHaveLength(1);
  });

  it("rejects an over-stock order before writing anything", async () => {
    const productId = await makeProduct(10, 3);

    await expect(
      orders.createOrder(
        { userId: null, guestEmail: "guest@example.com" },
        {
          items: [{ productId, quantity: 5 }],
          totalAmount: 50,
          paymentIntentId: "pi_abort",
          shippingAddress: address,
        },
      ),
    ).rejects.toThrow(/Insufficient stock/);

    expect(await countDocs("orders")).toBe(0);
    expect(await countDocs("cart_items")).toBe(0);
    expect(await countDocs("shipping_addresses")).toBe(0);
    expect(await countDocs("order_events")).toBe(0);
    const product = await findDoc<{ stock: number }>("products", { _id: productId });
    expect(product?.stock).toBe(3);
  });

  it("lets exactly one of two racing checkouts win the last unit", async () => {
    const productId = await makeProduct(10, 1);
    const payload = (email: string) => ({
      items: [{ productId, quantity: 1 }],
      totalAmount: 10,
      paymentIntentId: `pi_${email}`,
      shippingAddress: address,
    });

    const results = await Promise.allSettled([
      orders.createOrder({ userId: null, guestEmail: "first@example.com" }, payload("first")),
      orders.createOrder({ userId: null, guestEmail: "second@example.com" }, payload("second")),
    ]);

    const fulfilled = results.filter(
      (result): result is PromiseFulfilledResult<Awaited<ReturnType<typeof orders.createOrder>>> =>
        result.status === "fulfilled",
    );
    const rejected = results.filter(
      (result): result is PromiseRejectedResult => result.status === "rejected",
    );
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0].reason).toMatchObject({
      status: 400,
      message: `Insufficient stock for product ${productId}`,
    });

    // The losing transaction must leave no partial order behind.
    expect(await countDocs("orders")).toBe(1);
    expect(await countDocs("shipping_addresses")).toBe(1);
    expect(await countDocs("cart_items")).toBe(1);
    expect(await countDocs("order_events")).toBe(1);
    const variant = await findDoc<{ stock: number }>("product_variants", {
      product_id: productId,
    });
    expect(variant?.stock).toBe(0);
    const product = await findDoc<{ stock: number }>("products", { _id: productId });
    expect(product?.stock).toBe(0);
  });

  it("rolls back raw writes that throw inside withTransaction", async () => {
    await expect(
      withTransaction(async (session) => {
        const db = await testDb();
        await db.collection<{ _id: number; [key: string]: unknown }>("products").insertOne(
          {
            _id: 999,
            name: "Ghost",
            description: "should roll back",
            price: 1,
            category: "cases",
            stock: 1,
            img: "/g.jpg",
            created_at: TS,
            updated_at: TS,
          },
          { session },
        );
        throw new Error("abort");
      }),
    ).rejects.toThrow("abort");
    expect(await countDocs("products")).toBe(0);
  });

  it("maps duplicate keys to the documented errors", async () => {
    await users.createUser({
      email: "dupe@example.com",
      password: "hash",
      firstName: "Dupe",
      lastName: "User",
    });
    let emailError: unknown;
    try {
      await users.createUser({
        email: "dupe@example.com",
        password: "hash",
        firstName: "Dupe",
        lastName: "Two",
      });
    } catch (error) {
      emailError = error;
    }
    expect(emailError).toBeInstanceOf(orders.ShopError);
    expect(emailError).toMatchObject({
      status: 400,
      message: "An account with this email already exists.",
    });

    const product = await products.createProduct({
      name: "Phone",
      description: "desc",
      price: 100,
      category: "cases",
      stock: 5,
      img: "/p.jpg",
    });
    await variants.createVariant(product.id, {
      name: "Blue",
      sku: "DUPE-SKU",
      price: 110,
      stock: 2,
    });
    let skuError: unknown;
    try {
      await variants.createVariant(product.id, {
        name: "Blue 2",
        sku: "dupe-sku",
        price: 110,
        stock: 2,
      });
    } catch (error) {
      skuError = error;
    }
    expect(skuError).toBeInstanceOf(variants.VariantError);
    expect(skuError).toMatchObject({
      status: 409,
      message: "A variant with this SKU already exists",
    });

    expect(isDuplicateKey(new MongoServerError({ code: 11000, message: "E11000" }))).toBe(true);
    expect(isDuplicateKey(new Error("nope"))).toBe(false);
  });
});
