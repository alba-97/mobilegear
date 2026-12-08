import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import { isAxiosError } from "axios";
import { Product } from "./productSlice";
import { productService } from "../../services/product.service";
import { loadCart } from "../../utils/cartStorage";

export interface CartItem extends Product {
  quantity: number;
  variantId?: number;
  variantLabel?: string;
}

export type CartAddPayload = Product & { variantId?: number; variantLabel?: string };

export interface CartState {
  items: CartItem[];
  totalItems: number;
  totalPrice: number;
  notice?: string | null;
  rehydrating?: boolean;
  removedDuringRehydrate?: string[];
  clearedDuringRehydrate?: boolean;
}

export type CartDropReason = "missing" | "out-of-stock";

export interface DroppedCartItem {
  id: number;
  name: string;
  reason: CartDropReason;
}

export interface RehydrateCartResult {
  items: CartItem[];
  dropped: DroppedCartItem[];
}

const initialState: CartState = {
  items: [],
  totalItems: 0,
  totalPrice: 0,
  notice: null,
  rehydrating: false,
  removedDuringRehydrate: [],
  clearedDuringRehydrate: false,
};

const recomputeTotals = (state: CartState): void => {
  state.totalItems = state.items.reduce((sum, item) => sum + item.quantity, 0);
  state.totalPrice = state.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
};

const buildDroppedNotice = (dropped: DroppedCartItem[]): string => {
  const details = dropped.map(
    (item) =>
      `${item.name} is ${item.reason === "missing" ? "no longer available" : "out of stock"}`,
  );
  const count = dropped.length;

  return `${count} ${count === 1 ? "item" : "items"} removed from your cart: ${details.join("; ")}.`;
};

