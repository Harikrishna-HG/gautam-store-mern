import type { Order, Product } from '../types';

const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 2,
});

const compactFormatter = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

export const formatPrice = (value: number): string => currencyFormatter.format(value);

export const formatCompact = (value: number): string => compactFormatter.format(value);

export const formatDate = (value: string | Date): string =>
  new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' }).format(new Date(value));

export const formatDateTime = (value: string | Date): string =>
  new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(value),
  );

/** The price actually charged after the catalogue discount is applied. */
export const finalPrice = (product: Pick<Product, 'price' | 'discountPercentage'>): number =>
  product.price * (1 - product.discountPercentage / 100);

export const savings = (product: Pick<Product, 'price' | 'discountPercentage'>): number =>
  product.price - finalPrice(product);

export const pluralise = (count: number, singular: string, plural = `${singular}s`): string =>
  `${count} ${count === 1 ? singular : plural}`;

interface Totals {
  itemCount: number;
  subtotal: number;
  discount: number;
  shipping: number;
  tax: number;
  total: number;
}

/**
 * Mirrors backend/src/config/pricing.ts so the cart shows the charge the server
 * will make. Keep the thresholds in sync with that file.
 */
export const FREE_SHIPPING_THRESHOLD = 100;
const SHIPPING_FEE = 9.99;
const TAX_RATE = 0.08;

const round = (value: number): number => Math.round(value * 100) / 100;

export const cartTotals = (
  lines: { price: number; discountPercentage: number; quantity: number }[],
): Totals => {
  let subtotal = 0;
  let discount = 0;

  for (const line of lines) {
    const lineTotal = line.price * line.quantity;
    subtotal += lineTotal;
    discount += lineTotal * (line.discountPercentage / 100);
  }

  const roundedSubtotal = round(subtotal);
  const roundedDiscount = round(discount);
  const taxable = Math.max(0, roundedSubtotal - roundedDiscount);
  const shipping = taxable >= FREE_SHIPPING_THRESHOLD || taxable === 0 ? 0 : SHIPPING_FEE;
  const tax = round(taxable * TAX_RATE);

  return {
    itemCount: lines.reduce((sum, line) => sum + line.quantity, 0),
    subtotal: roundedSubtotal,
    discount: roundedDiscount,
    shipping: round(shipping),
    tax,
    total: round(taxable + shipping + tax),
  };
};

export const orderStatusLabel: Record<Order['status'], string> = {
  pending: 'Pending payment',
  paid: 'Paid',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
};

export const orderStatusTone: Record<Order['status'], string> = {
  pending: 'bg-amber-100 text-amber-800',
  paid: 'bg-blue-100 text-blue-800',
  shipped: 'bg-indigo-100 text-indigo-800',
  delivered: 'bg-emerald-100 text-emerald-800',
  cancelled: 'bg-ink-100 text-ink-700',
  refunded: 'bg-purple-100 text-purple-800',
};

export const slugify = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
