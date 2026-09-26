import { Router } from 'express';
import * as authService from '../services/auth.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from '../validators/auth.validator.js';
import { ApiError } from '../utils/ApiError.js';

export const authRouter = Router();

// Credential endpoints are rate limited to blunt brute-force attempts.
authRouter.post(
  '/register',
  authLimiter,
  validate({ body: registerSchema }),
  asyncHandler(async (req, res) => {
    const result = await authService.register(req, res);
    res.status(201).json({ user: result.user, csrfToken: result.csrfToken });
  }),
);

authRouter.post(
  '/login',
  authLimiter,
  validate({ body: loginSchema }),
  asyncHandler(async (req, res) => {
    const result = await authService.login(req, res);
    res.json({ user: result.user, csrfToken: result.csrfToken });
  }),
);

authRouter.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const result = await authService.refresh(req, res);
    res.json({ user: result.user, csrfToken: result.csrfToken });
  }),
);

authRouter.post(
  '/logout',
  asyncHandler(async (req, res) => {
    await authService.logout(req, res);
    res.json({ message: 'Signed out' });
  }),
);

authRouter.get('/me', requireAuth, (req, res, next) => {
  try {
    res.json({ user: authService.me(req) });
  } catch (error) {
    next(error);
  }
});

authRouter.patch(
  '/me',
  requireAuth,
  validate({ body: updateProfileSchema }),
  asyncHandler(async (req, res) => {
    res.json({ user: await authService.updateProfile(req) });
  }),
);

authRouter.post(
  '/change-password',
  requireAuth,
  authLimiter,
  validate({ body: changePasswordSchema }),
  asyncHandler(async (req, res) => {
    await authService.changePassword(req, res);
    res.json({ message: 'Password updated, please sign in again' });
  }),
);

// Any method other than the ones above under /api/auth is a client bug.
authRouter.all('/', (_req, _res, next) => next(ApiError.notFound('Unknown auth endpoint')));
