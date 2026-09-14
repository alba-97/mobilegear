import { describe, it, expect, vi, beforeEach } from "vitest";
import { configureStore } from "@reduxjs/toolkit";
import notificationReducer, {
  fetchNotifications,
  readNotification,
  readAllNotifications,
} from "@/store/slices/notificationSlice";
import { notificationService } from "@/services/notification.service";

vi.mock("@/services/notification.service");
const mockedService = vi.mocked(notificationService, true);

const item = {
  id: 1,
  kind: "order_shipped" as const,
  title: "Order #1 shipped",
  body: "Tracking MG-000001-TRK.",
  link: "/orders",
  readAt: null,
  createdAt: "2026-01-22T10:00:00.000Z",
};

const createStore = () =>
  configureStore({
    reducer: { notifications: notificationReducer },
  });

describe("notificationSlice", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches notifications with unread count", async () => {
    mockedService.getAll.mockResolvedValue({ notifications: [item], unread: 1 });
    const store = createStore();

    await store.dispatch(fetchNotifications(undefined));

    expect(store.getState().notifications.unread).toBe(1);
    expect(store.getState().notifications.items).toHaveLength(1);
  });

  it("marks one as read and decrements", async () => {
    mockedService.getAll.mockResolvedValue({ notifications: [item], unread: 1 });
    mockedService.markRead.mockResolvedValue(undefined);
    const store = createStore();
    await store.dispatch(fetchNotifications(undefined));

    await store.dispatch(readNotification(1));

    expect(store.getState().notifications.unread).toBe(0);
    expect(store.getState().notifications.items[0].readAt).not.toBeNull();
  });

  it("marks all as read", async () => {
    mockedService.getAll.mockResolvedValue({ notifications: [item], unread: 1 });
    mockedService.markAllRead.mockResolvedValue({ marked: 1 });
    const store = createStore();
    await store.dispatch(fetchNotifications(undefined));

    await store.dispatch(readAllNotifications());

    expect(store.getState().notifications.unread).toBe(0);
  });
});
