import type { RequestHandler } from 'express';
import { UserModel } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { ACCESS_COOKIE, getCookie } from '../utils/cookies.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyAccessToken, type UserRole } from '../utils/jwt.js';

/**
 * Verifies the access cookie and loads the user on every request, so role
 * changes and account deactivation take effect immediately rather than
 * persisting for the lifetime of the token.
 */
const loadUser = asyncHandler(async (req, _res, next) => {
  const token = getCookie(req, ACCESS_COOKIE);
  if (!token) {
    next();
    return;
  }

  try {
    const payload = verifyAccessToken(token);
    const user = await UserModel.findById(payload.sub)
      .select('username email role isActive')
      .lean();

    if (user?.isActive) {
      req.user = {
        id: String(user._id),
        username: user.username,
        email: user.email,
        role: user.role,
      };
    }
  } catch {
    // An expired or tampered token is treated as anonymous here; the refresh
    // endpoint is responsible for issuing a new session.
  }

  next();
});

export const optionalAuth: RequestHandler = loadUser;

export const requireAuth: RequestHandler = (req, _res, next) => {
  if (!req.user) {
    next(ApiError.unauthorized('You must be signed in to do that', 'AUTH_REQUIRED'));
    return;
  }
  next();
};

export const requireRole =
  (...roles: UserRole[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user) {
      next(ApiError.unauthorized('You must be signed in to do that', 'AUTH_REQUIRED'));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(ApiError.forbidden());
      return;
    }
    next();
  };

export const requireAdmin: RequestHandler = requireRole('admin');
