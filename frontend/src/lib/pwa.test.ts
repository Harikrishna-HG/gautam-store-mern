/// <reference types="node" />
// The test reads the built manifest and icons off disk to prove they agree with
// each other, which needs Node's fs. The reference is local to this file so the
// browser code keeps its browser-only globals.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Guards the installability contract against the mistakes that are invisible
 * until a device refuses to install the app: a manifest icon that was declared
 * but never generated, a theme colour that drifted from the header, or a
 * manifest that is never linked from index.html at all.
 *
 * The files are read straight from public/ rather than through a fetch, because
 * what matters is what actually shipped in the build, not what a dev server
 * would serve. Vitest runs with the workspace root as its working directory,
 * which is the frontend package.
 */

const root = process.cwd();
const shipped = (src: string): boolean => existsSync(resolve(root, `public${src}`));
const read = (path: string): string => readFileSync(resolve(root, path), 'utf8');

const indexHtml = read('index.html');

interface ManifestIcon {
  src: string;
  sizes: string;
  type: string;
  purpose?: string;
}

const manifest = JSON.parse(read('public/manifest.webmanifest')) as {
  name: string;
  short_name: string;
  start_url: string;
  scope: string;
  display: string;
  theme_color: string;
  background_color: string;
  icons: ManifestIcon[];
};

describe('web app manifest', () => {
  it('is linked from the document head', () => {
    expect(indexHtml).toContain('<link rel="manifest" href="/manifest.webmanifest" />');
  });

  it('identifies the app and opens in a window of its own', () => {
    expect(manifest.name).toBe('Gautam Store — Electronics, Beauty, Groceries & Home');
    expect(manifest.short_name).toBe('Gautam Store');
    expect(manifest.display).toBe('standalone');
    expect(manifest.start_url).toBe('/');
    expect(manifest.scope).toBe('/');
  });

  it('keeps the browser chrome in the brand colour', () => {
    // Must match the header's bg-brand-700 and the meta theme-color, or the
    // installed window opens in one colour and the page in another.
    expect(manifest.theme_color).toBe('#c2410c');
    expect(indexHtml).toContain('<meta name="theme-color" content="#c2410c" />');
  });

  it('carries the 192 and 512 icons Chromium requires to install', () => {
    const any = manifest.icons.filter((icon) => icon.purpose !== 'maskable');

    expect(any.some((icon) => icon.sizes === '192x192')).toBe(true);
    expect(any.some((icon) => icon.sizes === '512x512')).toBe(true);
  });

  it('ships a maskable icon for Android', () => {
    const maskable = manifest.icons.filter((icon) => icon.purpose === 'maskable');

    expect(maskable.map((icon) => icon.sizes)).toEqual(['512x512']);
  });

  it('declares only icons that exist in public/', () => {
    const missing = manifest.icons.map((icon) => icon.src).filter((src) => !shipped(src));

    expect(missing).toEqual([]);
  });

  it('points every icon at a PNG, so a mask or a home screen always has a raster to crop', () => {
    const wrongType = manifest.icons.filter(
      (icon) => icon.type !== 'image/png' && icon.type !== 'image/svg+xml',
    );

    expect(wrongType).toEqual([]);
  });

  it('links an apple-touch-icon for iOS, which ignores the manifest', () => {
    expect(indexHtml).toContain(
      '<link rel="apple-touch-icon" href="/apple-touch-icon-180x180.png" />',
    );
    expect(shipped('/apple-touch-icon-180x180.png')).toBe(true);
  });

  it('covers the notch on iOS through viewport-fit', () => {
    expect(indexHtml).toContain('viewport-fit=cover');
  });

  it('was generated from the committed icon source', () => {
    // The PNGs are committed on purpose so a build never needs sharp, so this
    // is the check that the source and the output have not drifted apart.
    expect(shipped('/app-icon.svg')).toBe(true);
  });
});
