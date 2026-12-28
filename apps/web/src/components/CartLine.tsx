import { useEffect } from 'react';
import type { CartItem } from '../api/types';
import { useRemoveFromCart } from '../hooks/useCart';
import { useDebouncedQuantity } from '../hooks/useDebouncedQuantity';
import { formatMoney } from '../lib/money';
import { ProductImage } from './ProductImage';

interface CartLineProps {
  item: CartItem;
  onSavingChange: (productId: number, saving: boolean) => void;
}

export function CartLine({ item, onSavingChange }: CartLineProps) {
  const removeItem = useRemoveFromCart();
  const { quantity, change, cancel, isSaving, error } = useDebouncedQuantity(item.productId, item.quantity);

  useEffect(() => {
    onSavingChange(item.productId, isSaving);
    return () => onSavingChange(item.productId, false);
  }, [item.productId, isSaving, onSavingChange]);

  const removing = removeItem.isPending;
  const lineError = error ?? removeItem.error;
  const overStock = quantity > item.availableStock;
  const lineTotalCents = quantity === item.quantity ? item.lineTotalCents : item.unitPriceCents * quantity;

  const handleRemove = () => {
    cancel();
    removeItem.mutate({ productId: item.productId });
  };

  return (
    <li className={`cart-line ${removing ? 'is-busy' : ''}`}>
      <ProductImage className="cart-line-image" src={item.imageUrl} name={item.name} />

      <div className="cart-line-info">
        <p className="cart-line-name">{item.name}</p>
        <p className="cart-line-price">{formatMoney(item.unitPriceCents)} each</p>

        <div className="cart-line-actions">
          <div className="stepper">
            <button
              type="button"
              aria-label={`Decrease quantity of ${item.name}`}
              disabled={removing || quantity <= 1}
              onClick={() => change(quantity - 1)}
            >
              −
            </button>
            <span aria-live="polite">{quantity}</span>
            <button
              type="button"
              aria-label={`Increase quantity of ${item.name}`}
              disabled={removing || quantity >= item.availableStock}
              onClick={() => change(quantity + 1)}
            >
              +
            </button>
          </div>
          <button type="button" className="link-button" disabled={removing} onClick={handleRemove}>
            Remove
          </button>
        </div>

        {overStock && <p className="inline-error">Only {item.availableStock} left in stock</p>}
        {lineError && (
          <p className="inline-error" role="alert">
            {lineError.message}
          </p>
        )}
      </div>

      <span className={`cart-line-total ${isSaving ? 'is-saving' : ''}`}>{formatMoney(lineTotalCents)}</span>
    </li>
  );
}
