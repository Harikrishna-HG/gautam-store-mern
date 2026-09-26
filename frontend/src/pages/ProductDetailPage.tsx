import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { productApi } from '../lib/endpoints';
import { ApiError, errorMessage } from '../lib/api';
import { useAsync } from '../hooks/useAsync';
import { useSeo } from '../hooks/useSeo';
import { Breadcrumbs, Price, ProductGrid, Rating } from '../components/product/ProductCard';
import { SectionHeading, Spinner } from '../components/common/Feedback';
import { ErrorState, NotFound } from '../components/common/States';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { RefreshIcon, ShieldIcon, TruckIcon } from '../components/icons';
import { finalPrice, formatPrice, pluralise, savings } from '../lib/format';
import { MAX_QUANTITY_PER_ITEM } from '../types';

export const ProductDetailPage = () => {
  const { id = '' } = useParams<{ id: string }>();
  const [quantity, setQuantity] = useState(1);
  const { add } = useCart();
  const toast = useToast();

  const { data, error, isLoading, reload } = useAsync(
    (signal) => productApi.detail(id, signal),
    [id],
  );

  const product = data?.data;
  const related = data?.related ?? [];

  useSeo({
    title: product ? `${product.title} — ${formatPrice(finalPrice(product))}` : 'Product',
    ...(product
      ? {
          description: product.description.slice(0, 155),
          image: product.thumbnail,
          type: 'product' as const,
        }
      : {}),
  });

  if (isLoading) return <Spinner label="Loading product" />;

  if (error instanceof ApiError && error.status === 404) return <NotFound />;

  if (error || !product) {
    return (
      <div className="container-page py-10">
        <ErrorState
          message={errorMessage(error, 'We could not load this product.')}
          onRetry={reload}
        />
      </div>
    );
  }

  // Never let the picker exceed what is actually on the shelf.
  const maxQuantity = Math.min(MAX_QUANTITY_PER_ITEM, Math.max(product.stock, 1));
  const inStock = product.stock > 0;

  const handleAdd = () => {
    add(product, quantity);
    toast.success(`${quantity} × ${product.title} added to your cart`);
  };

  return (
    <div className="container-page py-8">
      <Breadcrumbs
        items={[
          { label: 'Home', to: '/' },
          { label: 'Shop', to: '/shop' },
          {
            label: product.category?.name ?? 'Products',
            to: `/shop?category=${product.category?.slug ?? ''}`,
          },
          { label: product.title },
        ]}
      />

      <div className="mt-6 grid gap-10 lg:grid-cols-2">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <div className="card overflow-hidden">
            <img
              src={product.thumbnail}
              alt={product.title}
              width={600}
              height={600}
              className="aspect-square w-full bg-white object-contain p-8"
            />
          </div>

          {product.images.length > 1 ? (
            <div className="mt-4 grid grid-cols-4 gap-3">
              {product.images.slice(0, 4).map((image) => (
                <img
                  key={image}
                  src={image}
                  alt=""
                  loading="lazy"
                  width={120}
                  height={120}
                  className="aspect-square rounded-lg border border-ink-100 bg-white object-contain p-1"
                />
              ))}
            </div>
          ) : null}
        </div>

        <div>
          <p className="text-sm uppercase tracking-wide text-ink-400">{product.brand}</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink-950">{product.title}</h1>

          <div className="mt-3 flex flex-wrap items-center gap-4">
            <Rating value={product.rating} count={product.numReviews} />
            <span className="text-sm text-ink-400">SKU {product.id.slice(-8).toUpperCase()}</span>
          </div>

          <div className="mt-6">
            <Price product={product} size="lg" />
            {product.discountPercentage > 0 ? (
              <p className="mt-1 text-sm text-emerald-700">
                You save {formatPrice(savings(product))} ({product.discountPercentage.toFixed(0)}%
                off)
              </p>
            ) : null}
          </div>

          <p className="mt-6 leading-relaxed text-ink-600">{product.description}</p>

          <dl className="mt-6 space-y-2 border-y border-ink-100 py-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-ink-500">Category</dt>
              <dd>
                <Link
                  to={`/shop?category=${product.category?.slug ?? ''}`}
                  className="font-medium text-brand-700 hover:underline"
                >
                  {product.category?.name}
                </Link>
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-500">Availability</dt>
              <dd className={inStock ? 'font-medium text-emerald-700' : 'font-medium text-red-600'}>
                {inStock ? `${pluralise(product.stock, 'unit')} in stock` : 'Out of stock'}
              </dd>
            </div>
          </dl>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="flex items-center rounded-lg border border-ink-200">
              <button
                type="button"
                onClick={() => setQuantity((value) => Math.max(1, value - 1))}
                disabled={quantity <= 1 || !inStock}
                className="px-3.5 py-2.5 text-ink-600 transition hover:bg-ink-100 disabled:opacity-40"
                aria-label="Decrease quantity"
              >
                −
              </button>
              <span className="w-12 text-center font-medium tabular-nums" aria-live="polite">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((value) => Math.min(maxQuantity, value + 1))}
                disabled={quantity >= maxQuantity || !inStock}
                className="px-3.5 py-2.5 text-ink-600 transition hover:bg-ink-100 disabled:opacity-40"
                aria-label="Increase quantity"
              >
                +
              </button>
            </div>

            <button
              type="button"
              onClick={handleAdd}
              disabled={!inStock}
              className="btn-primary flex-1 py-3 sm:flex-none sm:px-10"
            >
              {inStock ? 'Add to cart' : 'Out of stock'}
            </button>
          </div>

          <ul className="mt-8 grid gap-3 sm:grid-cols-3">
            {[
              { icon: TruckIcon, label: 'Free delivery over $500' },
              { icon: ShieldIcon, label: 'Secure checkout' },
              { icon: RefreshIcon, label: '14-day returns' },
            ].map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-2 text-xs text-ink-500">
                <Icon className="h-4 w-4 text-brand-600" />
                {label}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {related.length > 0 ? (
        <section className="mt-20">
          <SectionHeading title="You might also like" />
          <ProductGrid products={related} />
        </section>
      ) : null}
    </div>
  );
};
