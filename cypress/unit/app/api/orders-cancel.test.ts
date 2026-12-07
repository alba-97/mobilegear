// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { PATCH } from "@/app/api/orders/[id]/cancel/route";
import { currentSession } from "@/lib/auth";
import { cancelOrderForUser, ShopError, type OrderJson } from "@/lib/orders";

vi.mock("@/lib/auth", () => ({ currentSession: vi.fn() }));

vi.mock("@/lib/orders", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/orders")>();
  return { ...actual, cancelOrderForUser: vi.fn() };
});

const mockedSession = vi.mocked(currentSession);
const mockedCancel = vi.mocked(cancelOrderForUser);

const cancelledOrder = {
  id: 5,
  userId: 2,
  status: "cancelled",
  total: 20,
  paymentIntentId: "pi_5",
  shippingAddressId: 1,
  couponCode: "",
  discount: 0,
  trackingRef: "",
  shippingMethod: "standard",
  shippingCost: 0,
  createdAt: "2026-01-15T12:00:00.000Z",
  updatedAt: "2026-01-15T12:05:00.000Z",
  events: [],
  items: [],
  shippingAddress: null,
} as OrderJson;

const params = (id: string) => ({ params: Promise.resolve({ id }) });

const request = (
  url = "http://localhost/api/orders/5/cancel",
  init?: ConstructorParameters<typeof NextRequest>[1],
) => new NextRequest(url, { method: "PATCH", ...init });

beforeEach(() => {
  vi.clearAllMocks();
  mockedSession.mockResolvedValue({ id: 2, email: "user@test.com", role: "user" });
});

describe("PATCH /api/orders/[id]/cancel", () => {
  it("returns 401 without a session", async () => {
    mockedSession.mockResolvedValue(null);

    const response = await PATCH(request(), params("5"));

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ message: "No token provided" });
    expect(mockedCancel).not.toHaveBeenCalled();
  });

  it("cancels for the session owner and returns the order", async () => {
    mockedCancel.mockReturnValue(cancelledOrder);

    const response = await PATCH(request(), params("5"));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual(cancelledOrder);
    expect(mockedCancel).toHaveBeenCalledWith(5, 2);
  });

  it("maps ShopError 404 to the same not-found body", async () => {
    mockedCancel.mockImplementation(() => {
      throw new ShopError(404, "Order not found");
    });

    const response = await PATCH(request(), params("5"));

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({ message: "Order not found" });
  });

  it("maps ShopError 409 to the rejection reason", async () => {
    mockedCancel.mockImplementation(() => {
      throw new ShopError(409, "Order can no longer be cancelled");
    });

    const response = await PATCH(request(), params("5"));

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({ message: "Order can no longer be cancelled" });
  });

  it("returns 404 for a non-numeric or non-positive id without calling the core", async () => {
    for (const id of ["abc", "0", "-1", "1.5"]) {
      const response = await PATCH(request(`http://localhost/api/orders/${id}/cancel`), params(id));
      expect(response.status).toBe(404);
      await expect(response.json()).resolves.toEqual({ message: "Order not found" });
    }
    expect(mockedCancel).not.toHaveBeenCalled();
  });

  it("rejects a cross-origin request before doing work", async () => {
    const response = await PATCH(
      request("http://localhost/api/orders/5/cancel", { headers: { origin: "http://evil.com" } }),
      params("5"),
    );

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({ message: "Invalid origin" });
    expect(mockedSession).not.toHaveBeenCalled();
    expect(mockedCancel).not.toHaveBeenCalled();
  });

  it("rejects an unparseable Origin header", async () => {
    const response = await PATCH(
      request("http://localhost/api/orders/5/cancel", { headers: { origin: "not a url" } }),
      params("5"),
    );

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({ message: "Invalid origin" });
    expect(mockedCancel).not.toHaveBeenCalled();
  });

  it("accepts a same-origin Origin header", async () => {
    mockedCancel.mockReturnValue(cancelledOrder);

    const response = await PATCH(
      request("http://localhost/api/orders/5/cancel", { headers: { origin: "http://localhost" } }),
      params("5"),
    );

    expect(response.status).toBe(200);
    expect(mockedCancel).toHaveBeenCalledWith(5, 2);
  });

  it("ignores client-supplied price, quantity and status", async () => {
    mockedCancel.mockReturnValue(cancelledOrder);

    const response = await PATCH(
      request("http://localhost/api/orders/5/cancel", {
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ price: 1, quantity: 99, status: "delivered" }),
      }),
      params("5"),
    );

    expect(response.status).toBe(200);
    expect(mockedCancel).toHaveBeenCalledTimes(1);
    expect(mockedCancel).toHaveBeenCalledWith(5, 2);
  });
});
