import { render, screen, within } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import TrustStrip from "@/components/TrustStrip";
import { freeShippingLabel } from "@/lib/shipping";
import { returnWindowLabel, warrantyLabel } from "@/lib/site";

describe("TrustStrip", () => {
  it("renders four benefit links", () => {
    render(<TrustStrip />);

    const strip = screen.getByTestId("trust-strip");
    expect(within(strip).getAllByRole("link")).toHaveLength(4);
  });

  it("displays the real free-shipping, returns and warranty labels", () => {
    render(<TrustStrip />);

    expect(screen.getByText(freeShippingLabel())).toBeInTheDocument();
    expect(screen.getByText("On every order")).toBeInTheDocument();
    expect(screen.getByText(returnWindowLabel())).toBeInTheDocument();
    expect(screen.getByText("On delivered orders")).toBeInTheDocument();
    expect(screen.getByText(warrantyLabel())).toBeInTheDocument();
    expect(screen.getByText("Covered against defects")).toBeInTheDocument();
  });

  it("links each benefit to the relevant policy or support channel", () => {
    render(<TrustStrip />);

    expect(screen.getByRole("link", { name: /Free standard shipping/ })).toHaveAttribute(
      "href",
      "/shipping-returns#shipping",
    );
    expect(screen.getByRole("link", { name: /30-day returns/ })).toHaveAttribute(
      "href",
      "/shipping-returns#returns",
    );
    expect(screen.getByRole("link", { name: /12-month warranty/ })).toHaveAttribute(
      "href",
      "/shipping-returns#warranty",
    );
    expect(screen.getByRole("link", { name: /Human support/ })).toHaveAttribute(
      "href",
      "mailto:support@mobilegear.store",
    );
  });

  it("shows support copy and gives each item a visible focus ring", () => {
    render(<TrustStrip />);

    expect(screen.getByText("We reply by email")).toBeInTheDocument();
    for (const link of within(screen.getByTestId("trust-strip")).getAllByRole("link")) {
      expect(link.className).toContain("focus-visible:ring-2");
    }
  });
});
