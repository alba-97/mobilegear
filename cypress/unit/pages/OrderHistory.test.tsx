import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import orderReducer from "@/store/slices/orderSlice";
import cartReducer from "@/store/slices/cartSlice";
import OrderHistory from "@/views/OrderHistory";
import { orderService } from "@/services/order.service";
import { productService } from "@/services/product.service";

vi.mock("@/services/order.service");
vi.mock("@/services/product.service");
const mockedService = vi.mocked(orderService, true);
const mockedProducts = vi.mocked(productService, true);

const mockOrder = {
  id: 1,
  userId: 1,
  items: [
    {
      productId: 1,
      quantity: 2,
      price: 19.99,
      product: {
        id: 1,
        name: "Phone",
        description: "",
        img: "",
        price: 19.99,
        category: "smartphone",
        stock: 10,
      },
    },
  ],
  total: 39.98,
  paymentIntentId: "pi_123",
  status: "delivered" as const,
  shippingAddress: {
    street: "123 Main",
    city: "NY",
    state: "NY",
    zipCode: "10001",
    country: "US",
  },
  createdAt: "2025-01-15T10:00:00Z",
};

const defaultFilters = {
  page: 1,
  limit: 10,
  sortBy: "createdAt" as const,
  sortOrder: "desc" as const,
};

const createStore = (overrides: Record<string, unknown> = {}) =>
  configureStore({
    reducer: { orders: orderReducer, cart: cartReducer },
    preloadedState: {
      orders: {
        orders: [],
        currentOrder: null,
        isLoading: false,
        error: null,
        isCancelling: false,
        actionError: null,
        pagination: null,
        filters: defaultFilters,
        ...overrides,
      },
    },
  });

describe("OrderHistory", () => {
  it("shows loading spinner", () => {
    mockedService.getUserOrders.mockReturnValue(new Promise(() => {}));
    render(
      <Provider store={createStore({ isLoading: true })}>
        <>
          <OrderHistory />
        </>
      </Provider>,
    );
    expect(document.querySelector(".animate-spin")).toBeInTheDocument();
  });

  it("shows error message", async () => {
    mockedService.getUserOrders.mockRejectedValue(new Error("Failed to load"));
    render(
      <Provider store={createStore()}>
        <>
          <OrderHistory />
        </>
      </Provider>,
    );
    expect(await screen.findByText("Failed to fetch orders")).toBeInTheDocument();
  });

  it("shows empty state when no orders", async () => {
    mockedService.getUserOrders.mockResolvedValue({ orders: [] });
    render(
      <Provider store={createStore()}>
        <>
          <OrderHistory />
        </>
      </Provider>,
    );
    expect(await screen.findByText("No orders yet.")).toBeInTheDocument();
  });

  it("renders order heading", async () => {
    mockedService.getUserOrders.mockResolvedValue({ orders: [mockOrder] });
    render(
      <Provider store={createStore()}>
        <>
          <OrderHistory />
        </>
      </Provider>,
    );
    expect(await screen.findByText("Order History")).toBeInTheDocument();
  });

  it("renders order details", async () => {
    mockedService.getUserOrders.mockResolvedValue({ orders: [mockOrder] });
    render(
      <Provider store={createStore()}>
        <>
          <OrderHistory />
        </>
      </Provider>,
    );
    expect(await screen.findByText("Order #1")).toBeInTheDocument();
    expect(screen.getAllByText("$39.98").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByTestId("order-status-delivered")).toBeInTheDocument();
  });

  it("renders shipping address", async () => {
    mockedService.getUserOrders.mockResolvedValue({ orders: [mockOrder] });
    render(
      <Provider store={createStore()}>
        <>
          <OrderHistory />
        </>
      </Provider>,
    );
    expect(await screen.findByText("123 Main")).toBeInTheDocument();
  });

  it("renders item with product name", async () => {
    mockedService.getUserOrders.mockResolvedValue({ orders: [mockOrder] });
    render(
      <Provider store={createStore()}>
        <>
          <OrderHistory />
        </>
      </Provider>,
    );
    expect(await screen.findByText(/Phone/)).toBeInTheDocument();
  });

  it("renders item without product name using productId fallback", async () => {
    const orderWithoutProductName = {
      ...mockOrder,
      items: [{ productId: 5, quantity: 1, price: 9.99 }],
    };
    mockedService.getUserOrders.mockResolvedValue({
      orders: [orderWithoutProductName],
    });
    render(
      <Provider store={createStore()}>
        <>
          <OrderHistory />
        </>
      </Provider>,
    );
    expect(await screen.findByText(/Product #5/)).toBeInTheDocument();
  });

  it("applies correct status styles for different statuses", async () => {
    const pendingOrder = { ...mockOrder, id: 2, status: "pending" as const };
    const cancelledOrder = {
      ...mockOrder,
      id: 3,
      status: "cancelled" as const,
    };
    mockedService.getUserOrders.mockResolvedValue({
      orders: [mockOrder, pendingOrder, cancelledOrder],
    });
    render(
      <Provider store={createStore()}>
        <>
          <OrderHistory />
        </>
      </Provider>,
    );
    expect(await screen.findByText("Delivered")).toBeInTheDocument();
    expect(screen.getByTestId("order-status-pending")).toBeInTheDocument();
    expect(screen.getByTestId("order-status-cancelled")).toBeInTheDocument();
  });

  it("uses fallback style for unknown status", async () => {
    const unknownOrder = {
      ...mockOrder,
      id: 4,
      status: "unknown" as "pending",
    };
    mockedService.getUserOrders.mockResolvedValue({ orders: [unknownOrder] });
    render(
      <Provider store={createStore()}>
        <>
          <OrderHistory />
        </>
      </Provider>,
    );
    expect(await screen.findByText("Unknown")).toBeInTheDocument();
  });

  it("skips a discontinued variant on buy again and says so", async () => {
    const variantOrder = {
      ...mockOrder,
      items: [
        {
          productId: 1,
          variantId: 99,
          variantLabel: "Graphite",
          quantity: 1,
          price: 1099,
        },
      ],
    };
    mockedService.getUserOrders.mockResolvedValue({ orders: [variantOrder] });
    mockedProducts.getById.mockResolvedValue({
      id: 1,
      name: "Phone",
      description: "",
      img: "",
      price: 999,
      category: "smartphone",
      stock: 10,
      variants: [
        {
          id: 7,
          productId: 1,
          name: "Blue",
          sku: "PHONE-BLUE",
          price: 999,
          stock: 5,
          img: "",
          active: true,
        },
      ],
      defaultVariantId: 7,
    });
    const store = createStore();
    render(
      <Provider store={store}>
        <>
          <OrderHistory />
        </>
      </Provider>,
    );
    await screen.findByText("Order #1");
    fireEvent.click(screen.getByTestId("buy-again"));
    expect(await screen.findByTestId("buy-again-error")).toHaveTextContent(
      "Graphite is no longer available",
    );
    expect(store.getState().cart.items).toHaveLength(0);
  });

  it("shows the variant label on order items", async () => {
    const variantOrder = {
      ...mockOrder,
      items: [
        {
          ...mockOrder.items[0],
          variantId: 7,
          variantLabel: "Blue / 256GB",
        },
      ],
    };
    mockedService.getUserOrders.mockResolvedValue({ orders: [variantOrder] });
    render(
      <Provider store={createStore()}>
        <>
          <OrderHistory />
        </>
      </Provider>,
    );
    expect(await screen.findByTestId("order-item-variant")).toHaveTextContent("Blue / 256GB");
  });
});
