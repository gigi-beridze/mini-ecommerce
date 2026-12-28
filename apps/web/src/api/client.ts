import type { ApiError, Product } from './types';

// Small fetch wrapper: unwraps { data } on success, throws a readable Error on failure.
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });
  const body = await res.json().catch(() => null);

  if (!res.ok) {
    const message = (body as ApiError | null)?.error?.message ?? `Request failed (${res.status})`;
    throw new Error(message);
  }
  return (body as { data: T }).data;
}

export const api = {
  getProducts: () => request<Product[]>('/api/products'),
};
