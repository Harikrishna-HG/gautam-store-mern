import { registerSW } from 'virtual:pwa-register';
import {
  PWA_APPLY_UPDATE,
  PWA_OFFLINE_READY,
  PWA_UPDATE_AVAILABLE,
  emitPwaEvent,
} from './pwaEvents';

/**
 * Registers the service worker that makes the storefront installable.
 *
 * Called from main.tsx only, which matters twice over: the entry point is the
 * one module the test suite never imports, so jsdom never sees
 * `navigator.serviceWorker`, and in development the worker is skipped entirely
 * so Vite's hot reload is not served from a cache. Use `npm run preview` to
 * exercise the real thing.
 *
 * The plugin's callbacks are re-emitted as window events rather than imported
 * into a component, so the Workbox module stays out of the React tree.
 */
export const registerPwa = (): void => {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;

  const updateServiceWorker = registerSW({
    // Check for a new build as soon as the app loads rather than on unload,
    // which mobile Safari frequently never reaches.
    immediate: true,
    onNeedRefresh() {
      emitPwaEvent(PWA_UPDATE_AVAILABLE);
    },
    onOfflineReady() {
      emitPwaEvent(PWA_OFFLINE_READY);
    },
  });

  window.addEventListener(PWA_APPLY_UPDATE, () => {
    // Passing true reloads the page once the new worker has taken over, so the
    // shopper sees the version that was just accepted rather than a half-updated
    // mix of old and new chunks.
    void updateServiceWorker(true);
  });
};
