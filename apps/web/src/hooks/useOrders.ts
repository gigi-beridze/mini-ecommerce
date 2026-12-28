import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import type { Customer } from '../api/types';
import { CART_KEY, CART_MUTATION_SCOPE } from './useCart';

const orderKey = (orderId: string) => ['order', orderId] as const;

export function useOrder(orderId: string) {
  return useQuery({ queryKey: orderKey(orderId), queryFn: () => api.getOrder(orderId) });
}

export function usePlaceOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: ['place-order'],
    scope: CART_MUTATION_SCOPE,
    mutationFn: (customer: Customer) => api.placeOrder(customer),
    onSuccess: (order) => {
      queryClient.setQueryData(orderKey(order.id), order);
      queryClient.invalidateQueries({ queryKey: CART_KEY });
      queryClient.invalidateQueries({ queryKey: ['products'] });
    },
    onError: () => {
      queryClient.invalidateQueries({ queryKey: CART_KEY });
      queryClient.invalidateQueries({ queryKey: ['products'] });
    },
  });
}
