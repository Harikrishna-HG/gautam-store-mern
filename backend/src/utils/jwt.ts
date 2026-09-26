import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ApiError } from './ApiError.js';

export type UserRole = 'customer' | 'admin';

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
  type: 'access';
}

export interface RefreshTokenPayload {
  sub: string;
  jti: string;
  type: 'refresh';
}

/**
 * Accepts "15m", "7d", "3600" (seconds) and passes it through to jsonwebtoken.
 * The cast is required because @types/jsonwebtoken types the value as a template
 * literal type from the `ms` package, which cannot be computed at runtime.
 */
const expiresIn = (value: string): number =>
  (/^\d+$/.test(value) ? Number(value) : value) as number;

export const signAccessToken = (userId: string, role: UserRole): string =>
  jwt.sign({ role, type: 'access' satisfies AccessTokenPayload['type'] }, env.JWT_ACCESS_SECRET, {
    subject: userId,
    expiresIn: expiresIn(env.ACCESS_TOKEN_TTL),
    issuer: 'gautam-store',
    audience: 'gautam-store-web',
  });

/** Returns the token and its `jti`, which is stored (hashed) for revocation. */
export const signRefreshToken = (userId: string): { token: string; jti: string } => {
  const jti = crypto.randomUUID();
  const token = jwt.sign(
    { type: 'refresh' satisfies RefreshTokenPayload['type'] },
    env.JWT_REFRESH_SECRET,
    {
      subject: userId,
      expiresIn: expiresIn(env.REFRESH_TOKEN_TTL),
      // jsonwebtoken rejects a token that carries `jti` in both the payload and
      // the options. Passing `jwtid` alone is what writes the claim, and
      // `verifyRefreshToken` reads it straight back off the decoded token.
      jwtid: jti,
      issuer: 'gautam-store',
      audience: 'gautam-store-web',
    },
  );
  return { token, jti };
};

export const verifyAccessToken = (token: string): AccessTokenPayload => {
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      issuer: 'gautam-store',
      audience: 'gautam-store-web',
    });

    if (
      typeof decoded === 'string' ||
      decoded.type !== 'access' ||
      typeof decoded.sub !== 'string'
    ) {
      throw ApiError.unauthorized('Malformed authentication token', 'INVALID_TOKEN');
    }

    return {
      sub: decoded.sub,
      role: (decoded as { role?: UserRole }).role ?? 'customer',
      type: 'access',
    };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof jwt.TokenExpiredError) {
      throw ApiError.unauthorized('Session expired, please sign in again', 'TOKEN_EXPIRED');
    }
    throw ApiError.unauthorized('Invalid authentication token', 'INVALID_TOKEN');
  }
};

export const verifyRefreshToken = (token: string): RefreshTokenPayload => {
  try {
    const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET, {
      issuer: 'gautam-store',
      audience: 'gautam-store-web',
    });

    if (
      typeof decoded === 'string' ||
      decoded.type !== 'refresh' ||
      typeof decoded.sub !== 'string'
    ) {
      throw ApiError.unauthorized('Malformed refresh token', 'INVALID_TOKEN');
    }

    return { sub: decoded.sub, jti: String(decoded.jti), type: 'refresh' };
  } catch {
    throw ApiError.unauthorized('Invalid or expired refresh token', 'INVALID_TOKEN');
  }
};

/** Only the hash is ever persisted, so a database leak cannot replay tokens. */
export const hashToken = (token: string): string =>
  crypto.createHash('sha256').update(token).digest('hex');
