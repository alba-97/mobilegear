import { render, screen, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import cartReducer, { CartItem } from "@/store/slices/cartSlice";
import authReducer from "@/store/slices/authSlice";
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
const mockReplace = vi.fn();
let mockSearch = "";
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockNavigate,
    replace: mockReplace,
    back: vi.fn(),
    prefetch: vi.fn(),
  }),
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
      auth: authReducer,
      checkout: checkoutReducer,
      orders: orderReducer,
    },
    preloadedState: {
      cart: {
        items,
        totalItems: items.length,
        totalPrice: items.reduce((s, i) => s + i.price * i.quantity, 0),
      },
      auth: {
        user: {
          id: 1,
          firstName: "Test",
          lastName: "User",
          email: "test@example.com",
          role: "user" as const,
        },
        isAuthenticated: true,
        isLoading: false,
        error: null,
      },
      checkout: {
        isLoading: false,
        error: null,
        clientSecret: null,
        coupon: null,
        shippingMethod: "standard",
        shippingAddress,
        guestEmail: "",
        success: false,
      },
      orders: {
        orders: [],
        currentOrder: null,
        isLoading: false,
        error: null,
        isCancelling: false,
        actionError: null,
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

  it("replaces the URL with the order token for a guest create", async () => {
    setSearch("?payment_intent=pi_123&redirect_status=succeeded");
    mockedOrderService.create.mockResolvedValue({
      id: 9,
      userId: null,
      items: [{ productId: 1, quantity: 2, price: 999 }],
      total: 1998,
      paymentIntentId: "pi_123",
      status: "completed",
      shippingAddress: address,
      createdAt: "",
      guestEmail: "guest@example.com",
      accessToken: "tok_123",
    });

    render(
      <Provider store={createStore()}>
        <>
          <CheckoutSuccess />
        </>
      </Provider>,
    );

    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith("/checkout/success?order=9&token=tok_123"),
    );
    expect(mockNavigate).not.toHaveBeenCalledWith("/orders");
  });

  it("renders a guest confirmation from the token URL", async () => {
    setSearch("?order=7&token=tok_123");
    mockedOrderService.getGuestOrder.mockResolvedValue({
      id: 7,
      userId: null,
      items: [
        {
          productId: 1,
          quantity: 2,
          price: 19.99,
          Product: {
            id: 1,
            name: "Phone",
            description: "A smartphone",
            price: 19.99,
            category: "smartphones",
            stock: 10,
            img: "/img.jpg",
          },
        },
      ],
      total: 39.98,
      paymentIntentId: "pi_123",
      status: "completed",
      shippingAddress: address,
      createdAt: "",
      guestEmail: "guest@example.com",
    });

    render(
      <Provider store={createStore()}>
        <>
          <CheckoutSuccess />
        </>
      </Provider>,
    );

    expect(await screen.findByTestId("guest-confirmation")).toBeInTheDocument();
    expect(screen.getByTestId("guest-order-email")).toHaveTextContent("guest@example.com");
    expect(screen.getByTestId("guest-order-total")).toHaveTextContent("$39.98");
    expect(screen.getByText(/Phone × 2/)).toBeInTheDocument();
    expect(screen.getByTestId("guest-save-link")).toHaveTextContent(
      "Save this link — it's the only way to view this order.",
    );
    expect(mockedOrderService.getGuestOrder).toHaveBeenCalledWith(7, "tok_123");
  });

  it("shows the invalid-link card for an order URL without a token", async () => {
    setSearch("?order=9");

    render(
      <Provider store={createStore()}>
        <>
          <CheckoutSuccess />
        </>
      </Provider>,
    );

    expect(await screen.findByTestId("guest-link-error")).toHaveTextContent(
      "Order not found or link expired",
    );
    expect(screen.queryByTestId("payment-error")).toBeNull();
    expect(mockedOrderService.getGuestOrder).not.toHaveBeenCalled();
  });

  it("shows a link error for an invalid guest token", async () => {
    setSearch("?order=7&token=bad");
    mockedOrderService.getGuestOrder.mockRejectedValue(new Error("404"));

    render(
      <Provider store={createStore()}>
        <>
          <CheckoutSuccess />
        </>
      </Provider>,
    );

    expect(await screen.findByTestId("guest-link-error")).toHaveTextContent(
      "Order not found or link expired",
    );
  });

  it("sends the variant id with each order line", async () => {
    setSearch("?payment_intent=pi_123&redirect_status=succeeded");
    const variantItem: CartItem = { ...cartItem, variantId: 7, variantLabel: "Blue" };
    mockedOrderService.create.mockResolvedValue({
      id: 1,
      userId: 1,
      items: [{ productId: 1, variantId: 7, variantLabel: "Blue", quantity: 2, price: 999 }],
      total: 1998,
      paymentIntentId: "pi_123",
      status: "delivered",
      shippingAddress: address,
      createdAt: "",
    });

    render(
      <Provider store={createStore(address, [variantItem])}>
        <CheckoutSuccess />
      </Provider>,
    );

    await screen.findByText("Payment Successful!");
    expect(mockedOrderService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        items: [{ productId: 1, variantId: 7, quantity: 2, price: 999 }],
      }),
    );
  });
});
