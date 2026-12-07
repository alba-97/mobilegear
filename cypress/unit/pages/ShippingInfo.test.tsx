import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import ShippingReturnsPage from "@/app/shipping-returns/page";
import { FREE_SHIPPING_THRESHOLD, SHIPPING_METHODS, freeShippingLabel } from "@/lib/shipping";
import { RETURN_WINDOW_DAYS, SUPPORT_EMAIL, WARRANTY_MONTHS } from "@/lib/site";

describe("Shipping & returns page", () => {
  it("renders shipping methods and policy values from config", () => {
    render(<ShippingReturnsPage />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Shipping & returns");
    for (const method of SHIPPING_METHODS) {
      expect(screen.getByText(method.label)).toBeInTheDocument();
    }
    expect(
      screen.getByText(new RegExp(freeShippingLabel(FREE_SHIPPING_THRESHOLD))),
    ).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`${RETURN_WINDOW_DAYS} days`))).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`${WARRANTY_MONTHS}-month`))).toBeInTheDocument();
    expect(screen.getAllByText(SUPPORT_EMAIL).length).toBeGreaterThan(0);
  });

  it("exposes the documented anchors", () => {
    const { container } = render(<ShippingReturnsPage />);

    for (const id of ["shipping", "returns", "warranty", "contact"]) {
      expect(container.querySelector(`#${id}`)).not.toBeNull();
    }
  });
});
