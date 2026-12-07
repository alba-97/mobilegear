import { render, screen, within } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import Footer from "@/components/Footer";

const expectedLinks: Array<[string, string]> = [
  ["MobileGear", "/"],
  ["All products", "/products"],
  ["Smartphones", "/products?category=smartphone"],
  ["Tablets", "/products?category=tablets"],
  ["Accessories", "/products?category=accessories"],
  ["Compare", "/compare"],
  ["Track an order", "/orders"],
  ["My returns", "/returns"],
  ["Wishlist", "/wishlist"],
  ["Shipping & returns", "/shipping-returns"],
  ["Contact Us", "mailto:support@mobilegear.store"],
  ["About MobileGear", "/about"],
  ["Contact", "mailto:support@mobilegear.store"],
  ["Privacy Policy", "/privacy"],
  ["Terms of Service", "/terms"],
  ["Returns Policy", "/shipping-returns#returns"],
];

describe("Footer", () => {
  it("renders a labelled site footer with one copy of each test-id hook", () => {
    render(<Footer />);

    expect(screen.getByLabelText("Site footer")).toBeInTheDocument();
    expect(screen.getAllByTestId("footer-copyright")).toHaveLength(1);
    expect(screen.getAllByTestId("footer-privacy")).toHaveLength(1);
    expect(screen.getAllByTestId("footer-terms")).toHaveLength(1);
    expect(screen.getAllByTestId("footer-contact")).toHaveLength(1);
  });

  it("renders exactly the expected link labels and hrefs", () => {
    render(<Footer />);

    for (const [label, href] of expectedLinks) {
      expect(screen.getByRole("link", { name: label })).toHaveAttribute("href", href);
    }

    const hrefs = screen
      .getAllByRole("link")
      .map((link) => link.getAttribute("href") ?? "")
      .filter((href) => !href.startsWith("mailto:"));
    expect(hrefs).toHaveLength(
      expectedLinks.filter(([, href]) => !href.startsWith("mailto:")).length,
    );
  });

  it("never uses a placeholder fragment or empty href", () => {
    render(<Footer />);

    for (const link of screen.getAllByRole("link")) {
      const href = link.getAttribute("href") ?? "";
      expect(href).not.toBe("");
      expect(href.startsWith("#")).toBe(false);
    }
  });

  it("links the contact hooks to the support mailbox", () => {
    render(<Footer />);

    expect(screen.getByTestId("footer-contact")).toHaveAttribute(
      "href",
      "mailto:support@mobilegear.store",
    );
    expect(screen.getByRole("link", { name: "Contact" })).toHaveAttribute(
      "href",
      "mailto:support@mobilegear.store",
    );
  });

  it("renders payment marks as an accessible list", () => {
    render(<Footer />);

    const payments = screen.getByRole("list", { name: "Accepted payment methods" });
    for (const method of ["Visa", "Mastercard", "Amex", "PayPal"]) {
      expect(within(payments).getByText(method)).toBeInTheDocument();
    }
  });

  it("renders the current-year copyright", () => {
    render(<Footer />);

    const year = new Date().getFullYear();
    expect(screen.getByTestId("footer-copyright")).toHaveTextContent(
      `© ${year} Mobile Gear. All rights reserved.`,
    );
  });

  it("gives links and the brand a visible focus ring", () => {
    render(<Footer />);

    expect(screen.getByTestId("footer-brand").className).toContain("focus-visible:ring-2");
    for (const link of screen.getAllByRole("link")) {
      expect(link.className).toContain("focus-visible:ring-2");
    }
  });

  it("points every internal link at a real page route", () => {
    render(<Footer />);

    const appDir = path.resolve(process.cwd(), "src/app");
    const internalHrefs = screen
      .getAllByRole("link")
      .map((link) => link.getAttribute("href") ?? "")
      .filter((href) => href && !href.startsWith("mailto:"));

    for (const href of internalHrefs) {
      const route = href.split("?")[0].split("#")[0];
      const pageFile =
        route === "/" ? path.join(appDir, "page.tsx") : path.join(appDir, route, "page.tsx");
      expect(fs.existsSync(pageFile), `${href} should resolve to ${pageFile}`).toBe(true);
    }
  });
});
