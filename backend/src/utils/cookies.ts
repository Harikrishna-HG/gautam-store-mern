import type { CookieOptions, Request, Response } from 'express';
import crypto from 'node:crypto';
import { env, isProduction } from '../config/env.js';

export const ACCESS_COOKIE = 'access_token';
export const REFRESH_COOKIE = 'refresh_token';
export const CSRF_COOKIE = 'csrf_token';

/**
 * cookie-parser types `req.cookies` as `any`. This narrows it to a string map
 * and returns undefined for anything that is not a string, so callers never
 * have to cast or re-check.
 */
export const getCookie = (req: Request, name: string): string | undefined => {
  const cookies = req.cookies as Record<string, unknown> | undefined;
  const value = cookies?.[name];
  return typeof value === 'string' ? value : undefined;
};

const baseCookie: CookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: 'lax',
  path: '/',
};

export const setAccessCookie = (res: Response, token: string): void => {
  res.cookie(ACCESS_COOKIE, token, { ...baseCookie, maxAge: 15 * 60 * 1000 });
};

/**
 * Scoped to /api/auth and SameSite=Strict so it is never attached to ordinary
 * navigation, minimising the surface for CSRF replay.
 */
export const setRefreshCookie = (res: Response, token: string): void => {
  res.cookie(REFRESH_COOKIE, token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'strict',
    path: '/api/auth',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
};

/** Readable by JS on purpose: the client echoes it back in X-CSRF-Token. */
export const setCsrfCookie = (res: Response, token: string): void => {
  res.cookie(CSRF_COOKIE, token, {
    httpOnly: false,
    secure: isProduction,
    sameSite: 'lax',
    path: '/',
    maxAge: 24 * 60 * 60 * 1000,
  });
};

export const issueCsrfToken = (res: Response): string => {
  const token = crypto.randomBytes(32).toString('hex');
  setCsrfCookie(res, token);
  return token;
};

export const clearAuthCookies = (res: Response): void => {
  const options: CookieOptions = { ...baseCookie, maxAge: undefined };
  res.clearCookie(ACCESS_COOKIE, options);
  res.clearCookie(REFRESH_COOKIE, { ...options, path: '/api/auth', sameSite: 'strict' });
  res.clearCookie(CSRF_COOKIE, { ...options, httpOnly: false });
};

/** Refresh tokens never outlive this, so the DB copy is pruned automatically. */
export const refreshTokenMaxAgeMs = (): number => {
  const ttl = env.REFRESH_TOKEN_TTL;
  const match = /^(\d+)([smhd])$/.exec(ttl);
  if (!match) return 7 * 24 * 60 * 60 * 1000;
  const [, amount, unit] = match;
  const multipliers: Record<string, number> = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };
  return Number(amount) * (multipliers[unit!] ?? 86_400_000);
};
