import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import authReducer from "@/store/slices/authSlice";
import wishlistReducer from "@/store/slices/wishlistSlice";
import cartReducer from "@/store/slices/cartSlice";
import productReducer from "@/store/slices/productSlice";
import Wishlist from "@/views/Wishlist";
import { wishlistService } from "@/services/wishlist.service";
import { productService } from "@/services/product.service";
import { User } from "@/interfaces/auth";

vi.mock("@/services/wishlist.service");
vi.mock("@/services/product.service");
const mockedWishlist = vi.mocked(wishlistService, true);
const mockedProducts = vi.mocked(productService, true);

const user: User = {
  id: 2,
  firstName: "Regular",
  lastName: "User",
  email: "user@test.com",
  role: "user",
};

const entry = {
  id: 1,
  productId: 1,
  createdAt: "2026-01-01T00:00:00.000Z",
  product: {
    id: 1,
    name: "Phone",
    description: "A phone",
    img: "/img.jpg",
    price: 999,
    category: "smartphone",
    stock: 10,
  },
};

const createStore = () =>
  configureStore({
    reducer: {
      auth: authReducer,
      wishlist: wishlistReducer,
      cart: cartReducer,
      products: productReducer,
    },
    preloadedState: {
      auth: { user, isAuthenticated: true, isLoading: false, error: null },
      wishlist: { items: [], ids: [], loading: false, error: null },
      cart: { items: [], totalItems: 0, totalPrice: 0 },
      products: {
        products: [],
        loading: false,
        error: null,
        pagination: null,
        selectedProduct: null,
        filters: { page: 1 },
      },
    },
  });

const renderWith = () =>
  render(
    <Provider store={createStore()}>
      <Wishlist />
    </Provider>,
  );

describe("Wishlist page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows empty state when no items", async () => {
    mockedWishlist.getAll.mockResolvedValue({ items: [], ids: [] });
    renderWith();
    expect(await screen.findByTestId("wishlist-empty")).toBeInTheDocument();
    expect(screen.getByTestId("wishlist-browse")).toBeInTheDocument();
  });

  it("lists saved items with move to cart", async () => {
    mockedWishlist.getAll.mockResolvedValue({ items: [entry], ids: [1] });
    renderWith();
    expect(await screen.findByTestId("wishlist-item-name")).toHaveTextContent("Phone");
    expect(screen.getByTestId("wishlist-move-to-cart")).toBeInTheDocument();
  });

  it("moves an item to cart and removes it", async () => {
    mockedWishlist.getAll.mockResolvedValue({ items: [entry], ids: [1] });
    mockedProducts.getById.mockResolvedValue(entry.product);
    mockedWishlist.remove.mockResolvedValue(undefined);
    renderWith();
    fireEvent.click(await screen.findByTestId("wishlist-move-to-cart"));
    expect(await screen.findByTestId("wishlist-empty")).toBeInTheDocument();
  });
});
