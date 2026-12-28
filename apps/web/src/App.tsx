import { useCallback, useMemo, useState } from 'react';
import { CartDrawer } from './components/CartDrawer';
import { Header } from './components/Header';
import { ProductCard } from './components/ProductCard';
import { Snowfall } from './components/Snowfall';
import { useCart } from './hooks/useCart';
import { useProducts } from './hooks/useProducts';

export function App() {
  const products = useProducts();
  const cart = useCart();
  const [isCartOpen, setCartOpen] = useState(false);

  const openCart = useCallback(() => setCartOpen(true), []);
  const closeCart = useCallback(() => setCartOpen(false), []);

  const quantityInCart = useMemo(
    () => new Map(cart.data?.items.map((item) => [item.productId, item.quantity])),
    [cart.data],
  );

  return (
    <>
      <Snowfall />
      <Header itemCount={cart.data?.itemCount ?? 0} onCartClick={openCart} />

      <main className="container">
        {products.isPending && <p className="message">Loading products…</p>}
        {products.isError && (
          <p className="message message-error">Couldn't load products: {products.error.message}</p>
        )}
        {products.isSuccess && (
          <div className="grid">
            {products.data.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                quantityInCart={quantityInCart.get(product.id) ?? 0}
                onViewCart={openCart}
              />
            ))}
          </div>
        )}
      </main>

      <CartDrawer open={isCartOpen} onClose={closeCart} />
    </>
  );
}
