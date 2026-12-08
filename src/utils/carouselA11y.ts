/**
 * react-multi-carousel always renders its slides as `li[data-index]` and marks
 * off-screen slides with `aria-hidden="true"`. With `infinite` those slides are
 * clones/real cards that still contain focusable links, which is both an
 * `aria-hidden-focus` axe violation and a keyboard trap.
 *
 * Hiding the slides with `inert` removes them from the tab order and the
 * accessibility tree, then the `aria-hidden` attribute can be dropped so the
 * rule no longer applies. Visible slides keep their content interactive.
 */
export function syncHiddenCarouselSlides(root: ParentNode): void {
  const slides = root.querySelectorAll<HTMLElement>("li[data-index]");
  slides.forEach((slide) => {
    if (slide.getAttribute("aria-hidden") === "true") {
      slide.setAttribute("inert", "");
      slide.setAttribute("data-carousel-hidden", "true");
      slide.removeAttribute("aria-hidden");
      return;
    }
    // The library flips a slide back to aria-hidden="false" when it becomes
    // visible; undo the inert state we applied earlier. A missing aria-hidden
    // attribute means we already handled a hidden slide, so leave it inert.
    if (
      slide.getAttribute("aria-hidden") === "false" &&
      slide.getAttribute("data-carousel-hidden") === "true"
    ) {
      slide.removeAttribute("inert");
      slide.removeAttribute("data-carousel-hidden");
    }
  });
}
