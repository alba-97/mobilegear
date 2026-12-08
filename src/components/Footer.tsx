import React from "react";
import Link from "next/link";
import {
  FOOTER_SECTIONS,
  PAYMENT_METHODS,
  SITE_NAME,
  SITE_TAGLINE,
  SUPPORT_EMAIL,
} from "@/lib/site";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4500] focus-visible:ring-offset-2 focus-visible:ring-offset-[#13131C]";

const Footer: React.FC = () => {
  const year = new Date().getFullYear();

  return (
    <footer
      aria-label="Site footer"
      data-test="footer"
      className="bg-[#13131C] border-t border-[#252535] text-[#F0EEFF]"
    >
      <div className="container mx-auto px-6 py-12">
        <div className="flex flex-col gap-10 md:flex-row md:justify-between md:gap-12">
          <div className="max-w-xs">
            <Link
              href="/"
              data-test="footer-brand"
              className={`inline-block rounded-sm font-display font-bold text-2xl tracking-tight text-[#F0EEFF] hover:text-[#FF4500] transition-colors ${focusRing}`}
            >
              Mobile<span className="text-[#FF4500]">Gear</span>
            </Link>
            <p className="mt-3 font-body text-sm text-[#9B9BAD]">{SITE_TAGLINE}</p>
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className={`mt-4 inline-block rounded-sm font-body text-sm text-[#9B9BAD] hover:text-[#F0EEFF] transition-colors ${focusRing}`}
            >
              {SUPPORT_EMAIL}
            </a>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 md:flex-1 md:max-w-3xl">
            {FOOTER_SECTIONS.map((section) => (
              <nav key={section.heading} aria-label={section.heading}>
                <h2 className="mb-3 font-display text-sm font-bold uppercase tracking-widest text-[#F0EEFF]">
                  {section.heading}
                </h2>
                <ul className="space-y-2">
                  {section.links.map((link) => {
                    const linkClass = `inline-block rounded-sm font-body text-sm text-[#9B9BAD] hover:text-[#FF4500] transition-colors ${focusRing}`;

                    return (
                      <li key={`${section.heading}-${link.label}`}>
                        {link.href.startsWith("mailto:") ? (
                          <a href={link.href} data-test={link.testId} className={linkClass}>
                            {link.label}
                          </a>
                        ) : (
                          <Link href={link.href} data-test={link.testId} className={linkClass}>
                            {link.label}
                          </Link>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-4 border-t border-[#252535] pt-6 md:flex-row md:items-center md:justify-between">
          <ul aria-label="Accepted payment methods" className="flex flex-wrap items-center gap-2">
            {PAYMENT_METHODS.map((method) => (
              <li
                key={method}
                className="rounded-md border border-[#252535] bg-[#1E1E2C] px-3 py-1 font-body text-xs text-[#9B9BAD]"
              >
                {method}
              </li>
            ))}
          </ul>
          <p data-test="footer-copyright" className="font-body text-xs text-[#9B9BAD]">
            &copy; {year} {SITE_NAME}. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
