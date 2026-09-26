import { defineConfig } from '@vite-pwa/assets-generator/config';

/**
 * Regenerates the installed-app icons from public/app-icon.svg.
 *
 * The presets ship a 30% padding and a white background, which is right for a
 * transparent line-art favicon but wrong here: the source is already a solid
 * brand square that fills its canvas, so any padding would show a white border
 * around it on a home screen. Every size is therefore generated at 0% padding
 * with `cover`, which is an exact fit for a square source and only differs from
 * `contain` if the source is ever changed to a non-square image.
 *
 * Outputs land next to the source, in public/, and are committed so a plain
 * `npm run build` never needs this tool (or its native sharp dependency).
 */
const BRAND_BACKGROUND = { fit: 'cover', background: '#c2410c' } as const;

export default defineConfig({
  images: 'public/app-icon.svg',
  manifestIconsEntry: true,
  preset: {
    // The 192 and 512 pair Chromium requires for installability, plus the
    // sizes a browser tab and a Windows shortcut ask for.
    transparent: {
      sizes: [64, 192, 512],
      favicons: [[48, 'favicon.ico']],
      padding: 0,
      resizeOptions: { ...BRAND_BACKGROUND },
    },
    // Android crops a maskable icon to a circle inscribed in the middle 80%.
    maskable: {
      sizes: [512],
      padding: 0,
      resizeOptions: { ...BRAND_BACKGROUND },
    },
    // iOS "Add to Home Screen" ignores the manifest and reads this one.
    apple: {
      sizes: [180],
      padding: 0,
      resizeOptions: { ...BRAND_BACKGROUND },
    },
  },
});
