import { describe, it, expect, vi, beforeEach } from "vitest";
import { configureStore } from "@reduxjs/toolkit";
import cartReducer, {
  addToCart,
  clearCart,
  dismissCartNotice,
  removeFromCart,
  rehydrateCart,
  CartItem,
} from "@/store/slices/cartSlice";
import { productService } from "@/services/product.service";
import { Product } from "@/interfaces/product";

vi.mock("@/services/product.service");
const mockedService = vi.mocked(productService, true);

const makeLine = (overrides: Partial<CartItem> = {}): CartItem => ({
  id: 1,
  name: "Stored Case",
  description: "Stored description",
  img: "/stored.jpg",
  price: 10,
  category: "cases",
  stock: 5,
  quantity: 2,
  ...overrides,
});

const makeProduct = (overrides: Partial<Product> = {}): Product => ({
  id: 1,
  name: "Fresh Case",
  description: "Fresh description",
  img: "/fresh.jpg",
  price: 12,
  category: "fresh-cases",
  stock: 8,
  ...overrides,
});

const createStore = () =>
  configureStore({
    reducer: { cart: cartReducer },
  });

const axiosError = (status: number) =>
  Object.assign(new Error(`Request failed with status ${status}`), {
    isAxiosError: true,
    response: { status },
  });

const createDeferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
};

