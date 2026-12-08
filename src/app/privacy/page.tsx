import type { Metadata } from "next";
import { SITE_NAME, SUPPORT_EMAIL } from "@/lib/site";

export const metadata: Metadata = {
  title: `Privacy Policy — ${SITE_NAME}`,
  description: `How ${SITE_NAME} handles the information you share with us.`,
};

export default function PrivacyPage() {
  return (
    <main className="container mx-auto max-w-3xl px-6 py-16">
      <h1 className="font-display text-4xl font-bold text-[#F0EEFF]">Privacy Policy</h1>
      <p className="mt-2 font-body text-sm text-[#9B9BAD]">
        This is storefront demo copy and needs legal review before production.
      </p>
      <div className="mt-8 space-y-6 font-body text-base text-[#9B9BAD]">
        <section>
          <h2 className="font-display text-xl font-bold text-[#F0EEFF]">What we collect</h2>
          <p className="mt-2">
            We collect the details you give us to create an account and fulfil an order: your name,
            email address, shipping address, order history and support messages.
          </p>
        </section>
        <section>
          <h2 className="font-display text-xl font-bold text-[#F0EEFF]">How we use it</h2>
          <p className="mt-2">
            Your information is used to process orders, provide support, prevent fraud and send the
            service notifications you ask for. We do not sell personal data.
          </p>
        </section>
        <section>
          <h2 className="font-display text-xl font-bold text-[#F0EEFF]">Your choices</h2>
          <p className="mt-2">
            You can review or update your profile at any time, and you can contact us to ask about
            the data we hold about you.
          </p>
        </section>
        <section>
          <h2 className="font-display text-xl font-bold text-[#F0EEFF]">Contact</h2>
          <p className="mt-2">
            Questions about privacy can be sent to{" "}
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
