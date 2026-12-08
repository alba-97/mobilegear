"use client";

import React from "react";
import { useSelector, useDispatch } from "react-redux";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RootState, AppDispatch } from "../store";
import {
  cartLineKey,
  removeFromCart,
  updateQuantity,
  clearCart,
  dismissCartNotice,
  CartItem,
} from "../store/slices/cartSlice";
import Spinner from "../components/Spinner";
import { displayVariantLabel } from "../utils/variantLabel";

const Cart: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();
  const { items, totalItems, totalPrice, notice, rehydrating } = useSelector(
    (state: RootState) => state.cart,
  );

  const handleRemoveItem = (item: CartItem) => {
    dispatch(removeFromCart({ productId: item.id, variantId: item.variantId }));
  };

  const handleUpdateQuantity = (item: CartItem, newQuantity: number) => {
    if (newQuantity > 0) {
      dispatch(updateQuantity({ id: item.id, variantId: item.variantId, quantity: newQuantity }));
    }
  };

  const handleCheckout = () => {
    router.push("/checkout");
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 data-test="cart-heading" className="text-3xl font-bold mb-8 text-[#F0EEFF]">
        Your Cart
      </h1>

      {notice && (
        <div className="flex items-start justify-between gap-4 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-lg px-4 py-3 mb-6">
          <p
            data-test="cart-notice"
            role="status"
            aria-live="polite"
            aria-atomic="true"
            className="text-sm"
          >
            {notice}
          </p>
          <button
            data-test="dismiss-cart-notice"
            onClick={() => dispatch(dismissCartNotice())}
            className="shrink-0 rounded px-3 py-2 -my-1 text-xs font-semibold uppercase tracking-wide text-[#FF4500] hover:text-[#FF6B47]"
          >
            Dismiss
          </button>
        </div>
      )}

      {rehydrating && items.length === 0 ? (
        <Spinner />
      ) : items.length === 0 ? (
        <div className="text-center">
          <p data-test="empty-cart" className="text-xl text-[#9B9BAD] mb-4">
            Your cart is empty
          </p>
          <Link
            href="/products"
            data-test="continue-shopping"
            className="bg-[#C2410C] text-white hover:text-white px-6 py-3 rounded hover:bg-[#A9350A]"
          >
            Continue Shopping
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="md:col-span-2 space-y-4">
            {items.map((item) => {
              const variantLabel = displayVariantLabel(item.variantLabel, item.variants?.length);
              const lineKey = cartLineKey(item);
              const capId = `stock-cap-${lineKey}`;
              const controlLabel = variantLabel ? `${item.name} — ${variantLabel}` : item.name;
              return (
                <div
                  key={lineKey}
                  data-test="cart-item"
                  className="flex flex-col sm:flex-row sm:items-center bg-[#13131C] border border-[#252535] rounded-lg p-4 gap-4"
                >
                  <img
                    src={item.img}
                    alt={item.name}
                    className="w-24 h-24 object-cover rounded"
                  />
                  <div className="flex-grow min-w-0">
                    <h3 data-test="product-name" className="text-lg font-semibold">
                      {item.name}
                    </h3>
                    {variantLabel && (
                      <p
                        data-test="cart-item-variant"
                        className="text-[#9B9BAD] font-body text-sm"
                      >
                        {variantLabel}
                      </p>
                    )}
                    <p data-test="product-price" className="text-[#9B9BAD]">
                      ${item.price.toFixed(2)}
                    </p>
                    {item.stock <= 0 ? (
                      <p
                        id={capId}
                        data-test="stock-cap-message"
                        className="text-xs text-amber-400 font-body mt-1"
                      >
                        Out of stock
                      </p>
                    ) : item.quantity >= item.stock ? (
                      <p
                        id={capId}
                        data-test="stock-cap-message"
                        className="text-xs text-amber-400 font-body mt-1"
                      >
                        Max stock reached ({item.stock} available)
                      </p>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <button
                      data-test="quantity-decrement"
                      aria-label={`Decrease quantity of ${controlLabel}`}
                      onClick={() => handleUpdateQuantity(item, item.quantity - 1)}
                      className="bg-[#1E1E2C] border border-[#252535] text-[#F0EEFF] px-3 py-1 rounded hover:border-[#FF4500]/40 transition-colors"
                    >
                      -
                    </button>
                    <span data-test="cart-item-qty">{item.quantity}</span>
                    <button
                      data-test="quantity-increment"
                      aria-label={`Increase quantity of ${controlLabel}`}
                      aria-describedby={item.quantity >= item.stock ? capId : undefined}
                      onClick={() => handleUpdateQuantity(item, item.quantity + 1)}
                      disabled={item.quantity >= item.stock}
                      className="bg-[#1E1E2C] border border-[#252535] text-[#F0EEFF] px-3 py-1 rounded hover:border-[#FF4500]/40 transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:border-[#252535]"
                    >
                      +
                    </button>
                    <button
                      data-test="remove-item"
                      aria-label={`Remove ${controlLabel}`}
                      onClick={() => handleRemoveItem(item)}
                      className="text-[#FF4500] hover:text-[#FF6B47]"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              );
            })}

          </div>

          <div className="bg-[#13131C] border border-[#252535] rounded-lg p-6">
            <h2 data-test="cart-summary-title" className="text-2xl font-bold mb-4">
              Cart Summary
            </h2>

            <div className="flex justify-between mb-2">
              <span>Total Items:</span>
              <span data-test="cart-total-items">{totalItems}</span>
            </div>

            <div className="flex justify-between mb-4 font-bold">
              <span>Total Price:</span>
              <span data-test="cart-total">${totalPrice.toFixed(2)}</span>
            </div>

            <button
              data-test="checkout-btn"
              onClick={handleCheckout}
              className="w-full bg-[#C2410C] text-white py-3 rounded hover:bg-[#A9350A]"
            >
              Proceed to Checkout
            </button>

            <button
              data-test="clear-cart-btn"
              onClick={() => dispatch(clearCart())}
              className="w-full mt-2 bg-red-600 text-white py-3 rounded hover:bg-red-700"
            >
              Clear Cart
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Cart;
