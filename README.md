# MobileGear — unified Next.js migration

Faithful migration of the legacy `../api` (Express + Sequelize + Postgres) and `../ui` (Vite + React Router + Redux) into a single Next.js 14 project. Same design, same flows, same API shapes — one container, no external services.

Legacy folders `../api` and `../ui` are kept as reference. Everything that runs lives in this folder.

## Where each half went

| Original                                                                                       | Migrated to                                                                                                                                     |
| ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `ui/src/views` (ex `pages`), `components`, `store`, `services`, `hooks`, `interfaces`, `utils` | `src/views`, `src/components`, `src/store`, `src/services`, `src/hooks`, `src/interfaces`, `src/utils` — same code, only router imports adapted |
| `ui` react-router routes                                                                       | `src/app/*` thin route wrappers (same paths, same `PrivateRoute` roles)                                                                         |
| `ui` Tailwind theme, CSS, fonts                                                                | Same `tailwind.config.cjs`, same `globals.css`, fonts vendored in `public/fonts` (no Google CDN at runtime)                                     |
| `ui` product/category images                                                                   | `public/products` (downloaded once via `node scripts/fetch-images.cjs`), `public/categories` copied                                             |
| `api` Express controllers/services                                                             | `src/app/api/*` routes + `src/lib/shop` — identical request/response shapes and status codes                                                    |
| `api` Sequelize + Postgres + Redis                                                             | SQLite file via `node:sqlite` (`src/lib/db.ts`), same tables                                                                                    |
| `api` Stripe payment intents                                                                   | `src/lib/payments.ts` mock provider behind the same interface; API returns `{ clientSecret: "mock_pi_…" }`, checkout UI keeps its markup        |
| `api/scripts/seed.ts`                                                                          | `node scripts/seed.mjs` + vendored `scripts/products.json`                                                                                      |

## Deltas vs the original (all offline-driven)

- Services call `/api` (same origin) instead of `http://localhost:8000/api`.
- Stripe Elements replaced by a mock card form with the same layout and `data-test` hooks; success flow (`payment_intent` + `redirect_status=succeeded` → create order) unchanged.
- JWT via `jose` instead of `jsonwebtoken` (same HS256 payload, cookie name `token`, 2h expiry).
- `src/views` instead of `src/pages` (otherwise Next would treat them as Pages-Router routes).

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
| `npm run typecheck`               | `tsc --noEmit`                                            |
| `npm run lint`                    | ESLint (flat config, same rules as the original UI)       |
| `npm run format` / `format:check` | Prettier write / check                                    |
| `node scripts/fetch-images.cjs`   | One-off download of product images into `public/products` |

## Determinism

Seed uses fixed users, the original 36 products, and 5 fixed orders — no `Math.random`, no clock-dependent fixtures. Same seed → same catalog, same dashboard.
