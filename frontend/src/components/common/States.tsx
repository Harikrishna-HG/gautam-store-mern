import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AlertIcon, PackageIcon, SearchIcon } from '../icons';

export const EmptyState = ({
  title,
  message,
  action,
  icon = 'package',
}: {
  title: string;
  message: string;
  action?: ReactNode;
  icon?: 'package' | 'search';
}) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-ink-200 px-6 py-16 text-center">
    <span className="mb-4 rounded-full bg-ink-100 p-3 text-ink-500">
      {icon === 'search' ? <SearchIcon className="h-6 w-6" /> : <PackageIcon className="h-6 w-6" />}
    </span>
    <h3 className="text-base font-semibold text-ink-900">{title}</h3>
    <p className="mt-1 max-w-sm text-sm text-ink-500">{message}</p>
    {action ? <div className="mt-5">{action}</div> : null}
  </div>
);

export const ErrorState = ({
  title = 'Something went wrong',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) => (
  <div
    role="alert"
    className="flex flex-col items-center justify-center rounded-xl border border-red-200 bg-red-50 px-6 py-12 text-center"
  >
    <span className="mb-3 rounded-full bg-red-100 p-3 text-red-600">
      <AlertIcon className="h-6 w-6" />
    </span>
    <h3 className="text-base font-semibold text-red-900">{title}</h3>
    <p className="mt-1 max-w-sm text-sm text-red-700">{message}</p>
    {onRetry ? (
      <button type="button" onClick={onRetry} className="btn-secondary mt-5">
        Try again
      </button>
    ) : null}
  </div>
);

/** A 404 that keeps the shopper inside the site rather than at a dead end. */
export const NotFound = () => (
  <div className="container-page flex flex-col items-center justify-center py-24 text-center">
    <p className="text-sm font-semibold uppercase tracking-widest text-brand-700">Error 404</p>
    <h1 className="mt-3 text-3xl font-bold tracking-tight text-ink-950 sm:text-4xl">
      We could not find that page
    </h1>
    <p className="mt-3 max-w-md text-ink-500">
      The link may be broken, or the product may have been removed from the store.
    </p>
    <div className="mt-8 flex flex-wrap justify-center gap-3">
      <Link to="/" className="btn-primary">
        Back to home
      </Link>
      <Link to="/shop" className="btn-secondary">
        Browse the catalogue
      </Link>
    </div>
  </div>
);
