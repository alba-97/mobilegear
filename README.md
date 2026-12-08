# MobileGear

E-commerce platform for mobile accessories - Next.js 16 + React 19, Redux Toolkit, MongoDB Atlas, deployable to Netlify.

## Stack

- **Framework**: Next.js 16 (App Router) + React 19 + TypeScript
- **State**: Redux Toolkit + axios services
- **Styling**: Tailwind CSS 3, Syne / Figtree / Big Shoulders Display (vendored locally)
- **Database**: MongoDB (driver `mongodb` 6, numeric ids, multi-document transactions), JWT cookie sessions
- **Payments**: mock provider behind a single interface (`src/lib/payments.ts`)
- **Tests**: Vitest + Testing Library (in-memory MongoDB replica set), Cypress e2e

## Quickstart

The app needs a MongoDB **replica set** (order, cancel and refund run in
transactions; a standalone `mongod` is not enough).

```bash
npm install
cp .env.example .env    # then set MONGODB_URI (see below)
npm run seed
npm run dev
```

`MONGODB_URI` points at Atlas (`mongodb+srv://…`) or a local single-node replica
set (`mongodb://127.0.0.1:27017/mobilegear?replicaSet=rs0`, e.g. via
`docker compose up mongo`). `MONGODB_DB` defaults to `mobilegear`. Unit tests
start their own ephemeral replica set with `mongodb-memory-server`; they never
touch Atlas or a local `mongod`.

Open `http://localhost:3000`.

Demo logins (seeded):

```text
admin@test.com / admin123
user@test.com / user123
```

## Docker (local demo)

```bash
docker compose up --build
docker compose run --rm web node scripts/seed.mjs
```

Two services: `mongo` (single-node replica set `rs0`, initialised by its
healthcheck) and `web` on `http://localhost:3000`. There is no database volume
inside the web container: all data lives in MongoDB. The web image does not seed
on boot; run the one-off command above once. `PAYMENTS_PROVIDER` stays `mock`.

## Scripts

| Script                            | Description                                               |
| --------------------------------- | --------------------------------------------------------- |
| `npm run dev`                     | Dev server on :3000                                       |
| `npm run build` / `npm run start` | Production build + serve                                  |
| `npm run seed`                    | Deterministic destructive reseed of the MongoDB database  |
| `npm run migrate:sqlite`          | One-off import from `data/mobilegear.db` (SQLite)         |
| `npm run typecheck` | `tsc --noEmit` (app + tests) |
| `npm run lint` | ESLint (flat config) |
| `npm run format` / `format:check` | Prettier write / check |
| `npm run test:unit` | Vitest unit suite (`cypress/unit`, 676+ tests) |
| `npm run test:e2e:run` | Cypress e2e (26 specs, needs the app on :3000) |
| `node scripts/fetch-images.cjs`   | One-off download of product images into `public/products` |

`npm run seed` requires `MONGODB_URI`. To carry existing SQLite data over:

```bash
node scripts/migrate-sqlite-to-mongo.mjs [data/mobilegear.db] [--wipe]
```

Ids are preserved (`id` becomes the numeric `_id`), missing columns get their
defaults, and re-running is idempotent (`--wipe` clears the target first).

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

## Deploy to Netlify + Atlas

1. **Atlas**: create a free M0 cluster (a replica set, so transactions work).
   Create a database user with `readWrite` on `mobilegear` only (no
   `dbAdmin`/`clusterAdmin`), and allow Netlify's egress in Network Access.
2. **Netlify**: base directory `apps/mobilegear`, build command `npm run build`
   (the Next.js plugin handles the rest). Route handlers stay on the Node
   runtime; there is no filesystem database.
3. **Environment** (Functions scope, never `NEXT_PUBLIC_`):
   - `MONGODB_URI` — Atlas SRV string, e.g.
     `mongodb+srv://user:pass@cluster.mongodb.net/?retryWrites=true&w=majority`
   - `MONGODB_DB` — `mobilegear`
   - `JWT_SECRET` — the real variable `src/lib/session.ts` reads.
4. **Seed once** from your machine against the Atlas URI:
   `MONGODB_URI=… npm run seed`.
5. `npm run build` succeeds without `MONGODB_URI`: the client is created lazily
   on the first query, not at import or prerender. Cold starts pay one connect;
   the pool is small (`maxPoolSize: 5`) to stay under M0's connection cap.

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