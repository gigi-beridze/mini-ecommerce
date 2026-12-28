import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import type { Cart } from '../api/types';

const CART_KEY = ['cart'] as const;

export function useCart() {
  return useQuery({ queryKey: CART_KEY, queryFn: api.getCart });
}

export const useIsCartSaving = () => useIsMutating({ mutationKey: CART_KEY }) > 0;

function useCartMutation<Vars>(action: (vars: Vars) => Promise<Cart>) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: CART_KEY,
    scope: { id: 'cart' },
    mutationFn: action,
    onSuccess: (cart) => queryClient.setQueryData(CART_KEY, cart),
  });
}

export const useAddToCart = () =>
  useCartMutation(({ productId, quantity }: { productId: number; quantity: number }) =>
    api.addToCart(productId, quantity),
  );

export const useUpdateQuantity = () =>
  useCartMutation(({ productId, quantity }: { productId: number; quantity: number }) =>
    api.setQuantity(productId, quantity),
  );

export const useRemoveFromCart = () =>
  useCartMutation(({ productId }: { productId: number }) => api.removeFromCart(productId));
