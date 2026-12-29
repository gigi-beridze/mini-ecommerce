export const SHIPPING_FEE_CENTS = 499;
export const FREE_SHIPPING_THRESHOLD_CENTS = 5000;

export interface PricedLine {
  unitPriceCents: number;
  quantity: number;
}

export interface Totals {
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
}

export function lineTotal(line: PricedLine): number {
  return line.unitPriceCents * line.quantity;
}

export function calculateTotals(lines: PricedLine[]): Totals {
  const subtotalCents = lines.reduce((sum, line) => sum + lineTotal(line), 0);
  const shippingCents =
    subtotalCents === 0 || subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS ? 0 : SHIPPING_FEE_CENTS;
  return { subtotalCents, shippingCents, totalCents: subtotalCents + shippingCents };
}
