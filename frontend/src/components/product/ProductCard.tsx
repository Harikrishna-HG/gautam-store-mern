import { Link } from 'react-router-dom';
import { ChevronRightIcon } from '../icons';
import { finalPrice, formatPrice } from '../../lib/format';
import { StarIcon } from '../icons';
import type { Product } from '../../types';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';

export const Rating = ({ value, count }: { value: number; count?: number }) => (
  <div className="flex items-center gap-1" aria-label={`Rated ${value.toFixed(1)} out of 5`}>
    <div className="flex text-amber-400" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((star) => (
        <StarIcon key={star} filled={star <= Math.round(value)} className="h-3.5 w-3.5" />
      ))}
    </div>
    <span className="text-xs text-ink-500">
      {value.toFixed(1)}
      {count !== undefined ? ` (${count})` : ''}
    </span>
  </div>
);

/** Shows the struck-through original and the discounted price together. */
export const Price = ({
  product,
  size = 'md',
}: {
  product: Product;
  size?: 'sm' | 'md' | 'lg';
}) => {
  const discounted = product.discountPercentage > 0;
  const scale = size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-sm' : 'text-base';

  return (
    <div className={`flex flex-wrap items-baseline gap-2 ${scale}`}>
      <span className="font-bold text-ink-950">{formatPrice(finalPrice(product))}</span>
      {discounted ? (
        <>
          <span className="text-sm text-ink-400 line-through">{formatPrice(product.price)}</span>
          <span className="badge bg-emerald-100 text-emerald-800">
            -{product.discountPercentage.toFixed(0)}%
          </span>
        </>
      ) : null}
    </div>
  );
};

export const ProductCard = ({ product }: { product: Product }) => {
  const { add } = useCart();
  const toast = useToast();
  const discounted = product.discountPercentage > 0;

  const handleAdd = () => {
    add(product);
    toast.success(`${product.title} added to your cart`);
  };

  return (
    <article className="card group flex flex-col overflow-hidden transition hover:shadow-card-hover">
      {/*
        The image and the title are separate links rather than one link wrapping
        the whole card, so the "Add to cart" button stays an independent,
        keyboard reachable control instead of becoming part of the link.
      */}
      <Link to={`/product/${product.id}`} className="relative block">
        <div className="aspect-square overflow-hidden bg-ink-50">
          <img
            src={product.thumbnail}
            alt=""
            loading="lazy"
            decoding="async"
            width={400}
            height={400}
            className="h-full w-full object-contain p-4 transition duration-300 group-hover:scale-105"
          />
        </div>

        {discounted ? (
          <span className="badge absolute left-3 top-3 bg-brand-600 text-white">
            -{product.discountPercentage.toFixed(0)}%
          </span>
        ) : null}
        {!product.inStock ? (
          <span className="badge absolute right-3 top-3 bg-ink-900 text-white">Out of stock</span>
        ) : null}
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs uppercase tracking-wide text-ink-400">
          {product.category?.name ?? product.brand}
        </p>

        <h3 className="mt-1 line-clamp-2 text-sm font-semibold text-ink-900">
          <Link to={`/product/${product.id}`} className="hover:text-brand-700">
            {product.title}
          </Link>
        </h3>

        <div className="mt-2">
          <Rating value={product.rating} count={product.numReviews} />
        </div>

        <div className="mt-3 flex items-end justify-between gap-2 pt-1">
          <Price product={product} />
        </div>

        <button
          type="button"
          onClick={handleAdd}
          disabled={!product.inStock}
          className="btn-secondary mt-4 w-full py-2 text-xs"
        >
          {product.inStock ? 'Add to cart' : 'Out of stock'}
        </button>
      </div>
    </article>
  );
};

export const ProductGrid = ({ products }: { products: Product[] }) => (
  <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
    {products.map((product) => (
      <ProductCard key={product.id} product={product} />
    ))}
  </div>
);

export const Breadcrumbs = ({ items }: { items: { label: string; to?: string }[] }) => (
  <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-ink-500">
    {items.map((item, index) => (
      <span key={item.label} className="flex items-center gap-1.5">
        {index > 0 ? <ChevronRightIcon className="h-3 w-3 text-ink-300" /> : null}
        {item.to ? (
          <Link to={item.to} className="hover:text-brand-700 hover:underline">
            {item.label}
          </Link>
        ) : (
          <span className="font-medium text-ink-700" aria-current="page">
            {item.label}
          </span>
        )}
      </span>
    ))}
  </nav>
);
