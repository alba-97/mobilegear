"use client";

import React, { useEffect, useState } from "react";
import { useFormik } from "formik";
import { useDispatch, useSelector } from "react-redux";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RootState, AppDispatch } from "../store";
import {
  createPaymentIntent,
  setShippingAddress,
  setGuestEmail,
} from "../store/slices/checkoutSlice";
import CheckoutForm from "../components/CheckoutForm";
import CouponForm from "../components/CouponForm";
import { SHIPPING_METHODS } from "../lib/shipping";
import { setShippingMethod } from "../store/slices/checkoutSlice";
import {
  shippingAddressSchema,
  guestCheckoutSchema,
} from "../utils/schemas/checkoutSchemas";
import { displayVariantLabel } from "../utils/variantLabel";

const inputClass =
  "w-full bg-[#13131C] border border-[#252535] text-[#F0EEFF] rounded-lg px-4 py-3 text-sm focus:outline-none focus:border-[#FF4500] focus:ring-1 focus:ring-[#FF4500] transition-colors placeholder-[#3A3A4A]";
const labelClass = "block text-sm font-medium text-[#9B9BAD] mb-1.5";
const errorClass = "mt-1 text-xs text-red-500";

const Checkout: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();

  const { items, totalPrice } = useSelector((state: RootState) => state.cart);
  const { user } = useSelector((state: RootState) => state.auth);
  const {
    clientSecret,
    isLoading,
    error,
    shippingAddress,
    coupon,
    shippingMethod,
    guestEmail = "",
  } = useSelector((state: RootState) => state.checkout);
  const guestEmailValid =
    guestEmail.trim().length > 0 &&
    guestEmail.trim().length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail.trim());
  const shippingCost =
    coupon?.kind === "freeship"
      ? 0
      : (SHIPPING_METHODS.find((method) => method.id === shippingMethod)?.cost ?? 0);
  const discountedTotal =
    Math.round((totalPrice - (coupon?.discount ?? 0) + shippingCost) * 100) / 100;
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (items.length === 0) {
      router.push("/cart");
      return;
    }
    const cartItems = items.map((item) => ({
      productId: item.id,
      variantId: item.variantId,
      quantity: item.quantity,
    }));
    dispatch(createPaymentIntent(cartItems));
  }, [dispatch, items, router]);

  const formik = useFormik({
    initialValues: {
      email: guestEmail,
      street: "",
      city: "",
      state: "",
      zipCode: "",
      country: "",
    },
    validationSchema: user ? shippingAddressSchema : guestCheckoutSchema,
    onSubmit: (values) => {
      const { email, ...address } = values;
      if (!user) dispatch(setGuestEmail(email.trim().toLowerCase()));
      dispatch(setShippingAddress(address));
    },
  });
  const emailHasError = formik.touched.email && !!formik.errors.email;

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#09090F]">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#FF4500]" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-[#09090F] px-4">
        <p data-test="checkout-error" role="alert" className="text-center text-[#FF4500]">
          {error}
        </p>
        <Link
          href="/cart"
          data-test="back-to-cart"
          className="bg-[#FF4500] hover:bg-[#FF6B47] text-white font-body text-sm px-5 py-2.5 rounded-lg"
        >
          Back to cart
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#09090F] py-10 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        <h1 data-test="checkout-heading" className="text-3xl font-display font-bold text-[#F0EEFF]">
          Checkout
        </h1>

        <div className="bg-[#13131C] rounded-2xl border border-[#252535] p-8">
          <h2
            data-test="shipping-heading"
            className="text-lg font-display font-bold text-[#F0EEFF] mb-6"
          >
            Shipping Address
          </h2>
          <form onSubmit={formik.handleSubmit} className="space-y-5" noValidate>
            {!user && (
              <div>
                <label htmlFor="email" className={labelClass}>
                  Email address
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  data-test="guest-email-input"
                  value={formik.values.email}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  aria-invalid={emailHasError}
                  aria-describedby={emailHasError ? "guest-email-error" : undefined}
                  aria-required="true"
                  autoComplete="email"
                  className={`${inputClass} ${
                    emailHasError ? "border-red-500 focus:border-red-500 focus:ring-red-500" : ""
                  }`}
                  placeholder="you@example.com"
                />
                {emailHasError && (
                  <p
                    id="guest-email-error"
                    data-test="guest-email-error"
                    role="alert"
                    className={errorClass}
                  >
                    {formik.errors.email}
                  </p>
                )}
              </div>
            )}
            <div>
              <label htmlFor="street" className={labelClass}>
                Street address
              </label>
              <input
                id="street"
                name="street"
                type="text"
                value={formik.values.street}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                className={inputClass}
                placeholder="123 Main St"
              />
              {formik.touched.street && formik.errors.street && (
                <p data-test="street-error" className={errorClass}>
                  {formik.errors.street}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="city" className={labelClass}>
                  City
                </label>
                <input
                  id="city"
                  name="city"
                  type="text"
                  value={formik.values.city}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  className={inputClass}
                  placeholder="New York"
                />
                {formik.touched.city && formik.errors.city && (
                  <p data-test="city-error" className={errorClass}>
                    {formik.errors.city}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="state" className={labelClass}>
                  State
                </label>
                <input
                  id="state"
                  name="state"
                  type="text"
                  value={formik.values.state}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  className={inputClass}
                  placeholder="NY"
                />
                {formik.touched.state && formik.errors.state && (
                  <p data-test="state-error" className={errorClass}>
                    {formik.errors.state}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="zipCode" className={labelClass}>
                  ZIP code
                </label>
                <input
                  id="zipCode"
                  name="zipCode"
                  type="text"
                  value={formik.values.zipCode}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  className={inputClass}
                  placeholder="10001"
                />
                {formik.touched.zipCode && formik.errors.zipCode && (
                  <p data-test="zipcode-error" className={errorClass}>
                    {formik.errors.zipCode}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="country" className={labelClass}>
                  Country
                </label>
                <input
                  id="country"
                  name="country"
                  type="text"
                  value={formik.values.country}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  className={inputClass}
                  placeholder="United States"
                />
                {formik.touched.country && formik.errors.country && (
                  <p data-test="country-error" className={errorClass}>
                    {formik.errors.country}
                  </p>
                )}
              </div>
            </div>

            <button
              data-test="save-address"
              type="submit"
              className="w-full bg-[#FF4500] hover:bg-[#FF6B47] text-white font-display font-bold text-sm tracking-widest uppercase py-3.5 rounded-lg transition-colors"
            >
              {mounted && shippingAddress ? "Update address" : "Save address"}
            </button>
          </form>
        </div>

        <div className="bg-[#13131C] rounded-2xl border border-[#252535] p-8">
          <h2
            data-test="shipping-method-heading"
            className="text-lg font-display font-bold text-[#F0EEFF] mb-6"
          >
            Shipping method
          </h2>
          <div className="space-y-3">
            {SHIPPING_METHODS.map((method) => (
              <label
                key={method.id}
                data-test="shipping-method-option"
                className={`flex justify-between items-center border rounded-xl px-4 py-3 cursor-pointer transition-colors ${
                  shippingMethod === method.id
                    ? "border-[#FF4500] bg-[#FF4500]/5"
                    : "border-[#252535] hover:border-[#FF4500]/40"
                }`}
              >
                <span className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="shipping-method"
                    data-test={`shipping-method-${method.id}`}
                    checked={shippingMethod === method.id}
                    onChange={() => dispatch(setShippingMethod(method.id))}
                    className="accent-[#FF4500]"
                  />
                  <span>
                    <span className="block text-[#F0EEFF] font-body text-sm font-semibold">
                      {method.label}
                    </span>
                    <span className="block text-[#7A7A8C] font-body text-xs">
                      {method.description} · {method.eta}
                    </span>
                  </span>
                </span>
                <span className="text-[#F0EEFF] font-body text-sm font-semibold">
                  {method.cost === 0 ? "Free" : `$${method.cost.toFixed(2)}`}
                </span>
              </label>
            ))}
          </div>
        </div>

        {!user && mounted && !guestEmailValid && (
          <p data-test="guest-email-hint" className="text-sm text-[#7A7A8C] font-body">
            Enter a valid email address and save your address to continue to payment.
          </p>
        )}

        {mounted && clientSecret && (user || (shippingAddress && guestEmailValid)) && (
          <div className="bg-[#13131C] rounded-2xl border border-[#252535] p-8">
            <h2 className="text-lg font-display font-bold text-[#F0EEFF] mb-6">Payment</h2>
            <CheckoutForm />
          </div>
        )}

        <div className="bg-[#13131C] rounded-2xl border border-[#252535] p-8">
          <h2
            data-test="order-summary"
            className="text-lg font-display font-bold text-[#F0EEFF] mb-4"
          >
            Order Summary
          </h2>
          <CouponForm subtotal={totalPrice} />
          <div className="divide-y divide-[#252535]">
            {items.map((item) => {
              const variantLabel = displayVariantLabel(item.variantLabel, item.variants?.length);
              return (
                <div
                  key={`${item.id}:${item.variantId ?? 0}`}
                  className="flex justify-between py-3 text-sm text-[#9B9BAD]"
                >
                  <span data-test="product-name">
                    {item.name}
                    {variantLabel ? (
                      <span data-test="checkout-item-variant" className="text-[#9B9BAD]">
                        {" "}
                        — {variantLabel}
                      </span>
                    ) : null}{" "}
                    <span className="text-[#7A7A8C]">× {item.quantity}</span>
                  </span>
                  <span className="font-medium">${(item.price * item.quantity).toFixed(2)}</span>
                </div>
              );
            })}
          </div>
          {coupon && (
            <div className="flex justify-between pt-3 text-sm text-[#3DDC97] font-body">
              <span>Discount ({coupon.code})</span>
              <span data-test="discount-amount">−${coupon.discount.toFixed(2)}</span>
            </div>
          )}
          <div className="flex justify-between pt-3 text-sm text-[#9B9BAD] font-body">
            <span>Shipping</span>
            <span data-test="shipping-amount">
              {shippingCost === 0 ? (
                <>
                  Free
                  {coupon?.kind === "freeship" && (
                    <span className="text-[#3DDC97]"> ({coupon.code})</span>
                  )}
                </>
              ) : (
                `$${shippingCost.toFixed(2)}`
              )}
            </span>
          </div>
          <div className="flex justify-between pt-4 mt-2 border-t border-[#252535] font-display font-bold text-[#F0EEFF]">
            <span>Total</span>
            <span data-test="checkout-total">${discountedTotal.toFixed(2)}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Checkout;
