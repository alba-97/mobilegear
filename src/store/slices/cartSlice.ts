import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { Product } from "./productSlice";

export interface CartItem extends Product {
  quantity: number;
  variantId?: number;
  variantLabel?: string;
}

export type CartAddPayload = Product & { variantId?: number; variantLabel?: string };

interface CartState {
  items: CartItem[];
  totalItems: number;
  totalPrice: number;
}

const initialState: CartState = {
  items: [],
  totalItems: 0,
  totalPrice: 0,
};

/**
 * Cart identity is product + variant. `id` is the product id for cart lines;
 * `productId` is accepted for call sites that use the explicit field.
 */
export function cartLineKey(item: { id?: number; productId?: number; variantId?: number }): string {
  return `${item.id ?? item.productId ?? 0}:${item.variantId ?? 0}`;
}

/** Quick-add payload for cards/compare/wishlist: use the product's default variant. */
export function cartPayloadForProduct(product: Product): CartAddPayload {
  const variants = product.variants ?? [];
  if (variants.length > 0) {
    const variant =
      variants.find((entry) => entry.id === product.defaultVariantId) ?? variants[0] ?? null;
    if (variant) {
      return {
        ...product,
        price: variant.price,
        stock: variant.stock,
        img: variant.img || product.img,
        variantId: variant.id,
        variantLabel: variants.length > 1 ? variant.name : "",
      };
    }
  }
  // A real product with no active variant is not buyable; addToCart ignores stock 0.
  if (product.variants !== undefined) return { ...product, stock: 0 };
  return product;
}

const cartSlice = createSlice({
  name: "cart",
  initialState,
  reducers: {
    addToCart: (state, action: PayloadAction<CartAddPayload>) => {
      const payload = action.payload;
      const variantId = payload.variantId ?? 0;
      const variantLabel = payload.variantLabel ?? "";
      if (payload.stock <= 0) return;
      const existingItem = state.items.find(
        (item) => item.id === payload.id && (item.variantId ?? 0) === variantId,
      );

      if (existingItem) {
        // Refresh the stored snapshot so the cap follows the latest payload.
        const priceDifference = payload.price - existingItem.price;
        if (priceDifference !== 0) {
          state.totalPrice += priceDifference * existingItem.quantity;
          existingItem.price = payload.price;
        }
        existingItem.stock = payload.stock;
        const cap = payload.stock;
        if (existingItem.quantity >= cap) return;
        existingItem.quantity += 1;
      } else {
        state.items.push({ ...payload, variantId, variantLabel, quantity: 1 });
      }

      state.totalItems += 1;
      state.totalPrice += payload.price;
    },
    removeFromCart: (
      state,
      action: PayloadAction<number | { productId: number; variantId?: number }>,
    ) => {
      const target = action.payload;
      const remove = (item: CartItem) => {
        state.totalItems -= item.quantity;
        state.totalPrice -= item.price * item.quantity;
        state.items.splice(state.items.indexOf(item), 1);
      };

      if (typeof target === "number") {
        // Legacy behaviour: remove every line for the product.
        for (const item of [...state.items]) {
          if (item.id === target) remove(item);
        }
        return;
      }

      const variantId = target.variantId ?? 0;
      const item = state.items.find(
        (entry) => entry.id === target.productId && (entry.variantId ?? 0) === variantId,
      );
      if (item) remove(item);
    },
    updateQuantity: (
      state,
      action: PayloadAction<{ id: number; variantId?: number; quantity: number }>,
    ) => {
      const { id, variantId, quantity } = action.payload;
      const item = state.items.find(
        (entry) => entry.id === id && (entry.variantId ?? 0) === (variantId ?? 0),
      );

      if (item) {
        // A zero-stock variant cannot be increased or set above zero.
        if (item.stock <= 0) return;
        const nextQuantity = Math.max(1, Math.min(item.stock, quantity));
        const quantityDiff = nextQuantity - item.quantity;
        item.quantity = nextQuantity;
        state.totalItems += quantityDiff;
        state.totalPrice += item.price * quantityDiff;
      }
    },
    clearCart: () => initialState,
  },
});

export const { addToCart, removeFromCart, updateQuantity, clearCart } = cartSlice.actions;

export default cartSlice.reducer;
