import { formatPrice, orderStatusLabel, orderStatusTone } from '../lib/format';
import type { Order, OrderStatus } from '../types';

export const OrderStatusBadge = ({
  status,
  size = 'sm',
}: {
  status: OrderStatus;
  size?: 'sm' | 'lg';
}) => (
  <span
    className={`inline-flex items-center rounded-full font-medium ${orderStatusTone[status]} ${
      size === 'lg' ? 'px-3 py-1 text-sm' : 'px-2.5 py-0.5 text-xs'
    }`}
  >
    {orderStatusLabel[status]}
  </span>
);

/** The server-computed money breakdown, shown verbatim rather than recomputed. */
export const OrderSummaryCard = ({ order }: { order: Order }) => (
  <section className="card p-5">
    <h2 className="text-sm font-semibold text-ink-950">Payment summary</h2>

    <dl className="mt-3 space-y-2 text-sm">
      <div className="flex justify-between text-ink-600">
        <dt>Subtotal</dt>
        <dd className="font-medium tabular-nums text-ink-900">{formatPrice(order.subtotal)}</dd>
      </div>
      {order.discount > 0 ? (
        <div className="flex justify-between text-ink-600">
          <dt>Discount</dt>
          <dd className="font-medium tabular-nums text-emerald-700">
            −{formatPrice(order.discount)}
          </dd>
        </div>
      ) : null}
      <div className="flex justify-between text-ink-600">
        <dt>Shipping</dt>
        <dd className="font-medium tabular-nums text-ink-900">
          {order.shippingFee === 0 ? 'Free' : formatPrice(order.shippingFee)}
        </dd>
      </div>
      <div className="flex justify-between text-ink-600">
        <dt>Tax</dt>
        <dd className="font-medium tabular-nums text-ink-900">{formatPrice(order.tax)}</dd>
      </div>
      <div className="flex justify-between border-t border-ink-100 pt-2 text-base font-bold text-ink-950">
        <dt>Total</dt>
        <dd className="tabular-nums">{formatPrice(order.total)}</dd>
      </div>
    </dl>
  </section>
);
