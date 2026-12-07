import { describe, it, expect, vi, beforeEach } from "vitest";
import axios from "axios";
import { couponService } from "@/services/coupon.service";

vi.mock("axios");
const mockedAxios = vi.mocked(axios, true);

const mockCoupon = {
  id: 1,
  code: "WELCOME10",
  kind: "percent" as const,
  value: 10,
  minTotal: 0,
  startsAt: "2026-01-01T00:00:00.000Z",
  endsAt: "2027-01-01T00:00:00.000Z",
  maxUses: 0,
  uses: 0,
  active: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("couponService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches the public coupon projection", async () => {
    const publicCoupons = [
      {
        code: "WELCOME10",
        kind: "percent" as const,
        value: 10,
        minTotal: 0,
        endsAt: "2027-01-01T00:00:00.000Z",
      },
    ];
    mockedAxios.get.mockResolvedValue({ data: { coupons: publicCoupons } });

    const result = await couponService.getPublic();

    expect(mockedAxios.get).toHaveBeenCalledWith("/api/coupons/public");
    expect(result).toEqual({ coupons: publicCoupons });
  });

  it("fetches coupons", async () => {
    mockedAxios.get.mockResolvedValue({ data: { coupons: [mockCoupon] } });

    const result = await couponService.getAll();

    expect(mockedAxios.get).toHaveBeenCalledWith("/api/coupons", { withCredentials: true });
    expect(result.coupons).toHaveLength(1);
  });

  it("creates a coupon", async () => {
    mockedAxios.post.mockResolvedValue({ data: mockCoupon });
    const payload = {
      code: "WELCOME10",
      kind: "percent" as const,
      value: 10,
      minTotal: 0,
      startsAt: "2026-01-01",
      endsAt: "2027-01-01",
      maxUses: 0,
      active: true,
    };

    const result = await couponService.create(payload);

    expect(mockedAxios.post).toHaveBeenCalledWith("/api/coupons", payload, {
      withCredentials: true,
    });
    expect(result.code).toBe("WELCOME10");
  });

  it("validates a coupon against a subtotal", async () => {
    mockedAxios.post.mockResolvedValue({
      data: { code: "WELCOME10", kind: "percent", discount: 10 },
    });

    const result = await couponService.validate("WELCOME10", 100);

    expect(mockedAxios.post).toHaveBeenCalledWith(
      "/api/coupons/validate",
      { code: "WELCOME10", subtotal: 100 },
      { withCredentials: true },
    );
    expect(result.discount).toBe(10);
  });

  it("deletes a coupon and returns its id", async () => {
    mockedAxios.delete.mockResolvedValue({});

    const result = await couponService.remove(1);

    expect(mockedAxios.delete).toHaveBeenCalledWith("/api/coupons/1", { withCredentials: true });
    expect(result).toBe(1);
  });
});
