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
      try {
        const product = await productService.getById(line.id);

        if (!product) {
          items.push(line);
          continue;
        }

        if (!Number.isFinite(product.stock) || product.stock <= 0) {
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
          stock: product.stock,
          quantity: Math.min(line.quantity, product.stock),
        });
      } catch (error) {
        if (isAxiosError(error) && error.response?.status === 404) {
          dropped.push({ id: line.id, name: line.name, reason: "missing" });
        } else {
          items.push(line);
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

      if (!Number.isFinite(product.stock) || product.stock <= 0) return;

      const existingItem = state.items.find((item) => item.id === product.id);

      if (existingItem) {
        const nextQuantity = Math.min(existingItem.quantity + 1, product.stock);
        if (nextQuantity === existingItem.quantity) return;

        Object.assign(existingItem, product);
        existingItem.quantity = nextQuantity;
      } else {
        state.items.push({ ...product, quantity: 1 });
      }

      recomputeTotals(state);
    },
    removeFromCart: (state, action: PayloadAction<number>) => {
      const itemIndex = state.items.findIndex((item) => item.id === action.payload);

      if (itemIndex !== -1) {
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

      if (item.stock <= 0) {
        state.items = state.items.filter((entry) => entry.id !== id);
        recomputeTotals(state);
        return;
      }

      item.quantity = Math.min(requested, item.stock);
      recomputeTotals(state);
    },
    dismissCartNotice: (state) => {
      state.notice = null;
    },
    clearCart: () => initialState,
  },
  extraReducers: (builder) => {
    builder.addCase(rehydrateCart.fulfilled, (state, action) => {
      const { items, dropped } = action.payload;

      for (const incoming of items) {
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

      recomputeTotals(state);
      state.notice = dropped.length > 0 ? buildDroppedNotice(dropped) : null;
    });
  },
});

export const { addToCart, removeFromCart, updateQuantity, dismissCartNotice, clearCart } =
  cartSlice.actions;

export default cartSlice.reducer;
