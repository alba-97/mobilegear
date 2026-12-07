import { describe, it, expect } from "vitest";
import {
  FREE_SHIPPING_THRESHOLD,
  SHIPPING_METHODS,
  freeShippingLabel,
  shippingMethod,
  shippingCost,
} from "@/lib/shipping";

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

  it("derives the free-shipping threshold from the standard cost", () => {
    expect(FREE_SHIPPING_THRESHOLD).toBe(shippingCost("standard"));
  });

  it("labels free shipping for zero and positive thresholds", () => {
    expect(freeShippingLabel(0)).toBe("Free standard shipping");
    expect(freeShippingLabel(50)).toBe("Free shipping over $50.00");
  });
});
