// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/coupons/validate/route";
import { quoteDiscount } from "@/lib/coupons";

vi.mock("@/lib/coupons");

const mockedQuoteDiscount = vi.mocked(quoteDiscount);

describe("POST /api/coupons/validate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("quotes a coupon without a session so guests can use a visible coupon field", async () => {
    mockedQuoteDiscount.mockResolvedValue({ code: "WELCOME10", kind: "percent", discount: 10 });

    const request = new NextRequest("http://localhost/api/coupons/validate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code: "welcome10", subtotal: 100 }),
    });
    const response = await POST(request);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      code: "WELCOME10",
      kind: "percent",
      discount: 10,
    });
    expect(mockedQuoteDiscount).toHaveBeenCalledWith("welcome10", 100);
  });
});
