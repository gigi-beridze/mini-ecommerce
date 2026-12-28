import { Link } from 'react-router';
import { CartIcon } from './icons';

interface HeaderProps {
  itemCount: number;
  onCartClick: () => void;
}

export function Header({ itemCount, onCartClick }: HeaderProps) {
  return (
    <header className="header">
      <div className="container header-inner">
        <Link to="/" className="logo">
          New Year Shop
        </Link>
        <button
          type="button"
          className="cart-button"
          aria-label={`Open cart, ${itemCount} ${itemCount === 1 ? 'item' : 'items'}`}
          onClick={onCartClick}
        >
          <CartIcon />
          {itemCount > 0 && <span className="cart-count">{itemCount}</span>}
        </button>
      </div>
    </header>
  );
}
