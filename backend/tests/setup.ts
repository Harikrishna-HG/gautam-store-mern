import { afterAll, beforeAll, afterEach } from 'vitest';
import mongoose from 'mongoose';
import type { Express } from 'express';
import request from 'supertest';
// Imported for its side effect: config/db.ts applies the mongoose global
// settings the real server runs with. The suite must exercise that exact
// configuration, otherwise a query can pass every test and still throw in
// production — which is how a mongoose `sanitizeFilter` regression broke price
// filtering, stock reservation and the seed while the whole suite stayed green.
import '../src/config/db.js';

/**
 * setupFiles run inside the worker before each test file, which is early enough
 * to have the environment from globalSetup in place before config/env.ts is
 * first imported.
 */
beforeAll(async () => {
  await mongoose.connect(process.env.MONGODB_URI as string);
});

afterEach(async () => {
  // Leave no document behind for the next test to trip over.
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((collection) => collection.deleteMany({})));
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
});

/** Parses one cookie value out of a Set-Cookie header. */
export const readCookie = (
  setCookie: string | string[] | undefined,
  name: string,
): string | undefined => {
  const cookies = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  for (const cookie of cookies) {
    const [pair] = cookie.split(';');
    const [key, ...valueParts] = (pair ?? '').split('=');
    if (key?.trim() === name) return decodeURIComponent(valueParts.join('='));
  }
  return undefined;
};

export const CSRF_COOKIE = 'csrf_token';

/**
 * Supertest types `response.body` as `any`. Narrowing it once here keeps the
 * strict type-aware lint rules satisfied inside the assertions without
 * scattering casts through every test.
 */
export const bodyOf = <T>(response: { body: unknown }): T => response.body as T;

export interface TestClient {
  csrf: string;
  get: (url: string) => TestAgent;
  post: (url: string) => TestAgent;
  patch: (url: string) => TestAgent;
  del: (url: string) => TestAgent;
}

type TestAgent = ReturnType<ReturnType<typeof request.agent>['post']>;

/**
 * Wraps supertest's agent with automatic CSRF header handling. The double-submit
 * token is read from the cookie the server hands out on the first safe request,
 * exactly as a browser would.
 *
 * The server rotates the token whenever a session starts, so the client re-reads
 * it from every response. Holding a stale value would make the next mutating
 * request fail with CSRF_TOKEN_INVALID.
 */
export const createClient = async (app: Express): Promise<TestClient> => {
  const agent = request.agent(app);

  const client: TestClient = {
    csrf: '',
    get: (url) => agent.get(url),
    post: (url) => agent.post(url),
    patch: (url) => agent.patch(url),
    del: (url) => agent.delete(url),
  };

  const attach = (req: TestAgent): TestAgent =>
    req.set('X-CSRF-Token', client.csrf).on('response', (res) => {
      const issued = readCookie(res.headers['set-cookie'], CSRF_COOKIE);
      if (issued) client.csrf = issued;
    });

  client.post = (url) => attach(agent.post(url));
  client.patch = (url) => attach(agent.patch(url));
  client.del = (url) => attach(agent.delete(url));

  const priming = await client.get('/api/products').expect(200);
  client.csrf = readCookie(priming.headers['set-cookie'], CSRF_COOKIE) ?? '';

  return client;
};

/** The parts of a supertest response the assertions need, without its full type. */
export interface ResponseLike {
  headers: Record<string, unknown>;
  body: Record<string, unknown>;
}

export interface SignedUpCustomer {
  client: TestClient;
  userId: string;
  email: string;
  password: string;
  /** The raw register response, so tests can replay its original session. */
  registerResponse: ResponseLike;
}

/** Creates a customer and returns a signed-in client plus their id. */
export const signUpCustomer = async (
  app: Express,
  overrides: Partial<{ username: string; email: string; password: string }> = {},
): Promise<SignedUpCustomer> => {
  const client = await createClient(app);

  const email = overrides.email ?? 'shopper@example.com';
  // Derived from the email so two sign-ups in one test never collide on the
  // unique username index, and padded because the schema requires 3+ chars.
  const local = email.split('@')[0]?.replace(/[^a-zA-Z0-9]/g, '') ?? '';
  const username = overrides.username ?? (local.length >= 3 ? local : `user${local}`);
  const password = overrides.password ?? 'Passw0rd!';

  const response = await client
    .post('/api/auth/register')
    .send({ username, email, password })
    .expect(201);

  return { client, userId: response.body.user.id, email, password, registerResponse: response };
};

/** Creates a user with the admin role directly, bypassing the public API. */
export const createAdmin = async (
  app: Express,
): Promise<{ client: TestClient; userId: string }> => {
  const { UserModel } = await import('../src/models/User.js');
  const user = await UserModel.create({
    username: 'root',
    email: 'root@example.com',
    password: 'Passw0rd!',
    role: 'admin',
  });

  const client = await createClient(app);
  await client
    .post('/api/auth/login')
    .send({ usernameOrEmail: 'root@example.com', password: 'Passw0rd!' })
    .expect(200);

  return { client, userId: user._id.toString() };
};

/** Seeds a category and product, returning their ids. */
export const seedProduct = async (
  overrides: Partial<{
    title: string;
    price: number;
    stock: number;
    category: string;
    isActive: boolean;
  }> = {},
): Promise<{ productId: string; categorySlug: string }> => {
  const { CategoryModel } = await import('../src/models/Category.js');
  const { ProductModel } = await import('../src/models/Product.js');

  const categorySlug = overrides.category ?? 'smartphones';
  const category = await CategoryModel.findOneAndUpdate(
    { slug: categorySlug },
    { $setOnInsert: { name: 'Smartphones', slug: categorySlug } },
    { new: true, upsert: true },
  );

  const product = await ProductModel.create({
    title: overrides.title ?? 'Test Phone',
    slug: `test-${Math.random().toString(36).slice(2, 10)}`,
    description: 'A product used by the automated test suite.',
    price: overrides.price ?? 100,
    discountPercentage: 0,
    rating: 4.5,
    stock: overrides.stock ?? 10,
    brand: 'TestBrand',
    category: category._id,
    thumbnail: 'https://cdn.dummyjson.com/product-images/1/thumbnail.jpg',
    images: [],
    isActive: overrides.isActive ?? true,
  });

  return { productId: product._id.toString(), categorySlug };
};

export const validAddress = {
  fullName: 'Ada Lovelace',
  phone: '+977-9812345678',
  addressLine1: '12 Analytical Engine Way',
  addressLine2: '',
  city: 'Kathmandu',
  state: 'Bagmati',
  postalCode: '44600',
  country: 'Nepal',
};
