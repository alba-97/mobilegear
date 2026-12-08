import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import checkoutReducer from "@/store/slices/checkoutSlice";
import CouponForm from "@/components/CouponForm";
import { couponService } from "@/services/coupon.service";

vi.mock("@/services/coupon.service");
const mockedService = vi.mocked(couponService, true);

const createStore = (coupon: { code: string; discount: number; kind: "percent" } | null = null) =>
  configureStore({
    reducer: { checkout: checkoutReducer },
    preloadedState: {
      checkout: {
        isLoading: false,
        error: null,
        clientSecret: null,
        shippingAddress: null,
        coupon,
        shippingMethod: "standard",
        guestEmail: "",
        success: false,
      },
    },
  });

const renderWith = (coupon: { code: string; discount: number; kind: "percent" } | null = null) =>
  render(
    <Provider store={createStore(coupon)}>
      <CouponForm subtotal={200} />
    </Provider>,
  );

describe("CouponForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("applies a valid coupon", async () => {
    mockedService.validate.mockResolvedValue({ code: "WELCOME10", kind: "percent", discount: 20 });
    renderWith();

    fireEvent.change(screen.getByTestId("coupon-input"), { target: { value: "welcome10" } });
    fireEvent.click(screen.getByTestId("coupon-apply"));

    expect(await screen.findByTestId("coupon-applied")).toBeInTheDocument();
    expect(mockedService.validate).toHaveBeenCalledWith("WELCOME10", 200);
  });

  it("shows validation errors", async () => {
    mockedService.validate.mockRejectedValue(new Error("Invalid coupon code"));
    renderWith();

    fireEvent.change(screen.getByTestId("coupon-input"), { target: { value: "NOPE" } });
    fireEvent.click(screen.getByTestId("coupon-apply"));

    expect(await screen.findByTestId("coupon-error")).toBeInTheDocument();
  });

  it("removes an applied coupon", async () => {
    renderWith({ code: "WELCOME10", discount: 20, kind: "percent" });
    expect(screen.getByTestId("coupon-applied")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("coupon-remove"));

    expect(await screen.findByTestId("coupon-form")).toBeInTheDocument();
  });
});
