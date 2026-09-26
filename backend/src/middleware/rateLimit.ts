import { rateLimit, type Options } from 'express-rate-limit';
import type { Request, Response } from 'express';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const shared: Partial<Options> = {
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  // Rate limiting is disabled under test so suites are not throttled by
  // repeated requests to the same endpoint.
  skip: () => env.NODE_ENV === 'test',
};

const onLimit: (req: Request, res: Response) => void = (_req, res) => {
  res.status(429).json({
    error: { code: 'RATE_LIMITED', message: ApiError.tooManyRequests().message },
  });
};

/** Broad ceiling for the whole API surface. */
export const apiLimiter = rateLimit({
  ...shared,
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  limit: env.RATE_LIMIT_MAX,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => env.NODE_ENV === 'test',
  handler: onLimit,
});

/**
 * Tight limit for credential endpoints. This is the main brake on brute-force
 * and credential-stuffing attacks.
 */
export const authLimiter = rateLimit({
  ...shared,
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  limit: env.AUTH_RATE_LIMIT_MAX,
  skipSuccessfulRequests: true,
  skip: () => env.NODE_ENV === 'test',
  handler: onLimit,
});

/** Prevents a single client from flooding checkout with expensive writes. */
export const writeLimiter = rateLimit({
  ...shared,
  windowMs: 60_000,
  limit: 20,
  skip: () => env.NODE_ENV === 'test',
  handler: onLimit,
});
