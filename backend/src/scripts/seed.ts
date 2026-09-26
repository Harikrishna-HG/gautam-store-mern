/**
 * One-shot seeding CLI: `npm run seed`.
 *
 * The work itself lives in `data/seed.ts` so the HTTP server can reuse it when
 * SEED_ON_START is set. This file only owns the process lifecycle — connect,
 * seed, disconnect, exit — and the exit codes that deploy scripts rely on.
 */
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { logger } from '../config/logger.js';
import { runSeed } from '../data/seed.js';

const main = async (): Promise<void> => {
  await connectDatabase();

  const result = await runSeed();

  logger.info(
    {
      categories: result.categories,
      productsCreated: result.productsCreated,
      productsUpdated: result.productsUpdated,
      adminCreated: result.adminCreated,
    },
    'Seed complete',
  );
};

main()
  .then(async () => {
    await disconnectDatabase();
    process.exit(0);
  })
  .catch(async (error) => {
    logger.fatal({ err: error }, 'Seed failed');
    await disconnectDatabase().catch(() => undefined);
    process.exit(1);
  });
