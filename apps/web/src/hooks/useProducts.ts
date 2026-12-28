import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';

export function useProducts() {
  return useQuery({ queryKey: ['products'], queryFn: api.getProducts });
}
