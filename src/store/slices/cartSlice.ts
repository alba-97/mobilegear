import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import { isAxiosError } from "axios";
import { Product } from "./productSlice";
import { productService } from "../../services/product.service";
import { loadCart } from "../../utils/cartStorage";

export interface CartItem extends Product {
  quantity: number;
}

export interface CartState {
  items: CartItem[];
  totalItems: number;
  totalPrice: number;
  notice?: string | null;
  rehydrating?: boolean;
  removedDuringRehydrate?: number[];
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

        const stockCap = Math.floor(product.stock);

        if (!Number.isFinite(stockCap) || stockCap <= 0) {
          dropped.push({ id: line.id, name: line.name, reason: "out-of-stock" });
          continue;
        }

        items.push({
          ...line,
          name: product.name,
          description: product.description,
          img: product.img,
          price: product.price,
          category: product.category,
          stock: stockCap,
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

const cartSlice = createSlice({
  name: "cart",
  initialState,
  reducers: {
    addToCart: (state, action: PayloadAction<Product>) => {
      const product = action.payload;
      const stockCap = Math.floor(product.stock);

      if (!Number.isFinite(stockCap) || stockCap <= 0) return;

      const existingItem = state.items.find((item) => item.id === product.id);

      if (existingItem) {
        const nextQuantity = Math.min(existingItem.quantity + 1, stockCap);
        if (nextQuantity === existingItem.quantity) return;

        Object.assign(existingItem, product);
        existingItem.stock = stockCap;
        existingItem.quantity = nextQuantity;
      } else {
        state.items.push({ ...product, stock: stockCap, quantity: 1 });
      }

      recomputeTotals(state);
    },
    removeFromCart: (state, action: PayloadAction<number>) => {
      const itemIndex = state.items.findIndex((item) => item.id === action.payload);

      if (itemIndex !== -1) {
        if (state.rehydrating) {
          const removed = state.removedDuringRehydrate ?? [];
          if (!removed.includes(action.payload)) {
            state.removedDuringRehydrate = [...removed, action.payload];
          }
        }

        state.items.splice(itemIndex, 1);
        recomputeTotals(state);
      }
    },
    updateQuantity: (state, action: PayloadAction<{ id: number; quantity: number }>) => {
      const { id, quantity } = action.payload;
      const item = state.items.find((entry) => entry.id === id);

      if (!item) return;

      const requested = Math.floor(quantity);
      if (!Number.isFinite(requested) || requested < 1) return;

      const stockCap = Math.floor(item.stock);

      if (!Number.isFinite(stockCap) || stockCap <= 0) {
        if (state.rehydrating) {
          const removed = state.removedDuringRehydrate ?? [];
          if (!removed.includes(id)) {
            state.removedDuringRehydrate = [...removed, id];
          }
        }

        state.items = state.items.filter((entry) => entry.id !== id);
        recomputeTotals(state);
        return;
      }

      item.stock = stockCap;
      item.quantity = Math.min(requested, stockCap);
      recomputeTotals(state);
    },
    dismissCartNotice: (state) => {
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
            if (removedDuringRehydrate.has(incoming.id)) continue;

            const existingItem = state.items.find((item) => item.id === incoming.id);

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
