import { describe, it, expect } from "vitest";
import cartReducer, {
  addToCart,
  removeFromCart,
  updateQuantity,
  clearCart,
  dismissCartNotice,
  rehydrateCart,
  CartItem,
  cartLineKey,
  cartPayloadForProduct,
} from "@/store/slices/cartSlice";
import { Product, ProductVariant } from "@/interfaces/product";

const mockProduct: Product = {
  id: 1,
  name: "Phone Case",
  description: "A nice case",
  img: "case.jpg",
  price: 19.99,
  category: "cases",
  stock: 10,
};

const mockProduct2: Product = {
  id: 2,
  name: "Screen Protector",
  description: "Tempered glass",
  img: "screen.jpg",
  price: 9.99,
  category: "accessories",
  stock: 50,
};

const emptyState = {
  items: [],
  totalItems: 0,
  totalPrice: 0,
  notice: null,
  rehydrating: false,
  removedDuringRehydrate: [],
  clearedDuringRehydrate: false,
};

describe("cartSlice", () => {
  it("returns the initial state", () => {
    expect(cartReducer(undefined, { type: "unknown" })).toEqual(emptyState);
  });

  describe("addToCart", () => {
    it("adds a new product to the cart", () => {
      const state = cartReducer(emptyState, addToCart(mockProduct));
      expect(state.items).toHaveLength(1);
      expect(state.items[0].quantity).toBe(1);
      expect(state.totalItems).toBe(1);
      expect(state.totalPrice).toBe(19.99);
    });

    it("increments quantity when adding an existing product", () => {
      const stateWithOne = cartReducer(emptyState, addToCart(mockProduct));
      const state = cartReducer(stateWithOne, addToCart(mockProduct));
      expect(state.items).toHaveLength(1);
      expect(state.items[0].quantity).toBe(2);
      expect(state.totalItems).toBe(2);
      expect(state.totalPrice).toBeCloseTo(39.98);
    });

    it("adds multiple different products", () => {
      let state = cartReducer(emptyState, addToCart(mockProduct));
      state = cartReducer(state, addToCart(mockProduct2));
      expect(state.items).toHaveLength(2);
      expect(state.totalItems).toBe(2);
      expect(state.totalPrice).toBeCloseTo(29.98);
    });
  });

  describe("removeFromCart", () => {
    it("removes a product from the cart", () => {
      let state = cartReducer(emptyState, addToCart(mockProduct));
      state = cartReducer(state, removeFromCart(1));
      expect(state.items).toHaveLength(0);
      expect(state.totalItems).toBe(0);
      expect(state.totalPrice).toBe(0);
    });

    it("does nothing when removing a non-existent product", () => {
      const state = cartReducer(emptyState, addToCart(mockProduct));
      const newState = cartReducer(state, removeFromCart(999));
      expect(newState.items).toHaveLength(1);
      expect(newState.totalItems).toBe(1);
    });

    it("adjusts totals based on quantity when removing", () => {
      let state = cartReducer(emptyState, addToCart(mockProduct));
      state = cartReducer(state, addToCart(mockProduct));
      state = cartReducer(state, removeFromCart(1));
      expect(state.items).toHaveLength(0);
      expect(state.totalItems).toBe(0);
      expect(state.totalPrice).toBe(0);
    });
  });

  describe("updateQuantity", () => {
    it("updates quantity of an existing item", () => {
      let state = cartReducer(emptyState, addToCart(mockProduct));
      state = cartReducer(state, updateQuantity({ id: 1, quantity: 5 }));
      expect(state.items[0].quantity).toBe(5);
      expect(state.totalItems).toBe(5);
      expect(state.totalPrice).toBeCloseTo(99.95);
    });

    it("decreases quantity correctly", () => {
      let state = cartReducer(emptyState, addToCart(mockProduct));
      state = cartReducer(state, addToCart(mockProduct));
      state = cartReducer(state, addToCart(mockProduct));
      state = cartReducer(state, updateQuantity({ id: 1, quantity: 1 }));
      expect(state.items[0].quantity).toBe(1);
      expect(state.totalItems).toBe(1);
      expect(state.totalPrice).toBeCloseTo(19.99);
    });

    it("does nothing for a non-existent item", () => {
      const state = cartReducer(emptyState, addToCart(mockProduct));
      const newState = cartReducer(state, updateQuantity({ id: 999, quantity: 5 }));
      expect(newState.totalItems).toBe(1);
    });
  });

  describe("clearCart", () => {
    it("resets the cart to initial state", () => {
      let state = cartReducer(emptyState, addToCart(mockProduct));
      state = cartReducer(state, addToCart(mockProduct2));
      state = cartReducer(state, clearCart());
      expect(state).toEqual(emptyState);
    });
  });

  describe("stock capping", () => {
    const withLine = (line: CartItem) => ({
      items: [line],
      totalItems: line.quantity,
      totalPrice: line.price * line.quantity,
      notice: null,
    });

    it("initializes notice to null", () => {
      expect(cartReducer(undefined, { type: "unknown" }).notice).toBeNull();
    });

    it("does not add a product with stock 0", () => {
      const state = cartReducer(emptyState, addToCart({ ...mockProduct, stock: 0 }));

      expect(state.items).toHaveLength(0);
      expect(state.totalItems).toBe(0);
      expect(state.totalPrice).toBe(0);
    });

    it("does not add a product with a non-finite stock", () => {
      const state = cartReducer(emptyState, addToCart({ ...mockProduct, stock: Number.NaN }));

      expect(state.items).toHaveLength(0);
    });

    it("keeps the line at the stock cap and leaves totals unchanged", () => {
      const line: CartItem = { ...mockProduct, stock: 3, quantity: 3 };
      const state = cartReducer(withLine(line), addToCart({ ...mockProduct, stock: 3 }));

      expect(state.items[0].quantity).toBe(3);
      expect(state.totalItems).toBe(3);
      expect(state.totalPrice).toBeCloseTo(59.97);
    });

    it("refreshes the product snapshot when adding an existing line", () => {
      const line: CartItem = { ...mockProduct, price: 10, quantity: 1, stock: 5 };
      const refreshed = {
        ...mockProduct,
        name: "Phone Case v2",
        price: 20,
        stock: 5,
      };

      const state = cartReducer(withLine(line), addToCart(refreshed));

      expect(state.items[0].name).toBe("Phone Case v2");
      expect(state.items[0].price).toBe(20);
      expect(state.items[0].quantity).toBe(2);
      expect(state.totalItems).toBe(2);
      expect(state.totalPrice).toBeCloseTo(40);
    });

    it("floors a fractional stock cap in addToCart and updateQuantity", () => {
      const product = { ...mockProduct, stock: 3.5 };

      let state = cartReducer(emptyState, addToCart(product));
      expect(state.items[0].stock).toBe(3);
      expect(state.items[0].quantity).toBe(1);

      state = cartReducer(state, addToCart(product));
      expect(state.items[0].quantity).toBe(2);

      state = cartReducer(state, updateQuantity({ id: 1, quantity: 99 }));
      expect(state.items[0].stock).toBe(3);
      expect(state.items[0].quantity).toBe(3);
      expect(state.totalItems).toBe(3);
    });
  });

  describe("updateQuantity stock capping", () => {
    const withLine = (line: CartItem) => ({
      items: [line],
      totalItems: line.quantity,
      totalPrice: line.price * line.quantity,
      notice: null,
    });

    it("clamps a quantity above stock", () => {
      const line: CartItem = { ...mockProduct, stock: 4, quantity: 2 };
      const state = cartReducer(withLine(line), updateQuantity({ id: 1, quantity: 99 }));

      expect(state.items[0].quantity).toBe(4);
      expect(state.totalItems).toBe(4);
      expect(state.totalPrice).toBeCloseTo(79.96);
    });

    it("floors a fractional quantity", () => {
      const line: CartItem = { ...mockProduct, stock: 10, quantity: 2 };
      const state = cartReducer(withLine(line), updateQuantity({ id: 1, quantity: 3.7 }));

      expect(state.items[0].quantity).toBe(3);
    });

    it("ignores 0, negative and NaN quantities", () => {
      const line: CartItem = { ...mockProduct, stock: 10, quantity: 2 };

      for (const quantity of [0, -3, Number.NaN]) {
        const state = cartReducer(withLine(line), updateQuantity({ id: 1, quantity }));
        expect(state.items[0].quantity).toBe(2);
        expect(state.totalItems).toBe(2);
      }
    });

    it("removes a line whose stock is 0", () => {
      const line: CartItem = { ...mockProduct, stock: 0, quantity: 1 };
      const state = cartReducer(withLine(line), updateQuantity({ id: 1, quantity: 2 }));

      expect(state.items).toHaveLength(0);
      expect(state.totalItems).toBe(0);
      expect(state.totalPrice).toBe(0);
    });
  });

  describe("dismissCartNotice", () => {
    it("clears the notice", () => {
      const state = cartReducer(
        { ...emptyState, notice: "Something was removed" },
        dismissCartNotice(),
      );

      expect(state.notice).toBeNull();
    });
  });

  describe("rehydration status", () => {
    it("is true while pending and false once fulfilled", () => {
      const pending = cartReducer(emptyState, rehydrateCart.pending("request-1", undefined));
      expect(pending.rehydrating).toBe(true);

      const fulfilled = cartReducer(
        pending,
        rehydrateCart.fulfilled({ items: [], dropped: [] }, "request-1", undefined),
      );
      expect(fulfilled.rehydrating).toBe(false);
    });

    it("is false when the thunk is rejected", () => {
      const pending = cartReducer(emptyState, rehydrateCart.pending("request-1", undefined));
      const rejected = cartReducer(
        pending,
        rehydrateCart.rejected(new Error("aborted"), "request-1", undefined),
      );

      expect(rejected.rehydrating).toBe(false);
    });
  });
});

