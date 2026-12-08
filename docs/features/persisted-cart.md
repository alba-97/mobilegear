## Problem

The cart lives only in the Redux store (`src/store/slices/cartSlice.ts`), so any reload wipes it. Quantities are also not bounded by `product.stock`: the product page caps the initial picker, but `addToCart` / `updateQuantity` accept anything, so an over-stock cart is only rejected at checkout.

## Scope

- Persist the cart slice to `localStorage` under a versioned key (e.g. `mobilegear.cart.v1`).
- Rehydrate after mount in an SSR-safe way (no hydration mismatch).
- Validate persisted data: ignore corrupt payloads, drop products that no longer exist or are out of stock, clamp quantities to current stock.
- Cap add/update at `product.stock`; disable `+` at the cap and show an inline message.
- Clear the persisted cart on a successful order.
- Unit tests for rehydration, corrupt/legacy payloads and stock capping.

## Out of scope

- Server-side carts or cross-device sync.
- Stock reservation while items sit in a cart.

## Acceptance criteria

- [ ] Reloading `/cart` keeps items, quantities and totals.
- [ ] A corrupt or legacy `localStorage` payload is ignored without crashing or hydration warnings.
- [ ] Removed/out-of-stock products are dropped with a visible notice on rehydrate.
- [ ] A cart line can never exceed the product's current stock via add or `+`.
- [ ] `+` is disabled at max stock and explains why.
- [ ] A successful order clears both the Redux cart and the persisted cart.
- [ ] `npm run test:unit` passes (existing 384 tests plus new ones).

## Test plan

- Unit: rehydrate happy path, corrupt JSON, unknown product id, stock clamp, clear on order.
- Manual: add 2, reload, add to the stock limit, reload, complete an order, reload.

## Size / area

S · cart / state
