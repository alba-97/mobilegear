// @vitest-environment node
import { describe, it, expect } from "vitest";
import { readOrderAccess, signOrderAccess } from "@/lib/orderAccess";
import { signSession } from "@/lib/session";

describe("order access tokens", () => {
  it("round-trips a signed token to its order id", async () => {
    const token = await signOrderAccess(42);
    expect(await readOrderAccess(token)).toBe(42);
  });

  it("never resolves to a different order id", async () => {
    const token = await signOrderAccess(7);
    expect(await readOrderAccess(token)).toBe(7);
    expect(await readOrderAccess(token)).not.toBe(8);
  });

  it("returns null for a garbage token", async () => {
    expect(await readOrderAccess("not.a.jwt")).toBeNull();
  });

  it("rejects a session-format token signed with the session secret", async () => {
    const sessionToken = await signSession({ id: 7, email: "user@example.com", role: "user" });
    expect(await readOrderAccess(sessionToken)).toBeNull();
  });

  it("rejects a tampered signature", async () => {
    const token = await signOrderAccess(7);
    const [header, payload] = token.split(".");
    const tampered = `${header}.${payload}.tampered-signature`;
    expect(await readOrderAccess(tampered)).toBeNull();
  });

  it("returns null for an expired token", async () => {
    const expiredAt = Math.floor(Date.now() / 1000) - 60;
    const token = await signOrderAccess(7, expiredAt);
    expect(await readOrderAccess(token)).toBeNull();
  });

  it("returns null when no token is provided", async () => {
    expect(await readOrderAccess(undefined)).toBeNull();
    expect(await readOrderAccess("")).toBeNull();
    expect(await readOrderAccess(null)).toBeNull();
  });
});
