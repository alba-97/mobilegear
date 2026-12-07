import { render, screen, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import cartReducer, { CartItem } from "@/store/slices/cartSlice";
import checkoutReducer from "@/store/slices/checkoutSlice";
import orderReducer from "@/store/slices/orderSlice";
import CheckoutSuccess from "@/views/CheckoutSuccess";
import { orderService } from "@/services/order.service";
import { OrderFilters } from "@/interfaces/order";
import { attachCartPersistence } from "@/store/cartPersistence";
import { CART_STORAGE_KEY, saveCart } from "@/utils/cartStorage";

vi.mock("@/services/order.service");
const mockedOrderService = vi.mocked(orderService, true);

const mockNavigate = vi.fn();
let mockSearch = "";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockNavigate, replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/checkout/success",
  useSearchParams: () => new URLSearchParams(mockSearch),
}));

const address = {
  street: "123 Main",
  city: "NY",
  state: "NY",
  zipCode: "10001",
  country: "US",
};
const cartItem: CartItem = {
  id: 1,
  name: "Phone",
  description: "A smartphone",
  category: "smartphones",
  stock: 10,
  price: 999,
  img: "/img.jpg",
  quantity: 2,
};

const createStore = (
  shippingAddress = address as ReturnType<typeof checkoutReducer>["shippingAddress"],
  items = [cartItem],
) =>
  configureStore({
    reducer: {
      cart: cartReducer,
      checkout: checkoutReducer,
      orders: orderReducer,
    },
    preloadedState: {
      cart: {
        items,
        totalItems: items.length,
        totalPrice: items.reduce((s, i) => s + i.price * i.quantity, 0),
      },
      checkout: {
        isLoading: false,
        error: null,
        clientSecret: null,
        coupon: null,
        shippingMethod: "standard",
        shippingAddress,
        success: false,
      },
      orders: {
        orders: [],
        currentOrder: null,
        isLoading: false,
        error: null,
        pagination: null,
        filters: {
          page: 1,
          limit: 10,
          sortBy: "createdAt" as OrderFilters["sortBy"],
          sortOrder: "desc" as const,
        },
      },
    },
  });

afterEach(() => {
  vi.restoreAllMocks();
});

const setSearch = (search: string) => {
  mockSearch = search.replace(/^\?/, "");
};

describe("CheckoutSuccess", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it("shows success on valid payment", async () => {
    setSearch("?payment_intent=pi_123&redirect_status=succeeded");
    mockedOrderService.create.mockResolvedValue({
      id: 1,
      userId: 1,
      items: [{ productId: 1, quantity: 2, price: 999 }],
      total: 1998,
      paymentIntentId: "pi_123",
      status: "delivered",
      shippingAddress: address,
      createdAt: "",
    });

    render(
      <Provider store={createStore()}>
        <>
          <CheckoutSuccess />
        </>
      </Provider>,
    );

    expect(await screen.findByText("Payment Successful!")).toBeInTheDocument();
  });

  it("shows error when payment_intent is missing", async () => {
    setSearch("");

    render(
      <Provider store={createStore()}>
        <>
          <CheckoutSuccess />
        </>
      </Provider>,
    );

    expect(await screen.findByText("Payment verification failed")).toBeInTheDocument();
  });

  it("shows error when redirect_status is not succeeded", async () => {
    setSearch("?payment_intent=pi_123&redirect_status=failed");

    render(
      <Provider store={createStore()}>
        <>
          <CheckoutSuccess />
        </>
      </Provider>,
    );

    expect(await screen.findByText("Payment verification failed")).toBeInTheDocument();
  });

  it("shows error when shipping address is missing", async () => {
    setSearch("?payment_intent=pi_123&redirect_status=succeeded");

    render(
      <Provider store={createStore(null)}>
        <>
          <CheckoutSuccess />
        </>
      </Provider>,
    );

    expect(await screen.findByText("Shipping address not found")).toBeInTheDocument();
  });

  it("shows error when order creation fails", async () => {
    setSearch("?payment_intent=pi_123&redirect_status=succeeded");
    mockedOrderService.create.mockRejectedValue(new Error("Server error"));

    render(
      <Provider store={createStore()}>
        <>
          <CheckoutSuccess />
        </>
      </Provider>,
    );

    expect(
      await screen.findByText("Failed to create your order. Please contact support."),
    ).toBeInTheDocument();
  });

  it("clears the Redux cart and the persisted cart after a successful order", async () => {
    setSearch("?payment_intent=pi_123&redirect_status=succeeded");
    mockedOrderService.create.mockResolvedValue({
      id: 1,
      userId: 1,
      items: [{ productId: 1, quantity: 2, price: 999 }],
      total: 1998,
      paymentIntentId: "pi_123",
      status: "delivered",
      shippingAddress: address,
      createdAt: "",
    });
    const store = createStore();
    saveCart([cartItem]);
    const detach = attachCartPersistence(store);

    try {
      render(
        <Provider store={store}>
          <>
            <CheckoutSuccess />
          </>
        </Provider>,
      );

      expect(await screen.findByText("Payment Successful!")).toBeInTheDocument();
      await waitFor(() => expect(store.getState().cart.items).toHaveLength(0));
      await waitFor(() => expect(window.localStorage.getItem(CART_STORAGE_KEY)).toBeNull());
    } finally {
      detach();
    }
  });

  it("keeps the cart and the persisted cart when order creation fails", async () => {
    setSearch("?payment_intent=pi_123&redirect_status=succeeded");
    mockedOrderService.create.mockRejectedValue(new Error("Server error"));
    const store = createStore();
    saveCart([cartItem]);
    const detach = attachCartPersistence(store);

    try {
      render(
        <Provider store={store}>
          <>
            <CheckoutSuccess />
          </>
        </Provider>,
      );

      expect(
        await screen.findByText("Failed to create your order. Please contact support."),
      ).toBeInTheDocument();
      expect(store.getState().cart.items).toHaveLength(1);
      const envelope = JSON.parse(window.localStorage.getItem(CART_STORAGE_KEY) as string) as {
        items: CartItem[];
      };
      expect(envelope.items).toHaveLength(1);
    } finally {
      detach();
    }
  });
});
