import { describe, expect, it } from "vitest";
import { syncHiddenCarouselSlides } from "@/utils/carouselA11y";

function mountCarousel(): HTMLElement {
  const root = document.createElement("div");
  root.innerHTML = `
    <ul>
      <li data-index="0" aria-hidden="true"><a href="/products/1">View Details</a></li>
      <li data-index="1" aria-hidden="false"><a href="/products/2">View Details</a></li>
    </ul>
  `;
  document.body.appendChild(root);
  return root;
}

describe("syncHiddenCarouselSlides", () => {
  it("makes aria-hidden slides inert and removes the aria-hidden attribute", () => {
    const root = mountCarousel();

    syncHiddenCarouselSlides(root);

    const [hidden, visible] = Array.from(root.querySelectorAll<HTMLElement>("li[data-index]"));
    expect(hidden).toHaveAttribute("inert");
    expect(hidden).not.toHaveAttribute("aria-hidden");
    expect(visible).not.toHaveAttribute("inert");
    expect(visible).toHaveAttribute("aria-hidden", "false");
  });

  it("is idempotent and restores a slide when the library shows it again", () => {
    const root = mountCarousel();
    syncHiddenCarouselSlides(root);
    syncHiddenCarouselSlides(root);

    const first = root.querySelector<HTMLElement>('li[data-index="0"]')!;
    expect(first).toHaveAttribute("inert");

    // react-multi-carousel flips the attribute when the slide becomes visible.
    first.setAttribute("aria-hidden", "false");
    syncHiddenCarouselSlides(root);

    expect(first).not.toHaveAttribute("inert");
    expect(first).not.toHaveAttribute("data-carousel-hidden");
    expect(first).toHaveAttribute("aria-hidden", "false");
  });

  it("ignores lists without the carousel data-index contract", () => {
    const root = document.createElement("div");
    root.innerHTML = `<ul><li aria-hidden="true"><a href="/">Home</a></li></ul>`;
    document.body.appendChild(root);

    syncHiddenCarouselSlides(root);

    const item = root.querySelector("li")!;
    expect(item).toHaveAttribute("aria-hidden", "true");
    expect(item).not.toHaveAttribute("inert");
  });
});
