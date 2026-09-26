import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { UserModel } from '../src/models/User.js';
import { refreshTokenModel } from '../src/models/RefreshToken.js';
import { createAdmin, createClient, readCookie, signUpCustomer } from './setup.js';

const app = createApp();

const STRONG_PASSWORD = 'Passw0rd!';

describe('POST /api/auth/register', () => {
  it('creates the account, signs the user in and sets httpOnly cookies', async () => {
    const client = await createClient(app);

    const response = await client
      .post('/api/auth/register')
      .send({ username: 'newcomer', email: 'Newcomer@Example.com', password: STRONG_PASSWORD })
      .expect(201);

    expect(response.body.user).toMatchObject({
      username: 'newcomer',
      // Emails are normalised so the unique index cannot be bypassed by case.
      email: 'newcomer@example.com',
      role: 'customer',
    });
    expect(response.body.user.password).toBeUndefined();
    expect(response.body.csrfToken).toBeTruthy();

    const cookies = response.headers['set-cookie'] as unknown as string[];
    const access = cookies.find((c) => c.startsWith('access_token='));
    expect(access).toBeDefined();
    // httpOnly is the entire point: it keeps the token away from any XSS payload.
    expect(access).toMatch(/HttpOnly/i);
    expect(access).toMatch(/SameSite=Lax/i);
  });

  it('never stores the password in plaintext', async () => {
    await signUpCustomer(app, { email: 'hash@example.com' });

    const stored = await UserModel.findOne({ email: 'hash@example.com' }).select('+password');
    expect(stored?.password).not.toBe(STRONG_PASSWORD);
    expect(stored?.password).toMatch(/^\$2[aby]\$/);
  });

  it('rejects a duplicate username', async () => {
    const { email } = await signUpCustomer(app, { username: 'taken', email: 'first@example.com' });
    const client = await createClient(app);

    const response = await client
      .post('/api/auth/register')
      .send({ username: 'taken', email: 'second@example.com', password: STRONG_PASSWORD })
      .expect(409);

    expect(response.body.error.code).toBe('DUPLICATE_FIELD');
    expect(response.body.error.details.field).toBe('username');
    expect(email).toBeTruthy();
  });

  it('rejects a duplicate email', async () => {
    await signUpCustomer(app, { username: 'first', email: 'dupe@example.com' });
    const client = await createClient(app);

    const response = await client
      .post('/api/auth/register')
      .send({ username: 'second', email: 'dupe@example.com', password: STRONG_PASSWORD })
      .expect(409);

    expect(response.body.error.details.field).toBe('email');
  });

  it('rejects a weak password with a field-level message', async () => {
    const client = await createClient(app);

    const response = await client
      .post('/api/auth/register')
      .send({ username: 'weakling', email: 'weak@example.com', password: 'short' })
      .expect(422);

    const fields = response.body.error.details as { field: string; message: string }[];
    expect(fields.some((f) => f.field === 'password')).toBe(true);
  });

  it('rejects a malformed email', async () => {
    const client = await createClient(app);
    await client
      .post('/api/auth/register')
      .send({ username: 'bademail', email: 'not-an-email', password: STRONG_PASSWORD })
      .expect(422);
  });

  it('ignores unknown fields instead of persisting them', async () => {
    const client = await createClient(app);

    // `role: admin` in the body must not escalate the new account.
    await client
      .post('/api/auth/register')
      .send({
        username: 'sneaky',
        email: 'sneaky@example.com',
        password: STRONG_PASSWORD,
        role: 'admin',
      })
      .expect(422);

    const created = await UserModel.findOne({ email: 'sneaky@example.com' }).lean();
    expect(created).toBeNull();
  });
});

