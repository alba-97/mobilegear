// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as register } from "@/app/api/auth/register/route";
import { POST as validateCoupon } from "@/app/api/coupons/validate/route";
import { createUser, findUserByEmail } from "@/lib/users";
import { quoteDiscount, updateCoupon } from "@/lib/coupons";
import { closeDatabase, countDocs, insertDoc, resetDatabase } from "../../../support/mongo";

const TS = "2026-01-01T00:00:00.000Z";

beforeEach(resetDatabase);
afterAll(closeDatabase);

function post(url: string, body: unknown): NextRequest {
  return new NextRequest(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function addUser(email = "owner@example.com"): Promise<number> {
  return insertDoc("users", {
    email,
    password: "hash",
    first_name: "Owner",
    last_name: "User",
    role: "user",
    created_at: TS,
    updated_at: TS,
  });
}

describe("user lookup input validation", () => {
  it("never turns a non-string email into a Mongo filter", async () => {
    await addUser("owner@example.com");

    expect(await findUserByEmail({ $ne: null } as never)).toBeNull();
    expect(await findUserByEmail({ $regex: "^(a+)+$" } as never)).toBeNull();
    expect(await findUserByEmail("   ")).toBeNull();
    // A normal string still matches.
    expect(await findUserByEmail("owner@example.com")).not.toBeNull();
  });

  it("refuses to create a user with non-string fields", async () => {
    await expect(
      createUser({
        email: { $exists: false },
        password: "hash",
        firstName: "Bad",
        lastName: "Actor",
      } as never),
    ).rejects.toMatchObject({ status: 400, message: "Missing required fields" });
    expect(await countDocs("users")).toBe(0);
  });

  it("rejects object credentials on login with 400 instead of 500", async () => {
    await addUser("owner@example.com");

    const emailResponse = await login(
      post("http://localhost/api/auth/login", { email: { $ne: null }, password: "x" }),
    );
    expect(emailResponse.status).toBe(400);
    expect(await emailResponse.json()).toEqual({ message: "Invalid credentials" });

    const passwordResponse = await login(
      post("http://localhost/api/auth/login", {
        email: "owner@example.com",
        password: { $ne: null },
      }),
    );
    expect(passwordResponse.status).toBe(400);
    expect(await passwordResponse.json()).toEqual({ message: "Invalid credentials" });
  });

  it("rejects object fields on register with 400 and writes nothing", async () => {
    const response = await register(
      post("http://localhost/api/auth/register", {
        email: { $exists: false },
        password: "secret",
        firstName: "Bad",
        lastName: "Actor",
      }),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ message: "Missing required fields" });
    expect(await countDocs("users")).toBe(0);
  });
});

describe("coupon input validation", () => {
  it("returns 400 for a non-string coupon code instead of a 500", async () => {
    const response = await validateCoupon(
      post("http://localhost/api/coupons/validate", { code: {}, subtotal: 10 }),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ message: "Invalid coupon code" });
  });

  it("guards quoteDiscount and updateCoupon against non-string codes", async () => {
    await expect(quoteDiscount({} as never, 10)).rejects.toMatchObject({
      status: 400,
      message: "Invalid coupon code",
    });

    const id = await insertDoc("coupons", {
      code: "SAVE10",
      kind: "percent",
      value: 10,
      min_total: 0,
      starts_at: TS,
      ends_at: "2027-01-01T00:00:00.000Z",
      max_uses: 0,
      uses: 0,
      active: true,
      created_at: TS,
      updated_at: TS,
    });
    await expect(updateCoupon(id, { code: {} } as never)).rejects.toMatchObject({
      status: 400,
      message: "Code must be at least 3 characters",
    });
  });
});
