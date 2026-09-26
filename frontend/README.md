# Storefront

React 18 + Vite 5 + TypeScript + Tailwind. Talks to the Express API through the typed client in
`src/lib/api.ts`; in development Vite proxies `/api` to `http://localhost:5000` so the browser stays
on a single origin and the `httpOnly` session cookies behave exactly as they will in production.

## Commands

Run from the repository root unless noted.

| Command | What it does |
| --- | --- |
| `npm run dev -w frontend` | Dev server on :5173, no service worker |
| `npm run build -w frontend` | Typecheck, then build to `frontend/dist` |
| `npm run preview -w frontend` | Serve the real build on :4173, service worker active |
| `npm run icons -w frontend` | Regenerate the PWA icons from `public/app-icon.svg` |
| `npm run test -w frontend` | Vitest |

`VITE_API_URL` is inlined at build time. Leave it empty for same-origin (the dev proxy, Docker with
a reverse proxy, and a single-origin deploy); set it to the API's absolute URL only when the two are
genuinely on different origins, and expect cross-site cookie rules to apply.

## Layout

- `src/components/layout` — header, footer, cart drawer, skip link, PWA prompts
- `src/components/product`, `src/components/common` — catalogue cards, pagination, feedback states
- `src/context` — auth and cart
- `src/hooks` — `useAsync`, `useDebounce`, `useSeo`, `useSubmit`, `useInstallPrompt`
- `src/lib` — API client, endpoints, formatting, `pwa.ts` (service worker registration)
- `src/pages` — one file per route, lazily loaded
- `public` — manifest, PWA icons, favicons, local images

## Installing it as an app

The build is a PWA. See the "Installable app (PWA)" section of the root `README.md` for the
strategy, and `src/lib/pwaEvents.ts` for the events that connect the service worker to the UI.

Two things to know when working on it:

- The generated icon PNGs are committed on purpose, so a build never needs the icon generator or its
  native `sharp` dependency. If you change `public/app-icon.svg`, run `npm run icons` and commit the
  result.
- `src/lib/pwa.test.ts` reads the manifest and the icon files off disk and fails if a declared icon
  was never generated, or if the theme colour drifts from the header. That is the test that catches
  the mistakes which otherwise only surface as a device refusing to install the app.
