import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import { AxiosError } from "axios";
import {
  Order,
  CreateOrderPayload,
  OrderFilters,
  OrdersResponse,
  PaginationData,
} from "../../interfaces/order";
import { orderService } from "../../services/order.service";

interface OrderState {
  orders: Order[];
  currentOrder: Order | null;
  isLoading: boolean;
  error: string | null;
  isCancelling: boolean;
  actionError: string | null;
  pagination: PaginationData | null;
  filters: OrderFilters;
}

const initialState: OrderState = {
  orders: [],
  currentOrder: null,
  isLoading: false,
  error: null,
  isCancelling: false,
  actionError: null,
  pagination: null,
  filters: {
    status: undefined,
    minTotal: undefined,
    maxTotal: undefined,
    startDate: undefined,
    endDate: undefined,
    page: 1,
    limit: 10,
    sortBy: "createdAt",
    sortOrder: "desc",
  },
};

export const createOrder = createAsyncThunk(
  "orders/createOrder",
  async (orderData: CreateOrderPayload, { rejectWithValue }) => {
    try {
      return await orderService.create(orderData);
    } catch (error: unknown) {
      if (error instanceof AxiosError) {
        return rejectWithValue(error.response?.data?.message || "Failed to create order");
      }
      return rejectWithValue("Failed to create order");
    }
  },
);

export const fetchUserOrders = createAsyncThunk(
  "orders/fetchUserOrders",
  async (_, { rejectWithValue }) => {
    try {
      return await orderService.getUserOrders();
    } catch (error: unknown) {
      if (error instanceof AxiosError) {
        return rejectWithValue(error.response?.data?.message || "Failed to fetch orders");
      }
      return rejectWithValue("Failed to fetch orders");
    }
  },
);

export const fetchAllOrders = createAsyncThunk<OrdersResponse>(
  "orders/fetchAllOrders",
  async (_, { getState, rejectWithValue }) => {
    try {
      const state = getState() as { orders: OrderState };
      return await orderService.getAll(state.orders.filters);
    } catch (error: unknown) {
      if (error instanceof AxiosError) {
        return rejectWithValue(error.response?.data.message || "Failed to fetch orders");
      }
      return rejectWithValue("An unknown error occurred");
    }
  },
);

export const fetchOrderById = createAsyncThunk(
  "orders/fetchOrderById",
  async (orderId: number, { rejectWithValue }) => {
    try {
      return await orderService.getById(orderId);
    } catch (error: unknown) {
      if (error instanceof AxiosError) {
        return rejectWithValue(error.response?.data?.message || "Failed to fetch order");
      }
      return rejectWithValue("Failed to fetch order");
    }
  },
);

export const updateOrderStatus = createAsyncThunk(
  "orders/updateOrderStatus",
  async (
    { orderId, status, note }: { orderId: number; status: Order["status"]; note?: string },
    { rejectWithValue },
  ) => {
    try {
      return await orderService.updateStatus(orderId, status, note);
    } catch (error: unknown) {
      if (error instanceof AxiosError) {
        return rejectWithValue(error.response?.data.message || "Failed to update order status");
      }
      return rejectWithValue("An unknown error occurred");
    }
  },
);

export const cancelOrder = createAsyncThunk<
  Order,
  number,
  { rejectValue: { message: string; status?: number } }
>("orders/cancelOrder", async (orderId, { rejectWithValue }) => {
  try {
    return await orderService.cancel(orderId);
  } catch (error: unknown) {
    const response = (error as { response?: { status?: number; data?: { message?: string } } })
      ?.response;
    if (error instanceof AxiosError || response) {
      return rejectWithValue({
        message: response?.data?.message || "Failed to cancel order",
        status: response?.status,
      });
    }
    return rejectWithValue({ message: "Failed to cancel order" });
  }
});

const orderSlice = createSlice({
  name: "orders",
  initialState,
  reducers: {
    updateFilters: (state, action) => {
      state.filters = { ...state.filters, ...action.payload };
    },
    clearCancelError: (state) => {
      state.actionError = null;
    },
    setCurrentOrder: (state, action: PayloadAction<Order>) => {
      if (state.currentOrder?.id === action.payload.id) {
        state.currentOrder = action.payload;
      }
      const index = state.orders.findIndex((order) => order.id === action.payload.id);
      if (index !== -1) state.orders[index] = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(createOrder.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(createOrder.fulfilled, (state, action) => {
        state.isLoading = false;
        state.currentOrder = action.payload;
        state.orders.push(action.payload);
      })
      .addCase(createOrder.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      .addCase(fetchUserOrders.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchUserOrders.fulfilled, (state, action) => {
        state.isLoading = false;
        state.orders = action.payload.orders || [];
      })
      .addCase(fetchUserOrders.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      .addCase(fetchAllOrders.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchAllOrders.fulfilled, (state, action) => {
        state.isLoading = false;
        state.orders = action.payload.orders || [];
        state.pagination = action.payload.pagination;
      })
      .addCase(fetchAllOrders.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      .addCase(updateOrderStatus.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(updateOrderStatus.fulfilled, (state, action) => {
        state.isLoading = false;
        const index = state.orders.findIndex((order) => order.id === action.payload.id);
        if (index !== -1) state.orders[index] = action.payload;
      })
      .addCase(updateOrderStatus.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      .addCase(cancelOrder.pending, (state) => {
        state.isCancelling = true;
        state.actionError = null;
      })
      .addCase(cancelOrder.fulfilled, (state, action) => {
        state.isCancelling = false;
        if (state.currentOrder?.id === action.payload.id) {
          state.currentOrder = action.payload;
        }
        const index = state.orders.findIndex((order) => order.id === action.payload.id);
        if (index !== -1) state.orders[index] = action.payload;
      })
      .addCase(cancelOrder.rejected, (state, action) => {
        state.isCancelling = false;
        state.actionError = action.payload?.message || "Failed to cancel order";
      })
      .addCase(fetchOrderById.pending, (state) => {
        state.isLoading = true;
        state.error = null;
        state.currentOrder = null;
      })
      .addCase(fetchOrderById.fulfilled, (state, action) => {
        state.isLoading = false;
        state.currentOrder = action.payload;
      })
      .addCase(fetchOrderById.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      });
  },
});

export type { Order };
export const { updateFilters, clearCancelError, setCurrentOrder } = orderSlice.actions;
export default orderSlice.reducer;
