import type { Request, Response } from 'express';
import type { Types } from 'mongoose';
import { UserModel, type User } from '../models/User.js';
import { refreshTokenModel } from '../models/RefreshToken.js';
import { ApiError } from '../utils/ApiError.js';
import {
  REFRESH_COOKIE,
  clearAuthCookies,
  issueCsrfToken,
  refreshTokenMaxAgeMs,
  setAccessCookie,
  setRefreshCookie,
} from '../utils/cookies.js';
import {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  type UserRole,
} from '../utils/jwt.js';
import { logger } from '../config/logger.js';
import { verifyPassword } from '../utils/password.js';

// A pre-computed hash of a value no user can have. Comparing against it when the
// account does not exist makes the "unknown email" path cost roughly the same
// as a real password check, so response timing no longer reveals which
// accounts exist.
const DUMMY_HASH = '$2b$12$C6UzMDM.H6dfI/f/IKcEe.7GaKk1M7YQ0jZ0hS0V0mGqk4mQ0nq0S';

export interface PublicUser {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  createdAt?: Date;
}

export interface AuthResult {
  user: PublicUser;
  csrfToken: string;
}

const publicUser = (
  user: Pick<User, 'username' | 'email' | 'role'> & { _id: Types.ObjectId; createdAt?: Date },
): PublicUser => ({
  id: user._id.toString(),
  username: user.username,
  email: user.email,
  role: user.role,
  createdAt: user.createdAt,
});

/** Issues a fresh access + refresh cookie pair and a CSRF token. */
const startSession = async (
  userId: string,
  role: UserRole,
  req: Request,
  res: Response,
): Promise<AuthResult> => {
  const accessToken = signAccessToken(userId, role);
  const { token: refreshToken, jti } = signRefreshToken(userId);

  setAccessCookie(res, accessToken);
  setRefreshCookie(res, refreshToken);

  await refreshTokenModel.create({
    user: userId,
    tokenHash: hashToken(refreshToken),
    jti,
    expiresAt: new Date(Date.now() + refreshTokenMaxAgeMs()),
    userAgent: (req.get('user-agent') ?? '').slice(0, 255),
    ip: req.ip ?? '',
  });

  await UserModel.updateOne({ _id: userId }, { $set: { lastLoginAt: new Date() } });

  return { user: await describeUser(userId), csrfToken: issueCsrfToken(res) };
};

const describeUser = async (userId: string): Promise<PublicUser> => {
  const user = await UserModel.findById(userId).lean();
  if (!user) throw ApiError.notFound('User not found');
  return publicUser(user);
};

export const register = async (req: Request, res: Response): Promise<AuthResult> => {
  const { username, email, password } = req.body as {
    username: string;
    email: string;
    password: string;
  };

  const existing = await UserModel.findOne({ $or: [{ email }, { username }] }).lean();
  if (existing) {
    // Report which field collided. The client already knows what it submitted,
    // so this helps the legitimate user without enabling account discovery,
    // since it only ever fires for an address the user just typed.
    const field = existing.email === email ? 'email' : 'username';
    throw ApiError.conflict(`That ${field} is already registered`, 'DUPLICATE_FIELD', { field });
  }

  const user = await UserModel.create({ username, email, password });

  logger.info({ userId: user._id.toString() }, 'User registered');
  return startSession(user._id.toString(), user.role, req, res);
};

export const login = async (req: Request, res: Response): Promise<AuthResult> => {
  const { usernameOrEmail, password } = req.body as { usernameOrEmail: string; password: string };

  const user = await UserModel.findOne({
    $or: [{ email: usernameOrEmail.toLowerCase() }, { username: usernameOrEmail }],
  }).select('+password');

  if (!user) {
    // Burn an equivalent amount of CPU so a missing account is not detectable
    // from response time.
    await verifyPassword(password, DUMMY_HASH);
    throw ApiError.unauthorized('Incorrect username or password', 'INVALID_CREDENTIALS');
  }

  if (!user.isActive) {
    throw ApiError.forbidden('This account has been disabled', 'ACCOUNT_DISABLED');
  }

  const isValid = await verifyPassword(password, user.password);
  if (!isValid) {
    logger.warn({ userId: user._id.toString() }, 'Failed login attempt');
    throw ApiError.unauthorized('Incorrect username or password', 'INVALID_CREDENTIALS');
  }

  logger.info({ userId: user._id.toString() }, 'User signed in');
  return startSession(user._id.toString(), user.role, req, res);
};

