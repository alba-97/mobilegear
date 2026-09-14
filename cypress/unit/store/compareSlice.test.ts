import { describe, it, expect } from "vitest";
import { configureStore } from "@reduxjs/toolkit";
import compareReducer, {
  addToCompare,
  removeFromCompare,
  clearCompare,
} from "@/store/slices/compareSlice";
import { Product } from "@/store/slices/productSlice";

const makeProduct = (id: number): Product => ({
  id,
  name: `Product ${id}`,
  description: "desc",
  img: "/img.jpg",
  price: 100 + id,
  category: "smartphone",
  stock: 10,
});

const createStore = () =>
  configureStore({
    reducer: { compare: compareReducer },
  });

describe("compareSlice", () => {
  it("adds products up to 3", () => {
    const store = createStore();
    store.dispatch(addToCompare(makeProduct(1)));
    store.dispatch(addToCompare(makeProduct(2)));
    store.dispatch(addToCompare(makeProduct(3)));
    store.dispatch(addToCompare(makeProduct(4)));

    expect(store.getState().compare.productIds).toEqual([1, 2, 3]);
  });

  it("ignores duplicates", () => {
    const store = createStore();
    store.dispatch(addToCompare(makeProduct(1)));
    store.dispatch(addToCompare(makeProduct(1)));

    expect(store.getState().compare.productIds).toEqual([1]);
  });

  it("removes and clears", () => {
    const store = createStore();
    store.dispatch(addToCompare(makeProduct(1)));
    store.dispatch(addToCompare(makeProduct(2)));
    store.dispatch(removeFromCompare(1));

    expect(store.getState().compare.productIds).toEqual([2]);

    store.dispatch(clearCompare());
    expect(store.getState().compare.productIds).toEqual([]);
  });
});
