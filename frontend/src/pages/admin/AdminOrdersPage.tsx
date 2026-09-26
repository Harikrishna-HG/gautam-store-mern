import { Fragment, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminOrderApi } from '../../lib/endpoints';
import { ApiError } from '../../lib/api';
import { useAsync } from '../../hooks/useAsync';
import { useToast } from '../../context/ToastContext';
import { Spinner } from '../../components/common/Feedback';
import { ErrorState, EmptyState } from '../../components/common/States';
import { Pagination } from '../../components/common/Pagination';
import { OrderStatusBadge, OrderSummaryCard } from '../OrderSummary';
import { SpinnerIcon } from '../../components/icons';
import { formatDate, formatPrice, orderStatusLabel } from '../../lib/format';
import type { OrderStatus } from '../../types';

/** Statuses an admin may move an order to from its current one. */
const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ['paid', 'cancelled'],
  paid: ['shipped', 'refunded'],
  shipped: ['delivered'],
  delivered: ['refunded'],
  cancelled: [],
  refunded: [],
};

export const AdminOrdersPage = () => {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<'' | OrderStatus>('');
  const [busy, setBusy] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  const orders = useAsync(
    (signal) => adminOrderApi.list({ page, ...(status ? { status } : {}) }, signal),
    [page, status],
  );

  const changeStatus = async (id: string, next: OrderStatus) => {
    setBusy(id);
    try {
      await adminOrderApi.setStatus(id, next);
      toast.success(`Order marked as ${orderStatusLabel[next].toLowerCase()}`);
      orders.reload();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : 'We could not update that order.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-ink-950">Orders</h2>
        <select
          value={status}
          onChange={(event) => {
            setStatus(event.target.value as '' | OrderStatus);
            setPage(1);
          }}
          aria-label="Filter by status"
          className="input w-auto py-1.5"
        >
          <option value="">All statuses</option>
          {Object.entries(orderStatusLabel).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {orders.isLoading ? (
        <Spinner label="Loading orders" />
      ) : orders.error ? (
        <ErrorState message="We could not load the orders." onRetry={orders.reload} />
      ) : (orders.data?.data ?? []).length === 0 ? (
        <EmptyState
          icon="package"
          title="No orders here"
          message="Orders with this status will appear in this list."
        />
      ) : (
        <>
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-ink-100 bg-ink-50 text-xs uppercase tracking-wide text-ink-500">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Order
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Customer
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Placed
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    Total
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {(orders.data?.data ?? []).map((order) => {
                  const customer = typeof order.user === 'string' ? null : order.user;
                  const options = TRANSITIONS[order.status];

                  return (
                    <Fragment key={order.id}>
                      <tr className="hover:bg-ink-50/60">
                        <td className="px-4 py-3 font-medium text-ink-950">{order.orderNumber}</td>
                        <td className="px-4 py-3 text-ink-600">
                          {customer ? (
                            <>
                              <span className="block text-ink-900">{customer.username}</span>
                              <span className="text-xs text-ink-400">{customer.email}</span>
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-4 py-3 text-ink-600">{formatDate(order.createdAt)}</td>
                        <td className="px-4 py-3 text-right font-medium tabular-nums text-ink-950">
                          {formatPrice(order.total)}
                        </td>
                        <td className="px-4 py-3">
                          <OrderStatusBadge status={order.status} />
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-2">
                            {options.map((next) => (
                              <button
                                key={next}
                                type="button"
                                disabled={busy === order.id}
                                onClick={() => changeStatus(order.id, next)}
                                className="rounded-md border border-ink-200 px-2.5 py-1 text-xs font-medium text-ink-700 transition hover:border-brand-300 hover:bg-brand-50 disabled:opacity-50"
                              >
                                {busy === order.id ? (
                                  <SpinnerIcon className="h-3 w-3" />
                                ) : (
                                  orderStatusLabel[next]
                                )}
                              </button>
                            ))}
                            <button
                              type="button"
                              onClick={() => setExpanded(expanded === order.id ? null : order.id)}
                              aria-expanded={expanded === order.id}
                              className="rounded-md px-2 py-1 text-xs font-medium text-brand-700 hover:bg-brand-50"
                            >
                              {expanded === order.id ? 'Hide' : 'Details'}
                            </button>
                          </div>
                        </td>
                      </tr>

                      {expanded === order.id ? (
                        <tr className="bg-ink-50/60">
                          <td colSpan={6} className="px-4 py-4">
                            <div className="grid gap-4 lg:grid-cols-2">
                              <div>
                                <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-500">
                                  Items ({order.items.length})
                                </h3>
                                <ul className="mt-2 space-y-1 text-sm text-ink-700">
                                  {order.items.map((item) => (
                                    <li key={item.product} className="flex justify-between gap-3">
                                      <span className="truncate">
                                        {item.title} × {item.quantity}
                                      </span>
                                      <span className="shrink-0 tabular-nums text-ink-500">
                                        {formatPrice(item.price * item.quantity)}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                                <div className="mt-3">
                                  <OrderSummaryCard order={order} />
                                </div>
                              </div>

                              <div>
                                <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-500">
                                  Shipping to
                                </h3>
                                <address className="mt-2 text-sm not-italic leading-relaxed text-ink-700">
                                  {order.shippingAddress.fullName}
                                  <br />
                                  {order.shippingAddress.addressLine1}
                                  {order.shippingAddress.addressLine2 ? (
                                    <>, {order.shippingAddress.addressLine2}</>
                                  ) : null}
                                  <br />
                                  {order.shippingAddress.city}
                                  {order.shippingAddress.state
                                    ? `, ${order.shippingAddress.state}`
                                    : ''}{' '}
                                  {order.shippingAddress.postalCode}
                                  <br />
                                  {order.shippingAddress.country}
                                  <br />
                                  <span className="text-ink-400">
                                    {order.shippingAddress.phone}
                                  </span>
                                </address>
                                {order.notes ? (
                                  <p className="mt-3 rounded-lg bg-white px-3 py-2 text-sm text-ink-600">
                                    {order.notes}
                                  </p>
                                ) : null}
                              </div>
                            </div>
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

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

      <p className="mt-4 text-xs text-ink-400">
        Need the customer view?{' '}
        <Link to="/account/orders" className="underline">
          Your own orders
        </Link>
      </p>
    </div>
  );
};
