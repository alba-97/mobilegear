import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import cartReducer from "@/store/slices/cartSlice";
import compareReducer from "@/store/slices/compareSlice";
import Compare from "@/views/Compare";
import { Product } from "@/store/slices/productSlice";

const makeProduct = (id: number, price = 100): Product => ({
  id,
  name: `Product ${id}`,
  description: `Description ${id}`,
  img: "/img.jpg",
  price,
  category: "smartphone",
  stock: 10,
});

const createStore = (products: Product[] = []) =>
  configureStore({
    reducer: { cart: cartReducer, compare: compareReducer },
    preloadedState: {
      cart: { items: [], totalItems: 0, totalPrice: 0 },
      compare: { productIds: products.map((p) => p.id), products },
    },
  });

const renderWith = (products: Product[] = []) =>
  render(
    <Provider store={createStore(products)}>
      <Compare />
    </Provider>,
  );

describe("Compare page", () => {
  it("shows empty state without products", () => {
    renderWith();
    expect(screen.getByTestId("compare-empty")).toBeInTheDocument();
    expect(screen.getByTestId("compare-browse")).toBeInTheDocument();
  });

  it("renders a column per product with rows", () => {
    renderWith([makeProduct(1), makeProduct(2, 250)]);
    expect(screen.getAllByTestId("compare-column")).toHaveLength(2);
    expect(screen.getByTestId("compare-table")).toHaveTextContent("Product 2");
    expect(screen.getByTestId("compare-table")).toHaveTextContent("$250.00");
  });

  it("removes a column", () => {
    const store = createStore([makeProduct(1)]);
    render(
      <Provider store={store}>
        <Compare />
      </Provider>,
    );
    fireEvent.click(screen.getByTestId("compare-remove"));
    expect(store.getState().compare.productIds).toEqual([]);
    expect(screen.getByTestId("compare-empty")).toBeInTheDocument();
  });

  it("clears all", () => {
    renderWith([makeProduct(1), makeProduct(2)]);
    fireEvent.click(screen.getByTestId("compare-clear"));
    expect(screen.getByTestId("compare-empty")).toBeInTheDocument();
  });
});
