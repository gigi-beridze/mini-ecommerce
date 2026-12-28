import type { CartItem } from '../api/types';
import { useRemoveFromCart, useUpdateQuantity } from '../hooks/useCart';
import { formatMoney } from '../lib/money';
import { ProductImage } from './ProductImage';

export function CartLine({ item }: { item: CartItem }) {
  const updateQuantity = useUpdateQuantity();
  const removeItem = useRemoveFromCart();

  const busy = updateQuantity.isPending || removeItem.isPending;
  const error = updateQuantity.error ?? removeItem.error;
  const overStock = item.quantity > item.availableStock;

  const setQuantity = (quantity: number) => updateQuantity.mutate({ productId: item.productId, quantity });

  return (
    <li className={`cart-line ${busy ? 'is-busy' : ''}`}>
      <ProductImage className="cart-line-image" src={item.imageUrl} name={item.name} />

      <div className="cart-line-info">
        <p className="cart-line-name">{item.name}</p>
        <p className="cart-line-price">{formatMoney(item.unitPriceCents)} each</p>

        <div className="cart-line-actions">
          <div className="stepper">
            <button
              type="button"
              aria-label={`Decrease quantity of ${item.name}`}
              disabled={busy || item.quantity <= 1}
              onClick={() => setQuantity(item.quantity - 1)}
            >
              −
            </button>
            <span aria-live="polite">{item.quantity}</span>
            <button
              type="button"
              aria-label={`Increase quantity of ${item.name}`}
              disabled={busy || item.quantity >= item.availableStock}
              onClick={() => setQuantity(item.quantity + 1)}
            >
              +
            </button>
          </div>
          <button
            type="button"
            className="link-button"
            disabled={busy}
            onClick={() => removeItem.mutate({ productId: item.productId })}
          >
            Remove
          </button>
        </div>

        {overStock && <p className="inline-error">Only {item.availableStock} left in stock</p>}
        {error && (
          <p className="inline-error" role="alert">
            {error.message}
          </p>
        )}
      </div>

      <span className="cart-line-total">{formatMoney(item.lineTotalCents)}</span>
    </li>
  );
}
