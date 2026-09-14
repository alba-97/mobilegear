import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import couponReducer from "@/store/slices/couponSlice";
import CouponsPage from "@/views/admin/CouponsPage";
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
  uses: 3,
  active: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const createStore = () =>
  configureStore({
    reducer: { coupons: couponReducer },
  });

const renderWith = () =>
  render(
    <Provider store={createStore()}>
      <CouponsPage />
    </Provider>,
  );

describe("Admin CouponsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedService.getAll.mockResolvedValue({ coupons: [mockCoupon] });
  });

  it("lists coupons", async () => {
    renderWith();
    expect(await screen.findByTestId("coupon-row-code")).toHaveTextContent("WELCOME10");
  });

  it("creates a coupon from the form", async () => {
    mockedService.create.mockResolvedValue({ ...mockCoupon, id: 2, code: "GEAR20" });
    renderWith();
    await screen.findByTestId("coupon-row-code");

    fireEvent.change(screen.getByTestId("coupon-code"), { target: { value: "GEAR20" } });
    fireEvent.click(screen.getByTestId("coupon-create"));

    expect(await screen.findByText("GEAR20")).toBeInTheDocument();
  });

  it("toggles a coupon", async () => {
    mockedService.update.mockResolvedValue({ ...mockCoupon, active: false });
    renderWith();
    await screen.findByTestId("coupon-row-code");

    fireEvent.click(screen.getByTestId("coupon-toggle"));

    expect(mockedService.update).toHaveBeenCalledWith(1, { active: false });
  });
});
