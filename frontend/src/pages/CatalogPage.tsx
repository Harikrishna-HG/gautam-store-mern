import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { categoryApi, productApi } from '../lib/endpoints';
import { errorMessage } from '../lib/api';
import { useAsync } from '../hooks/useAsync';
import { useDebounce } from '../hooks/useDebounce';
import { useSeo } from '../hooks/useSeo';
import { ProductGrid } from '../components/product/ProductCard';
import { ProductGridSkeleton } from '../components/common/Feedback';
import { EmptyState, ErrorState } from '../components/common/States';
import { Pagination } from '../components/common/Pagination';
import { SearchIcon } from '../components/icons';
import type { ProductQuery } from '../types';

const SORTS: { value: NonNullable<ProductQuery['sort']>; label: string }[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'rating', label: 'Top rated' },
  { value: 'name', label: 'Name' },
];

/**
 * The catalogue.
 *
 * Filter state lives in the URL rather than in component state, so a filtered
 * view can be linked, bookmarked, shared and restored by the back button.
 */
export const CatalogPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const category = searchParams.get('category') ?? '';
  const brand = searchParams.get('brand') ?? '';
  const sort = (searchParams.get('sort') as ProductQuery['sort']) ?? 'newest';
  const minPrice = searchParams.get('minPrice') ?? '';
  const maxPrice = searchParams.get('maxPrice') ?? '';
  const inStock = searchParams.get('inStock') === 'true';
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);
  const urlSearch = searchParams.get('search') ?? '';

  // The text box is local state so typing stays responsive; the request only
  // fires once typing pauses.
  const [term, setTerm] = useState(urlSearch);
  const debouncedTerm = useDebounce(term, 350);

  useEffect(() => {
    setTerm(urlSearch);
  }, [urlSearch]);

  useSeo({
    title: urlSearch ? `Search results for “${urlSearch}”` : 'Shop all products',
    description:
      'Browse the full Gautam Store catalogue with filters for category, brand, price and availability.',
  });

  useEffect(() => {
    if (debouncedTerm === urlSearch) return;

    const next = new URLSearchParams(searchParams);
    if (debouncedTerm) next.set('search', debouncedTerm);
    else next.delete('search');
    // Any filter change invalidates the current page number.
    next.delete('page');
    setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedTerm]);

  const query = useMemo<ProductQuery>(
    () => ({
      page,
      limit: 24,
      sort,
      ...(category ? { category } : {}),
      ...(brand ? { brand } : {}),
      ...(urlSearch ? { search: urlSearch } : {}),
      ...(minPrice ? { minPrice: Number(minPrice) } : {}),
      ...(maxPrice ? { maxPrice: Number(maxPrice) } : {}),
      ...(inStock ? { inStock: true } : {}),
    }),
    [page, sort, category, brand, urlSearch, minPrice, maxPrice, inStock],
  );

  const products = useAsync((signal) => productApi.list(query, signal), [JSON.stringify(query)]);
  const categories = useAsync(() => categoryApi.list().then((r) => r.data), []);
  const brands = useAsync(() => productApi.brands().then((r) => r.data), []);

  const update = useCallback(
    (key: string, value: string | null) => {
      const next = new URLSearchParams(searchParams);
      if (value === null || value === '') next.delete(key);
      else next.set(key, value);
      if (key !== 'page') next.delete('page');
      setSearchParams(next);
    },
    [searchParams, setSearchParams],
  );

  const hasFilters = Boolean(category || brand || urlSearch || minPrice || maxPrice || inStock);

  return (
    <div className="container-page py-8">
      <header className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">
          {urlSearch ? `Results for “${urlSearch}”` : 'All products'}
        </h1>
        {products.data ? (
          <p className="mt-1 text-sm text-ink-500">
            {products.data.meta.total} {products.data.meta.total === 1 ? 'product' : 'products'}{' '}
            found
          </p>
        ) : null}
      </header>

      <div className="lg:grid lg:grid-cols-[260px_1fr] lg:gap-8">
        <aside className="mb-6 lg:mb-0">
          <div className="card p-5">
            <div className="mb-4">
              <label htmlFor="catalog-search" className="label">
                Search
              </label>
              <div className="relative">
                <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
                <input
                  id="catalog-search"
                  type="search"
                  value={term}
                  onChange={(event) => setTerm(event.target.value)}
                  placeholder="Product name or brand"
                  className="input pl-9"
                />
              </div>
            </div>

            <div className="mb-4">
              <span className="label">Category</span>
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => update('category', null)}
                  className={`block w-full rounded-md px-2.5 py-1.5 text-left text-sm transition ${
                    category === ''
                      ? 'bg-brand-50 font-medium text-brand-700'
                      : 'text-ink-600 hover:bg-ink-50'
                  }`}
                >
                  All categories
                </button>
                {(categories.data ?? []).map((item) => (
                  <button
                    key={item._id}
                    type="button"
                    onClick={() => update('category', item.slug)}
                    className={`block w-full rounded-md px-2.5 py-1.5 text-left text-sm transition ${
                      category === item.slug
                        ? 'bg-brand-50 font-medium text-brand-700'
                        : 'text-ink-600 hover:bg-ink-50'
                    }`}
                  >
                    {item.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="mb-4">
              <label htmlFor="brand-filter" className="label">
                Brand
              </label>
              <select
                id="brand-filter"
                value={brand}
                onChange={(event) => update('brand', event.target.value || null)}
                className="input"
              >
                <option value="">All brands</option>
                {(brands.data ?? []).map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <fieldset className="mb-4">
              <legend className="label">Price range</legend>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  value={minPrice}
                  onChange={(event) => update('minPrice', event.target.value)}
                  placeholder="Min"
                  aria-label="Minimum price"
                  className="input"
                />
                <span className="text-ink-400">–</span>
                <input
                  type="number"
                  min={0}
                  value={maxPrice}
                  onChange={(event) => update('maxPrice', event.target.value)}
                  placeholder="Max"
                  aria-label="Maximum price"
                  className="input"
                />
              </div>
            </fieldset>

            <label className="flex items-center gap-2 text-sm text-ink-700">
              <input
                type="checkbox"
                checked={inStock}
                onChange={(event) => update('inStock', event.target.checked ? 'true' : null)}
                className="h-4 w-4 rounded border-ink-300 text-brand-600 focus:ring-brand-500"
              />
              In stock only
            </label>

            {hasFilters ? (
              <button
                type="button"
                onClick={() => setSearchParams({})}
                className="btn-ghost mt-4 w-full text-sm"
              >
                Clear all filters
              </button>
            ) : null}
          </div>
        </aside>

        <div>
          <div className="mb-4 flex items-center justify-end gap-2">
            <label htmlFor="sort" className="text-sm text-ink-500">
              Sort by
            </label>
            <select
              id="sort"
              value={sort}
              onChange={(event) => update('sort', event.target.value)}
              className="input w-auto py-1.5"
            >
              {SORTS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          {products.isLoading ? (
            <ProductGridSkeleton count={12} />
          ) : products.error ? (
            <ErrorState message={errorMessage(products.error)} onRetry={products.reload} />
          ) : (products.data?.data ?? []).length === 0 ? (
            <EmptyState
              icon="search"
              title="No products match your filters"
              message="Try removing a filter or searching for something more general."
              action={
                <button type="button" onClick={() => setSearchParams({})} className="btn-primary">
                  Clear all filters
                </button>
              }
            />
          ) : (
            <>
              <ProductGrid products={products.data?.data ?? []} />
              <Pagination
                meta={products.data!.meta}
                onChange={(next) => {
                  update('page', String(next));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
};
