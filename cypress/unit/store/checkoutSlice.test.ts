import { describe, it, expect, vi, beforeEach } from "vitest";
import checkoutReducer, {
  setShippingAddress,
  setCoupon,
  clearCoupon,
  setGuestEmail,
  resetCheckout,
} from "@/store/slices/checkoutSlice";

const mockAddress = {
  street: "123 Main St",
  city: "Springfield",
  state: "IL",
  zipCode: "62704",
  country: "US",
};

const initialState = {
  isLoading: false,
  error: null,
  clientSecret: null,
  shippingAddress: null,
  coupon: null,
  shippingMethod: "standard",
  guestEmail: "",
  success: false,
};

describe("checkoutSlice", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("returns the initial state", () => {
    expect(checkoutReducer(undefined, { type: "unknown" })).toEqual(initialState);
  });

  describe("setShippingAddress", () => {
    it("sets the shipping address", () => {
      const state = checkoutReducer(initialState, setShippingAddress(mockAddress));
      expect(state.shippingAddress).toEqual(mockAddress);
    });

    it("persists the address to localStorage", () => {
      const spy = vi.spyOn(Storage.prototype, "setItem");
      checkoutReducer(initialState, setShippingAddress(mockAddress));
      expect(spy).toHaveBeenCalledWith("checkoutState", expect.stringContaining("123 Main St"));
      spy.mockRestore();
    });
  });

  describe("setCoupon", () => {
    it("sets and clears the applied coupon", () => {
      const withCoupon = checkoutReducer(
        initialState,
        setCoupon({ code: "WELCOME10", discount: 10, kind: "percent" }),
      );
      expect(withCoupon.coupon).toEqual({ code: "WELCOME10", discount: 10, kind: "percent" });
      const cleared = checkoutReducer(withCoupon, clearCoupon());
      expect(cleared.coupon).toBeNull();
    });
  });

  describe("setGuestEmail", () => {
    it("sets and persists the guest email", () => {
      const spy = vi.spyOn(Storage.prototype, "setItem");
      const state = checkoutReducer(initialState, setGuestEmail("guest@example.com"));
      expect(state.guestEmail).toBe("guest@example.com");
      expect(spy).toHaveBeenCalledWith(
        "checkoutState",
        expect.stringContaining("guest@example.com"),
      );
      spy.mockRestore();
    });
  });

  describe("resetCheckout", () => {
    it("resets the state", () => {
      const dirtyState = {
        isLoading: true,
        error: "something went wrong",
        clientSecret: "secret_123",
        shippingAddress: mockAddress,
        coupon: { code: "WELCOME10", discount: 10, kind: "percent" as const },
        shippingMethod: "express",
        guestEmail: "guest@example.com",
        success: true,
      };
      const state = checkoutReducer(dirtyState, resetCheckout());
      expect(state.isLoading).toBe(false);
      expect(state.error).toBeNull();
      expect(state.clientSecret).toBeNull();
      expect(state.coupon).toBeNull();
      expect(state.guestEmail).toBe("");
      expect(state.success).toBe(false);
    });

    it("removes checkoutState from localStorage", () => {
      const spy = vi.spyOn(Storage.prototype, "removeItem");
      checkoutReducer(initialState, resetCheckout());
      expect(spy).toHaveBeenCalledWith("checkoutState");
      spy.mockRestore();
    });
  });
});
