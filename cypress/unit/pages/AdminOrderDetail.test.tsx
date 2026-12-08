import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import orderReducer from "@/store/slices/orderSlice";
import AdminOrderDetail from "@/views/admin/OrderDetail";
import { orderService } from "@/services/order.service";

vi.mock("@/services/order.service");
const mockedService = vi.mocked(orderService, true);

const mockOrder = {
  id: 1,
  userId: 2,
  items: [{ productId: 1, quantity: 1, price: 100 }],
  total: 100,
  paymentIntentId: "mock_pi_1",
  status: "processing" as const,
  trackingRef: "",
  shippingAddress: {
    street: "Main 1",
    city: "Springfield",
    state: "SP",
    zipCode: "10001",
    country: "US",
  },
  createdAt: "2026-01-20T10:00:00.000Z",
  events: [
    { id: 1, status: "completed", note: "Order placed", createdAt: "2026-01-20T10:00:00.000Z" },
  ],
};

const createStore = () =>
  configureStore({
    reducer: { orders: orderReducer },
  });

const renderWith = () =>
  render(
    <Provider store={createStore()}>
      <AdminOrderDetail orderId="1" />
    </Provider>,
  );

describe("Admin OrderDetail page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedService.getAll.mockResolvedValue({
      orders: [mockOrder],
      pagination: { total: 1, totalPages: 1, page: 1, limit: 10 },
    });
  });

  it("shows items, totals and timeline", async () => {
    renderWith();
    expect(await screen.findByTestId("admin-order-heading")).toHaveTextContent("Order #1");
    expect(screen.getByTestId("admin-order-item")).toBeInTheDocument();
    expect(screen.getByTestId("admin-order-total")).toHaveTextContent("$100.00");
    expect(screen.getByTestId("order-timeline")).toBeInTheDocument();
  });

  it("changes status with a note", async () => {
    mockedService.updateStatus.mockResolvedValue({ ...mockOrder, status: "shipped" });
    renderWith();
    await screen.findByTestId("admin-order-heading");

    fireEvent.change(screen.getByTestId("admin-order-note"), { target: { value: "Left at door" } });
    fireEvent.change(screen.getByTestId("admin-order-status"), { target: { value: "shipped" } });

    expect(mockedService.updateStatus).toHaveBeenCalledWith(1, "shipped", "Left at door");
    expect(await screen.findByTestId("admin-order-saved")).toBeInTheDocument();
  });

  it("flags a guest order with a badge and email", async () => {
    mockedService.getAll.mockResolvedValue({
      orders: [{ ...mockOrder, userId: null, guestEmail: "guest@example.com" }],
      pagination: { total: 1, totalPages: 1, page: 1, limit: 10 },
    });
    renderWith();
    await screen.findByTestId("admin-order-heading");

    expect(screen.getByTestId("guest-badge")).toHaveTextContent("Guest");
    expect(screen.getByTestId("guest-email")).toHaveTextContent("guest@example.com");
  });

  it("shows the variant label on items", async () => {
    mockedService.getAll.mockResolvedValue({
      orders: [
        {
          ...mockOrder,
          items: [{ productId: 1, variantId: 8, variantLabel: "Blue", quantity: 1, price: 100 }],
        },
      ],
      pagination: { total: 1, totalPages: 1, page: 1, limit: 10 },
    });
    renderWith();
    expect(await screen.findByTestId("admin-order-item-variant")).toHaveTextContent("Blue");
  });
});
