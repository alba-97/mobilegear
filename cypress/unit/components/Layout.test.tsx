import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import authReducer from "@/store/slices/authSlice";
import cartReducer from "@/store/slices/cartSlice";
import wishlistReducer from "@/store/slices/wishlistSlice";
import compareReducer from "@/store/slices/compareSlice";
import notificationReducer from "@/store/slices/notificationSlice";
import Layout from "@/components/Layout";

const store = configureStore({
  reducer: {
    auth: authReducer,
    cart: cartReducer,
    wishlist: wishlistReducer,
    compare: compareReducer,
    notifications: notificationReducer,
  },
});

describe("Layout", () => {
  it("renders navbar, children and footer", () => {
    render(
      <Provider store={store}>
        <Layout>
          <div data-test="child-content">Child Content</div>
        </Layout>
      </Provider>,
    );
    expect(screen.getByTestId("navbar")).toBeInTheDocument();
    expect(screen.getByTestId("child-content")).toBeInTheDocument();
    expect(screen.getByTestId("footer-copyright")).toHaveTextContent(/Mobile Gear/);
  });
});
