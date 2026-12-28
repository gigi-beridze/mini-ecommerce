import type { Product } from '../api/types';
import { formatMoney } from '../lib/money';

export function ProductCard({ product }: { product: Product }) {
  const outOfStock = product.stock === 0;
  const lowStock = !outOfStock && product.stock <= 3;

  return (
    <article className="card">
      <div className="card-image" aria-hidden="true">
        {product.name.charAt(0)}
      </div>
      <div className="card-body">
        <h2 className="card-title">{product.name}</h2>
        <p className="card-description">{product.description}</p>
        <div className="card-footer">
          <span className="price">{formatMoney(product.priceCents)}</span>
          {outOfStock && <span className="badge badge-out">Out of stock</span>}
          {lowStock && <span className="badge badge-low">Only {product.stock} left</span>}
        </div>
        <button className="button" disabled={outOfStock}>
          {outOfStock ? 'Unavailable' : 'Add to cart'}
        </button>
      </div>
    </article>
  );
}
