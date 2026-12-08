// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import * as users from "@/lib/users";
import * as products from "@/lib/products";
import * as reviews from "@/lib/reviews";
import * as reports from "@/lib/reports";
import { escapeRegex, searchRegex, MAX_SEARCH_LENGTH } from "@/lib/search";
import {
  closeDatabase,
  insertDoc,
  resetDatabase,
  testDb,
} from "../../support/mongo";

const TS = "2026-01-01T00:00:00.000Z";

beforeEach(resetDatabase);
afterAll(closeDatabase);

async function addUser(email: string, first: string, last: string): Promise<number> {
  return insertDoc("users", {
    email,
    password: "hash",
    first_name: first,
    last_name: last,
    role: "user",
    created_at: TS,
    updated_at: TS,
  });
}

async function addProduct(
  name: string,
  price: number,
  stock: number,
  category = "cases",
): Promise<number> {
  return insertDoc("products", {
    name,
    description: `${name} desc`,
    price,
    category,
    stock,
    img: "/p.jpg",
    created_at: TS,
    updated_at: TS,
  });
}

async function addOrder(
  userId: number | null,
  {
    status = "completed",
    total = 10,
    discount = 0,
    createdAt = TS,
  }: { status?: string; total?: number; discount?: number; createdAt?: string } = {},
): Promise<number> {
  return insertDoc("orders", {
    user_id: userId,
    status,
    total,
    payment_intent_id: "pi_test",
    shipping_address_id: 1,
    coupon_code: "",
    discount,
    tracking_ref: "",
    shipping_method: "standard",
    shipping_cost: 0,
    guest_email: userId === null ? "guest@example.com" : "",
    created_at: createdAt,
    updated_at: createdAt,
  });
}

