## Problem

The homepage has a strong hero + featured + categories + recently viewed, but the footer is one copyright line and there is no trust/benefit strip or visible promotions. Coupons exist in admin/checkout but shoppers never see them. It reads as a demo rather than a store.

## Scope

- Real footer: shop/help/company/legal link columns, contact email, payment marks, copyright; responsive and keyboard accessible.
- Home trust strip: real free-shipping threshold (from shipping config), 30-day returns (the feature exists), warranty/support.
- Deals section on home: active, in-window coupons (percent/fixed/freeship) with code, value, min total and expiry; copy-to-clipboard with confirmation; hide when none.
- Keep the existing visual language (dark surface, orange accents, Syne/Figtree).
- Only link to real routes; no dead `href="#"` except clearly marked placeholders.
- Tests: component tests for coupon rendering/copy and the no-coupons state.

## Out of scope

- CMS-managed content.
- Email newsletter backend (client-side validation + toast is enough for now).

## Acceptance criteria

- [ ] Footer appears on all pages with working links and is usable at 375px.
- [ ] Trust strip shows the real free-shipping threshold.
- [ ] Deals show only active, in-window coupons and hide when none.
- [ ] Copy code works and confirms.
- [ ] No dead links; focus states are visible.
- [ ] Existing tests pass; new tests cover the deals logic.

## Test plan

- Unit: coupon filtering (inactive, expired, future), copy action, empty state.
- Manual: 375px and 1440px, keyboard tab order, copy a code at checkout.

## Size / area

M · storefront / UI
