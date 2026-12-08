import type { Metadata } from "next";
import { FREE_SHIPPING_THRESHOLD, SHIPPING_METHODS, freeShippingLabel } from "@/lib/shipping";
import { RETURN_WINDOW_DAYS, SITE_NAME, SUPPORT_EMAIL, WARRANTY_MONTHS } from "@/lib/site";

export const metadata: Metadata = {
  title: `Shipping & returns — ${SITE_NAME}`,
  description: `Shipping methods, returns and warranty information for ${SITE_NAME}.`,
};

const cardClass = "rounded-2xl border border-[#252535] bg-[#13131C] p-5 sm:p-6";

export default function ShippingReturnsPage() {
  return (
    <main className="container mx-auto max-w-3xl px-6 py-16">
      <h1 className="font-display text-4xl font-bold text-[#F0EEFF]">Shipping &amp; returns</h1>
      <p className="mt-3 font-body text-base text-[#9B9BAD]">
        Everything you need to know about getting your order, sending something back, and keeping
        your gear covered.
      </p>

      <div className="mt-10 space-y-8">
        <section id="shipping" className={cardClass}>
          <h2 className="font-display text-2xl font-bold text-[#F0EEFF]">Shipping</h2>
          <p className="mt-2 font-body text-base text-[#9B9BAD]">
            {freeShippingLabel(FREE_SHIPPING_THRESHOLD)}. Choose the method that suits you at
            checkout.
          </p>
          <ul className="mt-4 space-y-3">
            {SHIPPING_METHODS.map((method) => (
              <li
                key={method.id}
                className="flex flex-col gap-1 border-t border-[#252535] pt-3 first:border-t-0 first:pt-0 sm:flex-row sm:items-baseline sm:justify-between"
              >
                <span>
                  <span className="font-display text-base font-bold text-[#F0EEFF]">
                    {method.label}
                  </span>
                  <span className="ml-2 font-body text-sm text-[#9B9BAD]">
                    {method.description} · {method.eta}
                  </span>
                </span>
                <span className="font-body text-sm font-semibold text-[#FF4500]">
                  {method.cost === 0 ? "Free" : `$${method.cost.toFixed(2)}`}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section id="returns" className={cardClass}>
          <h2 className="font-display text-2xl font-bold text-[#F0EEFF]">Returns</h2>
          <p className="mt-2 font-body text-base text-[#9B9BAD]">
            Delivered or completed orders can be returned within {RETURN_WINDOW_DAYS} days of
            delivery. Start a return from the order in your account, tell us what went wrong, and we
            will send you the next steps.
          </p>
        </section>

        <section id="warranty" className={cardClass}>
          <h2 className="font-display text-2xl font-bold text-[#F0EEFF]">Warranty</h2>
          <p className="mt-2 font-body text-base text-[#9B9BAD]">
            Every device we sell carries a {WARRANTY_MONTHS}-month warranty against manufacturing
            defects. Contact support with your order number and we will help you get it sorted.
          </p>
        </section>

        <section id="contact" className={cardClass}>
          <h2 className="font-display text-2xl font-bold text-[#F0EEFF]">Contact</h2>
          <p className="mt-2 font-body text-base text-[#9B9BAD]">
            Still stuck? Email{" "}
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="text-[#FF4500] underline underline-offset-2 hover:text-[#FF6B47] transition-colors"
            >
              {SUPPORT_EMAIL}
            </a>{" "}
            and a human will reply.
          </p>
        </section>
      </div>
    </main>
  );
}
