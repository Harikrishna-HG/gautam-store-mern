import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { orderApi } from '../lib/endpoints';
import { ApiError } from '../lib/api';
import { useAsync } from '../hooks/useAsync';
import { useSeo } from '../hooks/useSeo';
import { Spinner } from '../components/common/Feedback';
import { ErrorState } from '../components/common/States';
import { Breadcrumbs } from '../components/product/ProductCard';
import { OrderStatusBadge, OrderSummaryCard } from './OrderSummary';
import { SpinnerIcon } from '../components/icons';
import { formatDate, formatPrice, orderStatusLabel } from '../lib/format';

export const OrderDetailPage = () => {
  const { id = '' } = useParams<{ id: string }>();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const toast = useToast();
  const [isCancelling, setIsCancelling] = useState(false);

  const order = useAsync(() => orderApi.detail(id), [id], { enabled: isAuthenticated });

  useSeo({
    title: order.data ? `Order ${order.data.data.orderNumber}` : 'Order details',
    description: 'Order status, items, totals and delivery address.',
  });

  if (!authLoading && !isAuthenticated)
    return <Navigate to="/login?redirect=/account/orders" replace />;
  if (order.isLoading) return <Spinner label="Loading order" />;

  if (order.error || !order.data) {
    return (
      <div className="container-page py-10">
        <ErrorState
          message={
            order.error instanceof ApiError ? order.error.message : 'We could not load this order.'
          }
          onRetry={order.reload}
        />
      </div>
    );
  }

  const value = order.data.data;
  // Stock is only released while the order has not been paid for yet.
  const canCancel = value.status === 'pending';

  const cancel = async () => {
    if (!window.confirm('Cancel this order? Reserved stock will be released.')) return;

    setIsCancelling(true);
    try {
      await orderApi.cancel(id);
      toast.success('Order cancelled');
      order.reload();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : 'We could not cancel this order.');
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <div className="container-page py-8">
      <Breadcrumbs
        items={[
          { label: 'My orders', to: '/account/orders' },
          { label: `Order ${value.orderNumber}` },
        ]}
      />

      <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">
            Order {value.orderNumber}
          </h1>
          <p className="mt-1 text-sm text-ink-500">
            Placed on {formatDate(value.createdAt)} · {orderStatusLabel[value.status].toLowerCase()}
          </p>
        </div>
        <OrderStatusBadge status={value.status} size="lg" />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <section className="card overflow-hidden">
            <h2 className="border-b border-ink-100 px-5 py-3 text-sm font-semibold text-ink-950">
              Items
            </h2>
            <ul className="divide-y divide-ink-100">
              {value.items.map((item) => (
                <li
                  key={item.product}
                  className="flex items-center justify-between gap-4 px-5 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink-900">{item.title}</p>
                    <p className="text-ink-500">
                      {formatPrice(item.price)} × {item.quantity}
                    </p>
                  </div>
                  <p className="shrink-0 font-medium tabular-nums text-ink-900">
                    {formatPrice(item.price * item.quantity)}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          <OrderSummaryCard order={value} />

          {value.notes ? (
            <section className="card p-5">
              <h2 className="text-sm font-semibold text-ink-950">Delivery notes</h2>
              <p className="mt-2 text-sm text-ink-600">{value.notes}</p>
            </section>
          ) : null}
        </div>

        <aside className="card h-fit p-5">
          <h2 className="text-sm font-semibold text-ink-950">Delivery address</h2>
          <address className="mt-2 text-sm not-italic leading-relaxed text-ink-600">
            {value.shippingAddress.fullName}
            <br />
            {value.shippingAddress.addressLine1}
            {value.shippingAddress.addressLine2 ? (
              <>
                <br />
                {value.shippingAddress.addressLine2}
              </>
            ) : null}
            <br />
            {value.shippingAddress.city}
            {value.shippingAddress.state ? `, ${value.shippingAddress.state}` : ''}{' '}
            {value.shippingAddress.postalCode}
            <br />
            {value.shippingAddress.country}
            <br />
            <span className="text-ink-400">{value.shippingAddress.phone}</span>
          </address>

          {value.paymentStatus !== 'paid' && value.status !== 'cancelled' ? (
            <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
              Payment is collected on delivery, so this order still needs to be confirmed by our
              team.
            </p>
          ) : null}

          {canCancel ? (
            <button
              type="button"
              onClick={cancel}
              disabled={isCancelling}
              className="btn-ghost mt-4 w-full border border-ink-200 text-red-600 hover:bg-red-50"
            >
              {isCancelling ? <SpinnerIcon className="h-4 w-4" /> : null}
              {isCancelling ? 'Cancelling…' : 'Cancel order'}
            </button>
          ) : null}

          <Link to="/account/orders" className="btn-ghost mt-1 w-full">
            Back to my orders
          </Link>
          <Link to="/shop" className="btn-primary mt-1 w-full">
            Continue shopping
          </Link>
        </aside>
      </div>
    </div>
  );
};
