import React from 'react';
import { CartDrawer } from './components/CartDrawer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { ToastContainer, WhatsAppWidget } from './components/WhatsAppWidget';
import { StoreProvider, useStore } from './context/StoreContext';
import { AccountPage } from './pages/AccountPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { CartPage } from './pages/CartPage';
import { CatalogPage } from './pages/CatalogPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { ContactPage } from './pages/ContactPage';
import { EbookDetailPage } from './pages/EbookDetailPage';
import { EbooksPage } from './pages/EbooksPage';
import { FaqPage } from './pages/FaqPage';
import { HomePage } from './pages/HomePage';
import { OrderConfirmationPage } from './pages/OrderConfirmationPage';
import { PoliciesPage } from './pages/PoliciesPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { TrackOrderPage } from './pages/TrackOrderPage';
import { WhyUsPage } from './pages/WhyUsPage';
import { WishlistPage } from './pages/WishlistPage';

function AppRouter() {
  const { currentPath } = useStore();
  const basePath = currentPath.split('?')[0].replace(/\/+$/, '') || '/';

  let content: React.ReactNode;

  if (basePath === '/') {
    content = <HomePage />;
  } else if (basePath === '/ebooks') {
    content = <EbooksPage />;
  } else if (basePath.startsWith('/ebook/')) {
    const ebookId = decodeURIComponent(basePath.slice('/ebook/'.length));
    content = <EbookDetailPage ebookId={ebookId} />;
  } else if (basePath === '/products') {
    content = <CatalogPage />;
  } else if (basePath.startsWith('/category/')) {
    const catSlug = decodeURIComponent(basePath.slice('/category/'.length));
    content = <CatalogPage initialCategorySlug={catSlug} />;
  } else if (basePath.startsWith('/product/')) {
    const slug = decodeURIComponent(basePath.slice('/product/'.length));
    content = <ProductDetailPage slug={slug} />;
  } else if (basePath === '/cart') {
    content = <CartPage />;
  } else if (basePath === '/checkout') {
    content = <CheckoutPage />;
  } else if (basePath.startsWith('/order-confirmation/')) {
    const orderId = decodeURIComponent(basePath.slice('/order-confirmation/'.length));
    content = <OrderConfirmationPage orderId={orderId} />;
  } else if (basePath === '/track-order') {
    content = <TrackOrderPage />;
  } else if (basePath === '/faq') {
    content = <FaqPage />;
  } else if (basePath === '/why-us') {
    content = <WhyUsPage />;
  } else if (
    basePath === '/policies' ||
    basePath === '/privacy' ||
    basePath === '/terms' ||
    basePath === '/refund-policy'
  ) {
    content = <PoliciesPage />;
  } else if (basePath === '/account') {
    content = <AccountPage />;
  } else if (basePath === '/wishlist') {
    content = <WishlistPage />;
  } else if (basePath === '/contact') {
    content = <ContactPage />;
  } else if (basePath === '/admin') {
    content = <AdminDashboardPage />;
  } else {
    content = <HomePage />;
  }

  return (
    <div dir="rtl" className="min-h-screen flex flex-col bg-[#0B0B0B] text-[#F5F5F0]">
      <Header />
      <main className="flex-1">{content}</main>
      <Footer />
      <CartDrawer />
      <WhatsAppWidget />
      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <AppRouter />
      </StoreProvider>
    </ErrorBoundary>
  );
}
