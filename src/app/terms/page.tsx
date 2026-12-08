import type { Metadata } from "next";
import { SITE_NAME, SUPPORT_EMAIL } from "@/lib/site";

export const metadata: Metadata = {
  title: `Terms of Service — ${SITE_NAME}`,
  description: `The terms that apply when you shop with ${SITE_NAME}.`,
};

export default function TermsPage() {
  return (
    <main className="container mx-auto max-w-3xl px-6 py-16">
      <h1 className="font-display text-4xl font-bold text-[#F0EEFF]">Terms of Service</h1>
      <p className="mt-2 font-body text-sm text-[#9B9BAD]">
        This is storefront demo copy and needs legal review before production.
      </p>
      <div className="mt-8 space-y-6 font-body text-base text-[#9B9BAD]">
        <section>
          <h2 className="font-display text-xl font-bold text-[#F0EEFF]">Using the store</h2>
          <p className="mt-2">
            By shopping with {SITE_NAME} you agree to provide accurate account and delivery details
            and to use the store for lawful personal purchases.
          </p>
        </section>
        <section>
          <h2 className="font-display text-xl font-bold text-[#F0EEFF]">Orders and prices</h2>
          <p className="mt-2">
            Prices and availability are shown at checkout. We may cancel an order if an item is out
            of stock or if a pricing error is obvious, and we will refund any payment taken.
          </p>
        </section>
        <section>
          <h2 className="font-display text-xl font-bold text-[#F0EEFF]">Returns</h2>
          <p className="mt-2">
            Return eligibility and refunds are described on our shipping and returns page. Nothing
            in these terms limits your statutory rights.
          </p>
        </section>
        <section>
          <h2 className="font-display text-xl font-bold text-[#F0EEFF]">Contact</h2>
          <p className="mt-2">
            Questions about these terms can be sent to{" "}
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="text-[#FF4500] underline underline-offset-2 hover:text-[#FF6B47] transition-colors"
            >
              {SUPPORT_EMAIL}
            </a>
            .
          </p>
        </section>
      </div>
    </main>
  );
}
