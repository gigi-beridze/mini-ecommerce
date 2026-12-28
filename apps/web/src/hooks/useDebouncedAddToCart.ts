import { useEffect, useRef, useState } from 'react';
import type { Cart } from '../api/types';
import { useAddToCart } from './useCart';

interface Options {
  productId: number;
  delayMs?: number;
  onSuccess: (quantity: number, cart: Cart) => void;
  onError: (error: Error) => void;
}

export function useDebouncedAddToCart({ productId, delayMs = 400, onSuccess, onError }: Options) {
  const addToCart = useAddToCart();
  const [queued, setQueued] = useState(0);
  const queuedRef = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const add = () => {
    queuedRef.current += 1;
    setQueued(queuedRef.current);
    clearTimeout(timer.current);

    timer.current = setTimeout(() => {
      const quantity = queuedRef.current;
      queuedRef.current = 0;
      setQueued(0);
      addToCart.mutate({ productId, quantity }, { onSuccess: (cart) => onSuccess(quantity, cart), onError });
    }, delayMs);
  };

  const sending = addToCart.isPending ? (addToCart.variables?.quantity ?? 0) : 0;

  return {
    add,
    isBusy: queued > 0 || addToCart.isPending,
    pendingQuantity: queued + sending,
  };
}
