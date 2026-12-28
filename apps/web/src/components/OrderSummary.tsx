import { formatMoney } from '../lib/money';

interface SummaryLine {
  key: string | number;
  name: string;
  quantity: number;
  lineTotalCents: number;
}

interface OrderSummaryProps {
  lines: SummaryLine[];
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
}

export function OrderSummary({ lines, subtotalCents, shippingCents, totalCents }: OrderSummaryProps) {
  return (
    <div className="order-summary">
      <ul className="summary-lines">
        {lines.map((line) => (
          <li key={line.key}>
            <span className="summary-line-name">
              <span className="summary-line-qty">{line.quantity} ×</span> {line.name}
            </span>
            <span>{formatMoney(line.lineTotalCents)}</span>
          </li>
        ))}
      </ul>
      <dl className="summary">
        <div>
          <dt>Subtotal</dt>
          <dd>{formatMoney(subtotalCents)}</dd>
        </div>
        <div>
          <dt>Shipping</dt>
          <dd>{shippingCents === 0 ? 'Free' : formatMoney(shippingCents)}</dd>
        </div>
        <div className="summary-total">
          <dt>Total</dt>
          <dd>{formatMoney(totalCents)}</dd>
        </div>
      </dl>
    </div>
  );
}
