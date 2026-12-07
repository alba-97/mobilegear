// @vitest-environment node
import { describe, it, expect } from "vitest";
import { isCompleteShippingAddress, normalizeGuestEmail } from "@/lib/orders";

const validAddress = {
  street: "123 Main St",
  city: "Springfield",
  state: "IL",
  zipCode: "62704",
  country: "US",
};

describe("normalizeGuestEmail", () => {
  it("trims and lowercases a valid email", () => {
    expect(normalizeGuestEmail("  Guest@Example.COM  ")).toBe("guest@example.com");
  });

  it("accepts a valid email", () => {
    expect(normalizeGuestEmail("buyer@shop.example")).toBe("buyer@shop.example");
  });

  it("rejects an invalid email", () => {
    expect(normalizeGuestEmail("not-an-email")).toBeNull();
    expect(normalizeGuestEmail("missing@domain")).toBeNull();
    expect(normalizeGuestEmail("two@@example.com")).toBeNull();
  });

  it("rejects a missing or blank email", () => {
    expect(normalizeGuestEmail(undefined)).toBeNull();
    expect(normalizeGuestEmail("")).toBeNull();
    expect(normalizeGuestEmail("   ")).toBeNull();
  });

  it("rejects an email longer than 254 characters", () => {
    const longEmail = `${"a".repeat(250)}@example.com`;
    expect(longEmail.length).toBeGreaterThan(254);
    expect(normalizeGuestEmail(longEmail)).toBeNull();
  });
});

describe("isCompleteShippingAddress", () => {
  it("accepts a complete address", () => {
    expect(isCompleteShippingAddress(validAddress)).toBe(true);
  });

  it("rejects a missing address", () => {
    expect(isCompleteShippingAddress(undefined)).toBe(false);
    expect(isCompleteShippingAddress(null)).toBe(false);
  });

  it("rejects each missing field", () => {
    for (const field of ["street", "city", "state", "zipCode", "country"] as const) {
      const { [field]: removed, ...partial } = validAddress;
      void removed;
      expect(isCompleteShippingAddress(partial)).toBe(false);
    }
  });

  it("rejects each blank field", () => {
    for (const field of ["street", "city", "state", "zipCode", "country"] as const) {
      expect(isCompleteShippingAddress({ ...validAddress, [field]: "   " })).toBe(false);
    }
  });
});
