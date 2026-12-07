"use client";

import React, { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import Link from "next/link";
import { RootState, AppDispatch } from "../store";
import { cancelOrder, clearCancelError, fetchOrderById } from "../store/slices/orderSlice";
import { addToCart } from "../store/slices/cartSlice";
import { fetchProductById, Product } from "../store/slices/productSlice";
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
  const cancellingRef = useRef(false);

  useEffect(() => {
    dispatch(fetchOrderById(Number(orderId)));
  }, [dispatch, orderId]);

  const handleBuyAgain = async () => {
    if (!currentOrder) return;
    try {
      for (const item of currentOrder.items) {
        const product = (await dispatch(fetchProductById(item.productId)).unwrap()) as Product;
        for (let i = 0; i < item.quantity; i++) dispatch(addToCart(product));
      }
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
    setShowCancelConfirm(false);
  };

  const handleCancel = async () => {
    if (!currentOrder || cancellingRef.current) return;
    cancellingRef.current = true;
    try {
      await dispatch(cancelOrder(currentOrder.id)).unwrap();
      setShowCancelConfirm(false);
    } catch (err) {
      const failure = err as { status?: number } | undefined;
      if (failure?.status === 409) dispatch(fetchOrderById(currentOrder.id));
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
          className="text-[#7A7A8C] hover:text-[#F0EEFF] font-body text-sm transition-colors"
        >
          ← All orders
        </Link>
        <div className="flex justify-between items-start mt-4 mb-8">
          <div>
            <h1
              data-test="order-detail-heading"
              className="font-display text-2xl font-bold text-[#F0EEFF] tracking-tight"
            >
              Order #{order.id}
            </h1>
            <p className="text-[#7A7A8C] font-body text-sm mt-1">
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
            {order.items.map((item, index) => (
              <div
                key={index}
                data-test="order-detail-item"
                className="flex justify-between items-center"
              >
                <span className="text-[#9B9BAD] font-body text-sm">
                  {item.product?.name || `Product #${item.productId}`}{" "}
                  <span className="text-[#7A7A8C]">x {item.quantity}</span>
                </span>
                <span className="text-[#F0EEFF] font-body text-sm font-medium">
                  ${(item.price * item.quantity).toFixed(2)}
                </span>
              </div>
            ))}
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
              <span className="text-[#7A7A8C] font-body text-sm">Total</span>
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

        <button
          data-test="order-detail-buy-again"
          type="button"
          onClick={handleBuyAgain}
          className="w-full bg-[#FF4500] hover:bg-[#FF6B47] text-white font-display font-bold text-sm tracking-widest uppercase py-3.5 rounded-xl transition-colors"
        >
          Buy these items again
        </button>

        {!showReturnForm && (isCancellable || showCancelConfirm) && (
          <div className="mt-4">
            {!showCancelConfirm && (
              <button
                data-test="order-cancel-button"
                type="button"
                onClick={openCancelConfirm}
                className="w-full bg-[#1E1E2C] hover:bg-[#252535] border border-[#252535] text-[#F0EEFF] font-body text-sm font-semibold py-3.5 rounded-xl transition-colors"
              >
                Cancel order
              </button>
            )}
            {showCancelConfirm && (
              <div
                data-test="order-cancel-confirm"
                className="bg-[#13131C] border border-[#252535] rounded-xl p-6"
              >
                <p className="text-[#F0EEFF] font-body text-sm">
                  Cancel order #{order.id}? Every item goes back into stock and this cannot be
                  undone.
                </p>
                {actionError && (
                  <p data-test="order-cancel-error" className="text-red-400 font-body text-sm mt-3">
                    {actionError}
                  </p>
                )}
                <div className="flex flex-col sm:flex-row gap-2 mt-4">
                  <button
                    data-test="order-cancel-confirm-yes"
                    type="button"
                    onClick={handleCancel}
                    disabled={isCancelling || !isCancellable}
                    className="flex-1 bg-[#FF4500] hover:bg-[#FF6B47] disabled:opacity-50 disabled:cursor-not-allowed text-white font-display font-bold text-sm tracking-widest uppercase py-3 rounded-xl transition-colors"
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
