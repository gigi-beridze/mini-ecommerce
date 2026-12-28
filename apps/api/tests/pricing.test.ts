import { describe, expect, it } from 'vitest';
import { calculateTotals, FREE_SHIPPING_THRESHOLD_CENTS, SHIPPING_FEE_CENTS } from '../src/services/pricing.js';

describe('calculateTotals', () => {
  it('returns zeros for an empty cart (no shipping charged)', () => {
    expect(calculateTotals([])).toEqual({ subtotalCents: 0, shippingCents: 0, totalCents: 0 });
  });

  it('sums line totals and adds shipping below the free-shipping threshold', () => {
    const totals = calculateTotals([
      { unitPriceCents: 999, quantity: 2 },
      { unitPriceCents: 1499, quantity: 1 },
    ]);
    expect(totals).toEqual({
      subtotalCents: 3497,
      shippingCents: SHIPPING_FEE_CENTS,
      totalCents: 3497 + SHIPPING_FEE_CENTS,
    });
  });

  it('gives free shipping exactly at the threshold', () => {
    const totals = calculateTotals([{ unitPriceCents: FREE_SHIPPING_THRESHOLD_CENTS, quantity: 1 }]);
    expect(totals.shippingCents).toBe(0);
    expect(totals.totalCents).toBe(FREE_SHIPPING_THRESHOLD_CENTS);
  });

  it('charges shipping one cent below the threshold', () => {
    const totals = calculateTotals([{ unitPriceCents: FREE_SHIPPING_THRESHOLD_CENTS - 1, quantity: 1 }]);
    expect(totals.shippingCents).toBe(SHIPPING_FEE_CENTS);
  });
});