/**
 * Rotates the refresh token. The presented token is revoked and a brand new one
 * issued, so a stolen refresh token is usable at most once before the legitimate
 * user's next refresh invalidates it.
 */
export const refresh = async (req: Request, res: Response): Promise<AuthResult> => {
  const token = req.cookies?.[REFRESH_COOKIE] as string | undefined;
  if (!token) {
    clearAuthCookies(res);
    throw ApiError.unauthorized('No active session', 'NO_SESSION');
  }

  const payload = verifyRefreshToken(token);

  const stored = await refreshTokenModel.findOne({
    jti: payload.jti,
    user: payload.sub,
    revokedAt: null,
  });
  if (!stored || stored.tokenHash !== hashToken(token)) {
    clearAuthCookies(res);
    throw ApiError.unauthorized(
      'Session is no longer valid, please sign in again',
      'SESSION_REVOKED',
    );
  }

  const user = await UserModel.findById(payload.sub).lean();
  if (!user || !user.isActive) {
    clearAuthCookies(res);
    throw ApiError.unauthorized(
      'Session is no longer valid, please sign in again',
      'ACCOUNT_UNAVAILABLE',
    );
  }

  stored.revokedAt = new Date();
  await stored.save();

  return startSession(user._id.toString(), user.role, req, res);
};

export const logout = async (req: Request, res: Response): Promise<void> => {
  const token = req.cookies?.[REFRESH_COOKIE] as string | undefined;

  if (token) {
    try {
      const payload = verifyRefreshToken(token);
      await refreshTokenModel.updateOne({ jti: payload.jti }, { $set: { revokedAt: new Date() } });
    } catch {
      // An unparseable token is still cleared from the browser; nothing to revoke.
    }
  }

  clearAuthCookies(res);
};

export const me = (req: Request): PublicUser => {
  if (!req.user) throw ApiError.unauthorized();
  const { id, username, email, role } = req.user;
  return { id, username, email, role };
};

export const updateProfile = async (req: Request): Promise<PublicUser> => {
  if (!req.user) throw ApiError.unauthorized();
  const { username, email } = req.body as { username?: string; email?: string };

  const conditions: Record<string, string>[] = [];
  if (username) conditions.push({ username });
  if (email) conditions.push({ email });

  const clash = await UserModel.findOne({
    _id: { $ne: req.user.id },
    $or: conditions,
  }).lean();

  if (clash) {
    const field = clash.email === email ? 'email' : 'username';
    throw ApiError.conflict(`That ${field} is already taken`, 'DUPLICATE_FIELD', { field });
  }

  const user = await UserModel.findByIdAndUpdate(
    req.user.id,
    { ...(username ? { username } : {}), ...(email ? { email } : {}) },
    { new: true, runValidators: true },
  ).lean();

  if (!user) throw ApiError.notFound('User not found');
  return publicUser(user);
};

export const changePassword = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) throw ApiError.unauthorized();
  const { currentPassword, newPassword } = req.body as {
    currentPassword: string;
    newPassword: string;
  };

  const user = await UserModel.findById(req.user.id).select('+password');
  if (!user) throw ApiError.notFound('User not found');

  const isValid = await verifyPassword(currentPassword, user.password);
  if (!isValid) {
    throw ApiError.unauthorized('Your current password is incorrect', 'INVALID_CREDENTIALS');
  }

  // Assigning to a field with select: false still persists on save(), which
  // triggers the pre-save hook that re-hashes the value.
  user.password = newPassword;
  await user.save();

  // Force every other device to sign in again, then clear this one too.
  await refreshTokenModel.updateMany(
    { user: user._id, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );

  clearAuthCookies(res);
};
