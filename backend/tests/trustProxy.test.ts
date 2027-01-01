import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';

/**
 * TRUST_PROXY reaches the process as a string, and Express reads the string '1'
 * as an IP address rather than one hop. When that happens the forwarded client
 * address is ignored and the rate limiter throttles every visitor together.
 */
describe('TRUST_PROXY', () => {
  it('reads a numeric value as a hop count, so req.ip is the real client', () => {
    const app = createApp();
    expect(app.get('trust proxy')).toBe(1);
  });

  it('recognises the service own https origin behind a TLS-terminating proxy', async () => {
    await request(createApp())
      .get('/api/products')
      .set('Host', 'shop.example.com')
      .set('X-Forwarded-Proto', 'https')
      .set('Origin', 'https://shop.example.com')
      .expect(200);
  });
});
