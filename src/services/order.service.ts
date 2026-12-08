import axios from "axios";
import {
  Order,
  CreateOrderPayload,
  CreateOrderResponse,
  OrderFilters,
  OrdersResponse,
} from "../interfaces/order";

const API_URL = "/api";

export const orderService = {
  create: async (orderData: CreateOrderPayload): Promise<CreateOrderResponse> => {
    const { data } = await axios.post<CreateOrderResponse>(`${API_URL}/orders`, orderData, {
      withCredentials: true,
    });
    return data;
  },

  getUserOrders: async (): Promise<{ orders: Order[] }> => {
    const { data } = await axios.get<{ orders: Order[] }>(`${API_URL}/orders/my-orders`, {
      withCredentials: true,
    });
    return data;
  },

  getAll: async (params: OrderFilters): Promise<OrdersResponse> => {
    const { data } = await axios.get<OrdersResponse>(`${API_URL}/orders`, {
      params,
      withCredentials: true,
    });
    return data;
  },

  getById: async (orderId: number): Promise<Order> => {
    const { data } = await axios.get<Order>(`${API_URL}/orders/${orderId}`, {
      withCredentials: true,
    });
    return data;
  },

  getGuestOrder: async (orderId: number, token: string): Promise<Order> => {
    const { data } = await axios.get<Order>(`${API_URL}/orders/${orderId}`, {
      params: { token },
      withCredentials: true,
    });
    return data;
  },

  updateStatus: async (orderId: number, status: Order["status"], note?: string): Promise<Order> => {
    const { data } = await axios.patch<Order>(
      `${API_URL}/orders/${orderId}/status`,
      note ? { status, note } : { status },
      { withCredentials: true },
    );
    return data;
  },

  cancel: async (orderId: number): Promise<Order> => {
    const { data } = await axios.patch<Order>(`${API_URL}/orders/${orderId}/cancel`, undefined, {
      withCredentials: true,
    });
    return data;
  },
};
