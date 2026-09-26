import type { ErrorRequestHandler, RequestHandler } from 'express';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { isProduction } from '../config/env.js';
import { logger } from '../config/logger.js';
import { ApiError } from '../utils/ApiError.js';

interface MongoServerError extends Error {
  code?: number;
  keyValue?: Record<string, unknown>;
}

/** Unmatched route → 404, so clients get JSON instead of Express's HTML page. */
export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(ApiError.notFound(`Route ${req.method} ${req.originalUrl} does not exist`));
};

const normaliseError = (error: unknown): ApiError => {
  if (error instanceof ApiError) return error;

  if (error instanceof ZodError) {
    return ApiError.unprocessable(
      'The submitted data is invalid',
      error.issues.map((issue) => ({
        field: issue.path.join('.') || '(root)',
        message: issue.message,
      })),
    );
  }

  if (error instanceof mongoose.Error.ValidationError) {
    return ApiError.unprocessable(
      'The submitted data is invalid',
      Object.values(error.errors).map((e) => ({ field: e.path, message: e.message })),
    );
  }

  if (error instanceof mongoose.Error.CastError) {
    return ApiError.badRequest(`Invalid value for "${error.path}"`, 'INVALID_ID');
  }

  // Duplicate key — surfaced as 409 instead of a generic 500.
  if (typeof error === 'object' && error !== null && (error as MongoServerError).code === 11000) {
    const fields = Object.keys((error as MongoServerError).keyValue ?? {});
    return ApiError.conflict(
      fields.length > 0 ? `That ${fields.join(' and ')} is already taken` : 'Duplicate value',
      'DUPLICATE_KEY',
    );
  }

  if (error instanceof mongoose.Error.DocumentNotFoundError) {
    return ApiError.notFound();
  }

  return ApiError.internal();
};

export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  const apiError = normaliseError(error);

  if (apiError.statusCode >= 500) {
    logger.error(
      { err: error, method: req.method, url: req.originalUrl, userId: req.user?.id },
      'Unhandled request error',
    );
  } else {
    logger.warn(
      {
        status: apiError.statusCode,
        code: apiError.code,
        method: req.method,
        url: req.originalUrl,
      },
      'Request rejected',
    );
  }

  // Never leak internals: production clients get the generic message only.
  const message =
    isProduction && apiError.statusCode >= 500 ? 'Internal server error' : apiError.message;

  res.status(apiError.statusCode).json({
    error: {
      code: apiError.code,
      message,
      ...(apiError.details ? { details: apiError.details } : {}),
      ...(isProduction ? {} : { stack: (error as Error)?.stack }),
    },
  });
};
