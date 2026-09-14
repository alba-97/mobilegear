import { describe, it, expect } from "vitest";
import { SHIPPING_METHODS, shippingMethod, shippingCost } from "@/lib/shipping";

describe("shipping", () => {
  it("lists three methods with standard free", () => {
    expect(SHIPPING_METHODS).toHaveLength(3);
    expect(shippingCost("standard")).toBe(0);
    expect(shippingCost("express")).toBe(9.9);
    expect(shippingCost("pickup")).toBe(0);
  });

  it("falls back to standard for unknown ids", () => {
    expect(shippingMethod("drone").id).toBe("standard");
    expect(shippingMethod(undefined).id).toBe("standard");
    expect(shippingCost(undefined)).toBe(0);
  });
});
