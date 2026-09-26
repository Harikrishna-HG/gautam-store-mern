/**
 * The bridge between the service worker registration and the UI.
 *
 * `virtual:pwa-register` can only be imported from the browser entry point, so
 * it lives behind src/lib/pwa.ts. Everything else talks to it through these
 * window events, which keeps the Workbox module out of the component tree and
 * out of the test run.
 */

/** A new build is installed and waiting for the shopper to accept it. */
export const PWA_UPDATE_AVAILABLE = 'gautam-store:pwa-update-available';

/** The shell has been cached and the app will now open without a network. */
export const PWA_OFFLINE_READY = 'gautam-store:pwa-offline-ready';

/** The shopper accepted the update: activate it and reload. */
export const PWA_APPLY_UPDATE = 'gautam-store:pwa-apply-update';

export const emitPwaEvent = (name: string): void => {
  window.dispatchEvent(new Event(name));
};
