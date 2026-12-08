// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/orders/[id]/route";
import { getOrderById, type OrderJson } from "@/lib/orders";
import { currentSession } from "@/lib/auth";
import { readOrderAccess } from "@/lib/orderAccess";

vi.mock("@/lib/orders");
vi.mock("@/lib/auth");
vi.mock("@/lib/orderAccess");

const mockedGetOrderById = vi.mocked(getOrderById);
const mockedCurrentSession = vi.mocked(currentSession);
const mockedReadOrderAccess = vi.mocked(readOrderAccess);

function order(overrides: Partial<OrderJson>): OrderJson {
  return {
    id: 7,
    userId: null,
    status: "completed",
    total: 10,
    paymentIntentId: "pi_test",
    shippingAddressId: 1,
    couponCode: "",
    discount: 0,
    trackingRef: "",
    shippingMethod: "standard",
    shippingCost: 0,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    events: [],
    items: [],
    shippingAddress: null,
    ...overrides,
  };
}

function request(id: string, token?: string) {
  const query = token === undefined ? "" : `?token=${encodeURIComponent(token)}`;
  return new NextRequest(`http://localhost/api/orders/${id}${query}`);
}

function params(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe("GET /api/orders/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns an order to its owner", async () => {
    mockedGetOrderById.mockResolvedValue(order({ userId: 2 }));
    mockedCurrentSession.mockResolvedValue({ id: 2, email: "u@example.com", role: "user" });

    const response = await GET(request("7"), params("7"));

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ id: 7, userId: 2 });
  });

  it("returns a guest order for a matching token", async () => {
    mockedGetOrderById.mockResolvedValue(order({ id: 7, userId: null }));
    mockedCurrentSession.mockResolvedValue(null);
    mockedReadOrderAccess.mockResolvedValue(7);

    const response = await GET(request("7", "tok"), params("7"));

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      id: 7,
      userId: null,
    });
    expect(mockedReadOrderAccess).toHaveBeenCalledWith("tok");
  });

  it("returns 404 when the token belongs to another order", async () => {
    mockedGetOrderById.mockResolvedValue(order({ id: 7, userId: null }));
    mockedCurrentSession.mockResolvedValue(null);
    mockedReadOrderAccess.mockResolvedValue(8);

    const response = await GET(request("7", "tok-for-8"), params("7"));

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ message: "Order not found" });
  });

  it("returns 404 for a token against a non-guest order", async () => {
    mockedGetOrderById.mockResolvedValue(order({ id: 7, userId: 2 }));
    mockedCurrentSession.mockResolvedValue(null);
    mockedReadOrderAccess.mockResolvedValue(7);

    const response = await GET(request("7", "tok"), params("7"));

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ message: "Order not found" });
  });

  it("lets a logged-in non-owner read a guest order with a valid token", async () => {
    mockedGetOrderById.mockResolvedValue(order({ id: 7, userId: null }));
    mockedCurrentSession.mockResolvedValue({ id: 3, email: "other@example.com", role: "user" });
    mockedReadOrderAccess.mockResolvedValue(7);

    const response = await GET(request("7", "tok"), params("7"));

    expect(response.status).toBe(200);
  });

  it("returns 401 when there is no session and no token", async () => {
    mockedGetOrderById.mockResolvedValue(order({ userId: 2 }));
    mockedCurrentSession.mockResolvedValue(null);

    const response = await GET(request("7"), params("7"));

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ message: "No token provided" });
  });

  it("returns 404 for an unknown order id", async () => {
    mockedGetOrderById.mockResolvedValue(null);
    mockedCurrentSession.mockResolvedValue(null);

    const response = await GET(request("999"), params("999"));

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ message: "Order not found" });
  });

  it("returns 404 for an invalid or expired token", async () => {
    mockedGetOrderById.mockResolvedValue(order({ id: 7, userId: null }));
    mockedCurrentSession.mockResolvedValue(null);
    mockedReadOrderAccess.mockResolvedValue(null);

    const response = await GET(request("7", "expired"), params("7"));

    expect(response.status).toBe(404);
  });
});
