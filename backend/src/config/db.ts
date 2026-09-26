import mongoose from 'mongoose';
import { env, isProduction } from './env.js';
import { logger } from './logger.js';

const MAX_RETRIES = 5;
const BASE_DELAY_MS = 1_000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Mongoose global settings.
 *
 * `sanitizeFilter` is deliberately NOT enabled. In mongoose 9.10 it is
 * incompatible with ordinary comparison queries: any nested operator
 * (`{ price: { $gte: 50 } }`, `{ _id: { $in: ids } }`, `{ slug: { $nin: [...] } }`)
 * fails to cast and throws a CastError, which takes down price filtering, stock
 * reservation, order lookups and the seed itself. There is no setting of
 * `strictQuery` or `allowDottedProperties` that avoids it, and `mongoose.trusted()`
 * does not help either.
 *
 * Operator injection is therefore blocked one layer up, which is where it can
 * actually be blocked reliably: every query parameter and body field is parsed
 * by a strict Zod schema that coerces to a primitive before any filter is
 * built, so a hostile `{ "$ne": null }` is rejected as a validation error long
 * before it reaches MongoDB. `strictQuery` stays on as a second line of defence
 * for paths not covered by a schema.
 *
 * If a future mongoose release fixes the cast behaviour, re-enabling
 * `sanitizeFilter` is a cheap belt-and-braces addition — do it in a commit that
 * also re-runs the suite with `config/db.ts` imported (see tests/setup.ts).
 */
mongoose.set('strictQuery', true);

export const connectDatabase = async (): Promise<typeof mongoose> => {
  mongoose.connection.on('error', (error) => {
    logger.error({ err: error }, 'MongoDB connection error');
  });
  mongoose.connection.on('disconnected', () => {
    logger.warn('MongoDB disconnected');
  });
  mongoose.connection.on('reconnected', () => {
    logger.info('MongoDB reconnected');
  });

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      await mongoose.connect(env.MONGODB_URI, {
        serverSelectionTimeoutMS: 10_000,
        maxPoolSize: 10,
        minPoolSize: isProduction ? 2 : 0,
        autoIndex: !isProduction,
        retryWrites: true,
      });

      logger.info(
        { db: mongoose.connection.name, host: mongoose.connection.host },
        'MongoDB connected',
      );
      return mongoose;
    } catch (error) {
      const isLastAttempt = attempt === MAX_RETRIES;
      logger.error(
        { err: error, attempt, maxRetries: MAX_RETRIES },
        `MongoDB connection attempt ${attempt}/${MAX_RETRIES} failed`,
      );

      if (isLastAttempt) throw error;
      await sleep(BASE_DELAY_MS * 2 ** (attempt - 1));
    }
  }

  throw new Error('Unreachable: connectDatabase loop always returns or throws');
};

export const disconnectDatabase = async (): Promise<void> => {
  await mongoose.connection.close();
  logger.info('MongoDB connection closed');
};
