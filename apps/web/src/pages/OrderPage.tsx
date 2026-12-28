import { Link, useParams } from 'react-router';
import { ApiError } from '../api/client';
import type { OrderStatus } from '../api/types';
import { OrderSummary } from '../components/OrderSummary';
import { useOrder } from '../hooks/useOrders';

const STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: 'Pending',
  PAID: 'Paid',
  SHIPPED: 'Shipped',
  CANCELLED: 'Cancelled',
};

const orderNumber = (id: string) => id.slice(0, 8).toUpperCase();

const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });

export function OrderPage() {
  const { orderId = '' } = useParams();
  const order = useOrder(orderId);

  if (order.isPending) return <p className="message">Loading your order…</p>;

  if (order.isError) {
    const notFound = order.error instanceof ApiError && [400, 404].includes(order.error.status);
    return (
      <section className="page-card page-empty">
        <h1 className="page-title">{notFound ? 'Order not found' : "Couldn't load this order"}</h1>
        <p className="message">{notFound ? 'Please check the link and try again.' : order.error.message}</p>
        <Link className="button" to="/">
          Back to the shop
        </Link>
      </section>
    );
  }

  const { data } = order;
  const lines = data.items.map((item) => ({
    key: item.productId,
    name: item.productName,
    quantity: item.quantity,
    lineTotalCents: item.lineTotalCents,
  }));

  return (
    <section className="page-card confirmation">
      <div className="confirmation-icon" aria-hidden="true">
        ✓
      </div>
      <h1 className="page-title">Thank you, {data.customerName}!</h1>
      <p className="message">
        Your order is placed. We'll send updates to <strong>{data.customerEmail}</strong>.
      </p>

      <dl className="order-meta">
        <div>
          <dt>Order number</dt>
          <dd className="order-number">#{orderNumber(data.id)}</dd>
        </div>
        <div>
          <dt>Placed</dt>
          <dd>{dateFormat.format(new Date(data.createdAt))}</dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd>
            <span className={`status status-${data.status.toLowerCase()}`}>{STATUS_LABELS[data.status]}</span>
          </dd>
        </div>
      </dl>

      <OrderSummary
        lines={lines}
        subtotalCents={data.subtotalCents}
        shippingCents={data.shippingCents}
        totalCents={data.totalCents}
      />

      <Link className="button button-large" to="/">
        Continue shopping
      </Link>
    </section>
  );
}
