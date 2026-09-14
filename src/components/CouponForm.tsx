"use client";

import React, { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { isAxiosError } from "axios";
import { RootState, AppDispatch } from "../store";
import { setCoupon, clearCoupon } from "../store/slices/checkoutSlice";
import { couponService } from "../services/coupon.service";

const CouponForm: React.FC<{ subtotal: number }> = ({ subtotal }) => {
  const dispatch = useDispatch<AppDispatch>();
  const { coupon } = useSelector((state: RootState) => state.checkout);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = code.trim();
    if (!trimmed) return;
    setApplying(true);
    try {
      const quote = await couponService.validate(trimmed, subtotal);
      dispatch(setCoupon({ code: quote.code, discount: quote.discount, kind: quote.kind }));
      setCode("");
    } catch (err) {
      if (isAxiosError(err)) {
        setError(err.response?.data?.message || "Invalid coupon");
      } else {
        setError(err instanceof Error ? err.message : "Invalid coupon");
      }
    } finally {
      setApplying(false);
    }
  };

  if (coupon) {
    return (
      <div data-test="coupon-applied" className="flex justify-between items-center py-3 text-sm">
        <span className="text-[#3DDC97] font-body">
          Coupon {coupon.code}{" "}
          <span className="text-[#7A7A8C]">(−${coupon.discount.toFixed(2)})</span>
        </span>
        <button
          data-test="coupon-remove"
          type="button"
          onClick={() => {
            dispatch(clearCoupon());
            setError(null);
          }}
          className="text-[#FF4500] hover:text-[#FF6B47] font-body text-xs transition-colors"
        >
          Remove
        </button>
      </div>
    );
  }

  return (
    <form data-test="coupon-form" onSubmit={handleApply} className="py-3">
      <div className="flex gap-2">
        <input
          data-test="coupon-input"
          type="text"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="Coupon code"
          className="flex-1 bg-[#09090F] border border-[#252535] text-[#F0EEFF] rounded-lg px-4 py-2.5 font-body text-sm focus:outline-none focus:border-[#FF4500] transition-colors placeholder-[#3A3A4A] uppercase"
        />
        <button
          data-test="coupon-apply"
          type="submit"
          disabled={applying}
          className="bg-[#1E1E2C] hover:bg-[#252535] border border-[#252535] text-[#F0EEFF] font-body text-sm font-semibold px-4 py-2.5 rounded-lg transition-colors disabled:opacity-50"
        >
          {applying ? "..." : "Apply"}
        </button>
      </div>
      {error && (
        <p data-test="coupon-error" className="mt-1.5 text-xs text-[#FF4500] font-body">
          {error}
        </p>
      )}
    </form>
  );
};

export default CouponForm;
