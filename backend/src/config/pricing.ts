/** Commerce rules. Kept in one place so pricing changes never require a hunt. */

export const PRICING = {
  /** Orders at or above this subtotal ship free. */
  freeShippingThreshold: 100,
  flatShippingFee: 9.99,
  /** Sales tax applied to the discounted subtotal, as a fraction (0.08 = 8%). */
  taxRate: 0.08,
  currency: 'USD',
} as const;

export interface PriceBreakdown {
  subtotal: number;
  shippingFee: number;
  tax: number;
  discount: number;
  total: number;
}

/** Rounds to cents so floating point never produces 19.999999999 in JSON. */
const round = (value: number): number => Math.round(value * 100) / 100;

export const calculateTotals = (
  lines: { price: number; quantity: number; discountPercentage?: number }[],
): PriceBreakdown => {
  let subtotal = 0;
  let discount = 0;

  for (const line of lines) {
    const lineTotal = line.price * line.quantity;
    subtotal += lineTotal;
    discount += lineTotal * ((line.discountPercentage ?? 0) / 100);
  }

  const roundedSubtotal = round(subtotal);
  const roundedDiscount = round(discount);
  const taxable = Math.max(0, roundedSubtotal - roundedDiscount);
  const shippingFee =
    taxable >= PRICING.freeShippingThreshold || taxable === 0 ? 0 : PRICING.flatShippingFee;
  const tax = round(taxable * PRICING.taxRate);

  return {
    subtotal: roundedSubtotal,
    discount: roundedDiscount,
    shippingFee: round(shippingFee),
    tax,
    total: round(taxable + shippingFee + tax),
  };
};
