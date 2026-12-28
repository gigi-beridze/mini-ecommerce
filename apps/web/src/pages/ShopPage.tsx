import { useMemo } from 'react';
import { ProductCard } from '../components/ProductCard';
import { useCart } from '../hooks/useCart';
import { useProducts } from '../hooks/useProducts';

export function ShopPage({ onViewCart }: { onViewCart: () => void }) {
  const products = useProducts();
  const cart = useCart();

  const quantityInCart = useMemo(
    () => new Map(cart.data?.items.map((item) => [item.productId, item.quantity])),
    [cart.data],
  );

  if (products.isPending) return <p className="message">Loading products…</p>;
  if (products.isError) {
    return <p className="message message-error">Couldn't load products: {products.error.message}</p>;
  }

  return (
    <div className="grid">
      {products.data.map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          quantityInCart={quantityInCart.get(product.id) ?? 0}
          onViewCart={onViewCart}
        />
      ))}
    </div>
  );
}
