"use client";

import React, { useState } from "react";
import { useDispatch } from "react-redux";
import { AppDispatch } from "../store";
import { requestReturn } from "../store/slices/returnsSlice";
import { Order } from "../store/slices/orderSlice";
import { displayVariantLabel } from "../utils/variantLabel";

interface ReturnLine {
  key: string;
  productId: number;
  variantId?: number;
  name: string;
  variantLabel: string;
  quantity: number;
}

function returnLineKey(item: { productId: number; variantId?: number | null }): string {
  return `${item.productId}:${item.variantId ?? 0}`;
}

const ReturnRequestForm: React.FC<{ order: Order; onDone: () => void }> = ({ order, onDone }) => {
  const dispatch = useDispatch<AppDispatch>();
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const lines: ReturnLine[] = order.items.map((item) => ({
    key: returnLineKey(item),
    productId: item.productId,
    variantId: item.variantId ?? undefined,
    name: item.product?.name || `Product #${item.productId}`,
    variantLabel: displayVariantLabel(item.variantLabel, item.product?.variants?.length),
    quantity: item.quantity,
  }));

  const toggle = (line: ReturnLine) => {
    setSelected((prev) => {
      if (prev[line.key]) {
        const next = { ...prev };
        delete next[line.key];
        return next;
      }
      return { ...prev, [line.key]: Math.min(1, line.quantity) };
    });
  };

  const setQty = (line: ReturnLine, qty: number) => {
    setSelected((prev) => ({ ...prev, [line.key]: Math.max(1, Math.min(line.quantity, qty)) }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const items = Object.entries(selected).map(([key, quantity]) => {
      const line = lines.find((entry) => entry.key === key);
      return line?.variantId !== undefined
        ? { productId: line.productId, variantId: line.variantId, quantity }
        : { productId: line?.productId ?? Number(key.split(":")[0]), quantity };
    });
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
        {lines.map((line) => {
          const checked = selected[line.key] !== undefined;
          return (
            <label
              key={line.key}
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
                  onChange={() => toggle(line)}
                  className="accent-[#FF4500]"
                />
                <span className="text-[#F0EEFF] font-body text-sm">
                  {line.name}
                  {line.variantLabel ? (
                    <span data-test="return-item-variant" className="text-[#7A7A8C]">
                      {" "}
                      — {line.variantLabel}
                    </span>
                  ) : null}{" "}
                  <span className="text-[#7A7A8C]">× {line.quantity}</span>
                </span>
              </span>
              {checked && (
                <input
                  type="number"
                  data-test="return-item-qty"
                  min="1"
                  max={line.quantity}
                  value={selected[line.key]}
                  onChange={(e) => setQty(line, Number(e.target.value))}
                  onClick={(e) => e.stopPropagation()}
                  className="w-16 bg-[#09090F] border border-[#252535] text-[#F0EEFF] rounded-lg px-2 py-1 font-body text-xs focus:outline-none focus:border-[#FF4500]"
                  aria-label={`Quantity for ${line.name}${line.variantLabel ? ` — ${line.variantLabel}` : ""}`}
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
