import { describe, it, expect, vi, beforeEach } from "vitest";
import { configureStore } from "@reduxjs/toolkit";
import axios from "axios";
import inventoryReducer, {
  fetchInventory,
  restockProduct,
  setThreshold,
} from "@/store/slices/inventorySlice";

vi.mock("axios");
const mockedAxios = vi.mocked(axios, true);

const product = {
  id: 1,
  name: "Low Phone",
  description: "desc",
  img: "/img.jpg",
  price: 100,
  category: "smartphone",
  stock: 2,
};

const payload = {
  threshold: 5,
  lowStock: [product],
  stats: { products: 36, units: 100, outOfStock: 0, inventoryValue: 5000 },
};

const createStore = () =>
  configureStore({
    reducer: { inventory: inventoryReducer },
  });

describe("inventorySlice", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches inventory with stats", async () => {
    mockedAxios.get.mockResolvedValue({ data: payload });
    const store = createStore();

    await store.dispatch(fetchInventory(undefined));

    expect(mockedAxios.get).toHaveBeenCalledWith("/api/admin/inventory?threshold=5", {
      withCredentials: true,
    });
    expect(store.getState().inventory.lowStock).toHaveLength(1);
    expect(store.getState().inventory.stats.units).toBe(100);
  });

  it("changes the threshold", () => {
    const store = createStore();
    store.dispatch(setThreshold(10));
    expect(store.getState().inventory.threshold).toBe(10);
  });

  it("restocks and drops healthy products from the list", async () => {
    mockedAxios.get.mockResolvedValue({ data: payload });
    mockedAxios.post.mockResolvedValue({ data: { product: { ...product, stock: 12 }, added: 10 } });
    const store = createStore();
    await store.dispatch(fetchInventory(undefined));

    await store.dispatch(restockProduct({ productId: 1, quantity: 10 }));

    expect(store.getState().inventory.lowStock).toHaveLength(0);
  });

  it("keeps still-low products after restock", async () => {
    mockedAxios.get.mockResolvedValue({ data: payload });
    mockedAxios.post.mockResolvedValue({ data: { product: { ...product, stock: 4 }, added: 2 } });
    const store = createStore();
    await store.dispatch(fetchInventory(undefined));

    await store.dispatch(restockProduct({ productId: 1, quantity: 2 }));

    expect(store.getState().inventory.lowStock).toHaveLength(1);
    expect(store.getState().inventory.lowStock[0].stock).toBe(4);
  });
});
