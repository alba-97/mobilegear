## Problem

Only admins can change order status (`PATCH /api/orders/[id]/status`), and `updateOrderStatus` in `src/lib/orders.ts` writes `cancelled` without returning items to stock. A customer cannot cancel, and an admin cancellation silently loses inventory.

## Scope

- User endpoint `PATCH /api/orders/[id]/cancel` with an ownership check.
- Allow cancellation only for `pending`/`processing` (not `shipped`, `delivered`, `cancelled`, or while a return is in flight).
- Restock order items exactly once inside the same transaction as the status change.
- Log an order event, send a notification, and keep the original totals for history.
- Route admin cancellation through the same restock logic; whitelist allowed status transitions.
- Order detail UI: "Cancel order" with a confirmation step, hidden when ineligible; show the reason if rejected.

## Out of scope

- Refunds / payment reversal (mock provider).
- Partial cancellation.

## Acceptance criteria

- [ ] The owner can cancel a pending/processing order and stock is restored.
- [ ] A second cancel is a no-op and does not double-restock.
- [ ] Shipped/delivered orders cannot be cancelled by the user.
- [ ] A non-owner gets 404 (not 403) and no data leaks.
- [ ] Admin cancellation restocks too.
- [ ] An order event and a notification are created.
- [ ] Tests cover stock math, idempotency and status rules.

## Test plan

- Unit: eligible/ineligible status, ownership, double cancel, admin cancel, notification.
- Manual: cancel an order and verify inventory numbers, timeline and bell.

## Size / area

S–M · orders / inventory
