import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { AxiosError } from "axios";
import { WishlistEntry, wishlistService } from "../../services/wishlist.service";

interface WishlistState {
  items: WishlistEntry[];
  ids: number[];
  loading: boolean;
  error: string | null;
}

const initialState: WishlistState = {
  items: [],
  ids: [],
  loading: false,
  error: null,
};

export const fetchWishlist = createAsyncThunk(
  "wishlist/fetchWishlist",
  async (_, { rejectWithValue }) => {
    try {
      return await wishlistService.getAll();
    } catch (error: unknown) {
      if (error instanceof AxiosError) {
        return rejectWithValue(error.response?.data?.message || "Failed to fetch wishlist");
      }
      return rejectWithValue("Failed to fetch wishlist");
    }
  },
);

export const toggleWishlist = createAsyncThunk(
  "wishlist/toggleWishlist",
  async (productId: number, { getState, rejectWithValue }) => {
    try {
      const state = getState() as { wishlist: WishlistState };
      if (state.wishlist.ids.includes(productId)) {
        await wishlistService.remove(productId);
        return await wishlistService.getAll();
      }
      return await wishlistService.add(productId);
    } catch (error: unknown) {
      if (error instanceof AxiosError) {
        return rejectWithValue(error.response?.data?.message || "Failed to update wishlist");
      }
      return rejectWithValue("Failed to update wishlist");
    }
  },
);

export const removeWishlistEntry = createAsyncThunk(
  "wishlist/removeWishlistEntry",
  async (productId: number, { rejectWithValue }) => {
    try {
      await wishlistService.remove(productId);
      return productId;
    } catch (error: unknown) {
      if (error instanceof AxiosError) {
        return rejectWithValue(error.response?.data?.message || "Failed to remove item");
      }
      return rejectWithValue("Failed to remove item");
    }
  },
);

const wishlistSlice = createSlice({
  name: "wishlist",
  initialState,
  reducers: {
    clearWishlist: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchWishlist.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchWishlist.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload.items || [];
        state.ids = action.payload.ids || [];
      })
      .addCase(fetchWishlist.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      .addCase(toggleWishlist.fulfilled, (state, action) => {
        state.items = action.payload.items || [];
        state.ids = action.payload.ids || [];
      })
      .addCase(toggleWishlist.rejected, (state, action) => {
        state.error = action.payload as string;
      })
      .addCase(removeWishlistEntry.fulfilled, (state, action) => {
        state.items = state.items.filter((item) => item.productId !== action.payload);
        state.ids = state.ids.filter((id) => id !== action.payload);
      });
  },
});

export const { clearWishlist } = wishlistSlice.actions;
export default wishlistSlice.reducer;
