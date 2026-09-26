import { useCallback, useEffect, useState } from 'react';

/**
 * The slice of `BeforeInstallPromptEvent` that Chromium actually implements.
 * The type is not in lib.dom, and the event never fires in Firefox or Safari,
 * so every consumer has to cope with its absence.
 */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISSED_KEY = 'gautam-store:install-prompt-dismissed';

const isStandalone = (): boolean =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(display-mode: standalone)').matches;

const readDismissed = (): boolean => {
  try {
    return window.localStorage.getItem(DISMISSED_KEY) === 'true';
  } catch {
    // Private browsing modes can throw on storage access. Showing the banner
    // again is a much smaller problem than crashing the storefront.
    return false;
  }
};

export interface InstallPrompt {
  /** True only while the browser is willing to show its own install dialog. */
  canInstall: boolean;
  /** True when the app is already running as an installed window. */
  isInstalled: boolean;
  promptInstall: () => Promise<void>;
  dismiss: () => void;
}

/**
 * Drives the "Install app" banner.
 *
 * Chromium fires `beforeinstallprompt` once it is both satisfied the app is
 * installable and that the visitor has actually engaged with it, so the banner
 * appearing late is the browser working correctly, not a bug. Once the prompt
 * has been shown the event cannot be re-armed, which is why the banner is not
 * brought back after a dismissal.
 */
export const useInstallPrompt = (): InstallPrompt => {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [isDismissed, setIsDismissed] = useState(readDismissed);
  const [isInstalled, setIsInstalled] = useState(isStandalone);

  useEffect(() => {
    const onBeforeInstallPrompt = (event: Event): void => {
      // Suppresses Chromium's mini-infobar so the app can ask in its own time.
      event.preventDefault();
      setDeferred(event as BeforeInstallPromptEvent);
    };

    const onAppInstalled = (): void => {
      setDeferred(null);
      setIsInstalled(true);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (!deferred) return;
    // Cleared up front: Chromium allows exactly one prompt per engagement, so
    // the banner must not linger if the shopper dismisses the dialog.
    setDeferred(null);
    await deferred.prompt();
    await deferred.userChoice;
  }, [deferred]);

  const dismiss = useCallback(() => {
    setIsDismissed(true);
    try {
      window.localStorage.setItem(DISMISSED_KEY, 'true');
    } catch {
      // See readDismissed: an undismissed banner is better than a broken page.
    }
  }, []);

  return {
    canInstall: deferred !== null && !isDismissed,
    isInstalled,
    promptInstall,
    dismiss,
  };
};
