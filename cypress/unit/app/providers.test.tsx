import { render, screen, waitFor, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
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

const createDeferred = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });

  return { promise, resolve };
};

describe("ReduxProviders", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
    store.dispatch(clearCart());
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("rehydrates the stored cart after mount", async () => {
    writeEnvelope({ version: 1, items: [storedItem] });
    mockedService.getById.mockResolvedValue(freshProduct);

    const view = render(
      <ReduxProviders>
        <CartProbe />
      </ReduxProviders>,
    );

    try {
      expect(await screen.findByText("Fresh Case")).toBeInTheDocument();
      expect(store.getState().cart.items).toHaveLength(1);
      await waitFor(() => {
        const envelope = JSON.parse(window.localStorage.getItem(CART_STORAGE_KEY) as string) as {
          items: CartItem[];
        };
        expect(envelope.items[0].name).toBe("Fresh Case");
      });
    } finally {
      view.unmount();
    }
  });

  it("ignores a corrupt payload without crashing", async () => {
    window.localStorage.setItem(CART_STORAGE_KEY, "{");

    const view = render(
      <ReduxProviders>
        <CartProbe />
      </ReduxProviders>,
    );

    try {
      expect(screen.getByTestId("cart-probe")).toHaveTextContent("empty");
      expect(window.localStorage.getItem(CART_STORAGE_KEY)).toBeNull();
      expect(mockedService.getById).not.toHaveBeenCalled();
    } finally {
      view.unmount();
    }
  });

  it("persists cart changes when there is no stored cart", async () => {
    const view = render(
      <ReduxProviders>
        <CartProbe />
      </ReduxProviders>,
    );

    try {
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
    } finally {
      view.unmount();
    }
  });

  it("does not clobber the stored cart before rehydration settles", async () => {
    const seeded = JSON.stringify({ version: 1, items: [storedItem] });
    window.localStorage.setItem(CART_STORAGE_KEY, seeded);
    const deferred = createDeferred<Product>();
    mockedService.getById.mockReturnValueOnce(deferred.promise);
    const setItemSpy = vi.spyOn(Storage.prototype, "setItem");
    const removeItemSpy = vi.spyOn(Storage.prototype, "removeItem");

    const view = render(
      <ReduxProviders>
        <CartProbe />
      </ReduxProviders>,
    );

    try {
      expect(window.localStorage.getItem(CART_STORAGE_KEY)).toBe(seeded);
      expect(setItemSpy).not.toHaveBeenCalled();
      expect(removeItemSpy).not.toHaveBeenCalled();

      deferred.resolve(freshProduct);

      expect(await screen.findByText("Fresh Case")).toBeInTheDocument();
      await waitFor(() => {
        const envelope = JSON.parse(window.localStorage.getItem(CART_STORAGE_KEY) as string) as {
          items: CartItem[];
        };
        expect(envelope.items[0].name).toBe("Fresh Case");
      });
      expect(setItemSpy).toHaveBeenCalled();
    } finally {
      view.unmount();
    }
  });
});
