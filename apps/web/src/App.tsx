import { useEffect, useState } from 'react';
import { api } from './api/client';
import type { Product } from './api/types';
import { CartIcon } from './components/CartIcon';
import { ProductCard } from './components/ProductCard';
import { Snowfall } from './components/Snowfall';

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'success'; products: Product[] };

export function App() {
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    let ignore = false;
    api
      .getProducts()
      .then((products) => !ignore && setState({ status: 'success', products }))
      .catch((err: Error) => !ignore && setState({ status: 'error', message: err.message }));
    return () => {
      ignore = true;
    };
  }, []);

  return (
    <>
      <Snowfall />
      <header className="header">
        <div className="container header-inner">
          <h1 className="logo">New Year Shop</h1>
          <button type="button" className="cart-button" aria-label="Cart, 0 items">
            <CartIcon />
            <span className="cart-count">0</span>
          </button>
        </div>
      </header>

      <main className="container">
        {state.status === 'loading' && <p className="message">Loading products…</p>}
        {state.status === 'error' && (
          <p className="message message-error">Couldn't load products: {state.message}</p>
        )}
        {state.status === 'success' && (
          <div className="grid">
            {state.products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </main>
    </>
  );
}
