import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { orderApi } from '../lib/endpoints';
import { useAsync } from '../hooks/useAsync';
import { useSeo } from '../hooks/useSeo';
import { Spinner } from '../components/common/Feedback';
import { ErrorState } from '../components/common/States';
import { Pagination } from '../components/common/Pagination';
import { OrderStatusBadge } from './OrderSummary';
import { formatDate, formatPrice } from '../lib/format';
import type { OrderStatus } from '../types';

const STATUS_TABS: { value: '' | OrderStatus; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'paid', label: 'Paid' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
];

export const OrdersPage = () => {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<'' | OrderStatus>('');
  const { isAuthenticated, isLoading } = useAuth();

  useSeo({
    title: 'My orders',
    description: 'Track and review the orders you have placed with Gautam Store.',
  });

  const orders = useAsync(
    (signal) => orderApi.list({ page, ...(status ? { status } : {}) }, signal),
    [page, status],
    { enabled: isAuthenticated },
  );

  if (!isLoading && !isAuthenticated) {
    return (
      <div className="container-page py-12 text-center">
        <h1 className="text-2xl font-bold text-ink-950">My orders</h1>
        <p className="mt-2 text-ink-500">Sign in to see the orders you have placed.</p>
        <Link to="/login?redirect=/account/orders" className="btn-primary mt-6">
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="container-page py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">My orders</h1>
        <Link to="/shop" className="btn-secondary">
          Continue shopping
        </Link>
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.value || 'all'}
            type="button"
            onClick={() => {
              setStatus(tab.value);
              setPage(1);
            }}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
              status === tab.value
                ? 'bg-ink-900 text-white'
                : 'bg-ink-100 text-ink-600 hover:bg-ink-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {orders.isLoading ? (
        <Spinner label="Loading your orders" />
      ) : orders.error ? (
        <ErrorState message="We could not load your orders." onRetry={orders.reload} />
      ) : (orders.data?.data ?? []).length === 0 ? (
        <div className="card p-10 text-center">
          <p className="text-ink-500">You have no orders{status ? ' with this status' : ' yet'}.</p>
          <Link to="/shop" className="btn-primary mt-5">
            Start shopping
          </Link>
        </div>
      ) : (
        <>
          <ul className="space-y-4">
            {(orders.data?.data ?? []).map((order) => (
              <li key={order.id}>
                <Link
                  to={`/account/orders/${order.id}`}
                  className="card block p-5 transition hover:border-brand-200 hover:shadow-card-hover"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-ink-950">Order {order.orderNumber}</p>
                      <p className="text-sm text-ink-500">
                        Placed on {formatDate(order.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <OrderStatusBadge status={order.status} />
                      <span className="font-bold tabular-nums text-ink-950">
                        {formatPrice(order.total)}
                      </span>
                    </div>
                  </div>

                  <ul className="mt-4 flex flex-wrap gap-2">
                    {order.items.slice(0, 6).map((item) => (
                      <li
                        key={item.product}
                        className="rounded-md bg-ink-50 px-2 py-1 text-xs text-ink-600"
                      >
                        {item.title} × {item.quantity}
                      </li>
                    ))}
                    {order.items.length > 6 ? (
                      <li className="rounded-md bg-ink-50 px-2 py-1 text-xs text-ink-500">
                        +{order.items.length - 6} more
                      </li>
                    ) : null}
                  </ul>
                </Link>
              </li>
            ))}
          </ul>

          {orders.data ? (
            <Pagination
              meta={orders.data.meta}
              onChange={(next) => {
                setPage(next);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          ) : null}
        </>
      )}
    </div>
  );
};
