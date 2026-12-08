"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { clearCart } from "../store/slices/cartSlice";
import { createOrder } from "../store/slices/orderSlice";
import { RootState, AppDispatch } from "../store";
import { resetCheckout } from "../store/slices/checkoutSlice";
import { shippingCost } from "../lib/shipping";
import { orderService } from "../services/order.service";
import { Order } from "../interfaces/order";

const CheckoutSuccess: React.FC = () => {
  const router = useRouter();
  const rawParams = useSearchParams();
  const searchParams = useMemo(() => rawParams ?? new URLSearchParams(), [rawParams]);
  const dispatch = useDispatch<AppDispatch>();
  const [error, setError] = useState<string | null>(null);
  const [guestOrder, setGuestOrder] = useState<Order | null>(null);
  const [guestError, setGuestError] = useState(false);
  const orderCreatedRef = useRef(false);
  const { items, totalPrice } = useSelector((state: RootState) => state.cart);
  const { user } = useSelector((state: RootState) => state.auth);
  const {
    shippingAddress,
    coupon,
    shippingMethod,
    guestEmail = "",
  } = useSelector((state: RootState) => state.checkout);
  const orderParam = searchParams.get("order");
  const tokenParam = searchParams.get("token");
  const isOrderLink = orderParam !== null || tokenParam !== null;
  const discountedTotal =
    Math.round(
      (totalPrice -
        (coupon?.discount ?? 0) +
        (coupon?.kind === "freeship" ? 0 : shippingCost(shippingMethod))) *
        100,
    ) / 100;

  useEffect(() => {
    if (!isOrderLink) return;
    if (!orderParam || !tokenParam) {
      setGuestError(true);
      return;
    }
    setGuestError(false);
    orderService
      .getGuestOrder(Number(orderParam), tokenParam)
      .then((order) => setGuestOrder(order))
      .catch(() => setGuestError(true));
  }, [isOrderLink, orderParam, tokenParam]);

  useEffect(() => {
    if (isOrderLink || orderCreatedRef.current) return;
    const createOrderFromPayment = async () => {
      try {
        const paymentIntentId = searchParams.get("payment_intent");
        const paymentStatus = searchParams.get("redirect_status");

        if (!paymentIntentId || paymentStatus !== "succeeded") {
          setError("Payment verification failed");
          return;
        }

        if (!shippingAddress) {
          setError("Shipping address not found");
          return;
        }

        const created = await dispatch(
          createOrder({
            items: items.map((item) => ({
              productId: item.id,
              variantId: item.variantId,
              quantity: item.quantity,
              price: item.price,
            })),
            totalAmount: discountedTotal,
            paymentIntentId,
            couponCode: coupon?.code ?? "",
            shippingMethod,
            status: "pending",
            ...(user ? {} : { guestEmail }),
            shippingAddress,
          }),
        ).unwrap();

        orderCreatedRef.current = true;
        dispatch(clearCart());
        dispatch(resetCheckout());

        if (created.accessToken) {
          router.replace(
            `/checkout/success?order=${created.id}&token=${encodeURIComponent(created.accessToken)}`,
          );
          return;
        }

        setTimeout(() => {
          router.push("/orders");
        }, 5000);
      } catch (err) {
        console.error("Failed to create order:", err);
        const fallback = "Failed to create your order. Please contact support.";
        const message =
          typeof err === "string" && err && err !== "Failed to create order" ? err : fallback;
        setError(message);
      }
    };

    createOrderFromPayment();
  }, [
    dispatch,
    items,
    totalPrice,
    router,
    rawParams,
    shippingAddress,
    coupon,
    shippingMethod,
    guestEmail,
    user,
    isOrderLink,
    searchParams,
    discountedTotal,
  ]);

  if (isOrderLink) {
    if (guestError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#09090F]">
          <div className="max-w-md w-full bg-[#13131C] border border-[#252535] rounded-lg p-8 text-center">
            <h2 data-test="guest-link-error" className="text-2xl font-bold text-[#F0EEFF] mb-4">
              Order not found or link expired
            </h2>
            <p className="text-[#9B9BAD] mb-8">This confirmation link is invalid or has expired.</p>
            <button
              data-test="return-to-cart"
              onClick={() => router.push("/cart")}
              className="bg-[#C2410C] text-white px-6 py-2 rounded hover:bg-[#A9350A]"
            >
              Return to Cart
            </button>
          </div>
        </div>
      );
    }

    if (!guestOrder) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#09090F]">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#FF4500]" />
        </div>
      );
    }

    return (
      <div className="min-h-screen flex items-center justify-center bg-[#09090F] px-4 py-10">
        <div
          data-test="guest-confirmation"
          className="max-w-md w-full bg-[#13131C] border border-[#252535] rounded-lg p-8"
        >
          <h2 className="text-2xl font-bold text-[#F0EEFF] mb-2">Order #{guestOrder.id}</h2>
          <p data-test="guest-order-total" className="text-[#FF4500] font-display font-bold mb-4">
            ${guestOrder.total.toFixed(2)}
          </p>
          {guestOrder.guestEmail && (
            <p data-test="guest-order-email" className="text-[#9B9BAD] mb-2 break-all">
              Order for {guestOrder.guestEmail}
            </p>
          )}
          <p data-test="guest-save-link" className="text-sm text-[#9B9BAD] mb-6">
            Save this link — it&apos;s the only way to view this order.
          </p>
          <div className="divide-y divide-[#252535] mb-6">
            {guestOrder.items?.map((item, index) => (
              <div key={index} className="flex justify-between py-2 text-sm text-[#9B9BAD]">
                <span className="min-w-0 break-words">
                  {item.Product?.name || item.product?.name || `Product #${item.productId}`} ×{" "}
                  {item.quantity}
                </span>
                <span className="shrink-0 pl-3">${(item.price * item.quantity).toFixed(2)}</span>
              </div>
            ))}
          </div>
          {guestOrder.shippingAddress && (
            <div className="text-[#9B9BAD] text-sm">
              <p>{guestOrder.shippingAddress.street}</p>
              <p>
                {guestOrder.shippingAddress.city}, {guestOrder.shippingAddress.state}{" "}
                {guestOrder.shippingAddress.zipCode}
              </p>
              <p>{guestOrder.shippingAddress.country}</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#09090F]">
        <div className="max-w-md w-full bg-[#13131C] border border-[#252535] rounded-lg p-8 text-center">
          <div className="mb-6">
            <svg
              className="mx-auto h-12 w-12 text-red-500"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </div>
          <h2 data-test="payment-error" className="text-2xl font-bold text-[#F0EEFF] mb-4">
            Payment Error
          </h2>
          <p data-test="error-message" className="text-[#9B9BAD] mb-8">
            {error}
          </p>
          <button
            data-test="return-to-cart"
            onClick={() => router.push("/cart")}
            className="bg-[#C2410C] text-white px-6 py-2 rounded hover:bg-[#A9350A]"
          >
            Return to Cart
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#09090F]">
      <div className="max-w-md w-full bg-[#13131C] border border-[#252535] rounded-lg p-8 text-center">
        <div className="mb-6">
          <svg
            className="mx-auto h-12 w-12 text-green-500"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h2 data-test="payment-success" className="text-2xl font-bold text-[#F0EEFF] mb-4">
          Payment Successful!
        </h2>
        <p className="text-[#9B9BAD] mb-8">
          Thank you for your purchase. We're processing your order and will send you a confirmation
          email shortly.
        </p>
        <div className="text-sm text-[#9B9BAD]">
          You will be redirected to your orders in a few seconds...
        </div>
      </div>
    </div>
  );
};

export default CheckoutSuccess;
