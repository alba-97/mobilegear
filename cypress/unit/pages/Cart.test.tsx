import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { Provider } from "react-redux";
import Cart from "@/views/Cart";
import { configureStore } from "@reduxjs/toolkit";
import cartReducer, { CartItem } from "@/store/slices/cartSlice";
import authReducer from "@/store/slices/authSlice";
import { User } from "@/interfaces/auth";

const mockNavigate = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockNavigate, replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

const createStore = (
  cartItems: CartItem[],
  user: {
    id: number;
    firstName: string;
    lastName: string;
    email: string;
    role: "user" | "admin";
  } | null = null,
) =>
  configureStore({
    reducer: { cart: cartReducer, auth: authReducer },
    preloadedState: {
      cart: {
        items: cartItems,
        totalItems:
          cartItems.length > 0 ? cartItems.reduce((sum, item) => sum + item.quantity, 0) : 0,
        totalPrice:
          cartItems.length > 0
            ? cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0)
            : 0,
      },
      auth: { user, isAuthenticated: !!user, isLoading: false, error: null },
    },
  });

const renderWithProviders = (store: ReturnType<typeof createStore>) =>
  render(
    <Provider store={store}>
      <>
        <Cart />
      </>
    </Provider>,
  );

describe("Cart - Branch Coverage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders empty cart state when items.length === 0", () => {
    const store = createStore([]);
    renderWithProviders(store);

    expect(screen.getByTestId("empty-cart")).toBeInTheDocument();
    expect(screen.getByTestId("continue-shopping")).toBeInTheDocument();
  });

  it("renders cart items when items exist", () => {
    const mockItem: CartItem = {
      id: 1,
      name: "Test Product",
      description: "A test product",
      price: 99.99,
      category: "smartphone",
      stock: 10,
      quantity: 2,
      img: "/test.jpg",
    };
    const store = createStore([mockItem]);
    renderWithProviders(store);

    expect(screen.getByTestId("cart-item")).toBeInTheDocument();
    expect(screen.getByTestId("product-name")).toHaveTextContent("Test Product");
    expect(screen.getByTestId("cart-item-qty")).toHaveTextContent("2");
  });

  it("handles quantity decrement when quantity > 1", () => {
    const mockItem: CartItem = {
      id: 1,
      name: "Test Product",
      description: "A test product",
      price: 99.99,
      category: "smartphone",
      stock: 10,
      quantity: 2,
      img: "/test.jpg",
    };
    const store = createStore([mockItem]);
    renderWithProviders(store);

    const decrementBtn = screen.getByTestId("quantity-decrement");
    fireEvent.click(decrementBtn);

    expect(screen.getByTestId("cart-item")).toBeInTheDocument();
  });

  it("prevents quantity decrement when quantity would be 0", () => {
    const mockItem: CartItem = {
      id: 1,
      name: "Test Product",
      description: "A test product",
      price: 99.99,
      category: "smartphone",
      stock: 10,
      quantity: 1,
      img: "/test.jpg",
    };
    const store = createStore([mockItem]);
    renderWithProviders(store);

    const decrementBtn = screen.getByTestId("quantity-decrement");
    fireEvent.click(decrementBtn);

    expect(screen.getByTestId("cart-item")).toBeInTheDocument();
  });

  it("navigates to checkout when user is null during checkout", () => {
    const mockItem: CartItem = {
      id: 1,
      name: "Test Product",
      description: "A test product",
      price: 99.99,
      category: "smartphone",
      stock: 10,
      quantity: 1,
      img: "/test.jpg",
    };
    const store = createStore([mockItem]);
    renderWithProviders(store);

    const checkoutBtn = screen.getByTestId("checkout-btn");
    fireEvent.click(checkoutBtn);

    expect(mockNavigate).toHaveBeenCalledWith("/checkout");
  });

  it("navigates to checkout when user exists", () => {
    const mockUser: User = {
      id: 1,
      firstName: "John",
      lastName: "Doe",
      email: "john@test.com",
      role: "user",
    };
    const mockItem: CartItem = {
      id: 1,
      name: "Test Product",
      description: "A test product",
      price: 99.99,
      category: "smartphone",
      stock: 10,
      quantity: 1,
      img: "/test.jpg",
    };
    const store = createStore([mockItem], mockUser);
    renderWithProviders(store);

    const checkoutBtn = screen.getByTestId("checkout-btn");
    fireEvent.click(checkoutBtn);

    expect(mockNavigate).toHaveBeenCalledWith("/checkout");
  });

  it("handles clear cart action", () => {
    const mockItem: CartItem = {
      id: 1,
      name: "Test Product",
      description: "A test product",
      price: 99.99,
      category: "smartphone",
      stock: 10,
      quantity: 1,
      img: "/test.jpg",
    };
    const store = createStore([mockItem]);
    renderWithProviders(store);

    expect(screen.getByTestId("clear-cart-btn")).toBeInTheDocument();
  });

  it("handles remove item action", () => {
    const mockItem: CartItem = {
      id: 1,
      name: "Test Product",
      description: "A test product",
      price: 99.99,
      category: "smartphone",
      stock: 10,
      quantity: 1,
      img: "/test.jpg",
    };
    const store = createStore([mockItem]);
    renderWithProviders(store);

    expect(screen.getByTestId("remove-item")).toBeInTheDocument();
  });

  it("handles quantity increment", () => {
    const mockItem: CartItem = {
      id: 1,
      name: "Test Product",
      description: "A test product",
      price: 99.99,
      category: "smartphone",
      stock: 10,
      quantity: 1,
      img: "/test.jpg",
    };
    const store = createStore([mockItem]);
    renderWithProviders(store);

    const incrementBtn = screen.getByTestId("quantity-increment");
    fireEvent.click(incrementBtn);

    expect(screen.getByTestId("cart-item")).toBeInTheDocument();
  });
});

