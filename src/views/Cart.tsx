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
  CartItem,
} from "../store/slices/cartSlice";
import { displayVariantLabel } from "../utils/variantLabel";

const Cart: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();
  const { items, totalItems, totalPrice } = useSelector((state: RootState) => state.cart);
  const { user } = useSelector((state: RootState) => state.auth);

  const handleRemoveItem = (item: CartItem) => {
    dispatch(removeFromCart({ productId: item.id, variantId: item.variantId }));
  };

  const handleUpdateQuantity = (item: CartItem, newQuantity: number) => {
    if (newQuantity > 0) {
      dispatch(updateQuantity({ id: item.id, variantId: item.variantId, quantity: newQuantity }));
    }
  };

  const handleCheckout = () => {
    if (!user) router.push("/login");
    else router.push("/checkout");
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 data-test="cart-heading" className="text-3xl font-bold mb-8 text-[#F0EEFF]">
        Your Cart
      </h1>

      {items.length === 0 ? (
        <div className="text-center">
          <p data-test="empty-cart" className="text-xl text-[#7A7A8C] mb-4">
            Your cart is empty
          </p>
          <Link
            href="/products"
            data-test="continue-shopping"
            className="bg-[#FF4500] text-white hover:text-white px-6 py-3 rounded hover:bg-[#FF6B47]"
          >
            Continue Shopping
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="md:col-span-2 space-y-4">
            {items.map((item) => {
              const variantLabel = displayVariantLabel(item.variantLabel, item.variants?.length);
              return (
                <div
                  key={cartLineKey(item)}
                  data-test={`cart-item`}
                  className="flex flex-col sm:flex-row sm:items-center bg-[#13131C] border border-[#252535] rounded-lg p-4 gap-4"
                >
                  <div className="flex items-center flex-grow gap-4">
                    <img
                      src={item.img}
                      alt={item.name}
                      className="w-24 h-24 object-cover rounded"
                    />

                    <div className="flex-grow">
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
                      <p data-test="product-price" className="text-[#7A7A8C]">
                        ${item.price.toFixed(2)}
                      </p>
                      {item.quantity >= item.stock && (
                        <p data-test="cart-stock-cap" className="text-xs text-amber-400 font-body">
                          Only {item.stock} left
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <button
                      data-test={`quantity-decrement`}
                      aria-label={`Decrease quantity of ${item.name}${variantLabel ? ` — ${variantLabel}` : ""}`}
                      onClick={() => handleUpdateQuantity(item, item.quantity - 1)}
                      className="bg-[#1E1E2C] border border-[#252535] text-[#F0EEFF] px-3 py-1 rounded hover:border-[#FF4500]/40 transition-colors"
                    >
                      -
                    </button>
                    <span data-test="cart-item-qty">{item.quantity}</span>
                    <button
                      data-test={`quantity-increment`}
                      aria-label={`Increase quantity of ${item.name}${variantLabel ? ` — ${variantLabel}` : ""}`}
                      onClick={() => handleUpdateQuantity(item, item.quantity + 1)}
                      disabled={item.quantity >= item.stock}
                      className="bg-[#1E1E2C] border border-[#252535] text-[#F0EEFF] px-3 py-1 rounded hover:border-[#FF4500]/40 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      +
                    </button>
                    <button
                      data-test={`remove-item`}
                      aria-label={`Remove ${item.name}${variantLabel ? ` — ${variantLabel}` : ""}`}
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
              className="w-full bg-[#FF4500] text-white py-3 rounded hover:bg-[#FF6B47]"
            >
              Proceed to Checkout
            </button>

            <button
              data-test="clear-cart-btn"
              onClick={() => dispatch(clearCart())}
              className="w-full mt-2 bg-red-500 text-white py-3 rounded hover:bg-red-600"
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
