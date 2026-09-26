# Gautam Store

A production-ready MERN e-commerce storefront: a TypeScript Express + MongoDB API and a
React 18 + Vite + Tailwind frontend, with session authentication, an atomic stock system,
and a full test suite on both sides.

- **Frontend** — React 18, TypeScript, Vite, React Router, Tailwind CSS, Vitest + Testing Library
- **Backend** — Node 20+, Express 4, TypeScript, Mongoose 9, Zod, Pino, Vitest + Supertest
- **Auth** — short-lived access JWT plus a rotating, hashed refresh token in httpOnly cookies
- **Payments** — manual / pay-on-delivery. No gateway is integrated, and no card data is collected.

---

## Table of contents

- [Quick start](#quick-start)
- [Environment](#environment)
- [Available scripts](#available-scripts)
- [Architecture](#architecture)
- [Security](#security)
- [Testing](#testing)
- [Deployment](#deployment)
- [Credential rotation](#credential-rotation-required)

---

## Quick start

Requires **Node 22** (`.nvmrc`) and npm 10+.

```bash
npm install

# Terminal 1 - API on :5000
cp backend/.env.example backend/.env   # then fill in the values
npm run dev:api

# Terminal 2 - storefront on :5173
npm run dev:web
```

Or run both at once from the repository root:

```bash
npm run dev
```

Open <http://localhost:5173>. Vite proxies `/api` to `http://localhost:5000`, so the browser
stays on a single origin and the session cookies behave exactly as they will in production.

### Seed the catalogue

```bash
npm run seed
```

The seed is idempotent: re-running refreshes names, prices and images in place instead of
duplicating anything, and it deliberately preserves existing `stock` so a re-run cannot restock
inventory that has already been sold. It creates 8 categories and 30 products.

It also creates **one** account: the admin named by `ADMIN_EMAIL` / `ADMIN_PASSWORD` in
`backend/.env` (defaults `admin@gautamstore.com` and `ChangeMe_Admin_123!`, which
`NODE_ENV=production` refuses to accept). There is no seeded customer — register at
<http://localhost:5173/register> to create one, then sign in at `/login`.

If you would rather not remember the command, set `SEED_ON_START=true` in `backend/.env` and the
API seeds itself on boot before it starts listening. Keep it `false` in production and run
`npm run seed` once as a deploy step, so a failure shows up in a deploy log rather than a
crash-restart loop.

---

## Environment

Copy the example files and fill them in. Never commit a filled-in `.env`.

**`backend/.env`** — see `backend/.env.example`. The values that matter most:

| Variable | Notes |
| --- | --- |
| `MONGODB_URI` | Atlas or local `mongodb://127.0.0.1:27017/gautam-store` |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | At least 32 characters each, different from each other |
| `CORS_ORIGINS` | Comma-separated. **Required in production.** |
| `TRUST_PROXY` | `1` behind Render or any single reverse proxy |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Credentials for the single account `npm run seed` creates. Rejected in production if the password is left at the example value. |
| `SEED_ON_START` | `true` seeds the catalogue on boot. Local convenience; keep `false` in production. |

**`frontend/.env`** — see `frontend/.env.example`:

| Variable | Notes |
| --- | --- |
| `VITE_API_URL` | Leave empty when the API is same-origin. Set it only for a split deployment. |
| `VITE_DEV_API_PROXY` | Where Vite forwards `/api` in development. Defaults to `http://localhost:5000`. |

Generate secrets with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

The server validates its environment on boot and **exits** on a bad configuration rather than
starting in a half-broken state.

---

## Available scripts

Run from the repository root:

| Script | What it does |
| --- | --- |
| `npm run dev` | API and storefront together |
| `npm run build` | Builds the frontend, then compiles the backend |
| `npm start` | Runs the compiled API |
| `npm run seed` | Seeds categories, products and the admin account |
| `npm run lint` | ESLint across both workspaces, zero warnings allowed |
| `npm run typecheck` | `tsc` across both workspaces |
| `npm test` | Backend (Supertest + in-memory Mongo) and frontend (Vitest) suites |
| `npm run verify` | `lint` + `typecheck` + `test` + `build` — the same gate CI runs |
| `npm run format` | Prettier |
| `npm run icons` | Regenerates the PWA icons in `frontend/public` from `app-icon.svg` |

---

## Architecture

```
.
├── backend/
│   ├── src/
│   │   ├── config/        env parsing/validation, logger, pricing rules
│   │   ├── data/          the seed catalogue
│   │   ├── middleware/    auth, CSRF, rate limits, validation, errors
│   │   ├── models/        Mongoose schemas
│   │   ├── routes/        health, auth, categories, products, orders, admin
│   │   ├── scripts/       seed
│   │   ├── services/      auth and order business logic
│   │   ├── utils/         jwt, async handler, http errors
│   │   ├── app.ts         middleware pipeline
│   │   └── server.ts      database-first startup, graceful shutdown
│   └── tests/             health, auth, products, orders
└── frontend/
    └── src/
        ├── components/    layout, product, common feedback states, icons
        ├── context/       auth, cart, toasts
        ├── hooks/         useAsync, useDebounce, useSeo, useSubmit, useInstallPrompt
        ├── lib/           typed API client, endpoints, formatting, service worker registration
        ├── pages/         home, catalogue, product, cart, checkout,
        │                  account, admin
        └── types/         shared domain types
    ├── public/          manifest, PWA icons, favicons, local hero banner
    ├── pwa-assets.config.ts   regenerates the icons from public/app-icon.svg
```

### Pricing rules

`backend/src/config/pricing.ts` is the single source of truth: 8% tax on the discounted
subtotal, free shipping at or above a $100 discounted subtotal, otherwise $9.99 flat.
`frontend/src/lib/format.ts` mirrors those numbers so the cart quote matches the charge; a
unit test pins them together.

### Stock integrity

Placing an order reserves stock with conditional per-document updates, so two shoppers racing
for the last unit cannot both succeed. If any line fails, only the lines this order actually
reserved are restored, and cancelling an order releases them once — never twice.

### Frontend notes

- Catalogue filters, search, sort and pagination all live in the URL, so a filtered view can be
  shared, bookmarked and restored by the back button.
- Requests are cancelled with `AbortController` (`useAsync`), so a slow early response cannot
  overwrite a newer one while the shopper types in the search box.
- The cart lives in `localStorage`; corrupt stored data is discarded rather than crashing the app.
- Rarely visited routes (cart, checkout, account, admin) are code-split.
- Per-route `<title>` and Open Graph tags are maintained by `useSeo`.

### Installable app (PWA)

The storefront is installable: Chromium on Android and desktop offer it from the address bar or
the browser menu, and iOS offers **Share → Add to Home Screen**. Chromium also fires
`beforeinstallprompt`, which drives the in-app "Install app" bar; it appears only once the browser
is both satisfied the app is installable and satisfied the visitor has engaged, so seeing it late is
normal.

- `public/manifest.webmanifest` is hand-written and linked from `index.html`; the plugin is told not
  to generate or inject one.
- Icons are generated from `public/app-icon.svg` by `npm run icons`, and **the PNGs are committed**
  so a build never needs the generator or its native `sharp` dependency. Re-run that script after
  editing the source.
- The service worker precaches the app shell only — HTML, JS, CSS, icons and the local banner. There
  is deliberately **no runtime caching**: catalogue data, stock, cart and checkout always go to the
  network, so a price can never come from a cache. `/api` is denied for navigation as well.
- Updates are prompted, never forced (`registerType: 'prompt'`), because reloading a shopper
  mid-checkout would lose their order. A waiting update raises an "A new version is ready" bar.
- `viewport-fit=cover` plus `env(safe-area-inset-*)` on the header and footer keeps the notch and the
  iOS home indicator clear of the interface.
- Service workers are disabled in `vite dev` on purpose (hot reload and a caching worker do not mix).
  Test the real thing with `npm run build && npm run preview`.

---

## Security

- Refresh tokens are stored **hashed** with a per-token `jti`; reuse of a rotated token revokes
  the whole family.
- Cookies are `httpOnly`, `SameSite=Lax` (or `Strict` when served over HTTPS) and `Secure` in
  production.
- Mutations require a double-submit CSRF token.
- Helmet with an explicit Content Security Policy that admits only the product image CDN, CORS
  allow-listing (plus a structural same-origin allowance), HPP, rate limits (stricter on auth
  routes), Zod validation, `strictQuery`, and payload size limits.
- NoSQL operator injection is blocked at the validation boundary: every query parameter and body
  field goes through a strict Zod schema that coerces to a primitive, so a `{"$ne": null}` filter
  is a 422 and never reaches MongoDB. Mongoose's `sanitizeFilter` is deliberately off — in
  mongoose 9.10 it throws a `CastError` on any ordinary comparison operator, which would break
  price filtering and stock reservation; `backend/src/config/db.ts` records the full reasoning.
  `backend/tests/auth.test.ts` and `backend/tests/products.test.ts` assert the rejection.
- Passwords hashed with bcrypt; production refuses to boot with the example secrets or admin
  password.
- Errors are generic in production; the details go to the log, not to the shopper.

---

## Testing

```bash
npm test                 # everything
npm test --workspace backend
npm test --workspace frontend
npm run test:coverage --workspace backend
```

The backend suite runs against `mongodb-memory-server`, so no local MongoDB is needed. It covers
the health and security headers, the full auth lifecycle including refresh rotation and reuse
detection, product and admin CRUD, order placement with stock reservation, the oversell race,
stock rollback, CSRF and authorization.

The frontend suite covers the pricing helpers, the product card, the cart context (quantity
caps, removal, persistence, corrupt storage) and the catalogue's URL-driven filters.

---

## Deployment

### One origin, and why it is not optional

The API and the storefront are served from **a single host**. That is a requirement, not a
preference:

- The session cookie is `SameSite=Lax` and the CSRF cookie is `SameSite=Strict`. A storefront on a
  different host than the API is a *cross-site* request, so the browser will not attach those
  cookies to `/api` calls and every signed-in request comes back unauthenticated.
- One origin also means the service worker, the manifest and the API need no CORS preflight, and the
  whole app is installable as a PWA.

`backend/src/app.ts` therefore serves `frontend/dist` when a build is present, with a history
fallback for deep links. `VITE_API_URL` stays empty so the client calls `/api` relatively.
`STOREFRONT_DIR` overrides the auto-detected build location; the server probes `frontend/dist` and
`../frontend/dist`, which covers running from the repository root, from `backend/`, and from the
combined Docker image.

### Render (blueprint)

`render.yaml` declares a single Node web service, health-checked at `/health`, that builds and serves
both halves.

1. Push the repository and create a Blueprint from `render.yaml`.
2. Fill in every `sync: false` variable: `MONGODB_URI`, both JWT secrets, and the three `ADMIN_*`
   values. `CORS_ORIGINS` may be left as this service's own origin — requests to this host are
   allowed structurally — and only needs listing if you grant an *extra* origin such as a staging
   copy.
3. Deploy, then run `npm run seed` once against the production database.

After deploying, confirm the service worker is being served as JavaScript rather than as the app
shell. This one command catches the failure mode that would silently break every future update:

```bash
curl -I https://<your-service>/sw.js   # expect 200 and content-type: application/javascript
```

### Docker

```bash
# The whole app on one origin: API + storefront in a single image
docker build -f backend/Dockerfile -t gautam-store .
docker run -p 5000:10000 --env-file backend/.env gautam-store
```

`frontend/Dockerfile` builds a standalone nginx image for the static files. It is only appropriate
if you deliberately host the storefront on its own origin, and it comes with the cookie problem
above — see the Security section.

### Before any public deploy

- Serve over HTTPS so `Secure` cookies, CSRF defaults and PWA installability are all correct. A
  service worker will not register on a plain-HTTP origin other than `localhost`.
- `TRUST_PROXY` must match the real number of proxy hops, or rate limiting will key on the wrong
  address.
- If you split the storefront onto its own host anyway, `SameSite=None; Secure` is required on the
  session and CSRF cookies, `CORS_ORIGINS` must list that host exactly, and the storefront is no
  longer same-origin with the API.

---

## Credential rotation (required)

A MongoDB Atlas connection string with a real username and password was committed to this
repository's history before the codebase was rewritten, in `backend/.env` and `backend/index.js`.
Those files no longer exist, but **git history still contains the credentials**, so they must be
treated as compromised:

1. Rotate the database user password in Atlas (or create a new user and delete the old one).
2. Invalidate any other secret that was ever stored in the repository.
3. Only then, if you are confident the history is no longer shared, optionally rewrite history
   (`git filter-repo`) and force-push.

Rotation is the fix. History rewriting alone does not help once a secret has been pushed.
