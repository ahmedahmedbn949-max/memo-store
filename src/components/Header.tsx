import React, { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function Header() {
  const {
    user,
    isAdmin,
    cart,
    setCartOpen,
    settings,
    currentPath,
    navigate,
    notifications,
    signInWithGoogle,
    authBusy,
  } = useStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [announcementDismissed, setAnnouncementDismissed] = useState(false);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const basePath = currentPath.split('?')[0];

  const navLinks = [
    { label: 'الرئيسية', path: '/' },
    { label: 'الكتب الإلكترونية', path: '/ebooks' },
    { label: 'المنتجات', path: '/products' },
    { label: 'تتبع الطلب', path: '/track-order' },
    { label: 'الأسئلة الشائعة', path: '/faq' },
    { label: 'لماذا نحن', path: '/why-us' },
    { label: 'تواصل معنا', path: '/contact' },
    isAdmin
      ? { label: 'لوحة التحكم', path: '/admin', highlight: true }
      : { label: user ? `حسابي${unreadCount > 0 ? ` (${unreadCount})` : ''}` : 'دخول / حسابي', path: '/account', highlight: false },
  ];

  const handleNav = (path: string) => {
    setMobileMenuOpen(false);
    navigate(path);
  };

  return (
    <div className="sticky top-0 z-40">
      {settings.showAnnouncement && settings.announcementAr && !announcementDismissed && (
        <div className="h-9 bg-[#141414] border-b border-[#D4AF37]/20 px-4 flex items-center justify-between text-xs text-[#E8D8A0]">
          <span className="w-6" aria-hidden="true" />
          <p className="truncate text-center font-medium">{settings.announcementAr}</p>
          <button
            type="button"
            onClick={() => setAnnouncementDismissed(true)}
            aria-label="إغلاق التنبيه"
            className="p-1 text-neutral-400 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <header className="bg-[#0B0B0B]/95 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1: Single text element Brand Wordmark */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              handleNav('/');
            }}
            className="font-brand text-2xl font-bold tracking-tight text-[#D4AF37] whitespace-nowrap shrink-0"
          >
            {settings.storeName || 'MemoStore'}
          </a>

          {/* Zone 2: Concise single-line navigation links */}
          <nav aria-label="التنقل الرئيسي" className="hidden md:flex items-center gap-5 lg:gap-6 text-sm font-medium">
            {navLinks.map((item) => {
              const active =
                item.path === '/'
                  ? basePath === '/'
                  : item.path === '/ebooks'
                    ? basePath === '/ebooks' || basePath.startsWith('/ebook/')
                    : basePath === item.path || basePath.startsWith(`${item.path}/`);
              return (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNav(item.path);
                  }}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors duration-150 ${
                    active
                      ? 'text-[#D4AF37] border-[#D4AF37]'
                      : item.highlight
                        ? 'text-[#D4AF37] border-transparent hover:border-[#D4AF37]/60 font-semibold'
                        : 'text-neutral-300 border-transparent hover:text-white hover:border-white/30'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Primary Action (Cart Drawer + Mobile Toggle) */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#D4AF37] text-[#0B0B0B] text-xs sm:text-sm font-semibold rounded-xl hover:bg-[#E5C158] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span>السلة</span>
              <span className="font-mono-num font-bold">({cartCount})</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="قائمة التنقل"
              className="md:hidden p-2.5 text-neutral-200 hover:text-[#D4AF37] border border-white/10 rounded-xl transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-white/10 bg-[#111111] px-4 py-4 space-y-2">
            {navLinks.map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => handleNav(item.path)}
                className={`w-full text-right px-4 py-3 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  basePath === item.path
                    ? 'bg-[#D4AF37]/15 text-[#D4AF37]'
                    : 'text-neutral-200 hover:bg-white/5'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleNav('/wishlist')}
              className="w-full text-right px-4 py-3 rounded-xl text-sm font-medium text-neutral-200 hover:bg-white/5 transition-colors cursor-pointer"
            >
              قائمة المفضلة
            </button>
            {!user && (
              <button
                type="button"
                disabled={authBusy}
                onClick={() => {
                  setMobileMenuOpen(false);
                  signInWithGoogle();
                }}
                className="w-full text-center px-4 py-3 rounded-xl text-sm font-semibold border border-[#D4AF37]/40 text-[#D4AF37] hover:bg-[#D4AF37]/10 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {authBusy ? 'جاري فتح تسجيل الدخول...' : 'تسجيل الدخول بحساب جوجل'}
              </button>
            )}
          </div>
        )}
      </header>
    </div>
  );
}
