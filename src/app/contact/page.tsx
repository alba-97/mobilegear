import type { Metadata } from "next";
import Link from "next/link";
import { SITE_NAME, SUPPORT_EMAIL } from "@/lib/site";

export const metadata: Metadata = {
  title: `Contact ${SITE_NAME}`,
  description: `How to reach the ${SITE_NAME} support team about an order, a return or a product.`,
};

const linkClass =
  "text-[#FF4500] underline underline-offset-2 hover:text-[#FF6B47] transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4500] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090F]";

export default function ContactPage() {
  return (
    <main className="container mx-auto max-w-3xl px-6 py-16">
      <h1 className="font-display text-4xl font-bold text-[#F0EEFF]">Contact us</h1>
      <p className="mt-4 font-body text-lg text-[#9B9BAD]">
        Questions before you buy, or something not right after it arrived? Talk to a person.
      </p>
      <div className="mt-8 space-y-4 font-body text-base text-[#9B9BAD]">
        <p>
          Email{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`} className={linkClass}>
            {SUPPORT_EMAIL}
          </a>{" "}
          and a member of the {SITE_NAME} support team will reply.
        </p>
        <p>
          We answer every message within one business day, Monday to Friday. Include your order
          number when your question is about an order so we can look it up straight away.
        </p>
        <p>
          Need to send something back? The{" "}
          <Link href="/shipping-returns#returns" className={linkClass}>
            returns policy
          </Link>{" "}
          explains what is eligible and how to start a return.
        </p>
      </div>
    </main>
  );
}
