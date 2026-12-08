export const SITE_NAME = "Mobile Gear";
export const SUPPORT_EMAIL = "support@mobilegear.store";
export const SITE_TAGLINE = "Premium mobile tech, curated for the way you live.";
export const PAYMENT_METHODS = ["Visa", "Mastercard", "Amex", "PayPal"] as const;
export const RETURN_WINDOW_DAYS = 30;
export const WARRANTY_MONTHS = 12;

export function returnWindowLabel(): string {
  return `${RETURN_WINDOW_DAYS}-day returns`;
}

export function warrantyLabel(): string {
  return `${WARRANTY_MONTHS}-month warranty`;
}

export interface FooterLink {
  label: string;
  href: string;
  testId?: string;
}

export interface FooterSection {
  heading: string;
  links: FooterLink[];
}

export const FOOTER_SECTIONS: FooterSection[] = [
  {
    heading: "Shop",
    links: [
      { label: "All products", href: "/products" },
      { label: "Smartphones", href: "/products?category=smartphone" },
      { label: "Tablets", href: "/products?category=tablets" },
      { label: "Accessories", href: "/products?category=accessories" },
      { label: "Compare", href: "/compare" },
    ],
  },
  {
    heading: "Help",
    links: [
      { label: "Track an order", href: "/orders" },
      { label: "My returns", href: "/returns" },
      { label: "Wishlist", href: "/wishlist" },
      { label: "Shipping & returns", href: "/shipping-returns" },
      { label: "Contact Us", href: `mailto:${SUPPORT_EMAIL}`, testId: "footer-contact" },
    ],
  },
  {
    heading: "Company",
    links: [
      { label: "About MobileGear", href: "/about" },
      { label: "Contact", href: `mailto:${SUPPORT_EMAIL}` },
    ],
  },
  {
    heading: "Legal",
    links: [
      { label: "Privacy Policy", href: "/privacy", testId: "footer-privacy" },
      { label: "Terms of Service", href: "/terms", testId: "footer-terms" },
      { label: "Returns Policy", href: "/shipping-returns#returns" },
    ],
  },
];
