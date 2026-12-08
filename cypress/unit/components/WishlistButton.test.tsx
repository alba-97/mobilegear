import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import authReducer from "@/store/slices/authSlice";
import wishlistReducer from "@/store/slices/wishlistSlice";
import WishlistButton from "@/components/WishlistButton";
import { wishlistService } from "@/services/wishlist.service";
import { User } from "@/interfaces/auth";

vi.mock("@/services/wishlist.service");
const mockedService = vi.mocked(wishlistService, true);

const user: User = {
  id: 2,
  firstName: "Regular",
  lastName: "User",
  email: "user@test.com",
  role: "user",
};

const createStore = (authUser: User | null = null, ids: number[] = []) =>
  configureStore({
    reducer: { auth: authReducer, wishlist: wishlistReducer },
    preloadedState: {
      auth: { user: authUser, isAuthenticated: !!authUser, isLoading: false, error: null },
      wishlist: { items: [], ids, loading: false, error: null },
    },
  });

const renderWith = (authUser: User | null = null, ids: number[] = []) =>
  render(
    <Provider store={createStore(authUser, ids)}>
      <WishlistButton productId={1} />
    </Provider>,
  );

describe("WishlistButton", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedService.getAll.mockResolvedValue({ items: [], ids: [] });
  });

  it("shows save state when not saved", () => {
    renderWith(user, []);
    const button = screen.getByTestId("wishlist-toggle");
    expect(button).toHaveTextContent("♡ Save");
    expect(button).toHaveAccessibleName("Save to wishlist");
  });

  it("shows saved state when already in wishlist", () => {
    renderWith(user, [1]);
    const button = screen.getByTestId("wishlist-toggle");
    expect(button).toHaveTextContent("♥ Saved");
    expect(button).toHaveAttribute("data-active", "true");
    expect(button).toHaveAccessibleName("Saved to wishlist");
  });

  it("adds on click when authenticated", async () => {
    mockedService.add.mockResolvedValue({ items: [], ids: [1] });
    renderWith(user, []);
    fireEvent.click(screen.getByTestId("wishlist-toggle"));
    await waitFor(() =>
      expect(screen.getByTestId("wishlist-toggle")).toHaveTextContent("Saved"),
    );
    expect(screen.getByTestId("wishlist-toggle")).toHaveAccessibleName("Saved to wishlist");
  });
});
