import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { CartIcon, CloseIcon, MenuIcon, SearchIcon, UserIcon } from '../icons';

/** Focuses an element when it opens, and returns focus on close. */
const useFocusOnOpen = <T extends HTMLElement>(isOpen: boolean) => {
  const ref = useRef<T>(null);

  useEffect(() => {
    if (isOpen) ref.current?.focus();
  }, [isOpen]);

  return ref;
};

const navLinkClass = ({ isActive }: { isActive: boolean }): string =>
  `rounded-md px-3 py-2 text-sm font-medium transition ${
    isActive ? 'bg-white/70 text-ink-950' : 'text-ink-800 hover:bg-white/50 hover:text-ink-950'
  }`;

/*
 * The navigation sits on the yellow bar, so the shared `.btn-ghost` hover fill
 * (a cool grey) would look muddy there. These two keep the same behaviour with
 * a warm white instead.
 */
const barGhost =
  'rounded-lg px-3 py-2 text-sm font-medium text-ink-800 transition hover:bg-white/60';
const barIconButton = 'rounded-lg p-2 text-ink-900 transition hover:bg-white/60';

export const Header = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [term, setTerm] = useState('');
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { itemCount, open } = useCart();

  const menuRef = useFocusOnOpen<HTMLDivElement>(isMenuOpen);

  // Keep the box in sync when the shopper navigates back from a search.
  useEffect(() => {
    setTerm(searchParams.get('search') ?? '');
  }, [searchParams]);

  useEffect(() => {
    if (!isMenuOpen) return undefined;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsMenuOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isMenuOpen]);

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = term.trim();
    navigate(trimmed ? `/shop?search=${encodeURIComponent(trimmed)}` : '/shop');
    setIsMenuOpen(false);
  };

  return (
    // viewport-fit=cover lets the installed app paint under the notch, so the
    // sticky header carries its own top inset. env() resolves to 0 in browsers
    // without a cutout, which keeps the desktop layout unchanged.
    <header className="sticky top-0 z-40" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      {/* The announcement bar the original design ran above the navigation. It is
          a static line rather than a scrolling marquee: the movement added
          nothing here and fought the reduced-motion preference. */}
      <div className="bg-brand-700 text-white">
        <p className="container-page py-2 text-center text-xs font-semibold tracking-wide sm:text-sm">
          Elevating Your Online Shopping Experience
        </p>
      </div>

      <div className="border-b border-sun-600/30 bg-sun-400/95 backdrop-blur">
        <div className="container-page">
          <div className="flex h-16 items-center gap-3">
            <button
              type="button"
              className={`${barIconButton} -ml-2 lg:hidden`}
              onClick={() => setIsMenuOpen((open) => !open)}
              aria-expanded={isMenuOpen}
              aria-controls="mobile-navigation"
              aria-label={isMenuOpen ? 'Close menu' : 'Open menu'}
            >
              {isMenuOpen ? <CloseIcon className="h-6 w-6" /> : <MenuIcon className="h-6 w-6" />}
            </button>

            <Link to="/" className="flex items-center gap-2 font-bold tracking-tight text-ink-950">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-700 text-base text-white">
                G
              </span>
              <span className="hidden sm:inline">Gautam Store</span>
            </Link>

            <nav aria-label="Categories" className="ml-4 hidden items-center gap-1 lg:flex">
              <NavLink to="/shop" end className={navLinkClass}>
                All products
              </NavLink>
              <NavLink to="/shop?category=smartphones" className={navLinkClass}>
                Electronics
              </NavLink>
              <NavLink to="/shop?category=skincare" className={navLinkClass}>
                Beauty
              </NavLink>
              <NavLink to="/shop?category=groceries" className={navLinkClass}>
                Groceries
              </NavLink>
            </nav>

            <form
              onSubmit={submitSearch}
              role="search"
              className="ml-auto hidden max-w-xs flex-1 md:block"
            >
              <label htmlFor="site-search" className="sr-only">
                Search products
              </label>
              <div className="relative">
                <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
                <input
                  id="site-search"
                  type="search"
                  value={term}
                  onChange={(event) => setTerm(event.target.value)}
                  placeholder="Search products…"
                  className="input py-2 pl-9"
                />
              </div>
            </form>

            <div className="ml-auto flex items-center gap-1 md:ml-0">
              {isAuthenticated ? (
                <div className="hidden items-center gap-1 sm:flex">
                  {isAdmin ? (
                    <NavLink to="/admin/orders" className={barGhost}>
                      Admin
                    </NavLink>
                  ) : null}
                  <NavLink to="/account" className={barGhost}>
                    {user?.username}
                  </NavLink>
                  <button type="button" onClick={() => void logout()} className={barGhost}>
                    Sign out
                  </button>
                </div>
              ) : (
                <div className="hidden items-center gap-1 sm:flex">
                  <Link to="/login" className={barGhost}>
                    <UserIcon className="h-4 w-4" />
                    Sign in
                  </Link>
                  <Link to="/register" className="btn-primary px-3 py-2 text-sm">
                    Create account
                  </Link>
                </div>
              )}

              <button
                type="button"
                onClick={open}
                className={`${barIconButton} relative`}
                aria-label={`Cart, ${itemCount} items`}
              >
                <CartIcon className="h-6 w-6" />
                {itemCount > 0 ? (
                  <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-brand-700 px-1 text-[11px] font-bold text-white">
                    {itemCount > 99 ? '99+' : itemCount}
                  </span>
                ) : null}
              </button>
            </div>
          </div>
        </div>
      </div>

      {isMenuOpen ? (
        <div
          id="mobile-navigation"
          ref={menuRef}
          tabIndex={-1}
          className="border-t border-sun-600/30 bg-sun-300 lg:hidden"
        >
          <div className="container-page space-y-3 py-4">
            <form onSubmit={submitSearch} role="search">
              <label htmlFor="mobile-search" className="sr-only">
                Search products
              </label>
              <input
                id="mobile-search"
                type="search"
                value={term}
                onChange={(event) => setTerm(event.target.value)}
                placeholder="Search products…"
                className="input"
              />
            </form>

            <nav aria-label="Mobile" className="grid gap-1">
              <NavLink to="/shop" end onClick={() => setIsMenuOpen(false)} className={navLinkClass}>
                All products
              </NavLink>
              <NavLink
                to="/shop?category=smartphones"
                onClick={() => setIsMenuOpen(false)}
                className={navLinkClass}
              >
                Electronics
              </NavLink>
              <NavLink
                to="/shop?category=laptops"
                onClick={() => setIsMenuOpen(false)}
                className={navLinkClass}
              >
                Laptops
              </NavLink>
              <NavLink
                to="/shop?category=skincare"
                onClick={() => setIsMenuOpen(false)}
                className={navLinkClass}
              >
                Beauty
              </NavLink>
              <NavLink
                to="/shop?category=groceries"
                onClick={() => setIsMenuOpen(false)}
                className={navLinkClass}
              >
                Groceries
              </NavLink>
              <NavLink
                to="/shop?category=home-decoration"
                onClick={() => setIsMenuOpen(false)}
                className={navLinkClass}
              >
                Home
              </NavLink>
            </nav>

            <div className="flex gap-2 border-t border-sun-600/40 pt-3">
              {isAuthenticated ? (
                <>
                  <Link
                    to="/account"
                    onClick={() => setIsMenuOpen(false)}
                    className="btn-secondary flex-1"
                  >
                    My account
                  </Link>
                  {isAdmin ? (
                    <Link
                      to="/admin/orders"
                      onClick={() => setIsMenuOpen(false)}
                      className="btn-secondary flex-1"
                    >
                      Admin
                    </Link>
                  ) : null}
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setIsMenuOpen(false)}
                    className="btn-secondary flex-1"
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setIsMenuOpen(false)}
                    className="btn-primary flex-1"
                  >
                    Create account
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
};

export const Footer = () => (
  // Bottom inset for the iOS home indicator in the installed app; env() is 0
  // everywhere else.
  <footer
    className="mt-20 bg-sun-400 text-ink-900"
    style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
  >
    <div className="container-page grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-4">
      <div>
        <div className="flex items-center gap-2 font-bold text-ink-950">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-700 text-base text-white">
            G
          </span>
          Gautam Store
        </div>
        <p className="mt-3 text-sm text-ink-800">
          Electronics, beauty, groceries and home essentials with fast delivery and secure checkout.
        </p>
      </div>

      <div>
        <h2 className="text-sm font-semibold text-ink-950">Shop</h2>
        <ul className="mt-3 space-y-2 text-sm text-ink-800">
          <li>
            <Link to="/shop" className="hover:text-brand-800">
              All products
            </Link>
          </li>
          <li>
            <Link to="/shop?category=smartphones" className="hover:text-brand-800">
              Smartphones
            </Link>
          </li>
          <li>
            <Link to="/shop?category=laptops" className="hover:text-brand-800">
              Laptops
            </Link>
          </li>
          <li>
            <Link to="/shop?category=groceries" className="hover:text-brand-800">
              Groceries
            </Link>
          </li>
        </ul>
      </div>

      <div>
        <h2 className="text-sm font-semibold text-ink-950">Account</h2>
        <ul className="mt-3 space-y-2 text-sm text-ink-800">
          <li>
            <Link to="/account" className="hover:text-brand-800">
              My orders
            </Link>
          </li>
          <li>
            <Link to="/cart" className="hover:text-brand-800">
              Cart
            </Link>
          </li>
          <li>
            <Link to="/login" className="hover:text-brand-800">
              Sign in
            </Link>
          </li>
        </ul>
      </div>

      <div>
        <h2 className="text-sm font-semibold text-ink-950">Contact</h2>
        <ul className="mt-3 space-y-2 text-sm text-ink-800">
          <li>hello@gautamstore.com</li>
          <li>+977 1 234 5678</li>
          <li>Kathmandu, Nepal</li>
        </ul>
      </div>
    </div>

    <div className="border-t border-sun-600/40 py-6">
      <p className="container-page text-center text-xs font-medium text-ink-800">
        © {new Date().getFullYear()} Gautam Store. A demonstration storefront.
      </p>
    </div>
  </footer>
);
