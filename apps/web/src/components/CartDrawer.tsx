import { useEffect, useRef } from 'react';
import { useCart } from '../hooks/useCart';
import { formatMoney } from '../lib/money';
import { CartLine } from './CartLine';
import { CloseIcon } from './icons';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function CartDrawer({ open, onClose }: CartDrawerProps) {
  const cart = useCart();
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
                <CartLine key={item.productId} item={item} />
              ))}
            </ul>
          )}
        </div>

        {cart.data && items.length > 0 && (
          <footer className="drawer-footer">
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
            <button type="button" className="button button-large" disabled>
              Checkout
            </button>
          </footer>
        )}
      </aside>
    </div>
  );
}
