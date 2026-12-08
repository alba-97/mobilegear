"use client";

import React, { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import Link from "next/link";
import { RootState, AppDispatch } from "../store";
import { fetchMyReturns } from "../store/slices/returnsSlice";
import Spinner from "../components/Spinner";
import { displayVariantLabel } from "../utils/variantLabel";

const statusStyle: Record<string, string> = {
  requested: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  approved: "bg-sky-500/10 text-sky-400 border-sky-500/20",
  rejected: "bg-[#FF4500]/10 text-[#FF6B47] border-[#FF4500]/20",
  refunded: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
};

const Returns: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { items, loading, error } = useSelector((state: RootState) => state.returns);

  useEffect(() => {
    dispatch(fetchMyReturns());
  }, [dispatch]);

  if (loading) return <Spinner />;

  return (
    <div className="min-h-screen bg-[#09090F]">
      <div className="container mx-auto px-6 py-10 max-w-3xl">
        <h1
          data-test="returns-heading"
          className="font-display font-bold text-[#F0EEFF] text-3xl mb-8"
        >
          My returns
        </h1>

        {error && (
          <p
            data-test="returns-error"
            className="text-center text-[#FF4500] font-body text-sm mb-6"
          >
            {error}
          </p>
        )}

        {items.length === 0 ? (
          <div className="text-center py-16">
            <p data-test="returns-empty" className="text-[#9B9BAD] font-body mb-6">
              No return requests yet.
            </p>
            <Link
              href="/orders"
              className="inline-block bg-[#C2410C] hover:bg-[#A9350A] text-white font-display font-bold text-sm tracking-widest uppercase px-8 py-4 rounded-xl transition-colors"
            >
              My orders
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {items.map((item) => (
              <div
                key={item.id}
                data-test="return-card"
                className="bg-[#13131C] border border-[#252535] rounded-2xl p-6"
              >
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <p data-test="return-title" className="text-[#F0EEFF] font-body font-semibold">
                      Return #{item.id} · Order #{item.orderId}
                    </p>
                    <p className="text-[#9B9BAD] font-body text-xs mt-0.5">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <span
                    data-test={`return-status-${item.status}`}
                    className={`text-xs font-body font-semibold border rounded-full px-2.5 py-0.5 ${statusStyle[item.status] ?? statusStyle.requested}`}
                  >
                    {item.status}
                  </span>
                </div>
                <div className="space-y-1 mb-3">
                  {item.items.map((line) => {
                    const variantLabel = displayVariantLabel(line.variantLabel);
                    return (
                      <p
                        key={`${line.productId}:${line.variantId ?? 0}`}
                        className="text-[#9B9BAD] font-body text-sm"
                      >
                        {line.productName}
                        {variantLabel ? ` — ${variantLabel}` : ""} × {line.quantity} - $
                        {(line.price * line.quantity).toFixed(2)}
                      </p>
                    );
                  })}
                </div>
                <p className="text-[#9B9BAD] font-body text-sm mb-3">“{item.reason}”</p>
                <div className="flex justify-between items-center border-t border-[#252535] pt-3">
                  <span className="text-[#9B9BAD] font-body text-sm">Refund</span>
                  <span data-test="return-total" className="text-[#F0EEFF] font-body font-bold">
                    ${item.totalRefund.toFixed(2)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Returns;
