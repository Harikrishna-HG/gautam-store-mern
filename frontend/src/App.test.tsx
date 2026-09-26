import { StrictMode } from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { buildProduct } from './test/factories';

const emptyMeta = { page: 1, limit: 24, total: 0, totalPages: 0, hasNext: false, hasPrev: false };

/** Answers the handful of endpoints the shell touches on first paint. */
const stubApi = () => {
  const product = buildProduct();

  return vi.fn((url: string) => {
    const path = String(url).split('?')[0];

    const body = (() => {
      if (path === '/api/auth/me')
        return {
          user: { id: 'u1', username: 'demo', email: 'demo@example.com', role: 'customer' },
        };
      if (path === '/api/categories')
        return { data: [{ _id: 'c1', id: 'c1', name: 'Audio', slug: 'audio' }] };
      if (path === '/api/products/brands') return { data: ['Aurora'] };
      if (path === '/api/products')
        return { data: [product], meta: { ...emptyMeta, total: 1, totalPages: 1 } };
      if (path === '/api/orders') return { data: [], meta: emptyMeta };
      return {};
    })();

    return Promise.resolve({ ok: true, status: 200, json: async () => body } as Response);
  });
};

describe('App', () => {
  beforeEach(() => {
    // The shell remembers the last route so a refresh lands where you were.
    window.history.pushState({}, '', '/');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders the storefront shell and the home page', async () => {
    vi.stubGlobal('fetch', stubApi());

    render(<App />);

    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { level: 1, name: /everything you need/i }),
    ).toBeInTheDocument();
  });

  it('shows the orange brand announcement and the hero banner', async () => {
    vi.stubGlobal('fetch', stubApi());

    render(<App />);

    // The line the original design ran above the navigation, now static.
    expect(
      await screen.findByText(/elevating your online shopping experience/i),
    ).toBeInTheDocument();

    const banner = screen.getByRole('img', { name: /shoppers browsing/i });
    // Served from public/ rather than hot-linked, so it cannot expire.
    expect(banner).toHaveAttribute('src', '/images/hero-banner.jpg');
    // Intrinsic size declared, so the hero does not reflow while it loads.
    expect(banner).toHaveAttribute('width', '1400');
    expect(banner).toHaveAttribute('height', '800');

    // The advertised threshold has to match what the API actually charges.
    expect(screen.getAllByText(/free delivery over \$100/i).length).toBeGreaterThan(0);
    expect(screen.queryByText(/\$500/)).not.toBeInTheDocument();
  });

  it('renders the 404 page for an unknown route', async () => {
    vi.stubGlobal('fetch', stubApi());
    window.history.pushState({}, '', '/no-such-page');

    render(<App />);

    expect(await screen.findByText('404')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/');
  });

  it('navigates to the catalogue from the header', async () => {
    vi.stubGlobal('fetch', stubApi());
    const user = userEvent.setup();

    render(<App />);

    const header = await screen.findByRole('banner');
    await user.click(within(header).getByRole('link', { name: 'All products' }));

    // The catalogue is a lazy chunk, so allow longer than the default wait.
    expect(
      await screen.findByRole('heading', { level: 1, name: /all products/i }, { timeout: 5000 }),
    ).toBeInTheDocument();
  });

  it('redirects a customer away from the admin area', async () => {
    vi.stubGlobal('fetch', stubApi());
    window.history.pushState({}, '', '/admin');

    render(<App />);

    // The redirect re-renders, so the query is repeated inside waitFor to
    // assert against the live DOM rather than a node React has replaced.
    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 1, name: /my account/i })).toBeInTheDocument(),
    );
    expect(screen.queryByRole('heading', { name: /admin dashboard/i })).not.toBeInTheDocument();
  });

  it('survives the StrictMode double effect the real entry point uses', async () => {
    vi.stubGlobal('fetch', stubApi());
    // main.tsx renders inside StrictMode, which mounts, tears down and remounts
    // every effect. A scroll helper that returns a value leaves React holding a
    // non-function "clean-up" and calling it blows up the whole shell, so the
    // stub returns one here to reproduce the browser's behaviour.
    const scrollTo = vi
      .spyOn(window, 'scrollTo')
      .mockImplementation((() => 'not a function') as unknown as typeof window.scrollTo);

    render(
      <StrictMode>
        <App />
      </StrictMode>,
    );

    expect(
      await screen.findByRole('heading', { level: 1, name: /everything you need/i }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/could not be displayed/i)).not.toBeInTheDocument();
    expect(scrollTo).toHaveBeenCalled();
  });
});
