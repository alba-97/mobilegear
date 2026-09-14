import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import notificationReducer from "@/store/slices/notificationSlice";
import Notifications from "@/views/Notifications";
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

const renderWith = () =>
  render(
    <Provider store={createStore()}>
      <Notifications />
    </Provider>,
  );

describe("Notifications page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedService.getAll.mockResolvedValue({ notifications: [item], unread: 1 });
  });

  it("lists notifications with unread count", async () => {
    renderWith();
    expect(await screen.findByTestId("notification-card")).toBeInTheDocument();
    expect(screen.getByTestId("notifications-unread")).toHaveTextContent("(1)");
  });

  it("filters to unread only", async () => {
    renderWith();
    await screen.findByTestId("notification-card");

    fireEvent.click(screen.getByTestId("notifications-filter"));

    expect(screen.getByTestId("notification-card")).toBeInTheDocument();
  });

  it("marks all as read", async () => {
    mockedService.markAllRead.mockResolvedValue({ marked: 1 });
    renderWith();
    await screen.findByTestId("notification-card");

    fireEvent.click(screen.getByTestId("notifications-read-all"));

    await waitFor(() =>
      expect(screen.queryByTestId("notifications-unread")).not.toBeInTheDocument(),
    );
  });

  it("marks one as read", async () => {
    mockedService.markRead.mockResolvedValue(undefined);
    renderWith();
    await screen.findByTestId("notification-card");

    fireEvent.click(screen.getByTestId("notification-mark-read"));

    expect(mockedService.markRead).toHaveBeenCalledWith(1);
  });
});
