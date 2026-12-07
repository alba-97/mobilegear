import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import cartReducer, { CartItem } from "@/store/slices/cartSlice";
import authReducer from "@/store/slices/authSlice";
import checkoutReducer from "@/store/slices/checkoutSlice";
import Checkout from "@/views/Checkout";
import { checkoutService } from "@/services/checkout.service";
import { User } from "@/interfaces/auth";

vi.mock("@/services/checkout.service");
const mockedService = vi.mocked(checkoutService, true);

const mockPush = vi.fn();
const mockRouter = { push: mockPush, replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() };
vi.mock("next/navigation", () => ({
  useRouter: () => mockRouter,
  usePathname: () => "/checkout",
  useSearchParams: () => new URLSearchParams(),
}));

const cartItem: CartItem = {
  id: 1,
  name: "Phone",
  description: "A smartphone",
  category: "smartphones",
  stock: 10,
  price: 999,
  img: "/img.jpg",
  quantity: 1,
};

const mockUser: User = {
  id: 1,
  firstName: "John",
  lastName: "Doe",
  email: "john@example.com",
  role: "user",
};

const createStore = (
  user: User | null = null,
  { items = [cartItem], guestEmail = "" }: { items?: CartItem[]; guestEmail?: string } = {},
) =>
  configureStore({
    reducer: { cart: cartReducer, auth: authReducer, checkout: checkoutReducer },
    preloadedState: {
      cart: {
        items,
        totalItems: items.reduce((sum, item) => sum + item.quantity, 0),
        totalPrice: items.reduce((sum, item) => sum + item.price * item.quantity, 0),
      },
      auth: { user, isAuthenticated: !!user, isLoading: false, error: null },
      checkout: {
        isLoading: false,
        error: null,
        clientSecret: null,
        shippingAddress: null,
        coupon: null,
        shippingMethod: "standard",
        guestEmail,
        success: false,
      },
    },
  });

const renderWith = (
  user: User | null = null,
  options?: { items?: CartItem[]; guestEmail?: string },
) =>
  render(
    <Provider store={createStore(user, options)}>
      <Checkout />
    </Provider>,
  );

describe("Checkout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedService.createPaymentIntent.mockResolvedValue({ clientSecret: "mock_pi_test" });
  });

  it("renders the heading", async () => {
    renderWith();
    expect(await screen.findByTestId("checkout-heading")).toBeInTheDocument();
  });

  it("shows the guest email field when logged out", async () => {
    renderWith();
    expect(await screen.findByTestId("guest-email-input")).toBeInTheDocument();
  });

  it("blocks a blank email with a clear message", async () => {
    renderWith();
    await screen.findByTestId("guest-email-input");
    fireEvent.click(screen.getByTestId("save-address"));
    expect(await screen.findByTestId("guest-email-error")).toHaveTextContent("Email is required");
    expect(screen.getByTestId("guest-email-input")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByTestId("guest-email-input")).toHaveAttribute(
      "aria-describedby",
      "guest-email-error",
    );
    expect(screen.getByTestId("guest-email-error")).toHaveAttribute("role", "alert");
  });

  it("blocks an invalid email with a clear message", async () => {
    renderWith();
    const emailInput = await screen.findByTestId("guest-email-input");
    fireEvent.change(emailInput, { target: { value: "not-an-email" } });
    fireEvent.click(screen.getByTestId("save-address"));
    expect(await screen.findByTestId("guest-email-error")).toHaveTextContent(
      "Enter a valid email address",
    );
  });

  it("hides the email field for logged-in users", async () => {
    renderWith(mockUser);
    await screen.findByTestId("checkout-heading");
    expect(screen.queryByTestId("guest-email-input")).toBeNull();
  });

  it("shows the hint and no payment card for a guest without a stored email", async () => {
    renderWith();
    await screen.findByTestId("checkout-heading");
    expect(screen.getByTestId("guest-email-hint")).toBeInTheDocument();
    expect(screen.queryByTestId("checkout-form")).toBeNull();
  });

  it("keeps payment hidden for an email longer than 254 characters", async () => {
    const longEmail = `${"a".repeat(250)}@example.com`;
    renderWith(null, { guestEmail: longEmail });
    await screen.findByTestId("checkout-heading");
    expect(screen.getByTestId("guest-email-hint")).toBeInTheDocument();
    expect(screen.queryByTestId("checkout-form")).toBeNull();
  });

  it("redirects an empty cart to the public cart page", async () => {
    renderWith(null, { items: [] });
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/cart"));
  });
});
