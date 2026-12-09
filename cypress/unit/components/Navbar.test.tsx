import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import authReducer from "@/store/slices/authSlice";
import cartReducer, { CartItem } from "@/store/slices/cartSlice";
import wishlistReducer from "@/store/slices/wishlistSlice";
import compareReducer from "@/store/slices/compareSlice";
import notificationReducer from "@/store/slices/notificationSlice";
import Navbar from "@/components/Navbar";
import { User } from "@/interfaces/auth";

const mockNavigate = vi.fn();
const navState = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockNavigate, replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => navState.pathname,
  useSearchParams: () => new URLSearchParams(),
}));

const user: User = {
  id: 1,
  firstName: "John",
  lastName: "Doe",
  email: "j@e.com",
  role: "user",
};
const admin: User = { ...user, role: "admin" };

const createStore = (authUser: User | null = null, cartItems: CartItem[] = [], unread = 0) =>
  configureStore({
    reducer: {
      auth: authReducer,
      cart: cartReducer,
      wishlist: wishlistReducer,
      compare: compareReducer,
      notifications: notificationReducer,
    },
    preloadedState: {
      auth: {
        user: authUser,
        isAuthenticated: !!authUser,
        isLoading: false,
        error: null,
      },
      cart: { items: cartItems, totalItems: cartItems.length, totalPrice: 0 },
      notifications: { items: [], unread, loading: false, error: null },
    },
  });

const navbar = (authUser: User | null = null, cartItems: CartItem[] = [], unread = 0) => (
  <Provider store={createStore(authUser, cartItems, unread)}>
    <Navbar />
  </Provider>
);

const renderWith = (authUser: User | null = null, cartItems: CartItem[] = [], unread = 0) =>
  render(navbar(authUser, cartItems, unread));

