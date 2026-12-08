// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { GET, POST } from "@/app/api/orders/route";
import { createOrder, listOrders, type OrderJson } from "@/lib/orders";
import { currentSession } from "@/lib/auth";
import { signOrderAccess } from "@/lib/orderAccess";

vi.mock("@/lib/orders");
vi.mock("@/lib/auth");
vi.mock("@/lib/orderAccess");

const mockedCreateOrder = vi.mocked(createOrder);
const mockedListOrders = vi.mocked(listOrders);
const mockedCurrentSession = vi.mocked(currentSession);
const mockedSignOrderAccess = vi.mocked(signOrderAccess);

function order(overrides: Partial<OrderJson>): OrderJson {
  return {
    id: 9,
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

const payload = {
  items: [{ productId: 1, quantity: 1, price: 10 }],
  totalAmount: 10,
  paymentIntentId: "pi_test",
  shippingMethod: "standard",
  shippingAddress: {
    street: "1 Main St",
    city: "Springfield",
    state: "SP",
    zipCode: "10001",
    country: "USA",
  },
};

function postRequest(body: unknown) {
  return new NextRequest("http://localhost/api/orders", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function adminRequest() {
  return new NextRequest("http://localhost/api/orders?limit=10");
}

describe("POST /api/orders", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("keeps the authenticated contract free of guest fields and tokens", async () => {
    mockedCurrentSession.mockResolvedValue({ id: 2, email: "user@example.com", role: "user" });
    mockedCreateOrder.mockResolvedValue(order({ id: 41, userId: 2 }));

    const response = await POST(postRequest({ ...payload, guestEmail: "ignored@example.com" }));

    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body).not.toHaveProperty("accessToken");
    expect(body).not.toHaveProperty("guestEmail");
    expect(mockedCreateOrder).toHaveBeenCalledWith({ userId: 2 }, expect.objectContaining(payload));
    expect(mockedSignOrderAccess).not.toHaveBeenCalled();
  });

  it("returns a guest order with its email and access token", async () => {
    mockedCurrentSession.mockResolvedValue(null);
    mockedCreateOrder.mockResolvedValue(
      order({ id: 42, userId: null, guestEmail: "guest@example.com" }),
    );
    mockedSignOrderAccess.mockResolvedValue("tok_42");

    const response = await POST(postRequest({ ...payload, guestEmail: "guest@example.com" }));

    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body).toMatchObject({
      id: 42,
      userId: null,
      guestEmail: "guest@example.com",
      accessToken: "tok_42",
    });
    expect(mockedCreateOrder).toHaveBeenCalledWith(
      { userId: null, guestEmail: "guest@example.com" },
      expect.objectContaining(payload),
    );
  });
});

describe("GET /api/orders (admin)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("does not scope the admin list to the admin user, so guest rows appear", async () => {
    mockedCurrentSession.mockResolvedValue({ id: 1, email: "admin@example.com", role: "admin" });
    const guestOrder = order({ id: 6, userId: null, guestEmail: "guest@example.com" });
    mockedListOrders.mockResolvedValue({
      orders: [guestOrder],
      pagination: { total: 1, totalPages: 1, page: 1, limit: 10 },
    });

    const response = await GET(adminRequest());

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.orders[0]).toMatchObject({
      id: 6,
      userId: null,
      guestEmail: "guest@example.com",
    });
    expect(mockedListOrders).toHaveBeenCalledWith(expect.objectContaining({ userId: undefined }));
  });
});
