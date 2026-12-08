import { SortOrder } from "../types/common";
import { ShippingAddress } from "./checkout";
import { Product } from "./product";

export interface OrderItem {
  productId: number;
  variantId?: number | null;
  variantLabel?: string;
  quantity: number;
  price: number;
  product?: Product;
  Product?: Product;
}

export interface OrderEvent {
  id: number;
  status: string;
  note: string;
  createdAt: string;
}

export interface Order {
  id: number;
  userId: number | null;
  items: OrderItem[];
  total: number;
  paymentIntentId: string;
  couponCode?: string;
  discount?: number;
  trackingRef?: string;
  shippingMethod?: string;
  shippingCost?: number;
  guestEmail?: string;
  events?: OrderEvent[];
  status: "pending" | "processing" | "shipped" | "delivered" | "cancelled" | "completed";
  shippingAddress: ShippingAddress;
  createdAt: string;
  updatedAt?: string;
}

export interface CreateOrderPayload {
  items: OrderItem[];
  totalAmount: number;
  paymentIntentId: string;
  couponCode?: string;
  shippingMethod?: string;
  status: string;
  guestEmail?: string;
  shippingAddress: ShippingAddress;
}

export type CreateOrderResponse = Order & { accessToken?: string };

export interface OrderFilters {
  status?: string;
  minTotal?: number;
  maxTotal?: number;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
  sortBy?: "id" | "createdAt" | "status" | "total";
  sortOrder?: SortOrder;
}

export interface PaginationData {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface OrdersResponse {
  orders: Order[];
  pagination: PaginationData;
}
