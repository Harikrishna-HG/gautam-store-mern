import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createClient } from './setup.js';

const app = createApp();

describe('health', () => {
  it('reports ok while the database is connected', async () => {
    const response = await request(app).get('/api/health').expect(200);

    expect(response.body.status).toBe('ok');
    expect(response.body.checks.database).toBe('connected');
    expect(response.body.uptimeSeconds).toBeGreaterThanOrEqual(0);
  });

  it('is also reachable at /health for platform probes', async () => {
    await request(app).get('/health').expect(200);
  });
});

describe('unknown routes', () => {
  it('returns a JSON 404 rather than the default HTML error page', async () => {
    const response = await request(app).get('/api/does-not-exist').expect(404);

    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });
});

describe('security headers', () => {
  it('sets helmet headers and hides the framework', async () => {
    const response = await request(app).get('/api/health').expect(200);

    expect(response.headers['x-powered-by']).toBeUndefined();
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-frame-options']).toBeDefined();
  });
});

describe('CORS', () => {
  it('allows the configured storefront origin', async () => {
    const client = await createClient(app);
    const response = await client
      .get('/api/categories')
      .set('Origin', 'http://localhost:5173')
      .expect(200);

    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(response.headers['access-control-allow-credentials']).toBe('true');
  });

  it('refuses an origin that is not on the allowlist', async () => {
    const client = await createClient(app);
    const response = await client.get('/api/categories').set('Origin', 'https://evil.example.com');

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('CORS_REJECTED');
  });
});
