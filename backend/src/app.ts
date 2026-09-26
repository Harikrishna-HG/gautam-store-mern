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

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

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
      contentSecurityPolicy: isProduction ? undefined : false,
      hsts: isProduction ? { maxAge: 31_536_000, includeSubDomains: true, preload: true } : false,
    }),
  );

  app.use(
    cors({
      origin(origin, callback) {
        // Same-origin and non-browser clients (curl, health checks, Render) send
        // no Origin header and are allowed through.
        if (!origin || corsOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(ApiError.forbidden(`Origin ${origin} is not allowed`, 'CORS_REJECTED'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
      exposedHeaders: ['RateLimit', 'RateLimit-Policy'],
      maxAge: 86_400,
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

  // In production, serve the built SPA when it is present. This makes a single
  // container able to serve both API and site, which is handy for local
  // production-like testing; on Render the two are deployed separately.
  app.use(express.static('dist/public', { maxAge: isProduction ? '1y' : 0, index: false }));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
