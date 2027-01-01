import { config as loadDotenv } from 'dotenv';
import { z } from 'zod';

loadDotenv();

/**
 * Placeholders that keep `npm run dev` frictionless. They are rejected
 * outright when NODE_ENV=production so a deploy can never ship with them.
 */
const DEV_ACCESS_SECRET = 'dev-only-access-secret-change-me-0000000000';
const DEV_REFRESH_SECRET = 'dev-only-refresh-secret-change-me-000000000';
const DEV_CORS_ORIGIN = 'http://localhost:5173';
const DEV_ADMIN_PASSWORD = 'ChangeMe_Admin_123!';

const booleanish = z
  .union([z.boolean(), z.string()])
  .transform((value) => (typeof value === 'boolean' ? value : /^(1|true|yes|on)$/i.test(value)));

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),

    MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),

    CORS_ORIGINS: z.string().default(DEV_CORS_ORIGIN),

    JWT_ACCESS_SECRET: z
      .string()
      .min(32, 'must be at least 32 characters')
      .default(DEV_ACCESS_SECRET),
    JWT_REFRESH_SECRET: z
      .string()
      .min(32, 'must be at least 32 characters')
      .default(DEV_REFRESH_SECRET),
    ACCESS_TOKEN_TTL: z.string().default('15m'),
    REFRESH_TOKEN_TTL: z.string().default('7d'),

    // Express only treats a *number* as a hop count. The string '1' is parsed as
    // an IP address, which silently disables X-Forwarded-For and puts every
    // visitor behind the proxy into the same rate-limit bucket.
    TRUST_PROXY: z
      .string()
      .trim()
      .default('1')
      .transform((value) => (/^\d+$/.test(value) ? Number(value) : value)),

    RATE_LIMIT_WINDOW_MS: z.coerce
      .number()
      .int()
      .positive()
      .default(15 * 60 * 1000),
    RATE_LIMIT_MAX: z.coerce.number().int().positive().default(300),
    AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),

    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).optional(),

    BCRYPT_ROUNDS: z.coerce.number().int().min(4).max(15).default(12),

    SEED_ON_START: booleanish.default(false),

    ADMIN_EMAIL: z.string().default('admin@gautamstore.com'),
    ADMIN_USERNAME: z.string().default('admin'),
    ADMIN_PASSWORD: z.string().default(DEV_ADMIN_PASSWORD),
  })
  .superRefine((value, ctx) => {
    if (value.NODE_ENV !== 'production') return;

    if (
      value.JWT_ACCESS_SECRET === DEV_ACCESS_SECRET ||
      value.JWT_REFRESH_SECRET === DEV_REFRESH_SECRET
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_ACCESS_SECRET'],
        message: 'The development JWT secrets cannot be used when NODE_ENV=production.',
      });
    }

    // A blank list and the dev default are both unusable on a real deployment,
    // so both are rejected rather than silently falling back to localhost.
    // The service's own origin does not need listing: the CORS check allows it
    // structurally. This is only about granting *extra* origins.
    const origins = value.CORS_ORIGINS.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean);

    if (origins.length === 0 || origins.every((origin) => origin === DEV_CORS_ORIGIN)) {
      ctx.addIssue({
        code: 'custom',
        path: ['CORS_ORIGINS'],
        message: `CORS_ORIGINS must not be left blank or at the development default in production (got "${value.CORS_ORIGINS}"). List any origin beyond this service's own.`,
      });
    }

    if (value.ADMIN_PASSWORD === DEV_ADMIN_PASSWORD) {
      ctx.addIssue({
        code: 'custom',
        path: ['ADMIN_PASSWORD'],
        message: 'Set a unique ADMIN_PASSWORD before seeding a production database.',
      });
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `  • ${issue.path.join('.') || '(root)'}: ${issue.message}`)
    .join('\n');

  // Deliberately bypasses the logger: the logger imports this module.
  console.error(`\n[config] Invalid environment configuration:\n${details}\n`);
  process.exit(1);
}

export const env = {
  ...parsed.data,
  // Quiet by default under test so a green run stays readable. An explicit
  // LOG_LEVEL always wins, so a failing test can still be debugged.
  LOG_LEVEL: parsed.data.LOG_LEVEL ?? (parsed.data.NODE_ENV === 'test' ? 'silent' : 'info'),
};
export const isProduction = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';

export const corsOrigins = env.CORS_ORIGINS.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
