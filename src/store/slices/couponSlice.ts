import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { AxiosError } from "axios";
import { Coupon, CouponInput } from "../../interfaces/coupon";
import { couponService } from "../../services/coupon.service";

interface CouponState {
  coupons: Coupon[];
  loading: boolean;
  error: string | null;
}

const initialState: CouponState = {
  coupons: [],
  loading: false,
  error: null,
};

export const fetchCoupons = createAsyncThunk("coupons/fetchCoupons", async () => {
  const { coupons } = await couponService.getAll();
  return coupons;
});

export const createCoupon = createAsyncThunk(
  "coupons/createCoupon",
  async (payload: CouponInput, { rejectWithValue }) => {
    try {
      return await couponService.create(payload);
    } catch (error: unknown) {
      if (error instanceof AxiosError) {
        return rejectWithValue(error.response?.data?.message || "Failed to create coupon");
      }
      return rejectWithValue("Failed to create coupon");
    }
  },
);

export const updateCoupon = createAsyncThunk(
  "coupons/updateCoupon",
  async ({ id, ...payload }: { id: number } & Partial<CouponInput>, { rejectWithValue }) => {
    try {
      return await couponService.update(id, payload);
    } catch (error: unknown) {
      if (error instanceof AxiosError) {
        return rejectWithValue(error.response?.data?.message || "Failed to update coupon");
      }
      return rejectWithValue("Failed to update coupon");
    }
  },
);

export const deleteCoupon = createAsyncThunk(
  "coupons/deleteCoupon",
  async (id: number, { rejectWithValue }) => {
    try {
      return await couponService.remove(id);
    } catch (error: unknown) {
      if (error instanceof AxiosError) {
        return rejectWithValue(error.response?.data?.message || "Failed to delete coupon");
      }
      return rejectWithValue("Failed to delete coupon");
    }
  },
);

const couponSlice = createSlice({
  name: "coupons",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchCoupons.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchCoupons.fulfilled, (state, action) => {
        state.loading = false;
        state.coupons = action.payload || [];
      })
      .addCase(fetchCoupons.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || "Failed to fetch coupons";
      })
      .addCase(createCoupon.fulfilled, (state, action) => {
        state.coupons.unshift(action.payload);
        state.error = null;
      })
      .addCase(createCoupon.rejected, (state, action) => {
        state.error = action.payload as string;
      })
      .addCase(updateCoupon.fulfilled, (state, action) => {
        const index = state.coupons.findIndex((coupon) => coupon.id === action.payload.id);
        if (index !== -1) state.coupons[index] = action.payload;
      })
      .addCase(deleteCoupon.fulfilled, (state, action) => {
        state.coupons = state.coupons.filter((coupon) => coupon.id !== action.payload);
      });
  },
});

export type { Coupon };
export default couponSlice.reducer;
