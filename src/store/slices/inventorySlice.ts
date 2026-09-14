import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { AxiosError } from "axios";
import axios from "axios";
import { Product } from "./productSlice";

export interface InventoryStats {
  products: number;
  units: number;
  outOfStock: number;
  inventoryValue: number;
}

interface InventoryState {
  lowStock: Product[];
  stats: InventoryStats;
  threshold: number;
  loading: boolean;
  error: string | null;
}

const initialState: InventoryState = {
  lowStock: [],
  stats: { products: 0, units: 0, outOfStock: 0, inventoryValue: 0 },
  threshold: 5,
  loading: false,
  error: null,
};

const API_URL = "/api";

export const fetchInventory = createAsyncThunk(
  "inventory/fetchInventory",
  async (threshold: number | undefined, { getState, rejectWithValue }) => {
    try {
      const state = getState() as { inventory: InventoryState };
      const active = threshold ?? state.inventory.threshold;
      const { data } = await axios.get(`${API_URL}/admin/inventory?threshold=${active}`, {
        withCredentials: true,
      });
      return data;
    } catch (error: unknown) {
      if (error instanceof AxiosError) {
        return rejectWithValue(error.response?.data?.message || "Failed to fetch inventory");
      }
      return rejectWithValue("Failed to fetch inventory");
    }
  },
);

export const restockProduct = createAsyncThunk(
  "inventory/restockProduct",
  async ({ productId, quantity }: { productId: number; quantity: number }, { rejectWithValue }) => {
    try {
      const { data } = await axios.post(
        `${API_URL}/admin/inventory`,
        { productId, quantity },
        { withCredentials: true },
      );
      return data;
    } catch (error: unknown) {
      if (error instanceof AxiosError) {
        return rejectWithValue(error.response?.data?.message || "Failed to restock");
      }
      return rejectWithValue("Failed to restock");
    }
  },
);

const inventorySlice = createSlice({
  name: "inventory",
  initialState,
  reducers: {
    setThreshold: (state, action) => {
      state.threshold = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchInventory.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchInventory.fulfilled, (state, action) => {
        state.loading = false;
        state.lowStock = action.payload.lowStock || [];
        state.stats = action.payload.stats;
        state.threshold = action.payload.threshold;
      })
      .addCase(fetchInventory.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      .addCase(restockProduct.fulfilled, (state, action) => {
        const updated: Product = action.payload.product;
        state.lowStock = state.lowStock
          .map((product) => (product.id === updated.id ? updated : product))
          .filter((product) => product.stock <= state.threshold);
      })
      .addCase(restockProduct.rejected, (state, action) => {
        state.error = action.payload as string;
      });
  },
});

export const { setThreshold } = inventorySlice.actions;
export default inventorySlice.reducer;
