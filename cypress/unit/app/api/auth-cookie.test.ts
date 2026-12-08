// @vitest-environment node
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import { NextRequest } from "next/server";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as register } from "@/app/api/auth/register/route";
import { POST as logout } from "@/app/api/auth/logout/route";
import { closeDatabase, insertDoc, resetDatabase } from "../../../support/mongo";

const TS = "2026-01-01T00:00:00.000Z";

beforeEach(resetDatabase);
afterEach(() => vi.unstubAllEnvs());
afterAll(closeDatabase);

function post(path: string, body: unknown = {}): NextRequest {
  return new NextRequest(`http://localhost/api/auth/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function setCookie(response: Response): string {
  return response.headers.get("set-cookie") ?? "";
}

async function seedUser(email: string, password: string): Promise<void> {
  await insertDoc("users", {
    email,
    password: await bcrypt.hash(password, 4),
    first_name: "Test",
    last_name: "User",
    role: "user",
    created_at: TS,
    updated_at: TS,
  });
}

describe("session cookie attributes in production", () => {
  it("sets a Secure, HttpOnly, SameSite=Lax token cookie on login", async () => {
    vi.stubEnv("NODE_ENV", "production");
    await seedUser("cookie-login@example.com", "secret123");

    const response = await login(
      post("login", { email: "cookie-login@example.com", password: "secret123" }),
    );

    expect(response.status).toBe(200);
    const cookie = setCookie(response);
    expect(cookie).toContain("token=");
    expect(cookie).toMatch(/;\s*Secure/i);
    expect(cookie).toMatch(/;\s*HttpOnly/i);
    expect(cookie).toMatch(/;\s*SameSite=Lax/i);
    expect(cookie).toMatch(/;\s*Path=\//i);
  });

  it("sets the same attributes on register", async () => {
    vi.stubEnv("NODE_ENV", "production");

    const response = await register(
      post("register", {
        email: "cookie-register@example.com",
        password: "secret123",
        firstName: "Test",
        lastName: "User",
      }),
    );

    expect(response.status).toBe(201);
    const cookie = setCookie(response);
    expect(cookie).toContain("token=");
    expect(cookie).toMatch(/;\s*Secure/i);
    expect(cookie).toMatch(/;\s*HttpOnly/i);
    expect(cookie).toMatch(/;\s*SameSite=Lax/i);
    expect(cookie).toMatch(/;\s*Path=\//i);
  });

  it("clears the cookie on logout with the attributes used to set it", async () => {
    vi.stubEnv("NODE_ENV", "production");

    const response = await logout();
    const cookie = setCookie(response);

    expect(response.status).toBe(200);
    expect(cookie).toContain("token=;");
    expect(cookie).toMatch(/Max-Age=0/i);
    expect(cookie).toMatch(/;\s*Secure/i);
    expect(cookie).toMatch(/;\s*HttpOnly/i);
    expect(cookie).toMatch(/;\s*SameSite=Lax/i);
    expect(cookie).toMatch(/;\s*Path=\//i);
  });

  it("omits Secure outside production so local http dev still works", async () => {
    await seedUser("cookie-dev@example.com", "secret123");

    const response = await login(
      post("login", { email: "cookie-dev@example.com", password: "secret123" }),
    );

    expect(response.status).toBe(200);
    const cookie = setCookie(response);
    expect(cookie).not.toMatch(/;\s*Secure/i);
    expect(cookie).toMatch(/;\s*HttpOnly/i);
    expect(cookie).toMatch(/;\s*SameSite=Lax/i);
  });
});
