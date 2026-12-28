export interface Product {
  id: number;
  sku: string;
  name: string;
  description: string;
  priceCents: number;
  stock: number;
  imageUrl: string | null;
}

export interface CartItem {
  productId: number;
  sku: string;
  name: string;
  imageUrl: string | null;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
  availableStock: number;
}

export interface Cart {
  id: string | null;
  items: CartItem[];
  itemCount: number;
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
}

export interface ApiErrorBody {
  error: { code: string; message: string; details?: unknown };
}
