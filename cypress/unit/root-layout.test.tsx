import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import RootLayout from "@/app/layout";

describe("RootLayout", () => {
  it("renders navbar and children inside the app container", () => {
    render(
      <RootLayout>
        <div data-test="route-content">Route Content</div>
      </RootLayout>,
    );

    const appWrapper = screen.getByTestId("app-container");
    expect(appWrapper).toBeInTheDocument();
    expect(appWrapper).toHaveClass("min-h-screen");
    expect(screen.getByTestId("navbar")).toBeInTheDocument();
    expect(screen.getByTestId("route-content")).toBeInTheDocument();
    expect(screen.getByTestId("footer")).toBeInTheDocument();
    expect(screen.getByTestId("footer-copyright")).toBeInTheDocument();
  });

  it("does not hide horizontal overflow on the app container", () => {
    render(
      <RootLayout>
        <div data-test="route-content">Route Content</div>
      </RootLayout>,
    );

    const appWrapper = screen.getByTestId("app-container");
    expect(appWrapper).toHaveClass("min-h-screen");
    expect(appWrapper).not.toHaveClass("overflow-x-clip");
    expect(appWrapper.className).not.toMatch(/overflow-x-(clip|hidden|auto|scroll)/);
  });
});
