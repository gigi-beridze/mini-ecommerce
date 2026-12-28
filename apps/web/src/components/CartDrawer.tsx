import { useCallback, useEffect, useRef, useState } from 'react';
import { useCart, useIsCartSaving } from '../hooks/useCart';
import { formatMoney } from '../lib/money';
import { CartLine } from './CartLine';
import { CloseIcon } from './icons';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  onCheckout: () => void;
}

export function CartDrawer({ open, onClose, onCheckout }: CartDrawerProps) {
  const cart = useCart();
  const requestInFlight = useIsCartSaving();
  const [linesSaving, setLinesSaving] = useState<ReadonlySet<number>>(new Set());
  const saving = requestInFlight || linesSaving.size > 0;

  const handleLineSaving = useCallback((productId: number, lineSaving: boolean) => {
    setLinesSaving((current) => {
      if (current.has(productId) === lineSaving) return current;
      const next = new Set(current);
      if (lineSaving) next.add(productId);
      else next.delete(productId);
      return next;
    });
  }, []);
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    closeButton.current?.focus();
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const items = cart.data?.items ?? [];

  return (
    <div className={`drawer-root ${open ? 'is-open' : ''}`} inert={!open}>
      <div className="drawer-backdrop" onClick={onClose} />

      <aside className="drawer" role="dialog" aria-modal="true" aria-labelledby="cart-title">
        <header className="drawer-header">
          <h2 id="cart-title">Your cart</h2>
          <button ref={closeButton} type="button" className="icon-button" aria-label="Close cart" onClick={onClose}>
            <CloseIcon />
          </button>
        </header>

        <div className="drawer-body">
          {cart.isPending && <p className="message">Loading your cart…</p>}

          {cart.isError && (
            <div className="drawer-empty">
              <p className="message message-error">Couldn't load your cart: {cart.error.message}</p>
              <button type="button" className="button" onClick={() => cart.refetch()}>
                Try again
              </button>
            </div>
          )}

          {cart.isSuccess && items.length === 0 && (
            <div className="drawer-empty">
              <p className="drawer-empty-title">Your cart is empty</p>
              <p className="message">Find something cozy for the holidays.</p>
              <button type="button" className="button" onClick={onClose}>
                Continue shopping
              </button>
            </div>
          )}

          {items.length > 0 && (
            <ul className="cart-lines">
              {items.map((item) => (
                <CartLine key={item.productId} item={item} onSavingChange={handleLineSaving} />
              ))}
            </ul>
          )}
        </div>

        {cart.data && items.length > 0 && (
          <footer className={`drawer-footer ${saving ? 'is-saving' : ''}`} aria-busy={saving}>
            <dl className="summary">
              <div>
                <dt>Subtotal</dt>
                <dd>{formatMoney(cart.data.subtotalCents)}</dd>
              </div>
              <div>
                <dt>Shipping</dt>
                <dd>{cart.data.shippingCents === 0 ? 'Free' : formatMoney(cart.data.shippingCents)}</dd>
              </div>
              <div className="summary-total">
                <dt>Total</dt>
                <dd>{formatMoney(cart.data.totalCents)}</dd>
              </div>
            </dl>
            <button type="button" className="button button-large" disabled={saving} onClick={onCheckout}>
              Checkout
            </button>
          </footer>
        )}
      </aside>
    </div>
  );
}
