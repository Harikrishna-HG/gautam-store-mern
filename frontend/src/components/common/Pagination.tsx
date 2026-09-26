import { ChevronLeftIcon, ChevronRightIcon } from '../icons';
import type { PageMeta } from '../../types';

/**
 * Renders a windowed page control. Showing every page would produce an
 * unusable bar once a category passes a few dozen products.
 */
export const Pagination = ({
  meta,
  onChange,
}: {
  meta: PageMeta;
  onChange: (page: number) => void;
}) => {
  if (meta.totalPages <= 1) return null;

  const pages = pageWindow(meta.page, meta.totalPages);

  return (
    <nav aria-label="Pagination" className="mt-10 flex items-center justify-center gap-1">
      <button
        type="button"
        onClick={() => onChange(meta.page - 1)}
        disabled={!meta.hasPrev}
        className="btn-ghost h-9 w-9 p-0 disabled:opacity-40"
        aria-label="Previous page"
      >
        <ChevronLeftIcon className="h-4 w-4" />
      </button>

      {pages.map((page, index) =>
        page === null ? (
          <span key={`gap-${index}`} className="px-2 text-ink-400" aria-hidden="true">
            …
          </span>
        ) : (
          <button
            key={page}
            type="button"
            onClick={() => onChange(page)}
            aria-current={page === meta.page ? 'page' : undefined}
            className={`h-9 min-w-9 rounded-lg px-3 text-sm font-medium transition ${
              page === meta.page ? 'bg-brand-600 text-white' : 'text-ink-700 hover:bg-ink-100'
            }`}
          >
            {page}
          </button>
        ),
      )}

      <button
        type="button"
        onClick={() => onChange(meta.page + 1)}
        disabled={!meta.hasNext}
        className="btn-ghost h-9 w-9 p-0 disabled:opacity-40"
        aria-label="Next page"
      >
        <ChevronRightIcon className="h-4 w-4" />
      </button>
    </nav>
  );
};

/** Returns page numbers around the current one, with null marking an ellipsis. */
const pageWindow = (current: number, total: number): (number | null)[] => {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);

  const pages = new Set([1, total, current, current - 1, current + 1]);
  const sorted = [...pages].filter((page) => page >= 1 && page <= total).sort((a, b) => a - b);

  return sorted.reduce<(number | null)[]>((result, page, index) => {
    const previous = sorted[index - 1];
    if (previous !== undefined && page - previous > 1) result.push(null);
    result.push(page);
    return result;
  }, []);
};
