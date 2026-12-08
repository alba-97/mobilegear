import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  CART_STORAGE_KEY,
  CART_STORAGE_VERSION,
  loadCart,
  saveCart,
  clearStoredCart,
} from "@/utils/cartStorage";
import { CartItem } from "@/store/slices/cartSlice";

const makeItem = (overrides: Partial<CartItem> = {}): CartItem => ({
  id: 1,
  name: "Phone Case",
  description: "A nice case",
  img: "/case.jpg",
  price: 19.99,
  category: "cases",
  stock: 10,
  quantity: 2,
  ...overrides,
});

const writeEnvelope = (payload: unknown) =>
  window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(payload));

describe("cartStorage", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("round-trips the cart under a versioned envelope", () => {
    const items = [makeItem(), makeItem({ id: 2, name: "Screen Protector" })];

    saveCart(items);

    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    expect(raw).not.toBeNull();
    expect(JSON.parse(raw as string)).toEqual({ version: CART_STORAGE_VERSION, items });
    expect(loadCart()).toEqual(items);
  });

  it("removes the key when saving an empty cart", () => {
    saveCart([makeItem()]);
    expect(window.localStorage.getItem(CART_STORAGE_KEY)).not.toBeNull();

    saveCart([]);

    expect(window.localStorage.getItem(CART_STORAGE_KEY)).toBeNull();
  });

  it("ignores corrupt JSON and removes the key", () => {
    window.localStorage.setItem(CART_STORAGE_KEY, "{");

    expect(loadCart()).toEqual([]);
    expect(window.localStorage.getItem(CART_STORAGE_KEY)).toBeNull();
  });

  it("ignores a bare array payload", () => {
    writeEnvelope([makeItem()]);

    expect(loadCart()).toEqual([]);
    expect(window.localStorage.getItem(CART_STORAGE_KEY)).toBeNull();
  });

  it("ignores a payload with version 0", () => {
    writeEnvelope({ version: 0, items: [makeItem()] });

    expect(loadCart()).toEqual([]);
    expect(window.localStorage.getItem(CART_STORAGE_KEY)).toBeNull();
  });

  it("ignores a payload with a missing version", () => {
    writeEnvelope({ items: [makeItem()] });

    expect(loadCart()).toEqual([]);
    expect(window.localStorage.getItem(CART_STORAGE_KEY)).toBeNull();
  });

  it("accepts an empty envelope without touching the key", () => {
    writeEnvelope({ version: CART_STORAGE_VERSION, items: [] });

    expect(loadCart()).toEqual([]);
    expect(window.localStorage.getItem(CART_STORAGE_KEY)).not.toBeNull();
  });

  it("drops malformed entries and floors fractional quantities", () => {
    writeEnvelope({
      version: CART_STORAGE_VERSION,
      items: [
        makeItem({ quantity: 2.8 }),
        makeItem({ id: 0 }),
        makeItem({ id: -1 }),
        makeItem({ id: 3, name: "" }),
        makeItem({ id: 4, price: -1 }),
        makeItem({ id: 5, stock: 1.5 }),
        makeItem({ id: 6, description: 42 as unknown as string }),
        makeItem({ id: 7, img: null as unknown as string }),
        makeItem({ id: 8, category: undefined }),
        makeItem({ id: 9, quantity: Number.NaN }),
        "not-an-object",
        null,
      ],
    });

    const items = loadCart();

    expect(items).toHaveLength(1);
    expect(items[0].id).toBe(1);
    expect(items[0].quantity).toBe(2);
  });

  it("drops entries with zero or negative quantities", () => {
    writeEnvelope({
      version: CART_STORAGE_VERSION,
      items: [makeItem({ id: 1, quantity: 0 }), makeItem({ id: 2, quantity: -1 })],
    });

    expect(loadCart()).toEqual([]);
  });

  it("keeps the first entry for a duplicate id", () => {
    writeEnvelope({
      version: CART_STORAGE_VERSION,
      items: [makeItem({ quantity: 2, name: "First" }), makeItem({ quantity: 9, name: "Second" })],
    });

    const items = loadCart();

    expect(items).toHaveLength(1);
    expect(items[0].name).toBe("First");
    expect(items[0].quantity).toBe(2);
  });

  it("does not throw when reading storage throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("storage disabled");
    });

    expect(() => loadCart()).not.toThrow();
    expect(loadCart()).toEqual([]);
  });

  it("does not throw when writing storage throws", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota exceeded");
    });

    expect(() => saveCart([makeItem()])).not.toThrow();
  });

  it("does not throw when removing storage throws", () => {
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("storage disabled");
    });

    expect(() => clearStoredCart()).not.toThrow();
  });

  it("clears the stored cart", () => {
    saveCart([makeItem()]);

    clearStoredCart();

    expect(loadCart()).toEqual([]);
    expect(window.localStorage.getItem(CART_STORAGE_KEY)).toBeNull();
  });

  it("returns [] and no-ops writes without a window", () => {
    vi.stubGlobal("window", undefined);

    expect(loadCart()).toEqual([]);
    expect(() => saveCart([makeItem()])).not.toThrow();
    expect(() => clearStoredCart()).not.toThrow();
  });
});
