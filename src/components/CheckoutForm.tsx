"use client";

import React, { FormEvent, useState } from "react";
import { useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import { RootState } from "../store";
import { paymentProvider } from "../lib/payments";

const inputClass =
  "w-full bg-[#09090F] border border-[#252535] text-[#F0EEFF] rounded-lg px-4 py-3 font-body text-sm focus:outline-none focus:border-[#FF4500] transition-colors placeholder-[#3A3A4A]";

const CheckoutForm: React.FC = () => {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [cardNumber, setCardNumber] = useState("4242 4242 4242 4242");
  const { shippingAddress } = useSelector((state: RootState) => state.checkout);
  const { clientSecret } = useSelector((state: RootState) => state.checkout);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (!shippingAddress) {
      setError("Please fill in your shipping address first");
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      const provider = paymentProvider();
      const confirmation = await provider.confirmIntent(
        clientSecret ?? "mock-intent",
      );
      if (!confirmation.ok) throw new Error("Mock payment was declined.");
      const reference = clientSecret ?? "mock-intent";
      router.push(
        `/checkout/success?payment_intent=${encodeURIComponent(reference)}&redirect_status=succeeded`,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "An unexpected error occurred.",
      );
      setIsProcessing(false);
    }
  };

  return (
    <form data-test="checkout-form" onSubmit={handleSubmit}>
      <div data-test="payment-element">
        <p className="text-sm text-[#7A7A8C] font-body mb-4">
          Offline demo checkout — no card is charged. Any test number works.
        </p>
        <label
          htmlFor="mock-card"
          className="block text-sm font-medium text-[#9B9BAD] mb-1.5"
        >
          Card number
        </label>
        <input
          id="mock-card"
          data-test="mock-card-input"
          type="text"
          inputMode="numeric"
          value={cardNumber}
          onChange={(e) => setCardNumber(e.target.value)}
          className={inputClass}
          placeholder="4242 4242 4242 4242"
        />
      </div>
      {error && (
        <div data-test="payment-error" className="mt-4 text-red-500 text-sm">
          {error}
        </div>
      )}
      <button
        data-test="pay-now-btn"
        type="submit"
        disabled={isProcessing || !shippingAddress}
        className="w-full mt-6 bg-[#FF4500] text-white py-2 px-4 rounded hover:bg-[#FF6B47] transition-colors disabled:bg-[#252535] disabled:cursor-not-allowed"
      >
        {isProcessing ? "Processing..." : "Pay now"}
      </button>
      {!shippingAddress && (
        <p
          data-test="shipping-address-warning"
          className="mt-2 text-sm text-[#7A7A8C]"
        >
          Please fill in your shipping address before proceeding with payment.
        </p>
      )}
    </form>
  );
};

export default CheckoutForm;
