import { MongoMemoryServer } from 'mongodb-memory-server';

let mongod: MongoMemoryServer | undefined;

/**
 * Boots a real MongoDB in memory for the test run. Using a genuine server
 * rather than mocks means indexes, unique constraints, transactions and
 * aggregation pipelines are all exercised exactly as they are in production.
 */
export async function setup(): Promise<void> {
  mongod = await MongoMemoryServer.create();

  process.env.NODE_ENV = 'test';
  process.env.MONGODB_URI = mongod.getUri('gautam_test');
  process.env.JWT_ACCESS_SECRET = 'test-access-secret-at-least-32-characters-long';
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-at-least-32-characters-long';
  process.env.CORS_ORIGINS = 'http://localhost:5173';
  // The lowest cost factor bcrypt accepts. Production uses 12; hashing at that
  // strength would dominate the runtime of the whole suite.
  process.env.BCRYPT_ROUNDS = '4';
  // Keep 5xx visible so a failing assertion can be diagnosed from the run
  // output; 4xx noise is suppressed.
  process.env.LOG_LEVEL = 'error';
}

export async function teardown(): Promise<void> {
  await mongod?.stop();
  mongod = undefined;
}
