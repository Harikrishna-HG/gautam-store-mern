/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [
      react(),
      VitePWA({
        // A new build waits for the shopper to accept it rather than reloading
        // the page underneath them, which matters when they are mid-checkout.
        registerType: 'prompt',
        // public/manifest.webmanifest is hand-written and linked from index.html,
        // so the plugin must not generate or inject one of its own.
        manifest: false,
        // main.tsx registers through src/lib/pwa.ts, which is what turns the
        // plugin's callbacks into events the UI can react to.
        injectRegister: null,
        workbox: {
          // The built shell only: HTML, JS, CSS, the icons and the banner. The
          // precache is what lets the installed app open with no network.
          globPatterns: ['**/*.{js,css,html,svg,png,ico,jpg,webmanifest}'],
          // A deep link such as /product/<id> is answered with the app shell,
          // which then routes client-side.
          navigateFallback: 'index.html',
          // ...but never for the API. A cached HTML body in place of a product
          // response would be worse than an error.
          navigateFallbackDenylist: [/^\/api(?:\/|$)/],
          cleanupOutdatedCaches: true,
          // Deliberately no runtimeCaching: catalogue data, cart and checkout
          // always go to the network, so a price or stock level can never be
          // served from a cache.
        },
        // HMR and the dev server are left alone; use `npm run preview` to
        // exercise the real service worker.
        devOptions: { enabled: false },
      }),
    ],
    server: {
      port: 5173,
      strictPort: true,
      // Proxying keeps the browser on a single origin in development, so the
      // httpOnly session cookies behave exactly as they will in production
      // instead of depending on third-party cookie rules.
      proxy: {
        '/api': {
          target: env.VITE_DEV_API_PROXY ?? 'http://localhost:5000',
          changeOrigin: true,
        },
      },
    },
    build: {
      outDir: 'dist',
      sourcemap: mode !== 'production',
      // Split the vendor libraries out so a code change does not invalidate the
      // cached framework chunk.
      rollupOptions: {
        output: {
          manualChunks: {
            react: ['react', 'react-dom', 'react-router-dom'],
          },
        },
      },
    },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: ['./vitest.setup.ts'],
      css: false,
      restoreMocks: true,
    },
  };
});
