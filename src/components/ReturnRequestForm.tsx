"use client";

import React, { useState } from "react";
import { useDispatch } from "react-redux";
import { AppDispatch } from "../store";
import { requestReturn } from "../store/slices/returnsSlice";
import { Order } from "../store/slices/orderSlice";

const ReturnRequestForm: React.FC<{ order: Order; onDone: () => void }> = ({ order, onDone }) => {
  const dispatch = useDispatch<AppDispatch>();
  const [selected, setSelected] = useState<Record<number, number>>({});
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const toggle = (productId: number, max: number) => {
    setSelected((prev) => {
      if (prev[productId]) {
        const next = { ...prev };
        delete next[productId];
        return next;
      }
      return { ...prev, [productId]: Math.min(1, max) };
    });
  };

  const setQty = (productId: number, qty: number, max: number) => {
    setSelected((prev) => ({ ...prev, [productId]: Math.max(1, Math.min(max, qty)) }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const items = Object.entries(selected).map(([productId, quantity]) => ({
      productId: Number(productId),
      quantity,
    }));
    if (items.length === 0) {
      setError("Select at least one item");
      return;
    }
    setSending(true);
    try {
      await dispatch(requestReturn({ orderId: order.id, payload: { items, reason } })).unwrap();
      onDone();
    } catch (err) {
      setError(typeof err === "string" ? err : "Failed to request return");
    } finally {
      setSending(false);
    }
  };

  return (
    <form data-test="return-form" onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        {order.items.map((item) => {
          const checked = selected[item.productId] !== undefined;
          return (
            <label
              key={item.productId}
              data-test="return-item"
              className={`flex justify-between items-center border rounded-xl px-4 py-3 cursor-pointer transition-colors ${
                checked ? "border-[#FF4500] bg-[#FF4500]/5" : "border-[#252535]"
              }`}
            >
              <span className="flex items-center gap-3">
                <input
                  type="checkbox"
                  data-test="return-item-check"
                  checked={checked}
                  onChange={() => toggle(item.productId, item.quantity)}
                  className="accent-[#FF4500]"
                />
                <span className="text-[#F0EEFF] font-body text-sm">
                  {item.product?.name || `Product #${item.productId}`}{" "}
                  <span className="text-[#7A7A8C]">× {item.quantity}</span>
                </span>
              </span>
              {checked && (
                <input
                  type="number"
                  data-test="return-item-qty"
                  min="1"
                  max={item.quantity}
                  value={selected[item.productId]}
                  onChange={(e) => setQty(item.productId, Number(e.target.value), item.quantity)}
                  onClick={(e) => e.stopPropagation()}
                  className="w-16 bg-[#09090F] border border-[#252535] text-[#F0EEFF] rounded-lg px-2 py-1 font-body text-xs focus:outline-none focus:border-[#FF4500]"
                  aria-label={`Quantity for product ${item.productId}`}
                />
              )}
            </label>
          );
        })}
      </div>
      <div>
        <label
          htmlFor="return-reason"
          className="block text-xs font-medium text-[#7A7A8C] mb-1.5 font-body uppercase tracking-wider"
        >
          Reason
        </label>
        <textarea
          data-test="return-reason"
          id="return-reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={3}
          minLength={10}
          required
          placeholder="Tell us why (at least 10 characters)"
          className="w-full bg-[#09090F] border border-[#252535] text-[#F0EEFF] rounded-lg px-4 py-2.5 font-body text-sm focus:outline-none focus:border-[#FF4500] transition-colors placeholder-[#3A3A4A] resize-none"
        />
      </div>
      {error && (
        <p data-test="return-error" className="text-xs text-[#FF4500] font-body">
          {error}
        </p>
      )}
      <button
        data-test="return-submit"
        type="submit"
        disabled={sending}
        className="w-full bg-[#FF4500] hover:bg-[#FF6B47] disabled:opacity-50 text-white font-display font-bold text-sm tracking-widest uppercase py-3 rounded-lg transition-colors"
      >
        {sending ? "Sending..." : "Request return"}
      </button>
    </form>
  );
};

export default ReturnRequestForm;