const blueVariant: ProductVariant = {
  id: 11,
  productId: 1,
  name: "Blue",
  sku: "PHONE-BLUE",
  price: 1099,
  stock: 3,
  img: "/blue.jpg",
  active: true,
};
const blackVariant: ProductVariant = {
  id: 12,
  productId: 1,
  name: "Black",
  sku: "PHONE-BLACK",
  price: 999,
  stock: 2,
  img: "",
  active: true,
};

const bluePayload = {
  ...mockProduct,
  price: 1099,
  stock: 3,
  img: "/blue.jpg",
  variantId: 11,
  variantLabel: "Blue",
};
const blackPayload = { ...mockProduct, price: 999, stock: 2, variantId: 12, variantLabel: "Black" };

describe("cartSlice variant keying", () => {
  it("keys lines by product and variant", () => {
    expect(cartLineKey({ id: 1, variantId: 11 })).toBe("1:11");
    expect(cartLineKey({ productId: 1, variantId: 11 })).toBe("1:11");
    expect(cartLineKey({ id: 1 })).toBe("1:0");
  });

  it("does not merge two variants of the same product", () => {
    let state = cartReducer(emptyState, addToCart(bluePayload));
    state = cartReducer(state, addToCart(blackPayload));
    expect(state.items).toHaveLength(2);
    expect(state.items.map((item) => item.variantId)).toEqual([11, 12]);
    expect(state.totalItems).toBe(2);
    expect(state.totalPrice).toBeCloseTo(2098);
  });

  it("merges repeated adds of the same variant", () => {
    let state = cartReducer(emptyState, addToCart(bluePayload));
    state = cartReducer(state, addToCart(bluePayload));
    expect(state.items).toHaveLength(1);
    expect(state.items[0].quantity).toBe(2);
  });

  it("caps quantity at the variant stock", () => {
    let state = cartReducer(emptyState, addToCart(bluePayload));
    state = cartReducer(state, addToCart(bluePayload));
    state = cartReducer(state, addToCart(bluePayload));
    expect(state.items[0].quantity).toBe(3);
    state = cartReducer(state, addToCart(bluePayload));
    expect(state.items[0].quantity).toBe(3);
    expect(state.totalItems).toBe(3);
  });

  it("ignores adds for a zero-stock variant", () => {
    const state = cartReducer(emptyState, addToCart({ ...bluePayload, stock: 0 }));
    expect(state.items).toHaveLength(0);
    expect(state.totalItems).toBe(0);
  });

  it("updates and removes a specific variant line", () => {
    let state = cartReducer(emptyState, addToCart(bluePayload));
    state = cartReducer(state, addToCart(blackPayload));
    state = cartReducer(state, updateQuantity({ id: 1, variantId: 11, quantity: 2 }));
    expect(state.items.find((item) => item.variantId === 11)?.quantity).toBe(2);
    expect(state.items.find((item) => item.variantId === 12)?.quantity).toBe(1);

    state = cartReducer(state, removeFromCart({ productId: 1, variantId: 11 }));
    expect(state.items).toHaveLength(1);
    expect(state.items[0].variantId).toBe(12);
    expect(state.totalItems).toBe(1);
  });

  it("keeps the legacy number remove behaviour for every line of a product", () => {
    let state = cartReducer(emptyState, addToCart(bluePayload));
    state = cartReducer(state, addToCart(blackPayload));
    state = cartReducer(state, removeFromCart(1));
    expect(state.items).toHaveLength(0);
    expect(state.totalItems).toBe(0);
    expect(state.totalPrice).toBe(0);
  });

  it("builds a quick-add payload from the product default variant", () => {
    const product: Product = {
      ...mockProduct,
      variants: [blackVariant, blueVariant],
      defaultVariantId: blueVariant.id,
    };
    const payload = cartPayloadForProduct(product);
    expect(payload.variantId).toBe(11);
    expect(payload.variantLabel).toBe("Blue");
    expect(payload.price).toBe(1099);
    expect(payload.stock).toBe(3);
    expect(payload.img).toBe("/blue.jpg");
  });

  it("returns an unbuyable payload when a real product has no active variant", () => {
    const product: Product = { ...mockProduct, variants: [], defaultVariantId: null };
    const payload = cartPayloadForProduct(product);
    expect(payload.stock).toBe(0);
    expect(payload.variantId).toBeUndefined();
  });

  it("omits the label for a single-variant product", () => {
    const product: Product = {
      ...mockProduct,
      variants: [blueVariant],
      defaultVariantId: blueVariant.id,
    };
    const payload = cartPayloadForProduct(product);
    expect(payload.variantId).toBe(11);
    expect(payload.variantLabel).toBe("");
  });

  it("refreshes stock and price when merging the same variant", () => {
    let state = cartReducer(emptyState, addToCart(bluePayload));
    state = cartReducer(state, addToCart({ ...bluePayload, stock: 5, price: 1000 }));
    expect(state.items[0].stock).toBe(5);
    expect(state.items[0].price).toBe(1000);
    expect(state.items[0].quantity).toBe(2);
    expect(state.totalPrice).toBeCloseTo(2000);
  });

  it("respects a lower stock from the latest payload on merge", () => {
    let state = cartReducer(emptyState, addToCart(bluePayload));
    state = cartReducer(state, addToCart({ ...bluePayload, stock: 1 }));
    expect(state.items[0].stock).toBe(1);
    expect(state.items[0].quantity).toBe(1);
  });
});
