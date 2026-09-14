# MobileGear

E-commerce platform for mobile accessories - Next.js 16 + React 19, Redux Toolkit, SQLite, one container, no external services.

## Stack

- **Framework**: Next.js 16 (App Router) + React 19 + TypeScript
- **State**: Redux Toolkit + axios services
- **Styling**: Tailwind CSS 3, Syne / Figtree / Big Shoulders Display (vendored locally)
- **Database**: SQLite file via `node:sqlite`, JWT cookie sessions
- **Payments**: mock provider behind a single interface (`src/lib/payments.ts`)
- **Tests**: Vitest + Testing Library, Cypress e2e

## Quickstart

```bash
npm install
npm run seed
npm run dev
```

Open `http://localhost:3000`.

Demo logins (seeded):

```text
admin@test.com / admin123
user@test.com / user123
```

## Docker (offline runtime)

```bash
docker compose up --build
```

Single service at `http://localhost:3000`. The container seeds `/app/data/mobilegear.db` on boot and persists it in the `mobilegear_data` volume. No network, no API keys at runtime (`PAYMENTS_PROVIDER` stays `mock`).

## Scripts

| Script                            | Description                                               |
| --------------------------------- | --------------------------------------------------------- |
| `npm run dev`                     | Dev server on :3000                                       |
| `npm run build` / `npm run start` | Production build + serve                                  |
| `npm run seed`                    | Deterministic reseed of `./data/mobilegear.db`            |
| `npm run typecheck` | `tsc --noEmit` (app + tests) |
| `npm run lint` | ESLint (flat config) |
| `npm run format` / `format:check` | Prettier write / check |
| `npm run test:unit` | Vitest unit suite (`cypress/unit`, 384 tests) |
| `npm run test:e2e:run` | Cypress e2e (26 specs, needs the app on :3000) |
| `node scripts/fetch-images.cjs`   | One-off download of product images into `public/products` |

## Tests

Unit (Vitest + Testing Library, `cypress/unit`): Redux slices, services (axios mocked), components and pages with `next/link` + `next/navigation` mocked in `cypress/support/next-mocks.tsx`.

E2E (Cypress, `cypress/e2e`): fully mock-driven via `cy.intercept` + fixtures. Run against a production build:

```bash
npm run seed
npm run build
cp -r .next/static/. .next/standalone/.next/static/
PORT=3000 node .next/standalone/server.js &
npm run test:e2e:run
```

Note: `npm run start` does not work with `output: "standalone"` - serve the standalone bundle as above (the Dockerfile already copies `.next/static` the same way).

## Features

- **Reviews**: ratings 1–5 with summary, breakdown bars, list, create/delete (one per user per product), on every product page. Admin moderation at `/admin/reviews`.
- **Wishlist**: heart toggle on cards and detail, `/wishlist` page with move-to-cart, navbar badge.
- **Coupons**: percent/fixed/free-shipping codes with validity windows, min totals and usage caps; validated at checkout with server-side total verification (free-shipping waives the shipping cost); `/admin/coupons` CRUD + new-coupon broadcast notifications. Seed: `WELCOME10`, `GEAR20`, `FREESHIP`.
- **Search**: navbar autocomplete with suggestions (`/api/products/suggest`), recent-search history, and a min-rating facet on the catalog.
- **Order tracking**: event timeline with notes plus auto-generated tracking refs on shipment, shown in order history, order detail and the admin order page.
- **Shipping methods**: standard / express / pickup with costs, free-shipping coupons waive the fee, all verified server-side, shown on orders.
- **Notifications**: bell with unread badge and dropdown, `/notifications` page with filters, auto-created on order events and low stock.
- **Profile**: `/profile` with saved addresses, password change, and buy-again from order history.
- **Compare**: up to 3 products side by side at `/compare`.
- **Inventory**: `/admin/inventory` with low-stock thresholds, restock actions and valuation stats.
- **Reports**: `/admin/reports` with revenue/category/status charts, top products and CSV export.
- **Users & order detail**: `/admin/users` with search and role management; `/orders/[id]` and `/admin/orders/[id]` detail pages.
- **Returns (RMA)**: request returns from order detail with per-item quantities, `/returns` tracking, `/admin/returns` approve/reject/refund queue with automatic restock and notifications.
- **Recently viewed**: localStorage-backed tray with a home section.

Demo logins: `admin@test.com / admin123`, `user@test.com / user123`.

## Determinism

Seed uses fixed users, 36 products, and 5 fixed orders - no `Math.random`, no clock-dependent fixtures. Same seed → same catalog, same dashboard.
