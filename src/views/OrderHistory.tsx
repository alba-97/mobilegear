"use client";

import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AppDispatch, RootState } from "../store";
import { fetchUserOrders, Order } from "../store/slices/orderSlice";
import { fetchProductById, Product } from "../store/slices/productSlice";
import { addToCart, cartPayloadForProduct } from "../store/slices/cartSlice";
import { displayVariantLabel } from "../utils/variantLabel";
import OrderTimeline from "../components/OrderTimeline";

const statusStyles: Record<string, string> = {
  delivered: "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20",
  processing: "bg-blue-500/10 text-blue-400 border border-blue-500/20",
  shipped: "bg-violet-500/10 text-violet-400 border border-violet-500/20",
  cancelled: "bg-red-500/10 text-red-400 border border-red-500/20",
  pending: "bg-[#252535] text-[#9B9BAD] border border-[#2E2E3E]",
  completed: "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20",
};

const OrderHistory: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();
  const { orders, isLoading, error } = useSelector((state: RootState) => state.orders);
  const [buyAgainError, setBuyAgainError] = useState<string | null>(null);

  useEffect(() => {
    dispatch(fetchUserOrders());
  }, [dispatch]);

  const handleBuyAgain = async (items: Order["items"]) => {
    const unavailable: string[] = [];
    let added = false;
    try {
      for (const item of items) {
        const product = (await dispatch(fetchProductById(item.productId)).unwrap()) as Product;
        if (item.variantId != null) {
          const variant = product.variants?.find((entry) => entry.id === item.variantId);
          if (!variant) {
            unavailable.push(item.variantLabel?.trim() || `Product #${item.productId}`);
            continue;
          }
          dispatch(
            addToCart({
              ...product,
              price: variant.price,
              stock: variant.stock,
              img: variant.img || product.img,
              variantId: variant.id,
              variantLabel: (product.variants?.length ?? 0) > 1 ? variant.name : "",
            }),
          );
          added = true;
          continue;
        }
        dispatch(addToCart(cartPayloadForProduct(product)));
        added = true;
      }
      if (unavailable.length > 0) {
        setBuyAgainError(unavailable.map((label) => `${label} is no longer available`).join(". "));
        return;
      }
      setBuyAgainError(null);
      if (added) router.push("/cart");
    } catch {
      return;
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0D0D14] flex items-center justify-center">
        <div
          data-test="loading-spinner"
          className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-[#FF4500]"
        />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#0D0D14] flex items-center justify-center">
        <p data-test="orders-error" className="text-red-400 font-body">
          {error}
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0D0D14] px-4 py-10">
      <div className="container mx-auto max-w-3xl">
        <h1 className="font-display text-2xl font-bold text-[#F0EEFF] mb-8 tracking-tight">
          <span data-test="order-history-heading">Order History</span>
        </h1>

        {orders.length === 0 ? (
          <div className="text-center py-16">
            <p data-test="empty-orders" className="text-[#9B9BAD] font-body">
              No orders yet.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const statusKey = order.status.toLowerCase();
              const statusClass = statusStyles[statusKey] ?? statusStyles.pending;

              return (
                <div
                  key={order.id}
                  data-test={`order-card`}
                  className="bg-[#13131C] border border-[#252535] rounded-xl p-6"
                >
                  <div className="flex justify-between items-start mb-5">
                    <div>
                      <Link
                        data-test="order-number"
                        href={`/orders/${order.id}`}
                        className="text-[#F0EEFF] font-body font-semibold hover:text-[#FF4500] transition-colors"
                      >
                        Order #{order.id}
                      </Link>
                      <p className="text-[#9B9BAD] font-body text-sm mt-0.5">
                        {new Date(order.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <span
                      data-test={`order-status-${order.status.toLowerCase()}`}
                      className={`px-3 py-1 rounded-full text-xs font-body font-medium ${statusClass}`}
                    >
                      {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                    </span>
                  </div>

                  <div className="border-t border-[#252535] pt-5">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <h3 className="text-[#FF4500] font-body text-xs font-semibold uppercase tracking-widest mb-3">
                          Items
                        </h3>
                        <div className="space-y-2">
                          {order.items.map((item, index) => {
                            const variantLabel = displayVariantLabel(
                              item.variantLabel,
                              item.product?.variants?.length,
                            );
                            return (
                              <div
                                key={index}
                                data-test={`order-item`}
                                className="flex justify-between items-center"
                              >
                                <span className="text-[#9B9BAD] font-body text-sm">
                                  {item.product?.name || `Product #${item.productId}`}
                                  {variantLabel ? (
                                    <span data-test="order-item-variant" className="text-[#9B9BAD]">
                                      {" "}
                                      — {variantLabel}
                                    </span>
                                  ) : null}{" "}
                                  <span className="text-[#9B9BAD]">x {item.quantity}</span>
                                </span>
                                <span className="text-[#F0EEFF] font-body text-sm font-medium">
                                  ${(item.price * item.quantity).toFixed(2)}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <h3 className="text-[#FF4500] font-body text-xs font-semibold uppercase tracking-widest mb-3">
                          Shipping Address
                        </h3>
                        <div
                          data-test="shipping-address"
                          className="text-[#9B9BAD] font-body text-sm space-y-0.5"
                        >
                          <p>{order.shippingAddress?.street}</p>
                          <p>
                            {order.shippingAddress?.city}, {order.shippingAddress?.state}{" "}
                            {order.shippingAddress?.zipCode}
                          </p>
                          <p>{order.shippingAddress?.country}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-[#252535] mt-5 pt-4 space-y-1">
                    {order.couponCode && (
                      <div className="flex justify-between items-center">
                        <span className="text-[#3DDC97] font-body text-sm">
                          Coupon {order.couponCode}
                        </span>
                        <span
                          data-test="order-discount"
                          className="text-[#3DDC97] font-body text-sm font-medium"
                        >
                          −${(order.discount ?? 0).toFixed(2)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between items-center">
                      <span className="text-[#9B9BAD] font-body text-sm font-medium uppercase tracking-widest">
                        Total
                      </span>
                      <span
                        data-test="order-total"
                        className="text-[#F0EEFF] font-body text-lg font-bold"
                      >
                        ${order.total.toFixed?.(2)}
                      </span>
                    </div>
                  </div>
                  <OrderTimeline events={order.events ?? []} trackingRef={order.trackingRef} />
                  <div className="mt-4 flex flex-col items-end gap-2">
                    {buyAgainError && (
                      <p
                        data-test="buy-again-error"
                        role="alert"
                        className="text-xs text-[#FF6B47] font-body text-right"
                      >
                        {buyAgainError}
                      </p>
                    )}
                    <button
                      data-test="buy-again"
                      type="button"
                      onClick={() => handleBuyAgain(order.items)}
                      className="bg-[#1E1E2C] hover:bg-[#252535] border border-[#252535] text-[#F0EEFF] font-body text-xs font-semibold px-4 py-2 rounded-lg transition-colors"
                    >
                      Buy again
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default OrderHistory;
