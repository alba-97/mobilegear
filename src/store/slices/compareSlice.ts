import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { Product } from "./productSlice";

const MAX_COMPARE = 3;

interface CompareState {
  productIds: number[];
  products: Product[];
}

const initialState: CompareState = {
  productIds: [],
  products: [],
};

const compareSlice = createSlice({
  name: "compare",
  initialState,
  reducers: {
    addToCompare: (state, action: PayloadAction<Product>) => {
      if (state.productIds.includes(action.payload.id)) return;
      if (state.productIds.length >= MAX_COMPARE) return;
      state.productIds.push(action.payload.id);
      state.products.push(action.payload);
    },
    removeFromCompare: (state, action: PayloadAction<number>) => {
      state.productIds = state.productIds.filter((id) => id !== action.payload);
      state.products = state.products.filter((product) => product.id !== action.payload);
    },
    clearCompare: () => initialState,
  },
});

export const { addToCompare, removeFromCompare, clearCompare } = compareSlice.actions;
export default compareSlice.reducer;
