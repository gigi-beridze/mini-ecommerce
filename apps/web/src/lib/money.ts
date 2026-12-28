const formatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

// The API sends integer cents (8999); we only convert to dollars for display.
export function formatMoney(cents: number): string {
  return formatter.format(cents / 100);
}
