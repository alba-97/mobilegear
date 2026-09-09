# MobileGear - unified Next.js store

Single-project migration of the legacy `api/` (Express + Sequelize) and `ui/` (Vite React) into one Next.js 14 app with SQLite, mock payments and deterministic seed.

Legacy folders `../api` and `../ui` are kept as reference. Everything that runs lives in this folder.

## Stack

Next.js App Router + TypeScript + SQLite (node:sqlite, embedded file DB) + JWT cookie sessions (`jose`) + `zod` validation. No external API keys. Payments go through a single `PaymentProvider` interface (`src/lib/payments.ts`); default is `mock`, Stripe is disabled offline.

## Pages

Home, catalog with search/filter/sort/pagination, product detail with reviews + related, cart with free-shipping progress, 3-step checkout (address → mock payment → review), checkout success, order history, login, register, profile/settings, admin dashboard, admin products CRUD with modal, admin orders with status management.

## Shared logic

`src/lib/format.ts` (price, date, stock labels), `src/lib/money.ts` (cart totals, tax, shipping, discounts), `src/lib/filters.ts` (query parsing, filtering, sorting, pagination) used across catalog, cart, checkout, admin.

## Quickstart (local)

```bash
npm ci
npm run seed
npm run dev
```

Open `http://localhost:3000`.

Demo logins (seeded):

```text
admin@mobilegear.local / Admin123!
maria@mobilegear.local / User123!
```

## Docker (offline runtime)

```bash
docker compose up --build
```

App runs at `http://localhost:3000`. The container seeds `/app/data/mobilegear.db` on boot, persists it in the `mobilegear_data` volume, and needs no network or keys at runtime. `PAYMENTS_PROVIDER` stays `mock`.

## Scripts

| Script | Description |
|---|---|
| `npm run dev` | Dev server on :3000 |
| `npm run build` / `npm run start` | Production build + serve |
| `npm run seed` | Deterministic reseed of `./data/mobilegear.db` |
| `npm run typecheck` | `tsc --noEmit` |

## Determinism

Seed uses fixed users, products, orders and reviews (no `Math.random`, no clock-dependent output except order creation timestamps). Same seed → same catalog, same dashboard numbers.