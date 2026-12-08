import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import productReducer from "@/store/slices/productSlice";
import FeaturedProducts from "@/components/FeaturedProducts";

vi.mock("react-multi-carousel", () => ({
  default: ({ children }: { children: React.ReactNode }) => (
    <ul data-test="fake-carousel">
      {React.Children.toArray(children).map((child, index) => (
        <li key={index} data-index={index} aria-hidden={index === 0 ? "true" : "false"}>
          {child}
        </li>
      ))}
    </ul>
  ),
}));
vi.mock("react-multi-carousel/lib/styles.css", () => ({}));

const products = [
  {
    id: 1,
    name: "Phone One",
    description: "First",
    img: "/one.jpg",
    price: 10,
    category: "smartphone",
    stock: 1,
  },
  {
    id: 2,
    name: "Phone Two",
    description: "Second",
    img: "/two.jpg",
    price: 20,
    category: "smartphone",
    stock: 1,
  },
];

const store = configureStore({
  reducer: { products: productReducer },
  preloadedState: {
    products: {
      products,
      loading: false,
      error: null,
      pagination: null,
      selectedProduct: null,
      filters: { searchTerm: "", page: 1 },
    },
  },
});

describe("FeaturedProducts carousel accessibility", () => {
  it("keeps focusable content out of aria-hidden slides", () => {
    const { container } = render(
      <Provider store={store}>
        <FeaturedProducts />
      </Provider>,
    );

    const slides = container.querySelectorAll<HTMLElement>("li[data-index]");
    expect(slides[0]).toHaveAttribute("inert");
    expect(slides[0]).not.toHaveAttribute("aria-hidden");
    expect(slides[1]).not.toHaveAttribute("inert");
    expect(screen.getAllByTestId("featured-link")).toHaveLength(2);
  });

  it("reacts when the carousel changes which slide is hidden", async () => {
    const { container } = render(
      <Provider store={store}>
        <FeaturedProducts />
      </Provider>,
    );
    const slides = container.querySelectorAll<HTMLElement>("li[data-index]");

    slides[0].setAttribute("aria-hidden", "false");
    slides[1].setAttribute("aria-hidden", "true");

    await waitFor(() => {
      expect(slides[0]).not.toHaveAttribute("inert");
      expect(slides[1]).toHaveAttribute("inert");
    });
    expect(slides[1]).not.toHaveAttribute("aria-hidden");
  });
});
