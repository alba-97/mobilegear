import { render, screen, waitFor } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import authReducer from "@/store/slices/authSlice";
import productReducer from "@/store/slices/productSlice";
import Home from "@/views/Home";
import { User } from "@/interfaces/auth";
import { PublicCoupon } from "@/interfaces/coupon";
import { productService } from "@/services/product.service";
import { couponService } from "@/services/coupon.service";

vi.mock("@/services/product.service");
const mockedService = vi.mocked(productService, true);
vi.mock("@/services/coupon.service");
const mockedCouponService = vi.mocked(couponService, true);

vi.mock("react-multi-carousel", () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock("react-multi-carousel/lib/styles.css", () => ({}));

const mockProducts = [
  {
    id: 1,
    name: "Phone",
    description: "A phone",
    img: "/img.jpg",
    price: 999,
    category: "smartphone",
    stock: 10,
  },
];

const createStore = (user: User | null = null) =>
  configureStore({
    reducer: { auth: authReducer, products: productReducer },
    preloadedState: {
      auth: { user, isAuthenticated: !!user, isLoading: false, error: null },
      products: {
        products: mockProducts,
        loading: false,
        error: null,
        pagination: null,
        selectedProduct: null,
        filters: { searchTerm: "", page: 1 },
      },
    },
  });

const renderWith = (user: User | null = null, coupons: PublicCoupon[] = []) => {
  mockedService.getAll.mockResolvedValue({
    products: mockProducts,
    pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
  });
  mockedCouponService.getPublic.mockResolvedValue({ coupons });
  return render(
    <Provider store={createStore(user)}>
      <>
        <Home />
      </>
    </Provider>,
  );
};

describe("Home", () => {
  it("shows guest buttons when not authenticated", () => {
    renderWith();
    expect(screen.getByTestId("get-started-btn")).toBeInTheDocument();
    expect(screen.getByTestId("browse-btn")).toBeInTheDocument();
  });

  it("shows welcome message for authenticated user", () => {
    renderWith({
      id: 1,
      firstName: "John",
      lastName: "Doe",
      email: "j@e.com",
      role: "user",
    });
    expect(screen.getByTestId("welcome-message")).toBeInTheDocument();
    expect(screen.getByTestId("ready-message")).toBeInTheDocument();
    expect(screen.getByTestId("shop-now-btn")).toBeInTheDocument();
  });

  it("shows admin message for admin user", () => {
    renderWith({
      id: 1,
      firstName: "Admin",
      lastName: "User",
      email: "a@e.com",
      role: "admin",
    });
    expect(screen.getByTestId("welcome-message")).toBeInTheDocument();
    expect(screen.getByTestId("ready-message")).toBeInTheDocument();
    expect(screen.getByTestId("shop-now-btn")).toBeInTheDocument();
  });

  it("renders hero subtitle", () => {
    renderWith();
    expect(screen.getByTestId("hero-subtitle")).toBeInTheDocument();
  });

  it("fits the hero heading on mobile and only scales it from md up", () => {
    renderWith();
    const heading = screen.getByTestId("hero-heading");
    expect(heading.getAttribute("style") ?? "").not.toMatch(/scaleX|scale\(/);
    const scaled = heading.firstElementChild;
    expect(scaled?.className).toContain("md:scale-x-125");
  });

  it("renders category section", () => {
    renderWith();
    expect(screen.getByTestId("category-heading")).toBeInTheDocument();
    expect(screen.getByTestId("smartphone-category")).toBeInTheDocument();
    expect(screen.getByTestId("accessories-category")).toBeInTheDocument();
    expect(screen.getByTestId("tablets-category")).toBeInTheDocument();
  });

  it("renders Featured section", () => {
    renderWith();
    expect(screen.getByTestId("featured-heading")).toBeInTheDocument();
  });

  it("renders the trust strip", () => {
    renderWith();
    expect(screen.getByTestId("trust-strip")).toBeInTheDocument();
  });

  it("hides Deals when no public coupons are returned", async () => {
    renderWith();
    await waitFor(() => expect(mockedCouponService.getPublic).toHaveBeenCalledTimes(1));
    expect(screen.queryByTestId("deals-section")).not.toBeInTheDocument();
  });

  it("renders Deals when a public coupon is returned", async () => {
    renderWith(null, [
      {
        code: "WELCOME10",
        kind: "percent",
        value: 10,
        minTotal: 0,
        endsAt: "2027-01-01T00:00:00.000Z",
      },
    ]);

    expect(await screen.findByTestId("deals-section")).toBeInTheDocument();
    expect(screen.getByTestId("deal-code")).toHaveTextContent("WELCOME10");
  });
});
