import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import cartReducer, { CartItem } from "@/store/slices/cartSlice";
import authReducer from "@/store/slices/authSlice";
import Cart from "@/views/Cart";
import { User } from "@/interfaces/auth";

const mockNavigate = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockNavigate, replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

const cartItem: CartItem = {
  id: 1,
  name: "Phone",
  description: "",
  img: "/img.jpg",
  price: 999,
  category: "",
  stock: 10,
  quantity: 2,
};

const createStore = (
  cartItems: CartItem[] = [],
  user: User | null = null,
  notice: string | null = null,
  rehydrating = false,
) =>
  configureStore({
    reducer: { cart: cartReducer, auth: authReducer },
    preloadedState: {
      cart: {
        items: cartItems,
        totalItems: cartItems.reduce((s, i) => s + i.quantity, 0),
        totalPrice: cartItems.reduce((s, i) => s + i.price * i.quantity, 0),
        notice,
        rehydrating,
      },
      auth: { user, isAuthenticated: !!user, isLoading: false, error: null },
    },
  });

const renderWith = (
  cartItems: CartItem[] = [],
  user: User | null = null,
  notice: string | null = null,
  rehydrating = false,
) =>
  render(
    <Provider store={createStore(cartItems, user, notice, rehydrating)}>
      <>
        <Cart />
      </>
    </Provider>,
  );

describe("Cart", () => {
  it("shows empty cart message when no items", () => {
    renderWith();
    expect(screen.getByTestId("empty-cart")).toBeInTheDocument();
    expect(screen.getByTestId("continue-shopping")).toBeInTheDocument();
  });

  it("renders cart items with name and price", () => {
    renderWith([cartItem]);
    expect(screen.getByTestId("product-name")).toBeInTheDocument();
    expect(screen.getByTestId("product-price")).toBeInTheDocument();
  });

  it("shows total price", () => {
    renderWith([cartItem]);
    expect(screen.getByTestId("cart-total")).toBeInTheDocument();
  });

  it("removes item when Remove is clicked", () => {
    const store = createStore([cartItem]);
    render(
      <Provider store={store}>
        <>
          <Cart />
        </>
      </Provider>,
    );
    fireEvent.click(screen.getByTestId("remove-item"));
    expect(store.getState().cart.items).toHaveLength(0);
  });

  it("increments quantity with + button", () => {
    const store = createStore([cartItem]);
    render(
      <Provider store={store}>
        <>
          <Cart />
        </>
      </Provider>,
    );
    fireEvent.click(screen.getByTestId("quantity-increment"));
    expect(store.getState().cart.items[0].quantity).toBe(3);
  });

  it("decrements quantity with - button", () => {
    const store = createStore([cartItem]);
    render(
      <Provider store={store}>
        <>
          <Cart />
        </>
      </Provider>,
    );
    fireEvent.click(screen.getByTestId("quantity-decrement"));
    expect(store.getState().cart.items[0].quantity).toBe(1);
  });

  it("clears cart when Clear Cart is clicked", () => {
    const store = createStore([cartItem]);
    render(
      <Provider store={store}>
        <>
          <Cart />
        </>
      </Provider>,
    );
    fireEvent.click(screen.getByTestId("clear-cart-btn"));
    expect(store.getState().cart.items).toHaveLength(0);
  });

  it("navigates to /checkout on checkout when not logged in", () => {
    renderWith([cartItem], null);
    fireEvent.click(screen.getByTestId("checkout-btn"));
    expect(mockNavigate).toHaveBeenCalledWith("/checkout");
  });

  it("navigates to /checkout on checkout when logged in", () => {
    renderWith([cartItem], {
      id: 1,
      firstName: "John",
      lastName: "Doe",
      email: "j@e.com",
      role: "user" as const,
    });
    fireEvent.click(screen.getByTestId("checkout-btn"));
    expect(mockNavigate).toHaveBeenCalledWith("/checkout");
  });

  it("renders and dismisses the cart notice", () => {
    const store = createStore(
      [cartItem],
      null,
      "1 item removed from your cart: Phone is out of stock.",
    );
    render(
      <Provider store={store}>
        <>
          <Cart />
        </>
      </Provider>,
    );

    expect(screen.getByTestId("cart-notice")).toHaveTextContent("Phone is out of stock");
    const notice = screen.getByTestId("cart-notice");
    expect(notice).toHaveAttribute("role", "status");
    expect(notice).toHaveAttribute("aria-live", "polite");
    expect(notice).toHaveAttribute("aria-atomic", "true");
    expect(notice.textContent).toBe("1 item removed from your cart: Phone is out of stock.");

    fireEvent.click(screen.getByTestId("dismiss-cart-notice"));

    expect(store.getState().cart.notice).toBeNull();
    expect(screen.queryByTestId("cart-notice")).not.toBeInTheDocument();
  });

  it("disables + and explains the cap at max stock", () => {
    const atCap: CartItem = { ...cartItem, quantity: 3, stock: 3 };
    renderWith([atCap]);

    expect(screen.getByTestId("quantity-increment")).toBeDisabled();
    expect(screen.getByTestId("stock-cap-message")).toHaveTextContent(
      "Max stock reached (3 available)",
    );
  });

  it("does not change the quantity when the disabled + is clicked", () => {
    const atCap: CartItem = { ...cartItem, quantity: 3, stock: 3 };
    const store = createStore([atCap]);
    render(
      <Provider store={store}>
        <>
          <Cart />
        </>
      </Provider>,
    );

    fireEvent.click(screen.getByTestId("quantity-increment"));

    expect(store.getState().cart.items[0].quantity).toBe(3);
  });

  it("keeps + enabled and hides the cap message below stock", () => {
    const belowCap: CartItem = { ...cartItem, quantity: 2, stock: 5 };
    const store = createStore([belowCap]);
    render(
      <Provider store={store}>
        <>
          <Cart />
        </>
      </Provider>,
    );

    expect(screen.queryByTestId("stock-cap-message")).not.toBeInTheDocument();
    expect(screen.getByTestId("quantity-increment")).not.toBeDisabled();

    fireEvent.click(screen.getByTestId("quantity-increment"));
    expect(store.getState().cart.items[0].quantity).toBe(3);
  });

  it("keeps - a no-op at quantity 1", () => {
    const single: CartItem = { ...cartItem, quantity: 1, stock: 5 };
    const store = createStore([single]);
    render(
      <Provider store={store}>
        <>
          <Cart />
        </>
      </Provider>,
    );

    fireEvent.click(screen.getByTestId("quantity-decrement"));

    expect(store.getState().cart.items[0].quantity).toBe(1);
  });

  it("shows a spinner instead of the empty state while rehydrating", () => {
    renderWith([], null, null, true);

    expect(screen.getByTestId("spinner")).toBeInTheDocument();
    expect(screen.queryByTestId("empty-cart")).not.toBeInTheDocument();
    expect(screen.queryByTestId("continue-shopping")).not.toBeInTheDocument();
  });

  it("shows the settled empty state when not rehydrating", () => {
    renderWith([], null, null, false);

    expect(screen.queryByTestId("spinner")).not.toBeInTheDocument();
    expect(screen.getByTestId("empty-cart")).toBeInTheDocument();
  });

  it("labels a line kept with stock 0 as out of stock", () => {
    const outOfStock: CartItem = { ...cartItem, quantity: 1, stock: 0 };
    renderWith([outOfStock]);

    expect(screen.getByTestId("stock-cap-message")).toHaveTextContent("Out of stock");
    expect(screen.getByTestId("quantity-increment")).toBeDisabled();
  });
});
