import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import cartReducer from "@/store/slices/cartSlice";
import CartRoute from "@/app/cart/page";

const store = configureStore({
  reducer: { cart: cartReducer },
  preloadedState: {
    cart: {
      items: [
        {
          id: 1,
          name: "Phone",
          description: "A smartphone",
          category: "smartphones",
          stock: 10,
          price: 999,
          img: "/img.jpg",
          quantity: 1,
        },
      ],
      totalItems: 1,
      totalPrice: 999,
    },
  },
});

describe("Cart route", () => {
  it("is public and renders the cart for a logged-out visitor", () => {
    render(
      <Provider store={store}>
        <CartRoute />
      </Provider>,
    );

    expect(screen.getByTestId("cart-heading")).toBeInTheDocument();
    expect(screen.getByTestId("checkout-btn")).toBeInTheDocument();
  });
});