describe('POST /api/auth/login', () => {
  it('signs in with the username', async () => {
    await signUpCustomer(app, { username: 'gautam', email: 'gautam@example.com' });
    const client = await createClient(app);

    const response = await client
      .post('/api/auth/login')
      .send({ usernameOrEmail: 'gautam', password: STRONG_PASSWORD })
      .expect(200);

    expect(response.body.user.username).toBe('gautam');
  });

  it('signs in with the email', async () => {
    await signUpCustomer(app, { username: 'byemail', email: 'byemail@example.com' });
    const client = await createClient(app);

    await client
      .post('/api/auth/login')
      .send({ usernameOrEmail: 'byemail@example.com', password: STRONG_PASSWORD })
      .expect(200);
  });

  it('refuses an operator-shaped login body instead of querying with it', async () => {
    await signUpCustomer(app, { username: 'victim', email: 'victim@example.com' });
    const client = await createClient(app);

    // The classic NoSQL bypass: `{$ne: null}` matches every document, so a
    // filter that reached MongoDB with these values would authenticate anyone.
    // Mongoose's sanitizeFilter is off (config/db.ts explains why), so the
    // Zod schema is the thing standing between this body and the database.
    await client
      .post('/api/auth/login')
      .send({ usernameOrEmail: { $ne: null }, password: { $ne: null } })
      .expect(422);
    await client
      .post('/api/auth/login')
      .send({ usernameOrEmail: { $gt: '' }, password: { $regex: '.*' } })
      .expect(422);
  });

  it('returns the same error for an unknown account and a wrong password', async () => {
    await signUpCustomer(app, { username: 'realuser', email: 'realuser@example.com' });
    const client = await createClient(app);

    const unknown = await client
      .post('/api/auth/login')
      .send({ usernameOrEmail: 'nobody@example.com', password: STRONG_PASSWORD })
      .expect(401);

    const wrongPassword = await client
      .post('/api/auth/login')
      .send({ usernameOrEmail: 'realuser@example.com', password: 'Wr0ngPassword!' })
      .expect(401);

    // Identical wording and code: the response must not reveal whether an
    // account exists, or the endpoint becomes a user enumeration oracle.
    expect(unknown.body.error.message).toBe(wrongPassword.body.error.message);
    expect(unknown.body.error.code).toBe(wrongPassword.body.error.code);
  });

  it('is not vulnerable to NoSQL operator injection', async () => {
    await signUpCustomer(app, { username: 'victim', email: 'victim@example.com' });
    const client = await createClient(app);

    // sanitizeFilter strips $ne from the query, so this must not match anyone.
    const response = await client
      .post('/api/auth/login')
      .send({ usernameOrEmail: { $ne: null }, password: { $ne: null } })
      .expect(422);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('records the sign-in time', async () => {
    const { email } = await signUpCustomer(app, { email: 'stamp@example.com' });
    const client = await createClient(app);

    await UserModel.updateOne({ email }, { $set: { lastLoginAt: null } });
    await client
      .post('/api/auth/login')
      .send({ usernameOrEmail: email, password: STRONG_PASSWORD })
      .expect(200);

    const user = await UserModel.findOne({ email }).lean();
    expect(user?.lastLoginAt).toBeInstanceOf(Date);
  });
});

describe('session lifecycle', () => {
  it('GET /api/auth/me returns the signed-in user', async () => {
    const { client, email } = await signUpCustomer(app, { email: 'me@example.com' });

    const response = await client.get('/api/auth/me').expect(200);
    expect(response.body.user.email).toBe(email);
  });

  it('GET /api/auth/me rejects an anonymous request', async () => {
    await request(app).get('/api/auth/me').expect(401);
  });

  it('rotates the refresh token and revokes the presented one', async () => {
    const { client, registerResponse } = await signUpCustomer(app, { email: 'rotate@example.com' });

    // The session issued at registration holds the original refresh token.
    const original = (registerResponse.headers['set-cookie'] as string[]) ?? [];
    const rotated = await client.post('/api/auth/refresh').expect(200);
    const next = (rotated.headers['set-cookie'] as unknown as string[]) ?? [];

    // Rotation must hand back a genuinely different token.
    expect(readCookie(next, 'refresh_token')).not.toBe(readCookie(original, 'refresh_token'));

    // Replaying the original must now fail. It is still unexpired and its
    // signature is still valid, so only the revocation check can catch it.
    // Without this, a stolen refresh token would work forever.
    await replaySession({ headers: { 'set-cookie': original } }, '/api/auth/refresh').expect(401);
  });

  it('rejects a tampered refresh token', async () => {
    const { registerResponse } = await signUpCustomer(app, { email: 'tamper@example.com' });

    const cookies = (registerResponse.headers['set-cookie'] as string[]) ?? [];
    const forged = cookies
      .map((cookie) => cookie.split(';')[0] ?? '')
      // Flip the tail of the signature: the header, payload and expiry all
      // still look plausible, so only real signature verification catches it.
      .map((pair) => (pair.startsWith('refresh_token=') ? `${pair.slice(0, -3)}xyz` : pair))
      .join('; ');

    await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', forged)
      .set('X-CSRF-Token', readCookie(cookies, 'csrf_token') ?? '')
      .expect(401);
  });

  it('clears the session on logout', async () => {
    const { client } = await signUpCustomer(app, { email: 'logout@example.com' });

    await client.post('/api/auth/logout').expect(200);
    await client.get('/api/auth/me').expect(401);
  });

  it('revokes every session when the password changes', async () => {
    const { client, email } = await signUpCustomer(app, { email: 'rotateall@example.com' });

    const before = await refreshTokenModel.countDocuments({ revokedAt: null });
    await client
      .post('/api/auth/change-password')
      .send({ currentPassword: STRONG_PASSWORD, newPassword: 'N3wPassword!' })
      .expect(200);

    const after = await refreshTokenModel.countDocuments({ revokedAt: null });
    expect(after).toBeLessThan(before);

    // The old password no longer works, the new one does.
    const fresh = await createClient(app);
    await fresh
      .post('/api/auth/login')
      .send({ usernameOrEmail: email, password: STRONG_PASSWORD })
      .expect(401);
    await fresh
      .post('/api/auth/login')
      .send({ usernameOrEmail: email, password: 'N3wPassword!' })
      .expect(200);
  });

  it('refuses a password change when the current password is wrong', async () => {
    const { client } = await signUpCustomer(app, { email: 'nopwchange@example.com' });

    await client
      .post('/api/auth/change-password')
      .send({ currentPassword: 'Wr0ngPassword!', newPassword: 'N3wPassword!' })
      .expect(401);
  });
});

/**
 * Replays a previously issued session by hand, carrying the CSRF pair from the
 * same response. Without a valid CSRF header the request is rejected by the
 * middleware before it ever reaches the refresh logic, which would make this
 * test pass for the wrong reason.
 */
const replaySession = (response: { headers: Record<string, unknown> }, url: string) => {
  const cookies = (response.headers['set-cookie'] as string[]) ?? [];
  const csrf = readCookie(cookies, 'csrf_token') ?? '';

  return request(app)
    .post(url)
    .set('Cookie', cookies.map((cookie) => cookie.split(';')[0] ?? '').join('; '))
    .set('X-CSRF-Token', csrf);
};

describe('GET /api/auth/refresh', () => {
  it('reports no session rather than throwing when the cookie is absent', async () => {
    const client = await createClient(app);
    const response = await client.post('/api/auth/refresh').expect(401);

    expect(response.body.error.code).toBe('NO_SESSION');
  });
});

describe('admin enforcement', () => {
  it('refuses an admin-only route to a normal customer', async () => {
    const { client } = await signUpCustomer(app, { email: 'notadmin@example.com' });
    await client.get('/api/admin/orders').expect(403);
  });

  it('allows an admin through', async () => {
    const { client } = await createAdmin(app);
    await client.get('/api/admin/orders').expect(200);
  });
});

describe('cookie handling', () => {
  it('scopes the refresh cookie to the auth routes and marks it Strict', async () => {
    const { email } = await signUpCustomer(app, { email: 'scoped@example.com' });
    const client = await createClient(app);

    const response = await client
      .post('/api/auth/login')
      .send({ usernameOrEmail: email, password: STRONG_PASSWORD })
      .expect(200);

    const cookies = (response.headers['set-cookie'] as unknown as string[]) ?? [];
    const refresh = cookies.find((cookie) => cookie.startsWith('refresh_token='));

    expect(refresh).toBeDefined();
    // Scoping the refresh cookie to /api/auth means it is never attached to
    // ordinary navigation, which shrinks the window for CSRF replay.
    expect(refresh).toMatch(/Path=\/api\/auth/i);
    expect(refresh).toMatch(/SameSite=Strict/i);
    expect(refresh).toMatch(/HttpOnly/i);
  });

  it('leaves the CSRF cookie readable but the session cookies httpOnly', async () => {
    const { email } = await signUpCustomer(app, { email: 'cookieflags@example.com' });
    const client = await createClient(app);

    const response = await client
      .post('/api/auth/login')
      .send({ usernameOrEmail: email, password: STRONG_PASSWORD })
      .expect(200);

    const cookies = (response.headers['set-cookie'] as unknown as string[]) ?? [];
    const csrf = cookies.find((cookie) => cookie.startsWith('csrf_token='));
    const access = cookies.find((cookie) => cookie.startsWith('access_token='));

    // The client has to read the CSRF cookie to echo it back in a header.
    expect(csrf).toBeDefined();
    expect(csrf).not.toMatch(/HttpOnly/i);
    // The session tokens must be unreachable from any injected script.
    expect(access).toMatch(/HttpOnly/i);
  });

  it('expires the session cookies on sign out', async () => {
    const { client } = await signUpCustomer(app, { email: 'expiry@example.com' });

    const response = await client.post('/api/auth/logout').expect(200);
    const cookies = (response.headers['set-cookie'] as unknown as string[]) ?? [];

    const access = cookies.find((cookie) => cookie.startsWith('access_token='));
    // An empty value plus a past Expires is how a cookie is deleted.
    expect(access).toBeDefined();
    expect(access).toMatch(/access_token=;/);
  });
});
