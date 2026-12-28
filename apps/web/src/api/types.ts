// Mirrors the JSON the backend returns.
export interface Product {
  id: number;
  sku: string;
  name: string;
  description: string;
  priceCents: number;
  stock: number;
  imageUrl: string | null;
}

export interface ApiError {
  error: { code: string; message: string };
}
