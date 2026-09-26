import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PwaPrompts } from '../components/layout/PwaPrompts';
import { PWA_UPDATE_AVAILABLE } from '../lib/pwaEvents';

/**
 * The install prompt only exists because of a browser event Chromium fires at
 * its own discretion, so the behaviour worth locking down is the lifecycle:
 * hidden until the event arrives, gone for good once shown, and never repeated
 * after the shopper said no.
 */

/** Dispatches through act so the state update has landed before the assertion. */
const emit = (event: Event): void => {
  act(() => {
    window.dispatchEvent(event);
  });
};

/** Stands in for the event Chromium hands us, which has no type in lib.dom. */
const fireInstallPrompt = (): { prompt: ReturnType<typeof vi.fn> } => {
  const prompt = vi.fn().mockResolvedValue(undefined);
  emit(
    Object.assign(new Event('beforeinstallprompt'), {
      prompt,
      userChoice: Promise.resolve({ outcome: 'accepted', platform: 'web' }),
    }),
  );

  return { prompt };
};

const installButton = () => screen.queryByRole('button', { name: /install app/i });

describe('PwaPrompts', () => {
  it('stays out of the way until the browser says the app is installable', () => {
    render(<PwaPrompts />);

    expect(installButton()).not.toBeInTheDocument();
  });

  it('offers the install once beforeinstallprompt fires', async () => {
    render(<PwaPrompts />);
    fireInstallPrompt();

    expect(await screen.findByRole('button', { name: /install app/i })).toBeInTheDocument();
  });

  it('asks the browser for its own dialog and then stops asking', async () => {
    const user = userEvent.setup();
    render(<PwaPrompts />);
    const { prompt } = fireInstallPrompt();

    await user.click(await screen.findByRole('button', { name: /install app/i }));

    expect(prompt).toHaveBeenCalledOnce();
    // Chromium allows one prompt per engagement, so the banner must not reappear.
    expect(installButton()).not.toBeInTheDocument();
  });

  it('does not offer the install again after it is dismissed', async () => {
    const user = userEvent.setup();
    render(<PwaPrompts />);
    fireInstallPrompt();

    await user.click(await screen.findByRole('button', { name: /dismiss install prompt/i }));
    expect(installButton()).not.toBeInTheDocument();

    // A later visit, or a second engagement in the same one, stays quiet.
    fireInstallPrompt();
    expect(installButton()).not.toBeInTheDocument();
  });

  it('hides the install offer once the app is installed', () => {
    render(<PwaPrompts />);
    fireInstallPrompt();
    expect(installButton()).toBeInTheDocument();

    emit(new Event('appinstalled'));

    expect(installButton()).not.toBeInTheDocument();
  });

  it('announces a waiting update and reloads on request', async () => {
    const user = userEvent.setup();
    const applyUpdate = vi.fn();
    window.addEventListener('gautam-store:pwa-apply-update', applyUpdate);
    render(<PwaPrompts />);

    emit(new Event(PWA_UPDATE_AVAILABLE));

    expect(await screen.findByText(/new version/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^reload$/i }));

    expect(applyUpdate).toHaveBeenCalledOnce();
    window.removeEventListener('gautam-store:pwa-apply-update', applyUpdate);
  });

  it('lets a waiting update be postponed without reloading the page', async () => {
    const user = userEvent.setup();
    const applyUpdate = vi.fn();
    window.addEventListener('gautam-store:pwa-apply-update', applyUpdate);
    render(<PwaPrompts />);

    emit(new Event(PWA_UPDATE_AVAILABLE));
    await user.click(await screen.findByRole('button', { name: /later/i }));

    expect(applyUpdate).not.toHaveBeenCalled();
    window.removeEventListener('gautam-store:pwa-apply-update', applyUpdate);
  });
});
