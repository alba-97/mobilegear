import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { isAxiosError } from "axios";
import { ShippingAddress, CartItemPayload } from "../../interfaces/checkout";
import { AppliedCoupon } from "../../interfaces/coupon";
import { checkoutService } from "../../services/checkout.service";

interface CheckoutState {
  isLoading: boolean;
  error: string | null;
  clientSecret: string | null;
  shippingAddress: ShippingAddress | null;
  coupon: AppliedCoupon | null;
  shippingMethod: string;
  guestEmail: string;
  success: boolean;
}

const initialState: CheckoutState = {
  isLoading: false,
  error: null,
  clientSecret: null,
  shippingAddress: null,
  coupon: null,
  shippingMethod: "standard",
  guestEmail: "",
  success: false,
};

export const createPaymentIntent = createAsyncThunk(
  "checkout/createPaymentIntent",
  async (cartItems: CartItemPayload[], { rejectWithValue }) => {
    try {
      return await checkoutService.createPaymentIntent(cartItems);
    } catch (error: unknown) {
      if (isAxiosError(error)) {
        return rejectWithValue(error.response?.data?.message || "Failed to create payment intent");
      }
      return rejectWithValue("Failed to create payment intent");
    }
  },
);

function persistCheckout(state: CheckoutState): void {
  localStorage.setItem(
    "checkoutState",
    JSON.stringify({
      ...state,
      shippingAddress: state.shippingAddress,
      coupon: state.coupon,
      shippingMethod: state.shippingMethod,
    }),
  );
}

const checkoutSlice = createSlice({
  name: "checkout",
  initialState,
  reducers: {
    setShippingAddress: (state, action) => {
      state.shippingAddress = action.payload;
      persistCheckout(state);
    },
    setCoupon: (state, action) => {
      state.coupon = action.payload;
      persistCheckout(state);
    },
    setShippingMethod: (state, action) => {
      state.shippingMethod = action.payload;
      persistCheckout(state);
    },
    setGuestEmail: (state, action) => {
      state.guestEmail = action.payload;
      persistCheckout(state);
    },
    clearCoupon: (state) => {
      state.coupon = null;
      persistCheckout(state);
    },
    resetCheckout: (state) => {
      state.isLoading = false;
      state.error = null;
      state.clientSecret = null;
      state.coupon = null;
      state.guestEmail = "";
      state.success = false;
      localStorage.removeItem("checkoutState");
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(createPaymentIntent.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(createPaymentIntent.fulfilled, (state, action) => {
        state.isLoading = false;
        state.clientSecret = action.payload.clientSecret;
        state.error = null;
      })
      .addCase(createPaymentIntent.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      });
  },
});

export type { ShippingAddress };
export const {
  setShippingAddress,
  setCoupon,
  clearCoupon,
  setShippingMethod,
  setGuestEmail,
  resetCheckout,
} = checkoutSlice.actions;
export default checkoutSlice.reducer;
