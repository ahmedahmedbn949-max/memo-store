import React from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PlatformToastContainer, PublicFooter, PublicHeader } from './components/platform/PublicShell';
import { FloatingMemoAI } from './components/platform/FloatingMemoAI';
import { AffiliateLinkRedirectPage } from './components/platform/AffiliateSections';
import { AdminDashboardPage } from './pages/platform/AdminDashboardPage';
import { AffiliateDashboardPage } from './pages/platform/AffiliateDashboardPage';
import { JoinAffiliatePage, JoinMerchantPage, LoginPage, RegisterPage } from './pages/platform/AuthOnboardingPages';
import { LandingPage } from './pages/platform/LandingPage';
import { MemoAiPage } from './pages/platform/MemoAiPage';
import { MerchantDashboardPage } from './pages/platform/MerchantDashboardPage';
import { PublicCatalogPage, PublicProductDetailPage } from './pages/platform/PublicCatalogPage';
import { AboutPage, ContactPage, HowItWorksPage, LegalPage } from './pages/platform/PublicInfoPages';
import { PlatformProvider, usePlatform } from './platform/PlatformContext';

function AppRouter() {
  const { currentPath } = usePlatform();
  const basePath = currentPath.split('?')[0].replace(/\/+$/, '') || '/';

  // Role dashboards and Memo AI render with their own dedicated RTL sidebar layout
  const isAdminRoute = basePath === '/admin' || basePath.startsWith('/admin/');
  if (isAdminRoute || basePath === '/merchant' || basePath === '/affiliate' || basePath === '/memo-ai') {
    return (
      <>
        {isAdminRoute ? (
          <AdminDashboardPage />
        ) : basePath === '/merchant' ? (
          <MerchantDashboardPage />
        ) : basePath === '/memo-ai' ? (
          <MemoAiPage />
        ) : (
          <AffiliateDashboardPage />
        )}
        <PlatformToastContainer />
      </>
    );
  }

  let content: React.ReactNode;
  if (basePath === '/') {
    content = <LandingPage />;
  } else if (basePath === '/about') {
    content = <AboutPage />;
  } else if (basePath === '/how-it-works') {
    content = <HowItWorksPage />;
  } else if (basePath === '/products') {
    content = <PublicCatalogPage />;
  } else if (basePath.startsWith('/product/')) {
    const productId = decodeURIComponent(basePath.slice('/product/'.length));
    content = <PublicProductDetailPage productId={productId} />;
  } else if (basePath.startsWith('/p/')) {
    const linkId = decodeURIComponent(basePath.slice('/p/'.length));
    content = <AffiliateLinkRedirectPage linkId={linkId} />;
  } else if (basePath === '/join-merchant') {
    content = <JoinMerchantPage />;
  } else if (basePath === '/join-affiliate') {
    content = <JoinAffiliatePage />;
  } else if (basePath === '/login') {
    content = <LoginPage />;
  } else if (basePath === '/register') {
    content = <RegisterPage />;
  } else if (basePath === '/terms') {
    content = <LegalPage type="terms" />;
  } else if (basePath === '/privacy') {
    content = <LegalPage type="privacy" />;
  } else if (basePath === '/contact' || basePath === '/help') {
    content = <ContactPage />;
  } else if (basePath === '/return-policy' || basePath === '/refund-policy') {
    content = <LegalPage type="return" />;
  } else {
    content = <LandingPage />;
  }

  return (
    <div dir="rtl" className="min-h-screen flex flex-col bg-[#F7F8FF] text-[#26324B]">
      <PublicHeader />
      <main className="flex-1">{content}</main>
      <PublicFooter />
      <PlatformToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PlatformProvider>
        <AppRouter />
        <FloatingMemoAI />
      </PlatformProvider>
    </ErrorBoundary>
  );
}
