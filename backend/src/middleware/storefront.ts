import { existsSync } from 'node:fs';
import path from 'node:path';
import express, { type Request, type RequestHandler } from 'express';
import { logger } from '../config/logger.js';

/**
 * Serves the built storefront so the API and the site share one origin.
 *
 * That single origin is not a preference, it is what makes the app work. The
 * session and CSRF cookies are `SameSite=Lax` and `SameSite=Strict`, so a
 * storefront served from a different host than the API would be cross-site:
 * the browser would refuse to attach the cookies to `/api` calls and every
 * signed-in request would come back unauthenticated. Serving both from one
 * host also means the service worker's precache, the manifest and the API are
 * all same-origin, with no CORS preflight in the way.
 */

/**
 * Where the Vite build lands, relative to the process working directory.
 *
 * The same code runs from the repository root (`npm start`), from the backend
 * directory (`npm start --workspace backend`) and from a Docker image, and each
 * puts the build at a different depth. The first candidate that exists wins,
 * and if none do the API simply runs without a storefront, which is what
 * development and the test suite want.
 */
const BUILD_CANDIDATES = [
  path.resolve(process.cwd(), 'frontend/dist'),
  path.resolve(process.cwd(), '../frontend/dist'),
  path.resolve(process.cwd(), 'dist/public'),
];

/** True when the client is navigating to a page rather than fetching a file. */
const isPageRequest = (req: Request): boolean =>
  req.method === 'GET' && req.accepts('html') === 'html';

/**
 * Locates the built storefront, or null when there is none.
 *
 * `STOREFRONT_DIR` wins when it is set, which is what makes this testable: the
 * suite points it at a fixture, so the result never depends on whether the
 * developer happens to have run a build. Without it the candidates are probed
 * in order.
 */
export const resolveStorefrontDir = (): string | null => {
  const configured = process.env.STOREFRONT_DIR?.trim();
  const candidates = configured ? [path.resolve(configured)] : BUILD_CANDIDATES;

  return candidates.find((candidate) => existsSync(path.join(candidate, 'index.html'))) ?? null;
};

const noStore = 'no-cache, no-store, must-revalidate';

/**
 * Cache headers for the storefront.
 *
 * Vite fingerprints everything under /assets, so those are safe to cache
 * forever. The three files that must not be are the ones that decide what the
 * browser runs: index.html points at the current bundles, the manifest decides
 * installability, and sw.js decides what is cached.
 */
const storefrontHeaders: NonNullable<
  NonNullable<Parameters<typeof express.static>[1]>['setHeaders']
> = (res, filePath) => {
  const name = path.basename(filePath);

  if (filePath.includes(`${path.sep}assets${path.sep}`)) {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  } else if (name === 'index.html' || name === 'manifest.webmanifest') {
    res.setHeader('Cache-Control', 'no-cache');
  } else if (name === 'sw.js') {
    // A cached service worker keeps serving an old precache manifest and the
    // update prompt never appears, so it must always revalidate. The worker's
    // own update check is a plain fetch, which the HTTP cache would otherwise
    // answer without ever asking the server.
    res.setHeader('Cache-Control', noStore);
    res.setHeader('Service-Worker-Allowed', '/');
  } else {
    // Icons, favicons and images are not fingerprinted, so they get a short
    // revalidating window rather than being pinned to one build forever.
    res.setHeader('Cache-Control', 'public, max-age=86400');
  }
};

/**
 * The history fallback: a deep link such as /product/<id> or /account/orders
 * has no file behind it, so the app shell is returned and the router resolves
 * the path in the browser.
 *
 * It only answers requests that accept HTML. Falling back for a missing
 * /assets/*.js would hand the browser a page of HTML where it asked for a
 * module, which fails in a far more confusing way than a 404.
 */
export const createStorefrontMiddleware = (dir: string): RequestHandler[] => {
  const sendShell: RequestHandler = (req, res, next) => {
    if (!isPageRequest(req) || path.extname(req.path)) {
      next();
      return;
    }

    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(dir, 'index.html'), (error) => {
      if (!error) return;
      // A sendFile failure is a real server fault, not a routing decision.
      logger.error({ err: error, url: req.originalUrl }, 'Failed to send the app shell');
      next(error);
    });
  };

  return [
    express.static(dir, { index: false, setHeaders: storefrontHeaders, redirect: false }),
    sendShell,
  ];
};