async function addLine(
  orderId: number,
  productId: number,
  quantity: number,
  price: number,
): Promise<void> {
  await insertDoc("cart_items", {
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

describe("listUsersWithStats", () => {
  it("orders by id asc, rounds spend to 2dp and excludes cancelled orders", async () => {
    const ann = await addUser("ann@example.com", "Ann", "One");
    const bob = await addUser("bob@example.com", "Bob", "Two");
    await addOrder(ann, { total: 0.1 });
    await addOrder(ann, { total: 0.2 });
    await addOrder(ann, { status: "cancelled", total: 99 });
    await addOrder(bob, { total: 5 });

    const rows = await users.listUsersWithStats();

    expect(rows.map((row) => row.id)).toEqual([ann, bob]);
    expect(rows[0]).toMatchObject({ email: "ann@example.com", orders: 2, spent: 0.3 });
    expect(rows[1]).toMatchObject({ email: "bob@example.com", orders: 1, spent: 5 });
    // The cancelled 99 must not be in the spend.
    expect(rows[0].spent).toBeLessThan(1);
  });

  it("matches the search term case-insensitively on name and email", async () => {
    await addUser("ann@example.com", "Ann", "One");
    const bob = await addUser("bob@example.com", "Bob", "Two");

    const rows = await users.listUsersWithStats("BOB");

    expect(rows).toHaveLength(1);
    expect(rows[0].id).toBe(bob);
  });
});

describe("inventorySnapshot", () => {
  it("sorts low stock by stock then id and computes stats", async () => {
    const first = await addProduct("Three", 10, 3);
    const second = await addProduct("One", 20, 1);
    const third = await addProduct("Zero", 30, 0);

    const snapshot = await products.inventorySnapshot(3);

    expect(snapshot.lowStock.map((row) => row.id)).toEqual([third, second, first]);
    expect(snapshot.lowStock[0]).toMatchObject({
      id: third,
      name: "Zero",
      stock: 0,
      price: 30,
      category: "cases",
      createdAt: TS,
    });
    expect(snapshot.stats).toEqual({
      products: 3,
      units: 4,
      outOfStock: 1,
      inventoryValue: 50,
    });
  });

  it("returns zero defaults and an empty list on an empty database", async () => {
    const snapshot = await products.inventorySnapshot(5);

    expect(snapshot.lowStock).toEqual([]);
    expect(snapshot.stats).toEqual({
      products: 0,
      units: 0,
      outOfStock: 0,
      inventoryValue: 0,
    });
  });
});

describe("listReviewsForAdmin", () => {
  it("orders by id desc, keeps full-name authors and filters by rating", async () => {
    const productId = await addProduct("Phone", 100, 5);
    const ada = await addUser("ada@example.com", "Ada", "Lovelace");
    await insertDoc("reviews", {
      product_id: productId,
      user_id: ada,
      rating: 5,
      title: "Great",
      body: "Lovely",
      created_at: TS,
      updated_at: TS,
    });

    const adminRows = await reviews.listReviewsForAdmin(1);
    expect(adminRows).toHaveLength(1);
    expect(adminRows[0]).toMatchObject({
      productId,
      productName: "Phone",
      author: "Ada Lovelace",
      rating: 5,
    });

    // The product page keeps the abbreviated author format.
    const publicRows = await reviews.listReviews(productId);
    expect(publicRows.reviews[0].author).toBe("Ada L.");

    expect(await reviews.listReviewsForAdmin(5)).toHaveLength(1);
    expect(await reviews.listReviewsForAdmin(4)).toHaveLength(1);
    expect(await reviews.listReviewsForAdmin(6)).toHaveLength(0);
  });

  it("caps the result at 100 rows, newest first", async () => {
    const productId = await addProduct("Phone", 100, 5);
    const db = await testDb();
    const userDocs = Array.from({ length: 101 }, (_, index) => ({
      _id: index + 1,
      email: `user${index + 1}@example.com`,
      password: "hash",
      first_name: "First",
      last_name: `Last${index + 1}`,
      role: "user",
      created_at: TS,
      updated_at: TS,
    }));
    await db.collection<{ _id: number; [key: string]: unknown }>("users").insertMany(userDocs);
    await db
      .collection<{ _id: number; [key: string]: unknown }>("reviews")
      .insertMany(
        Array.from({ length: 101 }, (_, index) => ({
          _id: index + 1,
          product_id: productId,
          user_id: index + 1,
          rating: 5,
          title: `Review ${index + 1}`,
          body: "Body",
          created_at: TS,
          updated_at: TS,
        })),
      );

    const rows = await reviews.listReviewsForAdmin(1);

    expect(rows).toHaveLength(100);
    expect(rows[0].id).toBe(101);
    expect(rows[0].author).toBe("First Last101");
    expect(rows[99].id).toBe(2);
  });
});

describe("salesReport", () => {
  it("returns zeros and empty arrays on an empty database", async () => {
    const report = await reports.salesReport();

    expect(report).toEqual({
      revenue: 0,
      orders: 0,
      avgTicket: 0,
      discountGiven: 0,
      byDay: [],
      byCategory: [],
      topProducts: [],
      byStatus: [],
    });
  });

  it("buckets by day, excludes cancelled orders and ranks the top five products", async () => {
    const productsById: number[] = [];
    const categories = ["cases", "cases", "cables", "cables", "audio", "audio"];
    for (let index = 0; index < 6; index += 1) {
      productsById.push(
        await addProduct(`Product ${index + 1}`, (index + 1) * 10, 100, categories[index]),
      );
    }
    const today = new Date().toISOString();
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    // Six completed orders: 100..600 revenue, one per product.
    for (let index = 0; index < 6; index += 1) {
      const createdAt = index === 2 ? yesterday : today;
      const orderId = await addOrder(null, {
        total: (index + 1) * 100,
        createdAt,
      });
      await addLine(orderId, productsById[index], 10, (index + 1) * 10);
    }
    // A cancelled order must not contribute to revenue/category/top products.
    const cancelled = await addOrder(null, { status: "cancelled", total: 999, createdAt: today });
    await addLine(cancelled, productsById[0], 1, 10);

    const report = await reports.salesReport(30);

    expect(report.revenue).toBe(2100);
    expect(report.orders).toBe(6);
    expect(report.avgTicket).toBe(350);
    expect(report.discountGiven).toBe(0);
    expect(report.byDay).toEqual([
      { day: yesterday.slice(0, 10), revenue: 300, orders: 1 },
      { day: today.slice(0, 10), revenue: 1800, orders: 5 },
    ]);
    expect(report.byCategory).toEqual([
      { category: "audio", revenue: 1100, units: 20 },
      { category: "cables", revenue: 700, units: 20 },
      { category: "cases", revenue: 300, units: 20 },
    ]);
    expect(report.topProducts.map((entry) => entry.revenue)).toEqual([600, 500, 400, 300, 200]);
    expect(report.topProducts[0]).toMatchObject({ productId: productsById[5], units: 10 });
    expect(report.byStatus).toEqual([
      { status: "completed", count: 6 },
      { status: "cancelled", count: 1 },
    ]);
  });
});

describe("search regex", () => {
  it("escapes regex metacharacters so terms match literally", () => {
    expect(escapeRegex(".*+?^${}()|[]\\")).toBe("\\.\\*\\+\\?\\^\\$\\{\\}\\(\\)\\|\\[\\]\\\\");

    const dots = searchRegex(".*")!;
    expect(dots.test(".*")).toBe(true);
    expect(dots.test("anything")).toBe(false);

    const nested = searchRegex("(a+)+")!;
    expect(nested.test("(a+)+")).toBe(true);
    expect(nested.test("aaaa")).toBe(false);

    expect(searchRegex("%")!.test("%")).toBe(true);
    expect(searchRegex("%")!.test("Phone 50%")).toBe(true);
    expect(searchRegex("%")!.test("Phone")).toBe(false);

    expect(searchRegex("_")!.test("a_b")).toBe(true);
    expect(searchRegex("_")!.test("ab")).toBe(false);
  });

  it("trims, caps at 100 characters and treats blank input as no filter", () => {
    expect(searchRegex("   ")).toBeNull();
    expect(searchRegex("")).toBeNull();

    const long = searchRegex("x".repeat(10_000))!;
    expect(long.source).toHaveLength(MAX_SEARCH_LENGTH);
    expect(MAX_SEARCH_LENGTH).toBe(100);
    expect(long.test("x".repeat(100))).toBe(true);
  });
});
