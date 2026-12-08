import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import authReducer from "@/store/slices/authSlice";
import notificationReducer from "@/store/slices/notificationSlice";
import NotificationBell from "@/components/NotificationBell";
import { notificationService } from "@/services/notification.service";
import { User } from "@/interfaces/auth";

vi.mock("@/services/notification.service");
const mockedService = vi.mocked(notificationService, true);

const user: User = {
  id: 2,
  firstName: "Regular",
  lastName: "User",
  email: "user@test.com",
  role: "user",
};

const item = {
  id: 1,
  kind: "order_shipped" as const,
  title: "Order #1 shipped",
  body: "Tracking MG-000001-TRK.",
  link: "/orders",
  readAt: null,
  createdAt: "2026-01-22T10:00:00.000Z",
};

const createStore = (authUser: User | null = null) =>
  configureStore({
    reducer: { auth: authReducer, notifications: notificationReducer },
    preloadedState: {
      auth: { user: authUser, isAuthenticated: !!authUser, isLoading: false, error: null },
      notifications: { items: [], unread: 0, loading: false, error: null },
    },
  });

const renderWith = (authUser: User | null = null) =>
  render(
    <Provider store={createStore(authUser)}>
      <NotificationBell />
    </Provider>,
  );

describe("NotificationBell", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedService.getAll.mockResolvedValue({ notifications: [], unread: 0 });
  });

  it("renders nothing for guests", () => {
    const { container } = renderWith(null);
    expect(container.firstChild).toBeNull();
  });

  it("shows the unread badge", async () => {
    mockedService.getAll.mockResolvedValue({ notifications: [item], unread: 1 });
    renderWith(user);
    expect(await screen.findByTestId("notification-badge")).toHaveTextContent("1");
  });

  it("includes the unread count in the accessible name and hides the badge from AT", async () => {
    mockedService.getAll.mockResolvedValue({ notifications: [item], unread: 3 });
    renderWith(user);

    const bell = await screen.findByTestId("notification-bell");
    await waitFor(() => expect(bell).toHaveAccessibleName("Notifications, 3 unread"));
    expect(screen.getByTestId("notification-badge")).toHaveAttribute("aria-hidden", "true");
  });

  it("uses the visible 9+ cap in the accessible name", async () => {
    mockedService.getAll.mockResolvedValue({
      notifications: Array.from({ length: 12 }, (_, index) => ({ ...item, id: index + 1 })),
      unread: 12,
    });
    renderWith(user);

    const bell = await screen.findByTestId("notification-bell");
    await waitFor(() => expect(bell).toHaveAccessibleName("Notifications, 9+ unread"));
    expect(screen.getByTestId("notification-badge")).toHaveTextContent("9+");
  });

  it("opens the dropdown with recent items", async () => {
    mockedService.getAll.mockResolvedValue({ notifications: [item], unread: 1 });
    renderWith(user);
    await screen.findByTestId("notification-badge");

    fireEvent.click(screen.getByTestId("notification-bell"));

    expect(screen.getByTestId("notification-dropdown")).toBeInTheDocument();
    expect(screen.getByTestId("notification-item")).toHaveTextContent("Order #1 shipped");
  });
});
