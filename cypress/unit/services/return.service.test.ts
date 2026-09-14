import { describe, it, expect, vi, beforeEach } from "vitest";
import axios from "axios";
import { returnService } from "@/services/return.service";

vi.mock("axios");
const mockedAxios = vi.mocked(axios, true);

const mockReturn = {
  id: 1,
  orderId: 1,
  userId: 2,
  userEmail: "user@test.com",
  status: "requested" as const,
  reason: "Faulty cable, please refund",
  items: [{ productId: 1, productName: "Charger", quantity: 1, price: 49 }],
  totalRefund: 49,
  createdAt: "2026-02-04T10:00:00.000Z",
  updatedAt: "2026-02-04T10:00:00.000Z",
};

describe("returnService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches my returns", async () => {
    mockedAxios.get.mockResolvedValue({ data: { returns: [mockReturn] } });

    const result = await returnService.getMine();

    expect(mockedAxios.get).toHaveBeenCalledWith("/api/returns", { withCredentials: true });
    expect(result.returns).toHaveLength(1);
  });

  it("requests a return for an order", async () => {
    mockedAxios.post.mockResolvedValue({ data: mockReturn });
    const payload = {
      items: [{ productId: 1, quantity: 1 }],
      reason: "Faulty cable, please refund",
    };

    const result = await returnService.request(1, payload);

    expect(mockedAxios.post).toHaveBeenCalledWith("/api/orders/1/returns", payload, {
      withCredentials: true,
    });
    expect(result.totalRefund).toBe(49);
  });

  it("fetches all returns for admin with filter", async () => {
    mockedAxios.get.mockResolvedValue({ data: { returns: [mockReturn] } });

    await returnService.getAll("requested");

    expect(mockedAxios.get).toHaveBeenCalledWith("/api/admin/returns?status=requested", {
      withCredentials: true,
    });
  });

  it("decides a return", async () => {
    mockedAxios.patch.mockResolvedValue({ data: { ...mockReturn, status: "approved" } });

    const result = await returnService.decide(1, "approved");

    expect(mockedAxios.patch).toHaveBeenCalledWith(
      "/api/admin/returns/1",
      { status: "approved" },
      { withCredentials: true },
    );
    expect(result.status).toBe("approved");
  });
});
