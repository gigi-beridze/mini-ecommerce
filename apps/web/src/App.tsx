import { useCallback, useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router';
import { CartDrawer } from './components/CartDrawer';
import { Header } from './components/Header';
import { Snowfall } from './components/Snowfall';
import { useCart } from './hooks/useCart';
import { CheckoutPage } from './pages/CheckoutPage';
import { OrderPage } from './pages/OrderPage';
import { ShopPage } from './pages/ShopPage';

export function App() {
  const cart = useCart();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [isCartOpen, setCartOpen] = useState(false);

  const openCart = useCallback(() => setCartOpen(true), []);
  const closeCart = useCallback(() => setCartOpen(false), []);
  const goToCheckout = useCallback(() => {
    setCartOpen(false);
    navigate('/checkout');
  }, [navigate]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <>
      <Snowfall />
      <Header itemCount={cart.data?.itemCount ?? 0} onCartClick={openCart} />

      <main className="container">
        <Routes>
          <Route path="/" element={<ShopPage onViewCart={openCart} />} />
          <Route path="/checkout" element={<CheckoutPage onEditCart={openCart} />} />
          <Route path="/orders/:orderId" element={<OrderPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <CartDrawer open={isCartOpen} onClose={closeCart} onCheckout={goToCheckout} />
    </>
  );
}
