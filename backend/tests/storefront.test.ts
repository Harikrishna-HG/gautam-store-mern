import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../src/app.js';

/**
 * The storefront is served from the API's own origin, which is the only reason
 * the session cookies work. These tests cover the two halves of that: a deep
 * link must resolve to the app shell, and an API path must never do so.
 */

const SHELL = '<!doctype html><html><body><div id="root"></div></body></html>';

let buildDir: string;
let app: Express;
let previous: string | undefined;

beforeAll(() => {
  // A stand-in for `frontend/dist`, so the result never depends on whether the
  // developer happens to have run a real build.
  buildDir = mkdtempSync(path.join(tmpdir(), 'storefront-'));
  mkdirSync(path.join(buildDir, 'assets'));
  writeFileSync(path.join(buildDir, 'index.html'), SHELL);
  writeFileSync(path.join(buildDir, 'sw.js'), '/* service worker */');
  writeFileSync(path.join(buildDir, 'manifest.webmanifest'), '{"name":"Gautam Store"}');
  writeFileSync(path.join(buildDir, 'assets', 'index-abc123.js'), 'export default 1;');

  previous = process.env.STOREFRONT_DIR;
  process.env.STOREFRONT_DIR = buildDir;
  app = createApp();
});

afterAll(() => {
  if (previous === undefined) delete process.env.STOREFRONT_DIR;
  else process.env.STOREFRONT_DIR = previous;
  rmSync(buildDir, { recursive: true, force: true });
});

describe('serving the storefront from the API origin', () => {
  it('answers a deep link with the app shell so the router can resolve it', async () => {
    const response = await request(app)
      .get('/product/abc123')
      .set('Accept', 'text/html')
      .expect(200);

    expect(response.text).toBe(SHELL);
    expect(response.headers['content-type']).toMatch(/text\/html/);
  });

  it('serves the shell for the account routes too', async () => {
    await request(app).get('/account/orders').set('Accept', 'text/html').expect(200);
  });

  it('never answers an API path with HTML', async () => {
    const response = await request(app)
      .get('/api/does-not-exist')
      .set('Accept', 'text/html')
      .expect(404);

    // The client asked for JSON, so an HTML body here would surface as a parse
    // error rather than as the clear 404 it is.
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('404s a missing file instead of hiding it behind the shell', async () => {
    // A module script that 404s says so plainly. Answering with HTML would fail
    // in the browser with a syntax error that points nowhere useful.
    const response = await request(app)
      .get('/assets/missing.js')
      .set('Accept', 'text/html')
      .expect(404);

    expect(response.text).not.toContain('<div id="root">');
  });

  it('does not answer a mutation with the shell', async () => {
    await request(app).post('/shop').set('Accept', 'text/html').expect(404);
  });

  it('serves the built assets', async () => {
    await request(app).get('/assets/index-abc123.js').expect(200);
  });
});

describe('cache headers for the storefront', () => {
  it('fingerprinted bundles are immutable', async () => {
    const response = await request(app).get('/assets/index-abc123.js').expect(200);

    expect(response.headers['cache-control']).toContain('immutable');
  });

  it('the shell revalidates so a deploy is picked up', async () => {
    const response = await request(app).get('/').set('Accept', 'text/html').expect(200);

    expect(response.headers['cache-control']).toBe('no-cache');
  });

  it('the manifest revalidates, because installability is judged on what is served now', async () => {
    const response = await request(app).get('/manifest.webmanifest').expect(200);

    expect(response.headers['cache-control']).toBe('no-cache');
  });

  it('the service worker is never cached, or the update prompt never appears', async () => {
    const response = await request(app).get('/sw.js').expect(200);

    expect(response.headers['cache-control']).toContain('no-store');
    // Lets the worker claim the whole origin even if it is ever moved.
    expect(response.headers['service-worker-allowed']).toBe('/');
  });
});

describe('without a build', () => {
  it('serves the API alone and 404s the site', async () => {
    const isolated = mkdtempSync(path.join(tmpdir(), 'no-build-'));
    const saved = process.env.STOREFRONT_DIR;
    process.env.STOREFRONT_DIR = isolated;

    try {
      const apiOnly = createApp();
      await request(apiOnly).get('/api/health').expect(200);
      await request(apiOnly).get('/shop').set('Accept', 'text/html').expect(404);
    } finally {
      if (saved === undefined) delete process.env.STOREFRONT_DIR;
      else process.env.STOREFRONT_DIR = saved;
      rmSync(isolated, { recursive: true, force: true });
    }
  });
});