describe("cart rehydration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it("refreshes snapshots and keeps quantities on the happy path", async () => {
    const first = makeLine({ id: 1, quantity: 2 });
    const second = makeLine({ id: 2, name: "Stored Screen", quantity: 1 });
    mockedService.getById
      .mockResolvedValueOnce(makeProduct({ id: 1, stock: 8, price: 12 }))
      .mockResolvedValueOnce(
        makeProduct({ id: 2, name: "Fresh Screen", stock: 4, price: 7, category: "glass" }),
      );
    const store = createStore();

    await store.dispatch(rehydrateCart([first, second]));

    const { items, totalItems, totalPrice, notice } = store.getState().cart;
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      id: 1,
      name: "Fresh Case",
      description: "Fresh description",
      img: "/fresh.jpg",
      price: 12,
      category: "fresh-cases",
      stock: 8,
      quantity: 2,
    });
    expect(items[1]).toMatchObject({ id: 2, name: "Fresh Screen", price: 7, quantity: 1 });
    expect(totalItems).toBe(3);
    expect(totalPrice).toBeCloseTo(31);
    expect(notice).toBeNull();
  });

  it("drops a missing product with a 404 and reports it", async () => {
    mockedService.getById.mockRejectedValueOnce(axiosError(404));
    const store = createStore();

    await store.dispatch(rehydrateCart([makeLine()]));

    const { items, notice } = store.getState().cart;
    expect(items).toHaveLength(0);
    expect(notice).toContain("1 item");
    expect(notice).toContain("Stored Case");
    expect(notice).toContain("no longer available");
  });

  it("drops an out-of-stock product and reports it", async () => {
    mockedService.getById.mockResolvedValueOnce(makeProduct({ stock: 0 }));
    const store = createStore();

    await store.dispatch(rehydrateCart([makeLine()]));

    const { items, notice } = store.getState().cart;
    expect(items).toHaveLength(0);
    expect(notice).toContain("Stored Case");
    expect(notice).toContain("out of stock");
  });

  it("clamps a stored quantity to current stock", async () => {
    mockedService.getById.mockResolvedValueOnce(makeProduct({ stock: 3, price: 5 }));
    const store = createStore();

    await store.dispatch(rehydrateCart([makeLine({ quantity: 99 })]));

    expect(store.getState().cart.items[0].quantity).toBe(3);
    expect(store.getState().cart.totalItems).toBe(3);
    expect(store.getState().cart.totalPrice).toBeCloseTo(15);
  });

  it("keeps the stored snapshot on a transient network error", async () => {
    const stored = makeLine();
    mockedService.getById.mockRejectedValueOnce(axiosError(500));
    const store = createStore();

    await store.dispatch(rehydrateCart([stored]));

    expect(store.getState().cart.items).toEqual([stored]);
    expect(store.getState().cart.notice).toBeNull();
  });

  it("resolves without service calls when the stored cart is empty", async () => {
    const store = createStore();

    await store.dispatch(rehydrateCart());

    expect(mockedService.getById).not.toHaveBeenCalled();
    expect(store.getState().cart).toEqual({
      items: [],
      totalItems: 0,
      totalPrice: 0,
      notice: null,
      rehydrating: false,
      removedDuringRehydrate: [],
      clearedDuringRehydrate: false,
    });
  });

  it("reads the stored cart when no payload is provided", async () => {
    window.localStorage.setItem(
      "mobilegear.cart.v1",
      JSON.stringify({ version: 1, items: [makeLine()] }),
    );
    mockedService.getById.mockResolvedValueOnce(makeProduct({ stock: 5 }));
    const store = createStore();

    await store.dispatch(rehydrateCart());

    expect(store.getState().cart.items[0].name).toBe("Fresh Case");
    expect(store.getState().cart.items[0].quantity).toBe(2);
  });

  it("merges rehydrated items with items added before hydration", async () => {
    mockedService.getById.mockResolvedValueOnce(makeProduct({ stock: 6, price: 10 }));
    const store = createStore();
    store.dispatch(addToCart({ ...makeProduct({ id: 1 }), stock: 6, price: 10 }));
    store.dispatch(addToCart({ ...makeProduct({ id: 1 }), stock: 6, price: 10 }));

    await store.dispatch(rehydrateCart([makeLine({ quantity: 1 }), makeLine({ id: 2 })]));

    const { items } = store.getState().cart;
    expect(items).toHaveLength(2);
    expect(items.find((item) => item.id === 1)?.quantity).toBe(2);
    expect(items.find((item) => item.id === 2)?.id).toBe(2);
  });

  it("caps a merged quantity at the refreshed stock", async () => {
    mockedService.getById.mockResolvedValueOnce(makeProduct({ stock: 3 }));
    const store = createStore();
    for (let i = 0; i < 3; i++) {
      store.dispatch(addToCart({ ...makeProduct({ id: 1 }), stock: 5 }));
    }

    await store.dispatch(rehydrateCart([makeLine({ quantity: 2 })]));

    expect(store.getState().cart.items[0].stock).toBe(3);
    expect(store.getState().cart.items[0].quantity).toBe(3);
  });

  it("floors a fractional server stock", async () => {
    mockedService.getById.mockResolvedValueOnce(makeProduct({ stock: 3.5 }));
    const store = createStore();

    await store.dispatch(rehydrateCart([makeLine({ quantity: 5 })]));

    expect(store.getState().cart.items[0].stock).toBe(3);
    expect(store.getState().cart.items[0].quantity).toBe(3);
    expect(store.getState().cart.totalItems).toBe(3);
  });

  it("does not resurrect the cart when clearCart happens while rehydrating", async () => {
    const deferred = createDeferred<Product>();
    mockedService.getById.mockReturnValueOnce(deferred.promise);
    const store = createStore();

    const request = store.dispatch(rehydrateCart([makeLine({ quantity: 2 })]));
    expect(store.getState().cart.rehydrating).toBe(true);

    store.dispatch(clearCart());
    deferred.resolve(makeProduct({ stock: 5 }));
    await request;

    const { items, totalItems, totalPrice, rehydrating } = store.getState().cart;
    expect(items).toHaveLength(0);
    expect(totalItems).toBe(0);
    expect(totalPrice).toBe(0);
    expect(rehydrating).toBe(false);
  });

  it("does not resurrect a line removed while rehydrating", async () => {
    const first = createDeferred<Product>();
    const second = createDeferred<Product>();
    mockedService.getById.mockImplementation((id) => (id === 1 ? first.promise : second.promise));
    const store = createStore();
    store.dispatch(addToCart({ ...makeProduct({ id: 1 }), stock: 5 }));

    const request = store.dispatch(
      rehydrateCart([makeLine({ id: 1 }), makeLine({ id: 2, quantity: 1 })]),
    );
    store.dispatch(removeFromCart(1));

    first.resolve(makeProduct({ id: 1, stock: 5 }));
    second.resolve(makeProduct({ id: 2, stock: 5 }));
    await request;

    const { items } = store.getState().cart;
    expect(items.find((item) => item.id === 1)).toBeUndefined();
    expect(items.find((item) => item.id === 2)).toBeDefined();
  });

  it("never produces negative totals from zero or negative stored quantities", async () => {
    window.localStorage.setItem(
      "mobilegear.cart.v1",
      JSON.stringify({
        version: 1,
        items: [makeLine({ id: 1, quantity: -1 }), makeLine({ id: 2, quantity: 0 })],
      }),
    );
    const store = createStore();

    await store.dispatch(rehydrateCart());

    const { items, totalItems, totalPrice } = store.getState().cart;
    expect(mockedService.getById).not.toHaveBeenCalled();
    expect(items).toHaveLength(0);
    expect(totalItems).toBeGreaterThanOrEqual(0);
    expect(totalPrice).toBeGreaterThanOrEqual(0);
  });

  it("includes the count and every dropped name and reason in the notice", async () => {
    mockedService.getById
      .mockRejectedValueOnce(axiosError(404))
      .mockResolvedValueOnce(makeProduct({ id: 2, stock: 0, name: "Barely There" }));
    const store = createStore();

    await store.dispatch(
      rehydrateCart([
        makeLine({ id: 1, name: "Gone Case" }),
        makeLine({ id: 2, name: "Sold Out" }),
      ]),
    );

    const { notice } = store.getState().cart;
    expect(notice).toContain("2 items");
    expect(notice).toContain("Gone Case");
    expect(notice).toContain("no longer available");
    expect(notice).toContain("Sold Out");
    expect(notice).toContain("out of stock");
  });

  it("clears the notice with dismissCartNotice", async () => {
    mockedService.getById.mockRejectedValueOnce(axiosError(404));
    const store = createStore();
    await store.dispatch(rehydrateCart([makeLine()]));
    expect(store.getState().cart.notice).not.toBeNull();

    store.dispatch(dismissCartNotice());

    expect(store.getState().cart.notice).toBeNull();
  });
});
