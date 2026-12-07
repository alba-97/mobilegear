import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import checkoutReducer from "@/store/slices/checkoutSlice";
import CheckoutForm from "@/components/CheckoutForm";
import { paymentProvider } from "@/lib/payments";

vi.mock("@/lib/payments");
const mockedProvider = vi.mocked(paymentProvider);

const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/checkout",
  useSearchParams: () => new URLSearchParams(),
}));

const createStore = (shippingAddress: Record<string, string> | null = null) =>
  configureStore({
    reducer: { checkout: checkoutReducer },
    preloadedState: {
      checkout: {
        isLoading: false,
        error: null,
        clientSecret: "mock_pi_test_secret_mock",
        shippingAddress: shippingAddress as ReturnType<typeof checkoutReducer>["shippingAddress"],
        coupon: null,
        shippingMethod: "standard",
        guestEmail: "",
        success: false,
      },
    },
  });

const address = {
  street: "123 Main",
  city: "NY",
  state: "NY",
  zipCode: "10001",
  country: "US",
};

const renderWith = (shippingAddress: Record<string, string> | null = null) =>
  render(
    <Provider store={createStore(shippingAddress)}>
      <CheckoutForm />
    </Provider>,
  );

describe("CheckoutForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedProvider.mockReturnValue({
      name: "mock",
      createIntent: vi.fn(),
      confirmIntent: vi.fn().mockResolvedValue({ ok: true }),
    });
  });

  it("renders PaymentElement", () => {
    renderWith(address);
    expect(screen.getByTestId("payment-element")).toBeInTheDocument();
  });

  it("shows Pay now button", () => {
    renderWith(address);
    expect(screen.getByTestId("pay-now-btn")).toBeInTheDocument();
  });

  it("disables button when no shipping address", () => {
    renderWith(null);
    expect(screen.getByTestId("pay-now-btn")).toBeDisabled();
  });

  it("shows warning when no shipping address", () => {
    renderWith(null);
    expect(screen.getByTestId("shipping-address-warning")).toBeInTheDocument();
  });

  it("enables button when shipping address is set", () => {
    renderWith(address);
    expect(screen.getByTestId("pay-now-btn")).not.toBeDisabled();
  });

  it("navigates to success on submit", async () => {
    renderWith(address);
    fireEvent.submit(screen.getByTestId("pay-now-btn").closest("form")!);
    await screen.findByText("Processing...");
    expect(mockPush).toHaveBeenCalledWith(expect.stringContaining("/checkout/success"));
    expect(mockPush).toHaveBeenCalledWith(expect.stringContaining("redirect_status=succeeded"));
  });

  it("shows error when payment fails", async () => {
    mockedProvider.mockReturnValue({
      name: "mock",
      createIntent: vi.fn(),
      confirmIntent: vi.fn().mockResolvedValue({ ok: false }),
    });
    renderWith(address);
    fireEvent.submit(screen.getByTestId("pay-now-btn").closest("form")!);
    await screen.findByTestId("payment-error");
  });

  it("sets no shipping address error on submit without address", () => {
    renderWith(null);
    fireEvent.submit(screen.getByTestId("pay-now-btn").closest("form")!);
    expect(screen.getByTestId("payment-error")).toBeInTheDocument();
  });
});
