import { describe, expect, it } from 'vitest';
import { cartTotals, finalPrice, formatPrice, pluralise, savings } from './format';

/**
 * These expectations are copied from backend/src/config/pricing.ts. If the
 * server's commerce rules change, this file is the place that must change with
 * them — a cart that quotes a different total than the server is charged is the
 * most visible possible bug.
 */
describe('cartTotals', () => {
  it('sums the discounted subtotal, adds flat shipping below the threshold and taxes the discounted amount', () => {
    const totals = cartTotals([{ price: 50, discountPercentage: 10, quantity: 2 }]);

    expect(totals.itemCount).toBe(2);
    expect(totals.subtotal).toBe(100);
    expect(totals.discount).toBe(10);
    expect(totals.shipping).toBe(9.99);
    expect(totals.tax).toBe(7.2);
    expect(totals.total).toBe(107.19);
  });

  it('waives shipping once the discounted subtotal reaches the threshold', () => {
    const totals = cartTotals([{ price: 100, discountPercentage: 0, quantity: 1 }]);

    expect(totals.shipping).toBe(0);
    expect(totals.total).toBe(108);
  });

  it('returns zeroes for an empty cart', () => {
    expect(cartTotals([])).toEqual({
      itemCount: 0,
      subtotal: 0,
      discount: 0,
      shipping: 0,
      tax: 0,
      total: 0,
    });
  });

  it('rounds to cents so floating point never leaks into the UI', () => {
    const totals = cartTotals([
      { price: 19.99, discountPercentage: 7.5, quantity: 3 },
      { price: 4.35, discountPercentage: 0, quantity: 1 },
    ]);

    expect(Number(totals.subtotal.toFixed(2))).toBe(totals.subtotal);
    expect(Number(totals.tax.toFixed(2))).toBe(totals.tax);
    expect(Number(totals.total.toFixed(2))).toBe(totals.total);
  });
});

describe('pricing helpers', () => {
  it('applies the discount percentage to the list price', () => {
    expect(finalPrice({ price: 200, discountPercentage: 25 })).toBe(150);
  });

  it('reports the saving between list and final price', () => {
    expect(savings({ price: 200, discountPercentage: 25 })).toBe(50);
  });

  it('formats money for display', () => {
    expect(formatPrice(1234.5)).toBe('$1,234.50');
  });
});

describe('pluralise', () => {
  it('uses the singular for exactly one', () => {
    expect(pluralise(1, 'item')).toBe('1 item');
  });

  it('uses the plural otherwise', () => {
    expect(pluralise(3, 'item')).toBe('3 items');
    expect(pluralise(0, 'item')).toBe('0 items');
  });
});
