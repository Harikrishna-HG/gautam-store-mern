import { useCallback, useEffect, useState } from 'react';
import { CloseIcon, DownloadIcon, RefreshIcon } from '../icons';
import { useInstallPrompt } from '../../hooks/useInstallPrompt';
import { PWA_APPLY_UPDATE, PWA_UPDATE_AVAILABLE, emitPwaEvent } from '../../lib/pwaEvents';

/**
 * The two prompts that belong to the app being installable: an invitation to
 * install it, and an offer to move to a new deploy.
 *
 * Both sit in the document flow directly under the header rather than floating
 * over the page, so they push content down instead of covering a product or
 * colliding with the toast stack.
 */
export const PwaPrompts = () => {
  const { canInstall, isInstalled, promptInstall, dismiss } = useInstallPrompt();
  const [hasUpdate, setHasUpdate] = useState(false);

  useEffect(() => {
    const onUpdateAvailable = (): void => setHasUpdate(true);
    window.addEventListener(PWA_UPDATE_AVAILABLE, onUpdateAvailable);
    return () => window.removeEventListener(PWA_UPDATE_AVAILABLE, onUpdateAvailable);
  }, []);

  const applyUpdate = useCallback(() => emitPwaEvent(PWA_APPLY_UPDATE), []);

  if (!canInstall && !hasUpdate) return null;

  return (
    <>
      {hasUpdate ? (
        <div className="bg-ink-950 text-white">
          <div className="container-page flex flex-wrap items-center gap-3 py-3 text-sm">
            <RefreshIcon className="h-5 w-5 shrink-0 text-sun-300" />
            {/* role=status so the change is announced without stealing focus. */}
            <p className="flex-1" role="status">
              A new version of Gautam Store is ready.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setHasUpdate(false)}
                className="btn-ghost-dark px-3 py-1.5"
              >
                Later
              </button>
              <button type="button" onClick={applyUpdate} className="btn-sun px-3 py-1.5">
                Reload
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {canInstall && !isInstalled ? (
        <div className="border-b border-sun-600/40 bg-sun-300 text-ink-950">
          <div className="container-page flex flex-wrap items-center gap-3 py-3 text-sm">
            <DownloadIcon className="h-5 w-5 shrink-0 text-brand-800" />
            <p className="flex-1" role="status">
              Add Gautam Store to your home screen for a faster, app-like visit.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void promptInstall()}
                className="btn-primary px-3 py-1.5"
              >
                Install app
              </button>
              <button
                type="button"
                onClick={dismiss}
                className="rounded-lg p-1.5 text-ink-800 transition hover:bg-white/60"
                aria-label="Dismiss install prompt"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
};
