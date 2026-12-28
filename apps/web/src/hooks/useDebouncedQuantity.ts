import { useEffect, useRef, useState } from 'react';
import { useUpdateQuantity } from './useCart';

export function useDebouncedQuantity(productId: number, savedQuantity: number, delayMs = 400) {
  const updateQuantity = useUpdateQuantity();
  const [draft, setDraft] = useState<number | null>(null);
  const draftRef = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const setLocalDraft = (value: number | null) => {
    draftRef.current = value;
    setDraft(value);
  };

  const change = (quantity: number) => {
    setLocalDraft(quantity);
    clearTimeout(timer.current);

    timer.current = setTimeout(() => {
      if (quantity === savedQuantity) {
        setLocalDraft(null);
        return;
      }
      updateQuantity.mutate(
        { productId, quantity },
        {
          onSettled: () => {
            if (draftRef.current === quantity) setLocalDraft(null);
          },
        },
      );
    }, delayMs);
  };

  const cancel = () => {
    clearTimeout(timer.current);
    setLocalDraft(null);
  };

  return {
    quantity: draft ?? savedQuantity,
    change,
    cancel,
    isSaving: draft !== null || updateQuantity.isPending,
    error: updateQuantity.error,
  };
}
