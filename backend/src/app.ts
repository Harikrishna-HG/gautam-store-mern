import express, { type Express } from 'express';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import hpp from 'hpp';
import pinoHttp from 'pino-http';
import { corsOrigins, env, isProduction } from './config/env.js';
import { logger } from './config/logger.js';
import { ApiError } from './utils/ApiError.js';
import { CSRF_COOKIE, getCookie, issueCsrfToken } from './utils/cookies.js';
import { csrfProtection } from './middleware/csrf.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { optionalAuth } from './middleware/auth.js';
import { apiRouter } from './routes/index.js';
import { healthRouter } from './routes/health.routes.js';
import { createStorefrontMiddleware, resolveStorefrontDir } from './middleware/storefront.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * The storefront is served from this same origin, so the only external image
 * host the browser ever contacts is the product CDN. Everything else — scripts,
 * styles, fonts, XHR — is same-origin, which is also why `connect-src` can stay
 * at 'self' now that the API is not on another host.
 */
const IMAGE_CDN = 'https://cdn.dummyjson.com';

/** Everything about CORS that does not depend on who is asking. */
const CORS_BASE = {
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
  exposedHeaders: ['RateLimit', 'RateLimit-Policy'],
  maxAge: 86_400,
};

export const createApp = (): Express => {
  const app = express();

  // Without this, every request appears to originate from the proxy's own IP
  // and the rate limiter would throttle every user on the platform at once.
  app.set('trust proxy', env.TRUST_PROXY);
  app.disable('x-powered-by');
  app.set('etag', 'strong');

  app.use(
    helmet({
      // The API is consumed cross-origin by the storefront, so responses must
      // not be restricted to same-origin consumers.
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: isProduction
        ? {
            directives: {
              defaultSrc: ["'self'"],
              scriptSrc: ["'self'"],
              // The safe-area insets are applied with an inline style attribute,
              // which style-src-attr governs and 'unsafe-inline' here permits.
              styleSrc: ["'self'", "'unsafe-inline'"],
              imgSrc: ["'self'", 'data:', IMAGE_CDN],
              fontSrc: ["'self'", 'data:'],
              connectSrc: ["'self'"],
              objectSrc: ["'none'"],
              baseUri: ["'self'"],
              formAction: ["'self'"],
              frameAncestors: ["'none'"],
            },
          }
        : false,
      hsts: isProduction ? { maxAge: 31_536_000, includeSubDomains: true, preload: true } : false,
    }),
  );

  app.use(
    cors((req, callback) => {
      const origin = req.headers.origin;
      // The storefront is served from this host, so its own requests are
      // same-origin. They still carry an Origin header on every mutation, and
      // they must not have to be listed in CORS_ORIGINS to be allowed.
      const selfOrigin = `${req.protocol}://${req.get('host')}`;

      // Same-origin and non-browser clients (curl, health checks, Render) send
      // no Origin header and are allowed through.
      if (!origin || origin === selfOrigin || corsOrigins.includes(origin)) {
        callback(null, { ...CORS_BASE, origin: true });
        return;
      }
      callback(ApiError.forbidden(`Origin ${origin} is not allowed`, 'CORS_REJECTED'));
    }),
  );

  app.use(compression());
  app.use(cookieParser());
  // A 100kb ceiling is generous for this API and blocks memory-exhaustion payloads.
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: false, limit: '100kb' }));
  app.use(hpp());

  app.use(
    pinoHttp({
      logger,
      // Health checks would otherwise dominate the log volume.
      autoLogging: { ignore: (req) => req.url === '/api/health' || req.url === '/health' },
      customLogLevel: (_req, res, err) => {
        if (err || res.statusCode >= 500) return 'error';
        if (res.statusCode >= 400) return 'warn';
        return 'info';
      },
    }),
  );

  // Mounted with `use` rather than `get`: passing a Router to app.get would
  // register it as a single handler and never dispatch to its own routes.
  app.use('/health', healthRouter);
  app.use('/api/health', healthRouter);

  app.use('/api', apiLimiter);

  // Prime the CSRF cookie on safe requests so a first-time visitor holds a token
  // before their first POST. The value is readable by the app but not by other
  // origins, which is what makes the double-submit check work.
  app.use('/api', (req, res, next) => {
    if (SAFE_METHODS.has(req.method) && !getCookie(req, CSRF_COOKIE)) {
      issueCsrfToken(res);
    }
    next();
  });

  // Populates req.user whenever a valid access cookie is present. It must run
  // before the routers: requireAuth/requireRole only inspect req.user, so
  // without this every protected endpoint would reject even a valid session.
  app.use('/api', optionalAuth);

  app.use('/api', csrfProtection, apiRouter);

  // An unknown API path must stay a JSON 404. Without this the history
  // fallback below would answer it with the app shell, and a client expecting
  // JSON would fail on the HTML instead of on a clear error.
  app.use('/api', notFoundHandler);

  // The storefront, when a build is present. Development runs the API on its own
  // with Vite serving the site, and the test suite has no build at all, so this
  // is a no-op in both.
  const storefrontDir = resolveStorefrontDir();
  if (storefrontDir) {
    logger.info({ dir: storefrontDir }, 'Serving the built storefront from the API origin');
    app.use(createStorefrontMiddleware(storefrontDir));
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
