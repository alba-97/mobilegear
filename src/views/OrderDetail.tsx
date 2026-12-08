"use client";

import React, { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import Link from "next/link";
import { RootState, AppDispatch } from "../store";
import {
  cancelOrder,
  clearCancelError,
  fetchOrderById,
  setCurrentOrder,
} from "../store/slices/orderSlice";
import { orderService } from "../services/order.service";
import { addToCart, cartPayloadForProduct } from "../store/slices/cartSlice";
import { fetchProductById, Product } from "../store/slices/productSlice";
import { displayVariantLabel } from "../utils/variantLabel";
import OrderTimeline from "../components/OrderTimeline";
import ReturnRequestForm from "../components/ReturnRequestForm";

const statusStyles: Record<string, string> = {
  delivered: "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20",
  processing: "bg-blue-500/10 text-blue-400 border border-blue-500/20",
  shipped: "bg-violet-500/10 text-violet-400 border border-violet-500/20",
  cancelled: "bg-red-500/10 text-red-400 border border-red-500/20",
  pending: "bg-[#252535] text-[#9B9BAD] border border-[#2E2E3E]",
  completed: "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20",
};

const OrderDetail: React.FC<{ orderId: string }> = ({ orderId }) => {
  const dispatch = useDispatch<AppDispatch>();
  const { currentOrder, isLoading, error, isCancelling, actionError } = useSelector(
    (state: RootState) => state.orders,
  );
  const [showReturnForm, setShowReturnForm] = useState(false);
  const [returnSent, setReturnSent] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [buyAgainError, setBuyAgainError] = useState<string | null>(null);
  const cancellingRef = useRef(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const restoreFocusRef = useRef(false);

  useEffect(() => {
    dispatch(fetchOrderById(Number(orderId)));
  }, [dispatch, orderId]);

  useEffect(() => {
    if (showCancelConfirm) {
      confirmRef.current?.focus();
    } else if (restoreFocusRef.current) {
      restoreFocusRef.current = false;
      (triggerRef.current ?? headingRef.current)?.focus();
    }
  }, [showCancelConfirm]);

  const handleBuyAgain = async () => {
    if (!currentOrder) return;
    const unavailable: string[] = [];
    try {
      for (const item of currentOrder.items) {
        const product = (await dispatch(fetchProductById(item.productId)).unwrap()) as Product;
        if (item.variantId != null) {
          const variant = product.variants?.find((entry) => entry.id === item.variantId);
          if (!variant) {
            unavailable.push(item.variantLabel?.trim() || `Product #${item.productId}`);
            continue;
          }
          const payload = {
            ...product,
            price: variant.price,
            stock: variant.stock,
            img: variant.img || product.img,
            variantId: variant.id,
            variantLabel: (product.variants?.length ?? 0) > 1 ? variant.name : "",
          };
          for (let i = 0; i < item.quantity; i++) dispatch(addToCart(payload));
          continue;
        }
        const payload = cartPayloadForProduct(product);
        for (let i = 0; i < item.quantity; i++) dispatch(addToCart(payload));
      }
      setBuyAgainError(
        unavailable.length > 0
          ? unavailable.map((label) => `${label} is no longer available`).join(". ")
          : null,
      );
    } catch {
      return;
    }
  };

  const openCancelConfirm = () => {
    dispatch(clearCancelError());
    setShowCancelConfirm(true);
  };

  const dismissCancelConfirm = () => {
    dispatch(clearCancelError());
    restoreFocusRef.current = true;
    setShowCancelConfirm(false);
  };

  const handleCancel = async () => {
    if (!currentOrder || cancellingRef.current) return;
    cancellingRef.current = true;
    try {
      await dispatch(cancelOrder(currentOrder.id)).unwrap();
      restoreFocusRef.current = true;
      setShowCancelConfirm(false);
    } catch (err) {
      const failure = err as { status?: number } | undefined;
      if (failure?.status === 409) {
        try {
          const fresh = await orderService.getById(currentOrder.id);
          dispatch(setCurrentOrder(fresh));
        } catch {
          // Keep the current order and the rejection message on screen.
        }
      }
    } finally {
      cancellingRef.current = false;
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
      <div className="min-h-screen bg-[#0D0D14] flex items-center justify-center px-4">
        <div className="text-center">
          <p data-test="order-detail-error" className="text-red-400 font-body mb-4">
            {error}
          </p>
          <Link
            href="/orders"
            className="text-[#FF4500] hover:text-[#FF6B47] font-body text-sm transition-colors"
          >
            Back to orders
          </Link>
        </div>
      </div>
    );
  }

  if (!currentOrder) return null;
  const order = currentOrder;
  const statusKey = order.status.toLowerCase();
  const isCancellable = order.status === "pending" || order.status === "processing";

  return (
    <div className="min-h-screen bg-[#0D0D14] px-4 py-10">
      <div className="container mx-auto max-w-3xl">
        <Link
          href="/orders"
          data-test="back-to-orders"
          className="text-[#9B9BAD] hover:text-[#F0EEFF] font-body text-sm transition-colors"
        >
          ← All orders
        </Link>
        <div className="flex justify-between items-start mt-4 mb-8">
          <div>
            <h1
              ref={headingRef}
              tabIndex={-1}
              data-test="order-detail-heading"
              className="font-display text-2xl font-bold text-[#F0EEFF] tracking-tight"
            >
              Order #{order.id}
            </h1>
            <p className="text-[#9B9BAD] font-body text-sm mt-1">
              Placed {new Date(order.createdAt).toLocaleString()}
            </p>
          </div>
          <span
            data-test={`order-status-${statusKey}`}
            className={`px-3 py-1 rounded-full text-xs font-body font-medium ${statusStyles[statusKey] ?? statusStyles.pending}`}
          >
            {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
          </span>
        </div>

        <div className="bg-[#13131C] border border-[#252535] rounded-xl p-6 mb-4">
          <h2 className="text-[#FF4500] font-body text-xs font-semibold uppercase tracking-widest mb-3">
            Items ({order.items.length})
          </h2>
          <div className="space-y-2">
            {order.items.map((item, index) => {
              const variantLabel = displayVariantLabel(
                item.variantLabel,
                item.product?.variants?.length,
              );
              return (
                <div
                  key={index}
                  data-test="order-detail-item"
                  className="flex justify-between items-center"
                >
                  <span className="text-[#9B9BAD] font-body text-sm">
                    {item.product?.name || `Product #${item.productId}`}
                    {variantLabel ? (
                      <span data-test="order-detail-variant" className="text-[#9B9BAD]">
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

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <div className="bg-[#13131C] border border-[#252535] rounded-xl p-6">
            <h2 className="text-[#FF4500] font-body text-xs font-semibold uppercase tracking-widest mb-3">
              Shipping address
            </h2>
            <div
              data-test="order-detail-address"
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
          <div className="bg-[#13131C] border border-[#252535] rounded-xl p-6">
            <h2 className="text-[#FF4500] font-body text-xs font-semibold uppercase tracking-widest mb-3">
              Payment
            </h2>
            <p data-test="order-detail-payment" className="text-[#9B9BAD] font-body text-sm">
              {order.paymentIntentId}
            </p>
            {order.couponCode && (
              <p className="text-[#3DDC97] font-body text-sm mt-2">
                Coupon {order.couponCode} (−${(order.discount ?? 0).toFixed(2)})
              </p>
            )}
            <p data-test="order-detail-shipping" className="text-[#9B9BAD] font-body text-sm mt-2">
              Shipping: {order.shippingMethod || "standard"} (
              {(order.shippingCost ?? 0) === 0
                ? "Free"
                : `$${(order.shippingCost ?? 0).toFixed(2)}`}
              )
            </p>
            <div className="flex justify-between items-center mt-3 pt-3 border-t border-[#252535]">
              <span className="text-[#9B9BAD] font-body text-sm">Total</span>
              <span
                data-test="order-detail-total"
                className="text-[#F0EEFF] font-body text-lg font-bold"
              >
                ${order.total.toFixed?.(2)}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-[#13131C] border border-[#252535] rounded-xl p-6 mb-4">
          <OrderTimeline events={order.events ?? []} trackingRef={order.trackingRef} />
        </div>

        {buyAgainError && (
          <p
            data-test="buy-again-error"
            role="alert"
            className="mb-3 text-center text-sm text-[#FF6B47] font-body"
          >
            {buyAgainError}
          </p>
        )}
        <button
          data-test="order-detail-buy-again"
          type="button"
          onClick={handleBuyAgain}
          className="w-full bg-[#C2410C] hover:bg-[#A9350A] text-white font-display font-bold text-sm tracking-widest uppercase py-3.5 rounded-xl transition-colors"
        >
          Buy these items again
        </button>

        {!showReturnForm && (isCancellable || showCancelConfirm) && (
          <div className="mt-4">
            <button
              ref={triggerRef}
              data-test="order-cancel-button"
              type="button"
              onClick={openCancelConfirm}
              hidden={showCancelConfirm}
              aria-expanded={showCancelConfirm}
              aria-controls="order-cancel-confirm"
              aria-haspopup="dialog"
              className="w-full bg-[#1E1E2C] hover:bg-red-500/10 border border-red-500/40 text-red-400 font-body text-sm font-semibold py-3.5 rounded-xl transition-colors"
            >
              Cancel order
            </button>
            {showCancelConfirm && (
              <div
                id="order-cancel-confirm"
                data-test="order-cancel-confirm"
                role="alertdialog"
                aria-labelledby="order-cancel-heading"
                aria-describedby={`order-cancel-warning${actionError ? " order-cancel-error" : ""}`}
                aria-busy={isCancelling}
                onKeyDown={(event) => {
                  if (event.key === "Escape" && !isCancelling) {
                    event.stopPropagation();
                    dismissCancelConfirm();
                  }
                }}
                className="bg-[#13131C] border border-[#252535] rounded-xl p-6"
              >
                <h2
                  id="order-cancel-heading"
                  className="font-display font-bold text-[#F0EEFF] text-base mb-2"
                >
                  Cancel order #{order.id}?
                </h2>
                <p id="order-cancel-warning" className="text-[#9B9BAD] font-body text-sm">
                  Every item goes back into stock and this cannot be undone.
                </p>
                {actionError && (
                  <p
                    id="order-cancel-error"
                    data-test="order-cancel-error"
                    role="alert"
                    className="text-red-400 font-body text-sm mt-3"
                  >
                    {actionError}
                  </p>
                )}
                <div className="flex flex-col sm:flex-row gap-2 mt-4">
                  <button
                    ref={confirmRef}
                    data-test="order-cancel-confirm-yes"
                    type="button"
                    onClick={handleCancel}
                    disabled={isCancelling || !isCancellable}
                    aria-describedby={actionError ? "order-cancel-error" : "order-cancel-warning"}
                    className="flex-1 bg-red-600 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-display font-bold text-sm tracking-widest uppercase py-3 rounded-xl transition-colors"
                  >
                    {isCancelling ? "Cancelling..." : "Yes, cancel order"}
                  </button>
                  <button
                    data-test="order-cancel-dismiss"
                    type="button"
                    onClick={dismissCancelConfirm}
                    disabled={isCancelling}
                    className="flex-1 bg-[#1E1E2C] hover:bg-[#252535] disabled:opacity-50 disabled:cursor-not-allowed border border-[#252535] text-[#F0EEFF] font-body text-sm font-semibold py-3 rounded-xl transition-colors"
                  >
                    Keep order
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {(currentOrder.status === "completed" || currentOrder.status === "delivered") && (
          <div className="mt-4">
            {!showReturnForm && !returnSent && (
              <button
                data-test="return-open-form"
                type="button"
                onClick={() => setShowReturnForm(true)}
                className="w-full bg-[#1E1E2C] hover:bg-[#252535] border border-[#252535] text-[#F0EEFF] font-body text-sm font-semibold py-3.5 rounded-xl transition-colors"
              >
                Request a return
              </button>
            )}
            {returnSent && (
              <p data-test="return-sent" className="text-center text-[#3DDC97] font-body text-sm">
                Return requested. Track it under My returns.
              </p>
            )}
            {showReturnForm && !returnSent && (
              <div className="bg-[#13131C] border border-[#252535] rounded-xl p-6">
                <ReturnRequestForm
                  order={currentOrder}
                  onDone={() => {
                    setShowReturnForm(false);
                    setReturnSent(true);
                  }}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default OrderDetail;