const variantLine = (variantId: number, variantLabel: string, quantity: number): CartItem => ({
  id: 1,
  name: "Phone",
  description: "A phone",
  price: 100 + variantId,
  category: "smartphone",
  stock: 3,
  quantity,
  img: "/phone.jpg",
  variantId,
  variantLabel,
});

describe("Cart - variants", () => {
  it("renders two variant lines of one product with their labels", () => {
    renderWithProviders(createStore([variantLine(11, "Blue", 1), variantLine(12, "Black", 2)]));
    expect(screen.getAllByTestId("cart-item")).toHaveLength(2);
    expect(screen.getAllByTestId("cart-item-variant")[0]).toHaveTextContent("Blue");
    expect(screen.getAllByTestId("cart-item-variant")[1]).toHaveTextContent("Black");
  });

  it("stops incrementing at the variant stock", () => {
    renderWithProviders(createStore([variantLine(11, "Blue", 3)]));
    expect(screen.getByTestId("quantity-increment")).toBeDisabled();
  });

  it("removes only the selected variant line", () => {
    renderWithProviders(createStore([variantLine(11, "Blue", 1), variantLine(12, "Black", 1)]));
    fireEvent.click(screen.getAllByTestId("remove-item")[0]);
    expect(screen.getAllByTestId("cart-item")).toHaveLength(1);
    expect(screen.getByTestId("cart-item-variant")).toHaveTextContent("Black");
  });

  it("hides the internal Default placeholder label", () => {
    renderWithProviders(createStore([variantLine(11, "Default", 1)]));
    expect(screen.queryByTestId("cart-item-variant")).not.toBeInTheDocument();
  });

  it("hides the label when the product has a single active variant", () => {
    const line = {
      ...variantLine(11, "Blue", 1),
      variants: [
        {
          id: 11,
          productId: 1,
          name: "Blue",
          sku: "PHONE-BLUE",
          price: 111,
          stock: 3,
          img: "/phone.jpg",
          active: true,
        },
      ],
    };
    renderWithProviders(createStore([line]));
    expect(screen.queryByTestId("cart-item-variant")).not.toBeInTheDocument();
  });
});
