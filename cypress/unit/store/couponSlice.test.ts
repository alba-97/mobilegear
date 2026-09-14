import { describe, it, expect, vi, beforeEach } from "vitest";
import { AxiosError } from "axios";
import { configureStore } from "@reduxjs/toolkit";
import couponReducer, {
  fetchCoupons,
  createCoupon,
  updateCoupon,
  deleteCoupon,
} from "@/store/slices/couponSlice";
import { couponService } from "@/services/coupon.service";

vi.mock("@/services/coupon.service");
const mockedService = vi.mocked(couponService, true);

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

const createStore = () =>
  configureStore({
    reducer: { coupons: couponReducer },
  });

describe("couponSlice", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches coupons", async () => {
    mockedService.getAll.mockResolvedValue({ coupons: [mockCoupon] });
    const store = createStore();

    await store.dispatch(fetchCoupons());

    expect(store.getState().coupons.coupons).toHaveLength(1);
  });

  it("creates and prepends a coupon", async () => {
    mockedService.create.mockResolvedValue(mockCoupon);
    const store = createStore();

    await store.dispatch(
      createCoupon({
        code: "WELCOME10",
        kind: "percent",
        value: 10,
        minTotal: 0,
        startsAt: "2026-01-01",
        endsAt: "2027-01-01",
        maxUses: 0,
        active: true,
      }),
    );

    expect(store.getState().coupons.coupons[0].code).toBe("WELCOME10");
  });

  it("stores creation errors", async () => {
    const axiosError = new AxiosError("Request failed");
    axiosError.response = { data: { message: "Coupon code already exists" } } as never;
    mockedService.create.mockRejectedValue(axiosError);
    const store = createStore();

    await store.dispatch(
      createCoupon({
        code: "WELCOME10",
        kind: "percent",
        value: 10,
        minTotal: 0,
        startsAt: "2026-01-01",
        endsAt: "2027-01-01",
        maxUses: 0,
        active: true,
      }),
    );

    expect(store.getState().coupons.error).toContain("already exists");
  });

  it("toggles a coupon via update", async () => {
    mockedService.getAll.mockResolvedValue({ coupons: [mockCoupon] });
    mockedService.update.mockResolvedValue({ ...mockCoupon, active: false });
    const store = createStore();
    await store.dispatch(fetchCoupons());

    await store.dispatch(updateCoupon({ id: 1, active: false }));

    expect(store.getState().coupons.coupons[0].active).toBe(false);
  });

  it("removes a deleted coupon", async () => {
    mockedService.getAll.mockResolvedValue({ coupons: [mockCoupon] });
    mockedService.remove.mockResolvedValue(1);
    const store = createStore();
    await store.dispatch(fetchCoupons());

    await store.dispatch(deleteCoupon(1));

    expect(store.getState().coupons.coupons).toHaveLength(0);
  });
});
