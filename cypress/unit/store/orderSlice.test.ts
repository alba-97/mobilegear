import { describe, it, expect, vi, beforeEach } from "vitest";
import orderReducer, {
  updateFilters,
  createOrder,
  fetchUserOrders,
  fetchAllOrders,
  updateOrderStatus,
  cancelOrder,
} from "@/store/slices/orderSlice";
import { configureStore } from "@reduxjs/toolkit";
import { orderService } from "@/services/order.service";
import type { Order } from "@/interfaces/order";

vi.mock("@/services/order.service");
const mockedService = vi.mocked(orderService, true);

const mockAddress = {
  street: "123 Main",
  city: "NY",
  state: "NY",
  zipCode: "10001",
  country: "US",
};
const mockOrder = {
  id: 1,
  userId: 1,
  items: [{ productId: 1, quantity: 2, price: 19.99 }],
  total: 39.98,
  paymentIntentId: "pi_123",
  status: "pending" as const,
  shippingAddress: mockAddress,
  createdAt: "2025-01-01T00:00:00Z",
};

const createStore = () => configureStore({ reducer: { orders: orderReducer } });

describe("orderSlice", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("updateFilters", () => {
    it("merges filters", () => {
      const state = orderReducer(undefined, updateFilters({ status: "shipped" }));
      expect(state.filters.status).toBe("shipped");
    });
  });

  describe("createOrder", () => {
    it("adds order on success", async () => {
      mockedService.create.mockResolvedValue(mockOrder);
      const store = createStore();

      await store.dispatch(
        createOrder({
          items: mockOrder.items,
          totalAmount: mockOrder.total,
          paymentIntentId: "pi_123",
          status: "pending",
          shippingAddress: mockAddress,
        }),
      );

      const state = store.getState().orders;
      expect(state.orders).toHaveLength(1);
      expect(state.currentOrder).toEqual(mockOrder);
      expect(state.isLoading).toBe(false);
    });

    it("sets error on failure", async () => {
      mockedService.create.mockRejectedValue(new Error("fail"));
      const store = createStore();

      await store.dispatch(
        createOrder({
          items: [],
          totalAmount: 0,
          paymentIntentId: "pi_bad",
          status: "pending",
          shippingAddress: mockAddress,
        }),
      );

      expect(store.getState().orders.error).toBeTruthy();
    });
  });

  describe("fetchUserOrders", () => {
    it("sets orders on success", async () => {
      mockedService.getUserOrders.mockResolvedValue({ orders: [mockOrder] });
      const store = createStore();

      await store.dispatch(fetchUserOrders());

      expect(store.getState().orders.orders).toEqual([mockOrder]);
    });
  });

  describe("fetchAllOrders", () => {
    it("sets orders and pagination on success", async () => {
      const response = {
        orders: [mockOrder],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      };
      mockedService.getAll.mockResolvedValue(response);
      const store = createStore();

      await store.dispatch(fetchAllOrders());

      const state = store.getState().orders;
      expect(state.orders).toEqual([mockOrder]);
      expect(state.pagination).toEqual(response.pagination);
    });
  });

  describe("updateOrderStatus", () => {
    it("updates order status in list", async () => {
      const updated = { ...mockOrder, status: "shipped" as const };
      mockedService.getAll.mockResolvedValue({
        orders: [mockOrder],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      });
      mockedService.updateStatus.mockResolvedValue(updated);
      const store = createStore();

      await store.dispatch(fetchAllOrders());
      await store.dispatch(updateOrderStatus({ orderId: 1, status: "shipped" }));

      expect(store.getState().orders.orders[0].status).toBe("shipped");
    });
  });

  describe("cancelOrder", () => {
    const createStoreWithOrder = () => {
      const base = orderReducer(undefined, { type: "@@INIT" });
      return configureStore({
        reducer: { orders: orderReducer },
        preloadedState: {
          orders: { ...base, orders: [mockOrder], currentOrder: mockOrder },
        },
      });
    };

    it("replaces the current order and the matching list row on success", async () => {
      const cancelled = { ...mockOrder, status: "cancelled" as const };
      mockedService.cancel.mockResolvedValue(cancelled);
      const store = createStoreWithOrder();

      await store.dispatch(cancelOrder(1));

      const state = store.getState().orders;
      expect(mockedService.cancel).toHaveBeenCalledWith(1);
      expect(state.currentOrder?.status).toBe("cancelled");
      expect(state.orders[0].status).toBe("cancelled");
      expect(state.isCancelling).toBe(false);
      expect(state.actionError).toBeNull();
    });

    it("sets only actionError on rejection and keeps the order", async () => {
      mockedService.cancel.mockRejectedValue({
        response: { status: 409, data: { message: "Order can no longer be cancelled" } },
      });
      const store = createStoreWithOrder();

      await store.dispatch(cancelOrder(1));

      const state = store.getState().orders;
      expect(state.isCancelling).toBe(false);
      expect(state.actionError).toBe("Order can no longer be cancelled");
      expect(state.error).toBeNull();
      expect(state.isLoading).toBe(false);
      expect(state.currentOrder?.status).toBe("pending");
    });

    it("sets isCancelling while the request is in flight", async () => {
      let resolveCancel: (value: Order) => void = () => {};
      mockedService.cancel.mockReturnValue(
        new Promise<Order>((resolve) => {
          resolveCancel = resolve;
        }),
      );
      const store = createStoreWithOrder();

      const pending = store.dispatch(cancelOrder(1));

      expect(store.getState().orders.isCancelling).toBe(true);
      expect(store.getState().orders.actionError).toBeNull();

      resolveCancel({ ...mockOrder, status: "cancelled" });
      await pending;
      expect(store.getState().orders.isCancelling).toBe(false);
    });
  });
});
