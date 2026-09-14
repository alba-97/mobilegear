import { describe, it, expect, vi, beforeEach } from "vitest";
import { configureStore } from "@reduxjs/toolkit";
import wishlistReducer, {
  fetchWishlist,
  toggleWishlist,
  removeWishlistEntry,
} from "@/store/slices/wishlistSlice";
import { wishlistService } from "@/services/wishlist.service";

vi.mock("@/services/wishlist.service");
const mockedService = vi.mocked(wishlistService, true);

const mockResponse = {
  items: [{ id: 1, productId: 1, createdAt: "2026-01-01T00:00:00.000Z", product: null }],
  ids: [1],
};

const createStore = () =>
  configureStore({
    reducer: { wishlist: wishlistReducer },
  });

describe("wishlistSlice", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches the wishlist", async () => {
    mockedService.getAll.mockResolvedValue(mockResponse);
    const store = createStore();

    await store.dispatch(fetchWishlist());

    expect(store.getState().wishlist.ids).toEqual([1]);
    expect(store.getState().wishlist.loading).toBe(false);
  });

  it("toggles on by adding", async () => {
    mockedService.add.mockResolvedValue(mockResponse);
    const store = createStore();

    await store.dispatch(toggleWishlist(1));

    expect(mockedService.add).toHaveBeenCalledWith(1);
    expect(store.getState().wishlist.ids).toEqual([1]);
  });

  it("toggles off by removing then refetching", async () => {
    mockedService.getAll.mockResolvedValue(mockResponse);
    mockedService.remove.mockResolvedValue(undefined);
    const store = createStore();
    await store.dispatch(fetchWishlist());
    mockedService.getAll.mockResolvedValue({ items: [], ids: [] });

    await store.dispatch(toggleWishlist(1));

    expect(mockedService.remove).toHaveBeenCalledWith(1);
    expect(store.getState().wishlist.ids).toEqual([]);
  });

  it("removes an entry", async () => {
    mockedService.getAll.mockResolvedValue(mockResponse);
    mockedService.remove.mockResolvedValue(undefined);
    const store = createStore();
    await store.dispatch(fetchWishlist());

    await store.dispatch(removeWishlistEntry(1));

    expect(store.getState().wishlist.ids).toEqual([]);
  });
});
