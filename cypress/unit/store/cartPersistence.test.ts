import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { configureStore } from "@reduxjs/toolkit";
import cartReducer, {
  addToCart,
  clearCart,
  removeFromCart,
  CartItem,
} from "@/store/slices/cartSlice";
import { attachCartPersistence } from "@/store/cartPersistence";
import { CART_STORAGE_KEY } from "@/utils/cartStorage";
import { Product } from "@/interfaces/product";

const product: Product = {
  id: 1,
  name: "Phone Case",
  description: "A nice case",
  img: "/case.jpg",
  price: 19.99,
  category: "cases",
  stock: 10,
};

const cartItem: CartItem = { ...product, quantity: 2 };

const createStore = (items: CartItem[] = []) =>
  configureStore({
    reducer: { cart: cartReducer },
    preloadedState: {
      cart: {
        items,
        totalItems: items.reduce((sum, item) => sum + item.quantity, 0),
        totalPrice: items.reduce((sum, item) => sum + item.price * item.quantity, 0),
        notice: null,
      },
    },
  });

const readEnvelope = () =>
  JSON.parse(window.localStorage.getItem(CART_STORAGE_KEY) as string) as {
    version: number;
    items: CartItem[];
  };

describe("attachCartPersistence", () => {
  let detach: (() => void) | undefined;

  beforeEach(() => {
    window.localStorage.clear();
    detach = undefined;
  });

  afterEach(() => {
    detach?.();
    vi.restoreAllMocks();
  });

  it("writes the current cart immediately on attach", () => {
    const store = createStore([cartItem]);

    detach = attachCartPersistence(store);

    const envelope = readEnvelope();
    expect(envelope.version).toBe(1);
    expect(envelope.items).toHaveLength(1);
    expect(envelope.items[0]).toMatchObject({ id: 1, quantity: 2 });
  });

  it("writes the envelope when an item is added", () => {
    const store = createStore();
    detach = attachCartPersistence(store);
    expect(window.localStorage.getItem(CART_STORAGE_KEY)).toBeNull();

    store.dispatch(addToCart(product));

    const envelope = readEnvelope();
    expect(envelope.version).toBe(1);
    expect(envelope.items).toHaveLength(1);
    expect(envelope.items[0]).toMatchObject({ id: 1, quantity: 1 });
  });

  it("does not rewrite storage for an unrelated action", () => {
    const store = createStore([cartItem]);
    detach = attachCartPersistence(store);
    const setItemSpy = vi.spyOn(Storage.prototype, "setItem");

    store.dispatch({ type: "unrelated/action" });
    expect(setItemSpy).not.toHaveBeenCalled();

    store.dispatch(addToCart(product));
    expect(setItemSpy).toHaveBeenCalledTimes(1);
  });

  it("removes the key when the cart is cleared", () => {
    const store = createStore([cartItem]);
    detach = attachCartPersistence(store);
    expect(window.localStorage.getItem(CART_STORAGE_KEY)).not.toBeNull();

    store.dispatch(clearCart());

    expect(window.localStorage.getItem(CART_STORAGE_KEY)).toBeNull();
  });

  it("removes the key when the last item is removed", () => {
    const store = createStore([cartItem]);
    detach = attachCartPersistence(store);

    store.dispatch(removeFromCart(1));

    expect(window.localStorage.getItem(CART_STORAGE_KEY)).toBeNull();
  });

  it("keeps working when saving to storage fails", () => {
    const store = createStore();
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota exceeded");
    });
    detach = attachCartPersistence(store);

    expect(() => store.dispatch(addToCart(product))).not.toThrow();
    expect(store.getState().cart.items).toHaveLength(1);
  });

  it("does not duplicate stored entries when attached twice", () => {
    const store = createStore();
    const detachFirst = attachCartPersistence(store);
    const detachSecond = attachCartPersistence(store);
    detach = () => {
      detachFirst();
      detachSecond();
    };

    store.dispatch(addToCart(product));
    store.dispatch(addToCart(product));

    const envelope = readEnvelope();
    expect(envelope.items).toHaveLength(1);
    expect(envelope.items[0].quantity).toBe(2);
  });

  it("stops writing after detach", () => {
    const store = createStore([cartItem]);
    const stop = attachCartPersistence(store);
    stop();

    store.dispatch(addToCart(product));

    expect(readEnvelope().items[0].quantity).toBe(2);
  });
});
