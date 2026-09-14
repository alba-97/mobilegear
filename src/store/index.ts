import { configureStore } from "@reduxjs/toolkit";
import authReducer from "./slices/authSlice";
import cartReducer from "./slices/cartSlice";
import productReducer from "./slices/productSlice";
import orderReducer from "./slices/orderSlice";
import checkoutReducer from "./slices/checkoutSlice";
import reviewReducer from "./slices/reviewSlice";
import wishlistReducer from "./slices/wishlistSlice";
import couponReducer from "./slices/couponSlice";
import notificationReducer from "./slices/notificationSlice";
import compareReducer from "./slices/compareSlice";
import inventoryReducer from "./slices/inventorySlice";
import reportsReducer from "./slices/reportsSlice";
import returnsReducer from "./slices/returnsSlice";

const persistedCheckoutState =
  typeof window !== "undefined" ? window.localStorage.getItem("checkoutState") : null;

export const store = configureStore({
  reducer: {
    auth: authReducer,
    cart: cartReducer,
    products: productReducer,
    orders: orderReducer,
    checkout: checkoutReducer,
    reviews: reviewReducer,
    wishlist: wishlistReducer,
    coupons: couponReducer,
    notifications: notificationReducer,
    compare: compareReducer,
    inventory: inventoryReducer,
    reports: reportsReducer,
    returns: returnsReducer,
  },
  preloadedState: {
    checkout: persistedCheckoutState ? JSON.parse(persistedCheckoutState) : {},
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
