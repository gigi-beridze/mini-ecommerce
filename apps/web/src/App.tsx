import { useEffect, useState } from 'react';
import { api } from './api/client';
import type { Product } from './api/types';
import { ProductCard } from './components/ProductCard';

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'success'; products: Product[] };

export function App() {
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    // "ignore" prevents setting state if the component unmounts mid-request
    // (and StrictMode's double-run in development).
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
      <header className="header">
        <div className="container header-inner">
          <h1 className="logo">Mini Shop</h1>
          <span className="cart-link">Cart (0)</span>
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
