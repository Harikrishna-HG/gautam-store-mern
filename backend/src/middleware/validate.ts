import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';
import { ApiError } from '../utils/ApiError.js';

export interface ValidationSchemas {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
}

/**
 * Validates and *replaces* each request segment with the parsed result.
 *
 * Replacing rather than merely checking matters: Zod strips unknown keys by
 * default, so a payload like `{ "role": "admin", "$where": "..." }` cannot
 * smuggle extra fields into a controller or a Mongoose query.
 */
export const validate =
  (schemas: ValidationSchemas): RequestHandler =>
  (req, _res, next) => {
    try {
      if (schemas.params) {
        const result = schemas.params.safeParse(req.params);
        if (!result.success) throw result.error;
        Object.assign(req.params, result.data);
      }

      if (schemas.query) {
        const result = schemas.query.safeParse(req.query);
        if (!result.success) throw result.error;
        // req.query is a getter in Express 5 and read-only in some setups, so
        // define the parsed value rather than assigning to it.
        Object.defineProperty(req, 'query', {
          value: result.data,
          writable: true,
          configurable: true,
        });
      }

      if (schemas.body) {
        const result = schemas.body.safeParse(req.body);
        if (!result.success) throw result.error;
        req.body = result.data;
      }

      next();
    } catch (error) {
      next(
        error instanceof ApiError
          ? error
          : ApiError.unprocessable(
              'The submitted data is invalid',
              (error as { issues?: { path: (string | number)[]; message: string }[] }).issues?.map(
                (issue) => ({ field: issue.path.join('.'), message: issue.message }),
              ),
            ),
      );
    }
  };
