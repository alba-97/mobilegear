"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { couponService } from "../services/coupon.service";
import type { CouponKind, PublicCoupon } from "../interfaces/coupon";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4500] focus-visible:ring-offset-2 focus-visible:ring-offset-[#13131C]";

const KIND_BADGE: Record<CouponKind, string> = {
  percent: "Percent off",
  fixed: "Amount off",
  freeship: "Free shipping",
};

const expiryFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

function valueLabel(coupon: PublicCoupon): string {
  if (coupon.kind === "percent") return `${coupon.value}% off`;
  if (coupon.kind === "fixed") return `$${coupon.value.toFixed(2)} off`;
  return "Free shipping";
}

function minimumLabel(coupon: PublicCoupon): string {
  return coupon.minTotal === 0 ? "No minimum" : `Min. order $${coupon.minTotal.toFixed(2)}`;
}

function expiryLabel(endsAt: string): string {
  const date = new Date(endsAt);
  if (Number.isNaN(date.getTime())) return "";
  return `Ends ${expiryFormatter.format(date)}`;
}

const Deals: React.FC = () => {
  const [coupons, setCoupons] = useState<PublicCoupon[] | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState("");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const codeRefs = useRef<Record<string, HTMLSpanElement | null>>({});

  useEffect(() => {
    let cancelled = false;

    couponService
      .getPublic()
      .then((data) => {
        if (cancelled) return;
        setCoupons(Array.isArray(data?.coupons) ? data.coupons : []);
      })
      .catch(() => {
        if (cancelled) return;
        setCoupons([]);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const selectCode = useCallback((code: string) => {
    const element = codeRefs.current[code];
    if (!element || typeof window === "undefined") return;
    try {
      const selection = window.getSelection?.();
      if (!selection) return;
      const range = document.createRange();
      range.selectNodeContents(element);
      selection.removeAllRanges();
      selection.addRange(range);
    } catch {
      // Selecting the code is best-effort; the text stays visible and selectable.
    }
  }, []);

  const handleCopy = useCallback(
    async (code: string) => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }

      let copied = false;
      try {
        if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(code);
          copied = true;
        }
      } catch {
        copied = false;
      }

      if (copied) {
        setCopiedCode(code);
        setStatusMessage(`Copied ${code}`);
        timerRef.current = setTimeout(() => {
          setCopiedCode((current) => (current === code ? null : current));
          timerRef.current = null;
        }, 2000);
      } else {
        setCopiedCode(null);
        setStatusMessage("Copy failed. Select the code and copy it manually.");
        selectCode(code);
      }
    },
    [selectCode],
  );

  if (!coupons || coupons.length === 0) return null;

  return (
    <section data-test="deals-section" className="border-t border-[#252535] py-20">
      <div className="container mx-auto px-6">
        <h2 data-test="deals-heading" className="font-display text-3xl font-bold text-[#F0EEFF]">
          Deals
        </h2>
        <p className="mt-2 font-body text-sm text-[#9B9BAD]">
          Live offers. Copy a code and use it at checkout.
        </p>

        <div
          role="status"
          aria-live="polite"
          data-test="deals-status"
          className="mt-3 min-h-[1.25rem] font-body text-sm text-[#FF6B47]"
        >
          {statusMessage}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {coupons.map((coupon) => {
            const buttonLabel = copiedCode === coupon.code ? "Copied" : "Copy code";

            return (
              <article
                key={coupon.code}
                data-test="deal-card"
                className="flex flex-col rounded-2xl border border-[#252535] bg-[#13131C] p-5 sm:p-6"
              >
                <div className="flex items-start justify-between gap-3">
                  <span
                    data-test="deal-badge"
                    className="rounded-full border border-[#FF4500]/20 bg-[#FF4500]/10 px-3 py-1 font-body text-xs font-semibold uppercase tracking-wider text-[#FF4500]"
                  >
                    {KIND_BADGE[coupon.kind]}
                  </span>
                  <span
                    data-test="deal-value"
                    className="font-display text-xl font-bold text-[#FF4500]"
                  >
                    {valueLabel(coupon)}
                  </span>
                </div>

                <div className="mt-4">
                  <span
                    data-test="deal-code"
                    ref={(element) => {
                      codeRefs.current[coupon.code] = element;
                    }}
                    className="inline-block max-w-full select-all break-all rounded-lg border border-[#252535] bg-[#09090F] px-3 py-2 font-mono text-sm text-[#F0EEFF]"
                  >
                    {coupon.code.toUpperCase()}
                  </span>
                </div>

                <p data-test="deal-min" className="mt-3 font-body text-sm text-[#9B9BAD]">
                  {minimumLabel(coupon)}
                </p>
                <p className="mt-1 font-body text-sm text-[#9B9BAD]">
                  <time data-test="deal-expiry" dateTime={coupon.endsAt}>
                    {expiryLabel(coupon.endsAt)}
                  </time>
                </p>

                <button
                  type="button"
                  data-test="deal-copy"
                  onClick={() => void handleCopy(coupon.code)}
                  className={`mt-5 self-start rounded-lg bg-[#C2410C] px-4 py-2 font-display text-xs font-bold uppercase tracking-widest text-white transition-colors hover:bg-[#A9350A] ${focusRing}`}
                >
                  {buttonLabel}
                </button>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default Deals;
