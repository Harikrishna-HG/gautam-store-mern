import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { cartTotals, formatPrice, pluralise } from '../../lib/format';
import { CloseIcon, TrashIcon } from '../icons';

export const CartDrawer = () => {
  const { lines, isOpen, close, setQuantity, remove, itemCount } = useCart();
  const totals = cartTotals(lines);

  // Locking the body stops the page behind the drawer scrolling on touch
  // devices, which otherwise makes the drawer feel like it is sliding away.
  useEffect(() => {
    if (!isOpen) return undefined;

    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, close]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Shopping cart">
      <button
        type="button"
        aria-label="Close cart"
        onClick={close}
        className="absolute inset-0 h-full w-full cursor-default bg-ink-950/40 backdrop-blur-sm"
      />

      <aside className="absolute right-0 top-0 flex h-full w-full max-w-md animate-fade-in flex-col bg-white shadow-2xl">
        <header className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
          <h2 className="text-base font-semibold text-ink-950">
            Your cart{' '}
            {itemCount > 0 ? (
              <span className="text-ink-400">({pluralise(itemCount, 'item')})</span>
            ) : null}
          </h2>
          <button type="button" onClick={close} className="btn-ghost p-2" aria-label="Close cart">
            <CloseIcon className="h-5 w-5" />
          </button>
        </header>

        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
            <p className="text-sm text-ink-500">Your cart is empty.</p>
            <Link to="/shop" onClick={close} className="btn-primary">
              Start shopping
            </Link>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-ink-100 overflow-y-auto px-5">
              {lines.map((line) => (
                <li key={line.productId} className="flex gap-3 py-4">
                  <img
                    src={line.thumbnail}
                    alt=""
                    width={64}
                    height={64}
                    loading="lazy"
                    className="h-16 w-16 shrink-0 rounded-lg bg-ink-50 object-contain p-1"
                  />

                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/product/${line.productId}`}
                      onClick={close}
                      className="line-clamp-2 text-sm font-medium text-ink-900 hover:text-brand-700"
                    >
                      {line.title}
                    </Link>
                    <p className="mt-0.5 text-sm text-ink-500">{formatPrice(line.price)}</p>

                    <div className="mt-2 flex items-center gap-2">
                      <div className="flex items-center rounded-lg border border-ink-200">
                        <button
                          type="button"
                          onClick={() => setQuantity(line.productId, line.quantity - 1)}
                          className="px-2.5 py-1 text-ink-600 transition hover:bg-ink-100"
                          aria-label={`Decrease quantity of ${line.title}`}
                        >
                          −
                        </button>
                        <span
                          className="w-8 text-center text-sm font-medium tabular-nums"
                          aria-live="polite"
                        >
                          {line.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => setQuantity(line.productId, line.quantity + 1)}
                          className="px-2.5 py-1 text-ink-600 transition hover:bg-ink-100"
                          aria-label={`Increase quantity of ${line.title}`}
                        >
                          +
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => remove(line.productId)}
                        className="rounded p-1.5 text-ink-400 transition hover:bg-red-50 hover:text-red-600"
                        aria-label={`Remove ${line.title} from cart`}
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <p className="shrink-0 text-sm font-semibold text-ink-950">
                    {formatPrice(line.price * line.quantity)}
                  </p>
                </li>
              ))}
            </ul>

            <footer className="border-t border-ink-100 px-5 py-4">
              <dl className="space-y-1.5 text-sm">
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
                  <dd className="font-medium tabular-nums text-ink-900">
                    {formatPrice(totals.tax)}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-ink-100 pt-2 text-base font-bold text-ink-950">
                  <dt>Total</dt>
                  <dd className="tabular-nums">{formatPrice(totals.total)}</dd>
                </div>
              </dl>

              <Link to="/checkout" onClick={close} className="btn-primary mt-4 w-full">
                Checkout
              </Link>
              <Link to="/cart" onClick={close} className="btn-ghost mt-1 w-full">
                View full cart
              </Link>
            </footer>
          </>
        )}
      </aside>
    </div>
  );
};
