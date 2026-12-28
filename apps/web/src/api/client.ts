import type { ApiErrorBody, Cart, Customer, Order, Product } from './types';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });
  const body = await res.json().catch(() => null);

  if (!res.ok) {
    const error = (body as ApiErrorBody | null)?.error;
    throw new ApiError(
      res.status,
      error?.code ?? 'UNKNOWN_ERROR',
      error?.message ?? `Request failed (${res.status})`,
      error?.details,
    );
  }
  return (body as { data: T }).data;
}

const json = (method: string, body?: unknown): RequestInit => ({
  method,
  body: body === undefined ? undefined : JSON.stringify(body),
});

export const api = {
  getProducts: () => request<Product[]>('/api/products'),

  getCart: () => request<Cart>('/api/cart'),
  addToCart: (productId: number, quantity = 1) => request<Cart>('/api/cart/items', json('POST', { productId, quantity })),
  setQuantity: (productId: number, quantity: number) =>
    request<Cart>(`/api/cart/items/${productId}`, json('PUT', { quantity })),
  removeFromCart: (productId: number) => request<Cart>(`/api/cart/items/${productId}`, json('DELETE')),

  placeOrder: (customer: Customer) => request<Order>('/api/orders', json('POST', customer)),
  getOrder: (orderId: string) => request<Order>(`/api/orders/${orderId}`),
};
