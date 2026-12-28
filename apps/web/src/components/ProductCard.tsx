import type { Product } from '../api/types';
import { useDebouncedAddToCart } from '../hooks/useDebouncedAddToCart';
import { formatMoney } from '../lib/money';
import { useToast } from '../toast/context';
import { ProductImage } from './ProductImage';
import { Spinner } from './Spinner';

interface ProductCardProps {
  product: Product;
  quantityInCart: number;
  onViewCart: () => void;
}

export function ProductCard({ product, quantityInCart, onViewCart }: ProductCardProps) {
  const showToast = useToast();

  const { add, isBusy, pendingQuantity } = useDebouncedAddToCart({
    productId: product.id,
    onSuccess: (quantity) =>
      showToast({
        variant: 'success',
        title: 'Added to cart',
        description: `${quantity} × ${product.name}`,
        imageUrl: product.imageUrl,
        action: { label: 'View cart', onClick: onViewCart },
      }),
    onError: (error) =>
      showToast({ variant: 'error', title: "Couldn't add to cart", description: error.message }),
  });

  const outOfStock = product.stock === 0;
  const lowStock = !outOfStock && product.stock <= 3;
  const limitReached = !outOfStock && quantityInCart + pendingQuantity >= product.stock;

  return (
    <article className="card">
      <ProductImage className="card-image" src={product.imageUrl} name={product.name} />
      <div className="card-body">
        <h2 className="card-title">{product.name}</h2>
        <p className="card-description">{product.description}</p>
        <div className="card-footer">
          <span className="price">{formatMoney(product.priceCents)}</span>
          {outOfStock && <span className="badge badge-out">Out of stock</span>}
          {lowStock && <span className="badge badge-low">Only {product.stock} left</span>}
        </div>
        <button
          type="button"
          className="button"
          disabled={outOfStock || limitReached}
          aria-busy={isBusy}
          onClick={add}
        >
          {isBusy ? (
            <span className="button-loading">
              <Spinner />
              {pendingQuantity > 1 ? `Adding ${pendingQuantity}…` : 'Adding…'}
            </span>
          ) : outOfStock ? (
            'Unavailable'
          ) : limitReached ? (
            'All in your cart'
          ) : (
            'Add to cart'
          )}
        </button>
      </div>
    </article>
  );
}
