## Problem

`/checkout` is wrapped in `PrivateRoute`, so a visitor must register before buying. Browsing, cart and wishlist already work without a session; checkout is the only forced-auth step, which is the biggest conversion drop in the funnel.

## Scope

- Allow checkout without a session, requiring an email address.
- Schema: make `orders.user_id` nullable and add `guest_email`; keep FK behaviour for real users.
- Issue a signed order access token for guest confirmation (`/checkout/success?...`) so order details are not public by id.
- Guest order lookup by token only; no email enumeration.
- Optional follow-up: claim guest orders on register/login with the same verified email.
- Admin order list/detail shows a "Guest" badge and the email.
- Keep the authenticated checkout behaviour unchanged.

## Out of scope

- A guest order-history page without a token.
- Email delivery / verification.

## Acceptance criteria

- [ ] A logged-out visitor can complete checkout with a valid email and address.
- [ ] The server still validates items, prices, stock, coupon and shipping cost.
- [ ] Confirmation is reachable only with the order token; guessing an order id returns 404/403.
- [ ] Invalid email or missing address is rejected with a clear message.
- [ ] Logged-in checkout is unchanged.
- [ ] Admin sees guest orders flagged with the email.
- [ ] Unit tests cover guest create, token access and rejection cases.

## Test plan

- Unit: guest order creation, token validation, invalid email, missing address, foreign order id.
- E2E: logged-out add-to-cart → checkout → confirmation; logged-in regression.

## Size / area

M · checkout / auth / db
