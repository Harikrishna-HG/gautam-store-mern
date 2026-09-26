import { Link } from 'react-router-dom';
import { categoryApi, productApi } from '../lib/endpoints';
import { useAsync } from '../hooks/useAsync';
import { useSeo } from '../hooks/useSeo';
import { ProductGrid } from '../components/product/ProductCard';
import { ProductGridSkeleton, SectionHeading } from '../components/common/Feedback';
import { ErrorState } from '../components/common/States';
import { RefreshIcon, ShieldIcon, TruckIcon } from '../components/icons';
import type { Category } from '../types';

const PERFECTION = [
  {
    icon: TruckIcon,
    title: 'Free delivery over $100',
    body: 'On every order, dispatched within one business day.',
  },
  {
    icon: ShieldIcon,
    title: 'Secure checkout',
    body: 'Your session is protected and your card details never touch our servers.',
  },
  {
    icon: RefreshIcon,
    title: '14-day returns',
    body: 'Changed your mind? Send it back for a full refund.',
  },
];

export const HomePage = () => {
  useSeo({
    title: 'Gautam Store — Electronics, Beauty, Groceries & Home',
    description:
      'Shop smartphones, laptops, audio, beauty, groceries and home essentials at Gautam Store. Fast delivery, secure checkout and easy returns.',
  });

  const categories = useAsync(() => categoryApi.list().then((r) => r.data), []);
  const featured = useAsync(
    (signal) => productApi.list({ limit: 8, sort: 'rating' }, signal).then((r) => r.data),
    [],
  );
  const newest = useAsync(
    (signal) => productApi.list({ limit: 4, sort: 'newest' }, signal).then((r) => r.data),
    [],
  );

  return (
    <>
      <section className="border-b border-sun-200 bg-gradient-to-br from-sun-100 via-white to-brand-50">
        <div className="container-page grid items-center gap-10 py-14 lg:grid-cols-2 lg:py-20">
          <div>
            <span className="badge bg-brand-500 px-3 py-1 text-sm text-ink-950">
              New season · up to 60% off
            </span>
            <h1 className="mt-4 text-4xl font-bold leading-tight tracking-tight text-ink-950 sm:text-5xl">
              Everything you need, delivered to your door
            </h1>
            <p className="mt-4 max-w-lg text-lg text-ink-700">
              Phones, laptops, audio, beauty, groceries and home essentials — all in one place, with
              honest prices and fast delivery.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/shop" className="btn-primary px-6 py-3 text-base">
                Start shopping
              </Link>
              <Link to="/shop?sort=price-asc" className="btn-sun px-6 py-3 text-base">
                Browse deals
              </Link>
            </div>
          </div>

          {/*
            The banner from the original design, now served from public/ rather
            than hot-linked, so it cannot expire out from under the storefront.
          */}
          <div className="relative">
            <img
              src="/images/hero-banner.jpg"
              alt="Shoppers browsing a range of electronics and everyday essentials"
              width={1400}
              height={800}
              loading="eager"
              decoding="async"
              fetchPriority="high"
              className="aspect-[7/4] w-full rounded-2xl border border-sun-200 object-cover shadow-card-hover"
            />
            <span className="absolute -bottom-4 left-6 hidden rounded-full bg-ink-950 px-4 py-2 text-sm font-semibold text-white shadow-card sm:block">
              Free delivery over $100
            </span>
          </div>
        </div>

        <dl className="container-page grid grid-cols-1 gap-4 pb-14 sm:grid-cols-3 lg:pb-20">
          {[
            { value: '30+', label: 'Products in stock' },
            { value: '8', label: 'Categories' },
            { value: '24h', label: 'Dispatch time' },
          ].map((stat) => (
            <div key={stat.label} className="card flex items-baseline gap-3 p-5 sm:block">
              <dt className="order-2 mt-1 text-xs uppercase tracking-wide text-ink-500 sm:order-1">
                {stat.label}
              </dt>
              <dd className="order-1 text-2xl font-bold text-brand-700 sm:order-2 sm:mt-1">
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="container-page py-14">
        <SectionHeading title="Shop by category" subtitle="Find what you need, faster" />
        {categories.isLoading ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {Array.from({ length: 8 }, (_, index) => (
              <div key={index} className="h-24 animate-pulse rounded-xl bg-ink-100" />
            ))}
          </div>
        ) : categories.error ? (
          <ErrorState message="We could not load the categories." onRetry={categories.reload} />
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {(categories.data ?? []).map((category: Category) => (
              <Link
                key={category._id}
                to={`/shop?category=${category.slug}`}
                className="card group p-5 transition hover:border-brand-200 hover:shadow-card-hover"
              >
                <h3 className="text-sm font-semibold text-ink-900 group-hover:text-brand-700">
                  {category.name}
                </h3>
                {category.description ? (
                  <p className="mt-1 line-clamp-2 text-xs text-ink-500">{category.description}</p>
                ) : null}
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="container-page pb-14">
        <SectionHeading
          title="Top rated"
          subtitle="What other shoppers love right now"
          action={
            <Link to="/shop?sort=rating" className="btn-ghost text-sm">
              See all
            </Link>
          }
        />
        {featured.isLoading ? (
          <ProductGridSkeleton />
        ) : featured.error ? (
          <ErrorState message="We could not load the products." onRetry={featured.reload} />
        ) : (
          <ProductGrid products={featured.data ?? []} />
        )}
      </section>

      <section className="border-y border-ink-100 bg-ink-50 py-12">
        <div className="container-page grid gap-8 sm:grid-cols-3">
          {PERFECTION.map(({ icon: Icon, title, body }) => (
            <div key={title} className="flex gap-3">
              <span className="shrink-0 rounded-lg bg-white p-2.5 text-brand-600 shadow-card">
                <Icon className="h-5 w-5" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-ink-900">{title}</h3>
                <p className="mt-1 text-sm text-ink-500">{body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="container-page py-14">
        <SectionHeading
          title="Just arrived"
          action={
            <Link to="/shop?sort=newest" className="btn-ghost text-sm">
              See all
            </Link>
          }
        />
        {newest.isLoading ? (
          <ProductGridSkeleton count={4} />
        ) : newest.error ? (
          <ErrorState message="We could not load the products." onRetry={newest.reload} />
        ) : (
          <ProductGrid products={newest.data ?? []} />
        )}
      </section>
    </>
  );
};
