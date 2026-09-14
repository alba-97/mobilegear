import { describe, it, expect, vi, beforeEach } from "vitest";
import axios from "axios";
import { notificationService } from "@/services/notification.service";

vi.mock("axios");
const mockedAxios = vi.mocked(axios, true);

const mockResponse = {
  notifications: [
    {
      id: 1,
      kind: "order_shipped" as const,
      title: "Order #1 shipped",
      body: "Tracking MG-000001-TRK.",
      link: "/orders",
      readAt: null,
      createdAt: "2026-01-22T10:00:00.000Z",
    },
  ],
  unread: 1,
};

describe("notificationService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches notifications", async () => {
    mockedAxios.get.mockResolvedValue({ data: mockResponse });

    const result = await notificationService.getAll();

    expect(mockedAxios.get).toHaveBeenCalledWith("/api/notifications", { withCredentials: true });
    expect(result.unread).toBe(1);
  });

  it("fetches unread only on demand", async () => {
    mockedAxios.get.mockResolvedValue({ data: mockResponse });

    await notificationService.getAll(true);

    expect(mockedAxios.get).toHaveBeenCalledWith("/api/notifications?unread=true", {
      withCredentials: true,
    });
  });

  it("marks one as read", async () => {
    mockedAxios.patch.mockResolvedValue({});

    await notificationService.markRead(1);

    expect(mockedAxios.patch).toHaveBeenCalledWith(
      "/api/notifications/1/read",
      {},
      { withCredentials: true },
    );
  });

  it("marks all as read", async () => {
    mockedAxios.post.mockResolvedValue({ data: { marked: 2 } });

    const result = await notificationService.markAllRead();

    expect(mockedAxios.post).toHaveBeenCalledWith(
      "/api/notifications",
      { all: true },
      { withCredentials: true },
    );
    expect(result.marked).toBe(2);
  });
});
