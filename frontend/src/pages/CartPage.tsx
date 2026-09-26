import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useSeo } from '../hooks/useSeo';
import { cartTotals, formatPrice, FREE_SHIPPING_THRESHOLD, pluralise } from '../lib/format';
import { EmptyState } from '../components/common/States';
import { TrashIcon } from '../components/icons';
import { MAX_QUANTITY_PER_ITEM } from '../types';

export const CartPage = () => {
  const { lines, setQuantity, remove, itemCount, clear } = useCart();
  const totals = cartTotals(lines);
  // The server waives shipping once the discounted amount reaches the threshold.
  const payableSubtotal = totals.subtotal - totals.discount;
  const remainingForFreeShipping = FREE_SHIPPING_THRESHOLD - payableSubtotal;

  useSeo({ title: 'Your cart', description: 'Review the items in your cart before checking out.' });

  if (lines.length === 0) {
    return (
      <div className="container-page py-12">
        <h1 className="mb-6 text-2xl font-bold tracking-tight text-ink-950">Your cart</h1>
        <EmptyState
          title="Your cart is empty"
          message="Browse the catalogue and add something you like."
          action={
            <Link to="/shop" className="btn-primary">
              Start shopping
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="container-page py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">
          Your cart <span className="text-ink-400">({pluralise(itemCount, 'item')})</span>
        </h1>
        <button type="button" onClick={clear} className="btn-ghost text-sm">
          Clear cart
        </button>
      </div>

      {remainingForFreeShipping > 0 ? (
        <p className="mb-6 rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-800">
          Add {formatPrice(remainingForFreeShipping)} more to qualify for free delivery.
        </p>
      ) : (
        <p className="mb-6 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Your order qualifies for free delivery.
        </p>
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="card overflow-hidden">
          <ul className="divide-y divide-ink-100">
            {lines.map((line) => {
              const maxQuantity = Math.min(MAX_QUANTITY_PER_ITEM, Math.max(line.stock, 1));

              return (
                <li key={line.productId} className="flex gap-4 p-4">
                  <img
                    src={line.thumbnail}
                    alt=""
                    width={88}
                    height={88}
                    loading="lazy"
                    className="h-20 w-20 shrink-0 rounded-lg bg-ink-50 object-contain p-2"
                  />

                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/product/${line.productId}`}
                      className="line-clamp-2 font-medium text-ink-900 hover:text-brand-700"
                    >
                      {line.title}
                    </Link>
                    <p className="mt-0.5 text-sm text-ink-500">{formatPrice(line.price)} each</p>

                    {line.stock > 0 && line.quantity >= line.stock ? (
                      <p className="mt-1 text-xs font-medium text-amber-700">
                        Only {line.stock} left in stock
                      </p>
                    ) : null}

                    <div className="mt-3 flex items-center gap-3">
                      <div className="flex items-center rounded-lg border border-ink-200">
                        <button
                          type="button"
                          onClick={() => setQuantity(line.productId, line.quantity - 1)}
                          className="px-3 py-1.5 text-ink-600 transition hover:bg-ink-100"
                          aria-label={`Decrease quantity of ${line.title}`}
                        >
                          −
                        </button>
                        <span className="w-9 text-center text-sm font-medium tabular-nums">
                          {line.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => setQuantity(line.productId, line.quantity + 1)}
                          disabled={line.quantity >= maxQuantity}
                          className="px-3 py-1.5 text-ink-600 transition hover:bg-ink-100 disabled:opacity-40"
                          aria-label={`Increase quantity of ${line.title}`}
                        >
                          +
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => remove(line.productId)}
                        className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-ink-500 transition hover:bg-red-50 hover:text-red-600"
                      >
                        <TrashIcon className="h-4 w-4" />
                        Remove
                      </button>
                    </div>
                  </div>

                  <p className="shrink-0 text-right font-semibold text-ink-950">
                    {formatPrice(line.price * line.quantity)}
                  </p>
                </li>
              );
            })}
          </ul>
        </div>

        <aside className="card h-fit p-5 lg:sticky lg:top-24">
          <h2 className="text-base font-semibold text-ink-950">Order summary</h2>

          <dl className="mt-4 space-y-2.5 text-sm">
            <div className="flex justify-between text-ink-600">
              <dt>Subtotal</dt>
              <dd className="font-medium tabular-nums text-ink-900">
                {formatPrice(totals.subtotal)}
              </dd>
            </div>
            {totals.discount > 0 ? (
              <div className="flex justify-between text-ink-600">
                <dt>Discount</dt>
                <dd className="font-medium tabular-nums text-emerald-700">
                  −{formatPrice(totals.discount)}
                </dd>
              </div>
            ) : null}
            <div className="flex justify-between text-ink-600">
              <dt>Shipping</dt>
              <dd className="font-medium tabular-nums text-ink-900">
                {totals.shipping === 0 ? 'Free' : formatPrice(totals.shipping)}
              </dd>
            </div>
            <div className="flex justify-between text-ink-600">
              <dt>Estimated tax</dt>
              <dd className="font-medium tabular-nums text-ink-900">{formatPrice(totals.tax)}</dd>
            </div>
            <div className="flex justify-between border-t border-ink-100 pt-3 text-base font-bold text-ink-950">
              <dt>Total</dt>
              <dd className="tabular-nums">{formatPrice(totals.total)}</dd>
            </div>
          </dl>

          <Link to="/checkout" className="btn-primary mt-5 w-full py-3">
            Proceed to checkout
          </Link>
          <Link to="/shop" className="btn-ghost mt-1 w-full">
            Continue shopping
          </Link>

          <p className="mt-4 text-center text-xs text-ink-400">
            The final total is calculated by the server when your order is placed.
          </p>
        </aside>
      </div>
    </div>
  );
};
