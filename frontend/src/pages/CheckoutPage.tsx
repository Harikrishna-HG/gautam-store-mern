import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { orderApi } from '../lib/endpoints';
import { ApiError, errorMessage } from '../lib/api';
import { useSeo } from '../hooks/useSeo';
import { cartTotals, formatPrice } from '../lib/format';
import { SpinnerIcon } from '../components/icons';
import type { ShippingAddress } from '../types';

const EMPTY_ADDRESS: ShippingAddress = {
  fullName: '',
  phone: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  state: '',
  postalCode: '',
  country: '',
};

const FIELDS: { name: keyof ShippingAddress; label: string; span?: boolean; required?: boolean }[] =
  [
    { name: 'fullName', label: 'Full name', required: true },
    { name: 'phone', label: 'Phone number', required: true },
    { name: 'addressLine1', label: 'Address line 1', span: true, required: true },
    { name: 'addressLine2', label: 'Address line 2 (optional)', span: true },
    { name: 'city', label: 'City', required: true },
    { name: 'state', label: 'State / region' },
    { name: 'postalCode', label: 'Postal code', required: true },
    { name: 'country', label: 'Country', required: true },
  ];

export const CheckoutPage = () => {
  const { isAuthenticated, isLoading } = useAuth();
  const { lines, clear, itemCount } = useCart();
  const toast = useToast();
  const navigate = useNavigate();

  const [address, setAddress] = useState<ShippingAddress>(EMPTY_ADDRESS);
  const [notes, setNotes] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useSeo({
    title: 'Checkout',
    description: 'Complete your delivery details and place your order.',
  });

  // An empty cart has nothing to check out, and an anonymous visitor has no
  // account to attach the order to.
  if (!isLoading && !isAuthenticated) return <Navigate to="/login?redirect=/checkout" replace />;
  if (lines.length === 0) return <Navigate to="/cart" replace />;

  const totals = cartTotals(lines);

  const update = (name: keyof ShippingAddress, value: string) => {
    setAddress((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => {
      if (!current[name]) return current;
      const next = { ...current };
      delete next[name];
      return next;
    });
  };

  const validate = (): boolean => {
    const errors: Record<string, string> = {};

    for (const field of FIELDS) {
      if (field.required && !address[field.name].trim()) {
        errors[field.name] = `${field.label.replace(/\s*\(optional\)$/, '')} is required`;
      }
    }

    if (address.phone.trim() && !/^[0-9+\-\s()]{6,32}$/.test(address.phone.trim())) {
      errors.phone = 'Enter a valid phone number';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);

    if (!validate()) return;

    setIsSubmitting(true);
    try {
      const response = await orderApi.create({
        items: lines.map((line) => ({ productId: line.productId, quantity: line.quantity })),
        shippingAddress: address,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });

      // Only now is the cart genuinely spent; clearing earlier would lose the
      // order if the request failed.
      clear();
      toast.success('Order placed successfully');
      navigate(`/order/${response.data.id}?placed=1`, { replace: true });
    } catch (error) {
      if (error instanceof ApiError) {
        setFieldErrors(error.fieldErrors);
        setFormError(error.message);
        // Stock is the one failure the shopper can act on immediately.
        if (error.code === 'INSUFFICIENT_STOCK')
          toast.error('Some items sold out while you were shopping');
      } else {
        setFormError(errorMessage(error, 'We could not place your order. Please try again.'));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="container-page py-8">
      <h1 className="mb-6 text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">Checkout</h1>

      <form onSubmit={submit} noValidate className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <section className="card p-5">
            <h2 className="text-base font-semibold text-ink-950">Delivery address</h2>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {FIELDS.map((field) => (
                <div key={field.name} className={field.span ? 'sm:col-span-2' : undefined}>
                  <label htmlFor={field.name} className="label">
                    {field.label}
                  </label>
                  <input
                    id={field.name}
                    name={field.name}
                    value={address[field.name]}
                    onChange={(event) => update(field.name, event.target.value)}
                    aria-invalid={Boolean(fieldErrors[field.name])}
                    aria-describedby={fieldErrors[field.name] ? `${field.name}-error` : undefined}
                    className={`input ${fieldErrors[field.name] ? 'border-red-400 focus:border-red-500 focus:ring-red-500' : ''}`}
                  />
                  {fieldErrors[field.name] ? (
                    <p id={`${field.name}-error`} className="mt-1 text-xs text-red-600">
                      {fieldErrors[field.name]}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>

            <div className="mt-4">
              <label htmlFor="notes" className="label">
                Delivery notes (optional)
              </label>
              <textarea
                id="notes"
                rows={3}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                maxLength={500}
                placeholder="Gate code, landmark, or a preferred delivery time"
                className="input resize-y"
              />
            </div>
          </section>

          <section className="card p-5">
            <h2 className="text-base font-semibold text-ink-950">Payment</h2>
            <p className="mt-2 text-sm text-ink-500">
              This storefront uses pay-on-delivery. Your order is recorded as{' '}
              <strong>pending payment</strong> and our team will contact you to confirm. No card
              details are collected.
            </p>
          </section>
        </div>

        <aside className="card h-fit p-5 lg:sticky lg:top-24">
          <h2 className="text-base font-semibold text-ink-950">
            Order summary <span className="text-ink-400">({itemCount})</span>
          </h2>

          <ul className="mt-4 max-h-64 space-y-3 overflow-y-auto">
            {lines.map((line) => (
              <li key={line.productId} className="flex items-center gap-3 text-sm">
                <img
                  src={line.thumbnail}
                  alt=""
                  width={40}
                  height={40}
                  loading="lazy"
                  className="h-10 w-10 shrink-0 rounded bg-ink-50 object-contain p-1"
                />
                <span className="min-w-0 flex-1 truncate text-ink-700">
                  {line.title} <span className="text-ink-400">×{line.quantity}</span>
                </span>
                <span className="shrink-0 font-medium tabular-nums text-ink-900">
                  {formatPrice(line.price * line.quantity)}
                </span>
              </li>
            ))}
          </ul>

          <dl className="mt-4 space-y-2.5 border-t border-ink-100 pt-4 text-sm">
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

          {formError ? (
            <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {formError}
            </p>
          ) : null}

          <button type="submit" disabled={isSubmitting} className="btn-primary mt-5 w-full py-3">
            {isSubmitting ? (
              <>
                <SpinnerIcon className="h-4 w-4" />
                Placing your order…
              </>
            ) : (
              'Place order'
            )}
          </button>

          <Link to="/cart" className="btn-ghost mt-1 w-full">
            Back to cart
          </Link>
        </aside>
      </form>
    </div>
  );
};
