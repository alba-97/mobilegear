export type Role = "admin" | "user";

export interface User {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
  createdAt: string;
}

export type Category = "smartphone" | "tablets" | "accessories" | "wearables";

export interface Product {
  id: number;
  name: string;
  brand: string;
  description: string;
  price: number;
  category: Category;
  stock: number;
  img: string;
  rating: number;
  reviews: number;
  createdAt: string;
}

export type OrderStatus = "pending" | "processing" | "shipped" | "delivered" | "cancelled";

export interface ShippingAddress {
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
}

export interface OrderItem {
  id: number;
  orderId: number;
  productId: number;
  productName: string;
  quantity: number;
  price: number;
}

export interface Order {
  id: number;
  userId: number;
  userEmail: string;
  total: number;
  subtotal: number;
  shipping: number;
  tax: number;
  status: OrderStatus;
  paymentRef: string;
  shippingAddress: ShippingAddress;
  items: OrderItem[];
  createdAt: string;
}

export interface Review {
  id: number;
  productId: number;
  author: string;
  rating: number;
  title: string;
  body: string;
  createdAt: string;
}

export interface CartLine {
  productId: number;
  name: string;
  price: number;
  img: string;
  quantity: number;
}
