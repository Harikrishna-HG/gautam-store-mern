import { Outlet, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { Footer, Header } from './Header';
import { CartDrawer } from './CartDrawer';
import { PwaPrompts } from './PwaPrompts';

/**
 * Moves focus to the top on navigation. Without this a shopper who scrolls to
 * the bottom of the catalogue and opens a product would land mid-page.
 */
const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);
  return null;
};

export const AppShell = () => (
  <>
    <ScrollToTop />
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-ink-950 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to content
      </a>

      <Header />

      {/* In the flow rather than floating, so a prompt can never cover a
          product, and it sits above main so a screen reader reaches it first. */}
      <PwaPrompts />

      <main id="main" className="flex-1">
        <Outlet />
      </main>

      <Footer />
      <CartDrawer />
    </div>
  </>
);
