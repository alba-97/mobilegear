export type ReturnStatus = "requested" | "approved" | "rejected" | "refunded";

export interface ReturnItem {
  productId: number;
  productName: string;
  quantity: number;
  price: number;
}

export interface ReturnRequest {
  id: number;
  orderId: number;
  userId: number;
  userEmail: string;
  status: ReturnStatus;
  reason: string;
  items: ReturnItem[];
  totalRefund: number;
  createdAt: string;
  updatedAt: string;
}

export interface ReturnRequestInput {
  items: Array<{ productId: number; quantity: number }>;
  reason: string;
}
