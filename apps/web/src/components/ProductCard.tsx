import { useState } from 'react';
import type { Product } from '../api/types';
import { formatMoney } from '../lib/money';

export function ProductCard({ product }: { product: Product }) {
  const [imageFailed, setImageFailed] = useState(false);
  const imageUrl = imageFailed ? null : product.imageUrl;

  const outOfStock = product.stock === 0;
  const lowStock = !outOfStock && product.stock <= 3;

  return (
    <article className="card">
      {imageUrl ? (
        <img
          className="card-image"
          src={imageUrl}
          alt={product.name}
          loading="lazy"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <div className="card-image card-image-placeholder" aria-hidden="true">
          {product.name.charAt(0)}
        </div>
      )}
      <div className="card-body">
        <h2 className="card-title">{product.name}</h2>
        <p className="card-description">{product.description}</p>
        <div className="card-footer">
          <span className="price">{formatMoney(product.priceCents)}</span>
          {outOfStock && <span className="badge badge-out">Out of stock</span>}
          {lowStock && <span className="badge badge-low">Only {product.stock} left</span>}
        </div>
        <button type="button" className="button" disabled={outOfStock}>
          {outOfStock ? 'Unavailable' : 'Add to cart'}
        </button>
      </div>
    </article>
  );
}
