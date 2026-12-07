import React from "react";
import Link from "next/link";
import {
  ArrowPathIcon,
  ChatBubbleLeftRightIcon,
  ShieldCheckIcon,
  TruckIcon,
} from "@heroicons/react/24/outline";
import { FREE_SHIPPING_THRESHOLD, freeShippingLabel } from "@/lib/shipping";
import { SUPPORT_EMAIL, returnWindowLabel, warrantyLabel } from "@/lib/site";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4500] focus-visible:ring-offset-2 focus-visible:ring-offset-[#13131C]";

const TrustStrip: React.FC = () => {
  const freeShippingSubline =
    FREE_SHIPPING_THRESHOLD > 0
      ? `On orders over $${FREE_SHIPPING_THRESHOLD.toFixed(2)}`
      : "On every order";

  const items = [
    {
      title: freeShippingLabel(),
      subtitle: freeShippingSubline,
      href: "/shipping-returns#shipping",
      Icon: TruckIcon,
    },
    {
      title: returnWindowLabel(),
      subtitle: "On delivered orders",
      href: "/shipping-returns#returns",
      Icon: ArrowPathIcon,
    },
    {
      title: warrantyLabel(),
      subtitle: "Covered against defects",
      href: "/shipping-returns#warranty",
      Icon: ShieldCheckIcon,
    },
    {
      title: "Human support",
      subtitle: "We reply by email",
      href: `mailto:${SUPPORT_EMAIL}`,
      Icon: ChatBubbleLeftRightIcon,
    },
  ];

  return (
    <section
      data-test="trust-strip"
      aria-label="Store benefits"
      className="border-y border-[#252535] bg-[#252535]"
    >
      <ul className="grid grid-cols-2 gap-px md:grid-cols-4">
        {items.map(({ title, subtitle, href, Icon }) => (
          <li key={title} className="bg-[#13131C]">
            <Link
              href={href}
              className={`flex h-full items-start gap-3 p-4 transition-colors hover:bg-[#1E1E2C] sm:p-6 ${focusRing}`}
            >
              <Icon aria-hidden="true" className="h-6 w-6 shrink-0 text-[#FF4500]" />
              <span className="min-w-0">
                <span className="block break-words font-display text-sm font-bold text-[#F0EEFF] sm:text-base">
                  {title}
                </span>
                <span className="mt-1 block break-words font-body text-xs text-[#9B9BAD] sm:text-sm">
                  {subtitle}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default TrustStrip;
