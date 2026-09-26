import type { ReactNode } from 'react';
import { SpinnerIcon } from '../icons';

export const Spinner = ({
  label = 'Loading',
  className = '',
}: {
  label?: string;
  className?: string;
}) => (
  <div
    role="status"
    className={`flex items-center justify-center gap-2 py-12 text-ink-500 ${className}`}
  >
    <SpinnerIcon className="h-5 w-5" />
    <span className="text-sm">{label}…</span>
  </div>
);

/** Card-shaped placeholder shown while a grid of products loads. */
export const ProductCardSkeleton = () => (
  <div className="card overflow-hidden" aria-hidden="true">
    <div className="aspect-square animate-pulse bg-ink-100" />
    <div className="space-y-2 p-4">
      <div className="h-3 w-3/4 animate-pulse rounded bg-ink-100" />
      <div className="h-3 w-1/3 animate-pulse rounded bg-ink-100" />
      <div className="h-5 w-1/2 animate-pulse rounded bg-ink-100" />
    </div>
  </div>
);

export const ProductGridSkeleton = ({ count = 8 }: { count?: number }) => (
  <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
    {Array.from({ length: count }, (_, index) => (
      <ProductCardSkeleton key={index} />
    ))}
  </div>
);

export const SectionHeading = ({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
    <div>
      <h2 className="text-xl font-bold tracking-tight text-ink-950 sm:text-2xl">{title}</h2>
      {subtitle ? <p className="mt-1 text-sm text-ink-500">{subtitle}</p> : null}
    </div>
    {action}
  </div>
);
