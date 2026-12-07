import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import orderReducer from "@/store/slices/orderSlice";
import cartReducer from "@/store/slices/cartSlice";
import productReducer from "@/store/slices/productSlice";
import OrderDetail from "@/views/OrderDetail";
import { orderService } from "@/services/order.service";
import { productService } from "@/services/product.service";

vi.mock("@/services/order.service");
vi.mock("@/services/product.service");
const mockedOrders = vi.mocked(orderService, true);
const mockedProducts = vi.mocked(productService, true);

const mockOrder = {
  id: 1,
  userId: 2,
  items: [{ productId: 1, quantity: 2, price: 999 }],
  total: 1998,
  paymentIntentId: "mock_pi_1",
  status: "shipped" as const,
  trackingRef: "MG-000001-TRK",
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
    { id: 2, status: "shipped", note: "", createdAt: "2026-01-22T10:00:00.000Z" },
  ],
};

const createStore = () =>
  configureStore({
    reducer: { orders: orderReducer, cart: cartReducer, products: productReducer },
  });

const renderWith = () =>
  render(
    <Provider store={createStore()}>
      <OrderDetail orderId="1" />
    </Provider>,
  );

describe("OrderDetail page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedOrders.getById.mockResolvedValue(mockOrder);
  });

  it("renders heading, items, address and timeline", async () => {
    renderWith();
    expect(await screen.findByTestId("order-detail-heading")).toHaveTextContent("Order #1");
    expect(screen.getByTestId("order-detail-item")).toBeInTheDocument();
    expect(screen.getByTestId("order-detail-address")).toBeInTheDocument();
    expect(screen.getByTestId("order-timeline")).toBeInTheDocument();
    expect(screen.getByTestId("tracking-ref")).toHaveTextContent("MG-000001-TRK");
    expect(screen.getByTestId("order-detail-shipping")).toHaveTextContent("Shipping:");
  });

  it("shows an error when the order is missing", async () => {
    mockedOrders.getById.mockRejectedValue({ response: { data: { message: "Order not found" } } });
    renderWith();
    expect(await screen.findByTestId("order-detail-error")).toBeInTheDocument();
  });

  it("buys the items again", async () => {
    mockedProducts.getById.mockResolvedValue({
      id: 1,
      name: "Phone",
      description: "desc",
      img: "/img.jpg",
      price: 999,
      category: "smartphone",
      stock: 10,
    });
    renderWith();
    await screen.findByTestId("order-detail-heading");
    fireEvent.click(screen.getByTestId("order-detail-buy-again"));
    expect(mockedProducts.getById).toHaveBeenCalledWith(1);
  });

  describe("cancellation", () => {
    const withStatus = (
      status: "pending" | "processing" | "shipped" | "delivered" | "cancelled" | "completed",
    ) => ({
      ...mockOrder,
      status,
    });

    it.each(["pending", "processing"] as const)(
      "shows the cancel button for %s",
      async (status) => {
        mockedOrders.getById.mockResolvedValue(withStatus(status));
        renderWith();
        await screen.findByTestId("order-detail-heading");
        expect(screen.getByTestId("order-cancel-button")).toBeInTheDocument();
      },
    );

    it.each(["shipped", "delivered", "cancelled", "completed"] as const)(
      "hides the cancel button for %s",
      async (status) => {
        mockedOrders.getById.mockResolvedValue(withStatus(status));
        renderWith();
        await screen.findByTestId("order-detail-heading");
        expect(screen.queryByTestId("order-cancel-button")).not.toBeInTheDocument();
      },
    );

    it("reveals and dismisses the confirmation without calling the service", async () => {
      mockedOrders.getById.mockResolvedValue(withStatus("pending"));
      renderWith();
      await screen.findByTestId("order-detail-heading");

      fireEvent.click(screen.getByTestId("order-cancel-button"));

      expect(screen.getByTestId("order-cancel-confirm")).toBeInTheDocument();
      fireEvent.click(screen.getByTestId("order-cancel-dismiss"));
      expect(screen.queryByTestId("order-cancel-confirm")).not.toBeInTheDocument();
      expect(screen.getByTestId("order-cancel-button")).toBeInTheDocument();
      expect(mockedOrders.cancel).not.toHaveBeenCalled();
    });

    it("confirms the cancellation and renders the cancelled status", async () => {
      mockedOrders.getById.mockResolvedValue(withStatus("pending"));
      mockedOrders.cancel.mockResolvedValue(withStatus("cancelled"));
      renderWith();
      await screen.findByTestId("order-detail-heading");

      fireEvent.click(screen.getByTestId("order-cancel-button"));
      fireEvent.click(screen.getByTestId("order-cancel-confirm-yes"));

      expect(await screen.findByTestId("order-status-cancelled")).toBeInTheDocument();
      expect(mockedOrders.cancel).toHaveBeenCalledWith(1);
      expect(screen.queryByTestId("order-cancel-button")).not.toBeInTheDocument();
      expect(screen.queryByTestId("order-cancel-confirm")).not.toBeInTheDocument();
    });

    it("shows the server reason and keeps the order on screen when rejected", async () => {
      mockedOrders.getById.mockResolvedValue(withStatus("pending"));
      mockedOrders.cancel.mockRejectedValue({
        response: { status: 409, data: { message: "A return is in progress for this order" } },
      });
      renderWith();
      await screen.findByTestId("order-detail-heading");

      fireEvent.click(screen.getByTestId("order-cancel-button"));
      fireEvent.click(screen.getByTestId("order-cancel-confirm-yes"));

      expect(await screen.findByTestId("order-cancel-error")).toHaveTextContent(
        "A return is in progress for this order",
      );
      expect(screen.getByTestId("order-detail-heading")).toBeInTheDocument();
    });

    it("does not fire a second request on a double confirm click", async () => {
      mockedOrders.getById.mockResolvedValue(withStatus("pending"));
      mockedOrders.cancel.mockReturnValue(new Promise(() => {}));
      renderWith();
      await screen.findByTestId("order-detail-heading");

      fireEvent.click(screen.getByTestId("order-cancel-button"));
      const confirm = screen.getByTestId("order-cancel-confirm-yes");
      fireEvent.click(confirm);
      fireEvent.click(confirm);

      expect(mockedOrders.cancel).toHaveBeenCalledTimes(1);
    });
  });
});
