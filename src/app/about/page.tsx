import type { Metadata } from "next";
import Link from "next/link";
import { SITE_NAME, SITE_TAGLINE, SUPPORT_EMAIL } from "@/lib/site";

export const metadata: Metadata = {
  title: `About ${SITE_NAME}`,
  description: `Who ${SITE_NAME} is and how we choose the gear we sell.`,
};

const linkClass =
  "text-[#FF4500] underline underline-offset-2 hover:text-[#FF6B47] transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4500] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090F]";

export default function AboutPage() {
  return (
    <main className="container mx-auto max-w-3xl px-6 py-16">
      <h1 className="font-display text-4xl font-bold text-[#F0EEFF]">About {SITE_NAME}</h1>
      <p className="mt-4 font-body text-lg text-[#9B9BAD]">{SITE_TAGLINE}</p>
      <div className="mt-8 space-y-4 font-body text-base text-[#9B9BAD]">
        <p>
          {SITE_NAME} is a small storefront for people who care about the details. We stock a
          focused range of smartphones, tablets and accessories, and we test the things we sell so
          you do not have to guess.
        </p>
        <p>
          Our support team is made of people, not scripts. If something is unclear before you buy or
          after it arrives, email us and we will help you sort it out.
        </p>
      </div>
      <div className="mt-8 flex flex-col gap-3 font-body text-sm sm:flex-row sm:gap-6">
        <Link href="/products" className={`${linkClass} font-semibold`}>
          Browse products
        </Link>
        <a href={`mailto:${SUPPORT_EMAIL}`} className={linkClass}>
          {SUPPORT_EMAIL}
        </a>
      </div>
    </main>
  );
}
