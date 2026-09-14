import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import compareReducer from "@/store/slices/compareSlice";
import CompareButton from "@/components/CompareButton";
import { Product } from "@/store/slices/productSlice";

const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/products",
  useSearchParams: () => new URLSearchParams(),
}));

const makeProduct = (id: number): Product => ({
  id,
  name: `Product ${id}`,
  description: "desc",
  img: "/img.jpg",
  price: 100,
  category: "smartphone",
  stock: 10,
});

const createStore = (ids: number[] = []) =>
  configureStore({
    reducer: { compare: compareReducer },
    preloadedState: {
      compare: { productIds: ids, products: ids.map((id) => makeProduct(id)) },
    },
  });

const renderWith = (product: Product, ids: number[] = []) =>
  render(
    <Provider store={createStore(ids)}>
      <CompareButton product={product} />
    </Provider>,
  );

describe("CompareButton", () => {
  it("adds a product to the tray", () => {
    renderWith(makeProduct(1), []);
    fireEvent.click(screen.getByTestId("compare-toggle"));
    expect(screen.getByTestId("compare-toggle")).toHaveTextContent("✓ Compare");
  });

  it("removes a product already in the tray", () => {
    renderWith(makeProduct(1), [1]);
    fireEvent.click(screen.getByTestId("compare-toggle"));
    expect(screen.getByTestId("compare-toggle")).toHaveTextContent("+ Compare");
  });

  it("goes to compare when the tray is full", () => {
    renderWith(makeProduct(9), [1, 2, 3]);
    expect(screen.getByTestId("compare-toggle")).toHaveTextContent("Compare →");
    fireEvent.click(screen.getByTestId("compare-toggle"));
    expect(mockPush).toHaveBeenCalledWith("/compare");
  });
});
