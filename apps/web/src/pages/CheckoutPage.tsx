import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router';
import { ApiError } from '../api/client';
import type { Customer, FieldIssue, StockShortage } from '../api/types';
import { CheckoutForm } from '../components/CheckoutForm';
import { OrderSummary } from '../components/OrderSummary';
import { useCart, useIsCartSaving } from '../hooks/useCart';
import { usePlaceOrder } from '../hooks/useOrders';
import type { CustomerErrors } from '../lib/validation';

function serverFieldErrors(error: unknown): CustomerErrors {
  if (!(error instanceof ApiError) || error.code !== 'VALIDATION_ERROR' || !Array.isArray(error.details)) return {};
  const errors: CustomerErrors = {};
  for (const issue of error.details as FieldIssue[]) {
    if (issue.path === 'customerName' || issue.path === 'customerEmail') errors[issue.path] ??= issue.message;
  }
  return errors;
}

function stockShortages(error: unknown): StockShortage[] {
  if (!(error instanceof ApiError) || error.code !== 'INSUFFICIENT_STOCK') return [];
  const details = error.details as { items?: StockShortage[] } | undefined;
  return details?.items ?? [];
}

export function CheckoutPage({ onEditCart }: { onEditCart: () => void }) {
  const cart = useCart();
  const saving = useIsCartSaving();
  const placeOrder = usePlaceOrder();
  const navigate = useNavigate();

  const fieldErrors = useMemo(() => serverFieldErrors(placeOrder.error), [placeOrder.error]);
  const shortages = useMemo(() => stockShortages(placeOrder.error), [placeOrder.error]);
  const otherError =
    placeOrder.error && shortages.length === 0 && Object.keys(fieldErrors).length === 0 ? placeOrder.error : null;

  const handleSubmit = (customer: Customer) => {
    placeOrder.mutate(customer, {
      onSuccess: (order) => navigate(`/orders/${order.id}`, { replace: true }),
    });
  };

  if (cart.isPending) return <p className="message">Loading your cart…</p>;
  if (cart.isError) return <p className="message message-error">Couldn't load your cart: {cart.error.message}</p>;

  if (cart.data.items.length === 0 && !placeOrder.isPending && !placeOrder.isSuccess) {
    return (
      <section className="page-card page-empty">
        <h1 className="page-title">Your cart is empty</h1>
        <p className="message">Add a few cozy things before checking out.</p>
        <Link className="button" to="/">
          Browse products
        </Link>
      </section>
    );
  }

  const lines = cart.data.items.map((item) => ({
    key: item.productId,
    name: item.name,
    quantity: item.quantity,
    lineTotalCents: item.lineTotalCents,
  }));

  return (
    <div className="checkout">
      <div className="checkout-top">
        <Link className="back-link" to="/">
          ← Continue shopping
        </Link>
        <h1 className="page-title">Checkout</h1>
      </div>

      {shortages.length > 0 && (
        <div className="alert alert-error" role="alert">
          <p className="alert-title">Some items sold out while you were shopping</p>
          <ul>
            {shortages.map((item) => (
              <li key={item.productId}>
                {item.name}: you wanted {item.requested}, {item.available === 0 ? 'none are' : `only ${item.available}`}{' '}
                left
              </li>
            ))}
          </ul>
          <button type="button" className="button" onClick={onEditCart}>
            Update cart
          </button>
        </div>
      )}

      {otherError && (
        <div className="alert alert-error" role="alert">
          <p className="alert-title">Couldn't place your order</p>
          <p>{otherError.message}</p>
        </div>
      )}

      <div className="checkout-grid">
        <section className="page-card">
          <CheckoutForm
            totalCents={cart.data.totalCents}
            submitting={placeOrder.isPending}
            disabled={saving}
            serverErrors={fieldErrors}
            onSubmit={handleSubmit}
          />
        </section>

        <aside className="page-card checkout-summary" aria-busy={saving}>
          <div className="checkout-summary-head">
            <h2 className="checkout-heading">Order summary</h2>
            <button type="button" className="link-button" onClick={onEditCart}>
              Edit cart
            </button>
          </div>
          <div className={saving ? 'is-saving' : ''}>
            <OrderSummary
              lines={lines}
              subtotalCents={cart.data.subtotalCents}
              shippingCents={cart.data.shippingCents}
              totalCents={cart.data.totalCents}
            />
          </div>
        </aside>
      </div>
    </div>
  );
}
