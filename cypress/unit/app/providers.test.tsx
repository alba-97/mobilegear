import { render, screen, waitFor, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { useSelector } from "react-redux";
import ReduxProviders from "@/app/providers";
import { store } from "@/store";
import { addToCart, clearCart, CartItem } from "@/store/slices/cartSlice";
import { productService } from "@/services/product.service";
import { Product } from "@/interfaces/product";
import { CART_STORAGE_KEY } from "@/utils/cartStorage";

vi.mock("@/services/product.service");
const mockedService = vi.mocked(productService, true);

const storedItem: CartItem = {
  id: 1,
  name: "Stored Case",
  description: "Stored description",
  img: "/stored.jpg",
  price: 10,
  category: "cases",
  stock: 5,
  quantity: 2,
};

const freshProduct: Product = {
  id: 1,
  name: "Fresh Case",
  description: "Fresh description",
  img: "/fresh.jpg",
  price: 12,
  category: "cases",
  stock: 5,
};

const CartProbe = () => {
  const items = useSelector((state: { cart: { items: CartItem[] } }) => state.cart.items);

  return <div data-test="cart-probe">{items.map((item) => item.name).join(",") || "empty"}</div>;
};

const writeEnvelope = (value: unknown) =>
  window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(value));

describe("ReduxProviders", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
    store.dispatch(clearCart());
  });

  it("rehydrates the stored cart after mount", async () => {
    writeEnvelope({ version: 1, items: [storedItem] });
    mockedService.getById.mockResolvedValue(freshProduct);

    render(
      <ReduxProviders>
        <CartProbe />
      </ReduxProviders>,
    );

    expect(await screen.findByText("Fresh Case")).toBeInTheDocument();
    expect(store.getState().cart.items).toHaveLength(1);
    await waitFor(() => {
      const envelope = JSON.parse(window.localStorage.getItem(CART_STORAGE_KEY) as string) as {
        items: CartItem[];
      };
      expect(envelope.items[0].name).toBe("Fresh Case");
    });
  });

  it("ignores a corrupt payload without crashing", async () => {
    window.localStorage.setItem(CART_STORAGE_KEY, "{");

    render(
      <ReduxProviders>
        <CartProbe />
      </ReduxProviders>,
    );

    expect(screen.getByTestId("cart-probe")).toHaveTextContent("empty");
    expect(window.localStorage.getItem(CART_STORAGE_KEY)).toBeNull();
    expect(mockedService.getById).not.toHaveBeenCalled();
  });

  it("persists cart changes when there is no stored cart", async () => {
    render(
      <ReduxProviders>
        <CartProbe />
      </ReduxProviders>,
    );

    act(() => {
      store.dispatch(addToCart(freshProduct));
    });

    expect(await screen.findByText("Fresh Case")).toBeInTheDocument();
    await waitFor(() => {
      const envelope = JSON.parse(window.localStorage.getItem(CART_STORAGE_KEY) as string) as {
        items: CartItem[];
      };
      expect(envelope.items).toHaveLength(1);
    });
  });
});