export const rehydrateCart = createAsyncThunk<RehydrateCartResult, CartItem[] | undefined>(
  "cart/rehydrateCart",
  async (storedItems) => {
    const lines = storedItems ?? loadCart();
    const items: CartItem[] = [];
    const dropped: DroppedCartItem[] = [];

    for (const line of lines) {
      const storedQuantity = Math.floor(line.quantity);

      if (!Number.isFinite(storedQuantity) || storedQuantity < 1) continue;

      try {
        const product = await productService.getById(line.id);

        if (!product) {
          items.push({ ...line, quantity: storedQuantity });
          continue;
        }

        const variant =
          line.variantId != null
            ? product.variants?.find((entry) => entry.id === line.variantId)
            : undefined;

        if (line.variantId != null && !variant) {
          dropped.push({ id: line.id, name: line.name, reason: "missing" });
          continue;
        }

        const stockCap = Math.floor(variant ? variant.stock : product.stock);

        if (!Number.isFinite(stockCap) || stockCap <= 0) {
          dropped.push({ id: line.id, name: line.name, reason: "out-of-stock" });
          continue;
        }

        items.push({
          ...line,
          name: product.name,
          description: product.description,
          img: variant?.img || product.img,
          price: variant ? variant.price : product.price,
          category: product.category,
          stock: stockCap,
          ...(variant ? { variantId: variant.id, variantLabel: variant.name } : {}),
          quantity: Math.min(storedQuantity, stockCap),
        });
      } catch (error) {
        if (isAxiosError(error) && error.response?.status === 404) {
          dropped.push({ id: line.id, name: line.name, reason: "missing" });
        } else {
          items.push({ ...line, quantity: storedQuantity });
        }
      }
    }

    return { items, dropped };
  },
);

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
      const stockCap = Math.floor(payload.stock);

      if (!Number.isFinite(stockCap) || stockCap <= 0) return;

      const existingItem = state.items.find(
        (item) => item.id === payload.id && (item.variantId ?? 0) === variantId,
      );

      if (existingItem) {
        Object.assign(existingItem, payload);
        existingItem.variantId = variantId;
        existingItem.variantLabel = variantLabel;
        existingItem.stock = stockCap;
        existingItem.quantity = Math.min(existingItem.quantity + 1, stockCap);
      } else {
        state.items.push({ ...payload, variantId, variantLabel, stock: stockCap, quantity: 1 });
      }

      recomputeTotals(state);
    },
    removeFromCart: (
      state,
      action: PayloadAction<number | { productId: number; variantId?: number }>,
    ) => {
      const target = action.payload;
      const matches = (item: CartItem): boolean =>
        typeof target === "number"
          ? item.id === target
          : item.id === target.productId &&
            (item.variantId ?? 0) === (target.variantId ?? 0);

      const removedItems = state.items.filter(matches);
      if (removedItems.length === 0) return;

      if (state.rehydrating) {
        const removed = state.removedDuringRehydrate ?? [];
        for (const item of removedItems) {
          const key = cartLineKey(item);
          if (!removed.includes(key)) removed.push(key);
        }
        state.removedDuringRehydrate = [...removed];
      }

      state.items = state.items.filter((item) => !matches(item));
      recomputeTotals(state);
    },    updateQuantity: (
      state,
      action: PayloadAction<{ id: number; variantId?: number; quantity: number }>,
    ) => {
      const { id, variantId, quantity } = action.payload;
      const item = state.items.find(
        (entry) => entry.id === id && (entry.variantId ?? 0) === (variantId ?? 0),
      );

      if (!item) return;

      const requested = Math.floor(quantity);
      const stockCap = Math.floor(item.stock);

      if (!Number.isFinite(stockCap) || stockCap <= 0) {
        if (state.rehydrating) {
          const key = cartLineKey(item);
          const removed = state.removedDuringRehydrate ?? [];
          if (!removed.includes(key)) state.removedDuringRehydrate = [...removed, key];
        }

        state.items = state.items.filter((entry) => entry !== item);
        recomputeTotals(state);
        return;
      }

      if (!Number.isFinite(requested) || requested < 1) return;

      item.quantity = Math.min(requested, stockCap);
      recomputeTotals(state);
    },    dismissCartNotice: (state) => {
      state.notice = null;
    },
    clearCart: (state) => {
      if (!state.rehydrating) return initialState;

      state.items = [];
      state.totalItems = 0;
      state.totalPrice = 0;
      state.notice = null;
      state.removedDuringRehydrate = [];
      state.clearedDuringRehydrate = true;
      state.rehydrating = true;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(rehydrateCart.pending, (state) => {
        state.rehydrating = true;
        state.removedDuringRehydrate = [];
        state.clearedDuringRehydrate = false;
      })
      .addCase(rehydrateCart.rejected, (state) => {
        state.rehydrating = false;
        state.removedDuringRehydrate = [];
        state.clearedDuringRehydrate = false;
      })
      .addCase(rehydrateCart.fulfilled, (state, action) => {
        const { items, dropped } = action.payload;
        const clearedDuringRehydrate = Boolean(state.clearedDuringRehydrate);
        const removedDuringRehydrate = new Set(state.removedDuringRehydrate ?? []);

        if (!clearedDuringRehydrate) {
          for (const incoming of items) {
            if (removedDuringRehydrate.has(cartLineKey(incoming))) continue;

            const existingItem = state.items.find((item) => cartLineKey(item) === cartLineKey(incoming));

            if (!existingItem) {
              state.items.push(incoming);
              continue;
            }

            existingItem.name = incoming.name;
            existingItem.description = incoming.description;
            existingItem.img = incoming.img;
            existingItem.price = incoming.price;
            existingItem.category = incoming.category;
            existingItem.stock = incoming.stock;
            existingItem.variantId = incoming.variantId;
            existingItem.variantLabel = incoming.variantLabel;
            existingItem.quantity = Math.min(
              Math.max(incoming.quantity, existingItem.quantity),
              incoming.stock,
            );
          }
        }

        recomputeTotals(state);
        state.rehydrating = false;
        state.removedDuringRehydrate = [];
        state.clearedDuringRehydrate = false;
        state.notice =
          clearedDuringRehydrate || dropped.length === 0 ? null : buildDroppedNotice(dropped);
      });
  },
});

export const { addToCart, removeFromCart, updateQuantity, dismissCartNotice, clearCart } =
  cartSlice.actions;

export default cartSlice.reducer;
