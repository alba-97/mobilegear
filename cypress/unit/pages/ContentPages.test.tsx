import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import authReducer from "@/store/slices/authSlice";
import AboutPage from "@/app/about/page";
import PrivacyPage from "@/app/privacy/page";
import TermsPage from "@/app/terms/page";
import ShippingReturnsPage from "@/app/shipping-returns/page";
import ContactPage, { metadata as contactMetadata } from "@/app/contact/page";
import Login from "@/views/Login";
import Register from "@/views/Register";
import { SUPPORT_EMAIL } from "@/lib/site";

const authStore = configureStore({ reducer: { auth: authReducer } });

describe("inline links are distinguishable without colour", () => {
  it("underlines the privacy contact link", () => {
    render(<PrivacyPage />);
    expect(screen.getByRole("link", { name: SUPPORT_EMAIL }).className).toContain("underline");
  });

  it("underlines the terms contact link", () => {
    render(<TermsPage />);
    expect(screen.getByRole("link", { name: SUPPORT_EMAIL }).className).toContain("underline");
  });

  it("underlines the shipping & returns contact link", () => {
    render(<ShippingReturnsPage />);
    expect(screen.getByRole("link", { name: SUPPORT_EMAIL }).className).toContain("underline");
  });

  it("underlines the about page links", () => {
    render(<AboutPage />);
    expect(screen.getByRole("link", { name: "Browse products" }).className).toContain("underline");
    expect(screen.getByRole("link", { name: SUPPORT_EMAIL }).className).toContain("underline");
  });

  it("underlines the login and register cross-links", () => {
    render(
      <Provider store={authStore}>
        <Login />
      </Provider>,
    );
    expect(screen.getByRole("link", { name: "Register here" }).className).toContain("underline");
  });

  it("underlines the register page sign-in link", () => {
    render(
      <Provider store={authStore}>
        <Register />
      </Provider>,
    );
    expect(screen.getByRole("link", { name: "Sign in here" }).className).toContain("underline");
  });
});

describe("Contact page", () => {
  it("has a title, a single h1 and the support channels", () => {
    render(<ContactPage />);

    expect(contactMetadata.title).toBe("Contact Mobile Gear");
    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent("Contact us");
    expect(screen.getByRole("link", { name: SUPPORT_EMAIL })).toHaveAttribute(
      "href",
      `mailto:${SUPPORT_EMAIL}`,
    );
    expect(screen.getByRole("link", { name: "returns policy" })).toHaveAttribute(
      "href",
      "/shipping-returns#returns",
    );
  });
});
