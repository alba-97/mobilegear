import { render, screen, fireEvent, waitFor } from "@testing-library/react";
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

    it("opens an alertdialog, focuses confirm and returns focus on dismiss", async () => {
      mockedOrders.getById.mockResolvedValue(withStatus("pending"));
      renderWith();
      await screen.findByTestId("order-detail-heading");

      const trigger = screen.getByTestId("order-cancel-button");
      expect(trigger).toHaveAttribute("aria-expanded", "false");
      fireEvent.click(trigger);

      const panel = screen.getByTestId("order-cancel-confirm");
      expect(panel).toHaveAttribute("role", "alertdialog");
      expect(panel).toHaveAttribute("aria-labelledby", "order-cancel-heading");
      expect(panel).toHaveAttribute("aria-describedby", "order-cancel-warning");
      expect(panel).toHaveAttribute("aria-busy", "false");
      expect(trigger).toHaveAttribute("aria-expanded", "true");
      await waitFor(() => expect(screen.getByTestId("order-cancel-confirm-yes")).toHaveFocus());

      fireEvent.click(screen.getByTestId("order-cancel-dismiss"));
      await waitFor(() => expect(screen.getByTestId("order-cancel-button")).toHaveFocus());
    });

    it("closes on Escape", async () => {
      mockedOrders.getById.mockResolvedValue(withStatus("pending"));
      renderWith();
      await screen.findByTestId("order-detail-heading");

      fireEvent.click(screen.getByTestId("order-cancel-button"));
      fireEvent.keyDown(screen.getByTestId("order-cancel-confirm"), { key: "Escape" });

      expect(screen.queryByTestId("order-cancel-confirm")).not.toBeInTheDocument();
      await waitFor(() => expect(screen.getByTestId("order-cancel-button")).toHaveFocus());
      expect(mockedOrders.cancel).not.toHaveBeenCalled();
    });

    it("uses the danger treatment instead of the primary orange CTA", async () => {
      mockedOrders.getById.mockResolvedValue(withStatus("pending"));
      renderWith();
      await screen.findByTestId("order-detail-heading");

      const trigger = screen.getByTestId("order-cancel-button");
      expect(trigger.className).toContain("border-red-500/40");
      fireEvent.click(trigger);

      const confirm = screen.getByTestId("order-cancel-confirm-yes");
      expect(confirm.className).toContain("bg-red-600");
      expect(confirm.className).not.toContain("bg-[#FF4500]");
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

    it("keeps the panel and the 409 reason after resyncing without a page loader", async () => {
      mockedOrders.getById
        .mockResolvedValueOnce(withStatus("pending"))
        .mockResolvedValueOnce(withStatus("shipped"));
      mockedOrders.cancel.mockRejectedValue({
        response: { status: 409, data: { message: "Order can no longer be cancelled" } },
      });
      renderWith();
      await screen.findByTestId("order-detail-heading");

      fireEvent.click(screen.getByTestId("order-cancel-button"));
      fireEvent.click(screen.getByTestId("order-cancel-confirm-yes"));

      const error = await screen.findByTestId("order-cancel-error");
      expect(error).toHaveTextContent("Order can no longer be cancelled");
      expect(error).toHaveAttribute("role", "alert");
      expect(screen.getByTestId("order-cancel-confirm")).toBeInTheDocument();
      expect(screen.getByTestId("order-status-shipped")).toBeInTheDocument();
      expect(screen.queryByTestId("loading-spinner")).not.toBeInTheDocument();
      const confirm = screen.getByTestId("order-cancel-confirm-yes");
      expect(confirm).toBeDisabled();
      expect(confirm).toHaveAttribute("aria-describedby", "order-cancel-error");
      expect(mockedOrders.getById).toHaveBeenCalledTimes(2);
    });

    it("does not fire a second request on a double confirm click", async () => {
      mockedOrders.getById.mockResolvedValue(withStatus("pending"));
      mockedOrders.cancel.mockReturnValue(new Promise(() => {}));
      renderWith();
      await screen.findByTestId("order-detail-heading");

      fireEvent.click(screen.getByTestId("order-cancel-button"));
      const panel = screen.getByTestId("order-cancel-confirm");
      const confirm = screen.getByTestId("order-cancel-confirm-yes");
      fireEvent.click(confirm);
      fireEvent.click(confirm);

      await waitFor(() => expect(panel).toHaveAttribute("aria-busy", "true"));
      expect(mockedOrders.cancel).toHaveBeenCalledTimes(1);
      fireEvent.keyDown(panel, { key: "Escape" });
      expect(screen.getByTestId("order-cancel-confirm")).toBeInTheDocument();
    });
  });

  it("shows the variant label on order items", async () => {
    mockedOrders.getById.mockResolvedValue({
      ...mockOrder,
      items: [{ productId: 1, variantId: 7, variantLabel: "Graphite", quantity: 2, price: 999 }],
    });
    renderWith();
    expect(await screen.findByTestId("order-detail-variant")).toHaveTextContent("Graphite");
  });

  it("does not substitute a discontinued variant on buy again", async () => {
    mockedOrders.getById.mockResolvedValue({
      ...mockOrder,
      items: [{ productId: 1, variantId: 99, variantLabel: "Graphite", quantity: 1, price: 1099 }],
    });
    mockedProducts.getById.mockResolvedValue({
      id: 1,
      name: "Phone",
      description: "desc",
      img: "/img.jpg",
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
        <OrderDetail orderId="1" />
      </Provider>,
    );
    await screen.findByTestId("order-detail-heading");
    fireEvent.click(screen.getByTestId("order-detail-buy-again"));
    expect(await screen.findByTestId("buy-again-error")).toHaveTextContent(
      "Graphite is no longer available",
    );
    expect(store.getState().cart.items).toHaveLength(0);
  });

  it("re-adds the ordered variant on buy again", async () => {
    mockedOrders.getById.mockResolvedValue({
      ...mockOrder,
      items: [{ productId: 1, variantId: 7, variantLabel: "Graphite", quantity: 1, price: 1099 }],
    });
    mockedProducts.getById.mockResolvedValue({
      id: 1,
      name: "Phone",
      description: "desc",
      img: "/img.jpg",
      price: 999,
      category: "smartphone",
      stock: 10,
      variants: [
        {
          id: 7,
          productId: 1,
          name: "Graphite",
          sku: "PHONE-GRAPHITE",
          price: 1099,
          stock: 4,
          img: "/graphite.jpg",
          active: true,
        },
      ],
      defaultVariantId: 7,
    });
    const store = createStore();
    render(
      <Provider store={store}>
        <OrderDetail orderId="1" />
      </Provider>,
    );
    await screen.findByTestId("order-detail-heading");
    fireEvent.click(screen.getByTestId("order-detail-buy-again"));
    await waitFor(() => {
      const item = store.getState().cart.items[0];
      expect(item?.variantId).toBe(7);
      expect(item?.price).toBe(1099);
    });
  });
});
