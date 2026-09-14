import axios from "axios";

export type NotificationKind =
  | "order_placed"
  | "order_shipped"
  | "order_delivered"
  | "order_cancelled"
  | "stock_low"
  | "coupon_new";

export interface NotificationItem {
  id: number;
  kind: NotificationKind;
  title: string;
  body: string;
  link: string;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationsResponse {
  notifications: NotificationItem[];
  unread: number;
}

const API_URL = "/api";

export const notificationService = {
  getAll: async (unreadOnly = false): Promise<NotificationsResponse> => {
    const { data } = await axios.get<NotificationsResponse>(
      `${API_URL}/notifications${unreadOnly ? "?unread=true" : ""}`,
      { withCredentials: true },
    );
    return data;
  },

  markRead: async (id: number): Promise<void> => {
    await axios.patch(`${API_URL}/notifications/${id}/read`, {}, { withCredentials: true });
  },

  markAllRead: async (): Promise<{ marked: number }> => {
    const { data } = await axios.post<{ marked: number }>(
      `${API_URL}/notifications`,
      { all: true },
      { withCredentials: true },
    );
    return data;
  },
};
