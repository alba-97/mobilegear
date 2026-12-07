import { render, screen, fireEvent } from "@testing-library/react";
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

const createStore = (user: User | null = null) =>
  configureStore({
    reducer: { cart: cartReducer, auth: authReducer, checkout: checkoutReducer },
    preloadedState: {
      cart: { items: [cartItem], totalItems: 1, totalPrice: 999 },
      auth: { user, isAuthenticated: !!user, isLoading: false, error: null },
      checkout: {
        isLoading: false,
        error: null,
        clientSecret: null,
        shippingAddress: null,
        coupon: null,
        shippingMethod: "standard",
        guestEmail: "",
        success: false,
      },
    },
  });

const renderWith = (user: User | null = null) =>
  render(
    <Provider store={createStore(user)}>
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
});
