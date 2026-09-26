import crypto from 'node:crypto';
import type { RequestHandler } from 'express';
import { ApiError } from '../utils/ApiError.js';
import { CSRF_COOKIE, getCookie } from '../utils/cookies.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const CSRF_HEADER = 'x-csrf-token';

/**
 * Double-submit-cookie CSRF protection.
 *
 * The session cookie is SameSite=Lax, which already blocks cross-site POSTs from
 * a browser. This adds an independent layer: any state-changing request must
 * echo the value of the readable `csrf_token` cookie in the `X-CSRF-Token`
 * header. An attacker's page can cause the cookie to be sent but cannot read it
 * to build the matching header, so the requests fail.
 */
export const csrfProtection: RequestHandler = (req, _res, next) => {
  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }

  const cookieToken = getCookie(req, CSRF_COOKIE);
  const headerToken = req.get(CSRF_HEADER);

  if (typeof cookieToken !== 'string' || typeof headerToken !== 'string') {
    next(ApiError.forbidden('Missing CSRF token', 'CSRF_TOKEN_MISSING'));
    return;
  }

  const cookieBuffer = Buffer.from(cookieToken);
  const headerBuffer = Buffer.from(headerToken);

  const matches =
    cookieBuffer.length === headerBuffer.length &&
    crypto.timingSafeEqual(cookieBuffer, headerBuffer);

  if (!matches) {
    next(ApiError.forbidden('Invalid CSRF token', 'CSRF_TOKEN_INVALID'));
    return;
  }

  next();
};