describe("Navbar", () => {
  beforeEach(() => {
    mockNavigate.mockClear();
    navState.pathname = "/";
    window.fetch = vi.fn().mockResolvedValue({
      json: () => Promise.resolve({ suggestions: [] }),
    }) as unknown as typeof fetch;
  });

  it("renders brand link", () => {
    renderWith();
    expect(screen.getByTestId("brand-link")).toBeInTheDocument();
  });

  it("shows Login and Register when not authenticated", () => {
    renderWith();
    expect(screen.getByTestId("login-link")).toBeInTheDocument();
    expect(screen.getByTestId("register-link")).toBeInTheDocument();
  });

  it("shows user name when authenticated", () => {
    renderWith(user);
    expect(screen.getByTestId("user-name")).toBeInTheDocument();
  });

  it("shows cart badge when items in cart", () => {
    renderWith(null, [
      {
        id: 1,
        name: "P",
        description: "",
        img: "",
        price: 10,
        category: "",
        stock: 5,
        quantity: 1,
      },
    ]);
    expect(screen.getByTestId("cart-badge")).toBeInTheDocument();
  });

  it("does not show cart badge when cart is empty", () => {
    renderWith();
    expect(screen.queryByTestId("cart-empty")).not.toBeInTheDocument();
  });

  it("opens dropdown on user name click", () => {
    renderWith(user);
    fireEvent.click(screen.getByTestId("user-name"));
    expect(screen.getByTestId("my-orders-link")).toBeInTheDocument();
    expect(screen.getByTestId("logout-link")).toBeInTheDocument();
  });

  it("shows Dashboard link for admin", () => {
    renderWith(admin);
    fireEvent.click(screen.getByTestId("user-name"));
    expect(screen.getByTestId("dashboard-link")).toBeInTheDocument();
  });

  it("does not show Dashboard link for regular user", () => {
    renderWith(user);
    fireEvent.click(screen.getByTestId("user-name"));
    expect(screen.queryByTestId("dashboard-link")).not.toBeInTheDocument();
  });

  it("toggles dropdown on repeated click", () => {
    renderWith(user);
    fireEvent.click(screen.getByTestId("user-name"));
    expect(screen.getByTestId("my-orders-link")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("user-name"));
  });

  it("handles logout", () => {
    renderWith(user);
    fireEvent.click(screen.getByTestId("user-name"));
    fireEvent.click(screen.getByTestId("logout-link"));
    expect(mockNavigate).toHaveBeenCalledWith("/login");
  });

  it("gives the cart and wishlist icon links accessible names", () => {
    renderWith(null, [
      {
        id: 1,
        name: "P",
        description: "",
        img: "",
        price: 10,
        category: "",
        stock: 5,
        quantity: 2,
      },
    ]);

    expect(screen.getByTestId("cart-link")).toHaveAccessibleName("Cart, 1 item");
    expect(screen.getByTestId("wishlist-link")).toHaveAccessibleName("Wishlist");
  });

  it("shows the mobile menu toggle but keeps the panel content unmounted while closed", () => {
    renderWith();

    const toggle = screen.getByTestId("mobile-menu-toggle");
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveAttribute("aria-controls", "mobile-menu");
    expect(toggle).toHaveAccessibleName("Open menu");
    expect(screen.getByTestId("mobile-menu")).toHaveAttribute("hidden");
    expect(screen.queryByTestId("mobile-login-link")).not.toBeInTheDocument();
  });

  it("opens the mobile menu for guests and closes it with Escape", () => {
    renderWith();

    const toggle = screen.getByTestId("mobile-menu-toggle");
    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(toggle).toHaveAccessibleName("Close menu");
    expect(screen.getByTestId("mobile-menu")).not.toHaveAttribute("hidden");
    expect(screen.getByTestId("mobile-products-link")).toHaveAttribute("href", "/products");
    expect(screen.getByTestId("mobile-compare-link")).toHaveAttribute("href", "/compare");
    expect(screen.getByTestId("mobile-login-link")).toHaveAttribute("href", "/login");
    expect(screen.getByTestId("mobile-register-link")).toHaveAttribute("href", "/register");

    fireEvent.keyDown(document, { key: "Escape" });

    expect(screen.getByTestId("mobile-menu")).toHaveAttribute("hidden");
    expect(screen.queryByTestId("mobile-login-link")).not.toBeInTheDocument();
    expect(toggle).toHaveFocus();
  });

  it("shows authenticated navigation in the mobile menu and logs out", () => {
    renderWith(user);
    fireEvent.click(screen.getByTestId("mobile-menu-toggle"));

    expect(screen.getByTestId("mobile-orders-link")).toHaveAttribute("href", "/orders");
    expect(screen.getByTestId("mobile-wishlist-link")).toHaveAttribute("href", "/wishlist");
    expect(screen.getByTestId("mobile-returns-link")).toHaveAttribute("href", "/returns");
    expect(screen.getByTestId("mobile-profile-link")).toHaveAttribute("href", "/profile");
    expect(screen.queryByTestId("mobile-dashboard-link")).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId("mobile-logout-link"));
    expect(mockNavigate).toHaveBeenCalledWith("/login");
  });

  it("shows the dashboard entry to admins in the mobile menu", () => {
    renderWith(admin);
    fireEvent.click(screen.getByTestId("mobile-menu-toggle"));

    expect(screen.getByTestId("mobile-dashboard-link")).toHaveAttribute("href", "/admin/orders");
  });

  it("keeps notifications reachable on mobile with the unread count", () => {
    renderWith(user, [], 2);
    fireEvent.click(screen.getByTestId("mobile-menu-toggle"));

    const link = screen.getByTestId("mobile-notifications-link");
    expect(link).toHaveAttribute("href", "/notifications");
    expect(link).toHaveAccessibleName("Notifications, 2 unread");
    expect(screen.getByTestId("mobile-notifications-badge")).toHaveAttribute("aria-hidden", "true");
  });

  it("closes the mobile menu when the route changes", () => {
    // Reuse the same store so the assertion cannot pass via a remount.
    const store = createStore(user);
    const { rerender } = render(
      <Provider store={store}>
        <Navbar />
      </Provider>,
    );
    fireEvent.click(screen.getByTestId("mobile-menu-toggle"));
    expect(screen.getByTestId("mobile-menu")).not.toHaveAttribute("hidden");

    navState.pathname = "/products";
    rerender(
      <Provider store={store}>
        <Navbar />
      </Provider>,
    );

    expect(screen.getByTestId("mobile-menu")).toHaveAttribute("hidden");
    expect(screen.queryByTestId("mobile-notifications-link")).not.toBeInTheDocument();
  });

  it("closes the mobile menu when a search is submitted from the panel", () => {
    renderWith(user);
    fireEvent.click(screen.getByTestId("mobile-menu-toggle"));

    const input = screen.getByTestId("mobile-navbar-search");
    fireEvent.change(input, { target: { value: "buds" } });
    fireEvent.submit(input.closest("form")!);

    expect(mockNavigate).toHaveBeenCalledWith("/products?searchTerm=buds&page=1");
    expect(screen.getByTestId("mobile-menu")).toHaveAttribute("hidden");
    expect(screen.queryByTestId("mobile-navbar-search")).not.toBeInTheDocument();
  });

  describe("responsive breakpoint", () => {
    const visibility = (el: HTMLElement | null) => el?.className ?? "";

    it("shows the guest cluster only from lg", () => {
      renderWith();
      const cluster = screen.getByTestId("login-link").parentElement;

      expect(cluster).toHaveClass("hidden");
      expect(cluster).toHaveClass("lg:flex");
      expect(visibility(cluster)).not.toMatch(/(^|\s)md:/);
      expect(visibility(screen.getByTestId("register-link").parentElement)).not.toMatch(
        /(^|\s)md:/,
      );
    });

    it("shows the notification bell wrapper only from lg", () => {
      renderWith(user);
      const wrapper = screen.getByTestId("notification-bell-wrap").parentElement;

      expect(wrapper).toHaveClass("hidden");
      expect(wrapper).toHaveClass("lg:block");
      expect(visibility(wrapper)).not.toMatch(/(^|\s)md:/);
    });

    it("shows the user menu wrapper only from lg", () => {
      renderWith(user);
      const wrapper = screen.getByTestId("user-name").parentElement;

      expect(wrapper).toHaveClass("relative");
      expect(wrapper).toHaveClass("hidden");
      expect(wrapper).toHaveClass("lg:block");
      expect(visibility(wrapper)).not.toMatch(/(^|\s)md:/);
    });

    it("hides the toggle and the panel from lg while keeping the toggle tap target", () => {
      renderWith();

      const toggle = screen.getByTestId("mobile-menu-toggle");
      expect(toggle).toHaveClass("lg:hidden");
      expect(toggle).toHaveClass("h-11");
      expect(toggle).toHaveClass("w-11");
      expect(visibility(toggle)).not.toMatch(/(^|\s)md:/);

      const panel = screen.getByTestId("mobile-menu");
      expect(panel).toHaveClass("lg:hidden");
      expect(visibility(panel)).not.toMatch(/(^|\s)md:/);
    });

    it("closes the panel only when the viewport reaches 1024px", () => {
      const listeners: Array<() => void> = [];
      const matchMedia = vi.fn((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: (_: string, cb: () => void) => listeners.push(cb),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }));
      const original = window.matchMedia;
      Object.defineProperty(window, "matchMedia", {
        writable: true,
        configurable: true,
        value: matchMedia,
      });

      try {
        renderWith();
        const queries = matchMedia.mock.calls.map(([query]) => query);
        expect(queries).toContain("(min-width: 1024px)");
        expect(queries).not.toContain("(min-width: 768px)");
      } finally {
        Object.defineProperty(window, "matchMedia", {
          writable: true,
          configurable: true,
          value: original,
        });
      }
    });
  });
});
