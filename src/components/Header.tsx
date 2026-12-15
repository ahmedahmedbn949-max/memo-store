import React, { useEffect, useState } from 'react';
import { Menu, Search, ShieldCheck, ShoppingBag, User, X } from 'lucide-react';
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

  const basePath = currentPath.split('?')[0];
  const queryString = currentPath.split('?')[1] || '';
  const searchParams = new URLSearchParams(queryString);
  const urlQuery = searchParams.get('q') || '';
  const [searchInput, setSearchInput] = useState(urlQuery);

  useEffect(() => {
    setSearchInput(urlQuery);
  }, [urlQuery]);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const isOffersActive = basePath === '/products' && searchParams.get('offers') === 'true';

  const departmentLinks = [
    { label: 'جميع المنتجات', path: '/products' },
    { label: 'الإلكترونيات', path: '/category/electronics' },
    { label: 'إكسسوارات الموبايل', path: '/category/mobile-accessories' },
    { label: 'السماعات والساعات الذكية', path: '/category/audio-smartwatches' },
    { label: 'الأجهزة المنزلية', path: '/category/home-appliances' },
    { label: 'الملابس', path: '/category/clothing' },
    { label: 'الكتب الإلكترونية', path: '/ebooks' },
    { label: 'العروض والخصومات', path: '/products?offers=true' },
  ];

  const mobileDrawerLinks: { label: string; path: string; highlight?: boolean }[] = [
    { label: 'الرئيسية', path: '/' },
    { label: 'تتبع الطلب', path: '/track-order' },
    { label: 'قائمة المفضلة', path: '/wishlist' },
    { label: 'تواصل معنا', path: '/contact' },
    { label: 'الأسئلة الشائعة', path: '/faq' },
    { label: 'لماذا نحن', path: '/why-us' },
    ...(isAdmin ? [{ label: 'لوحة التحكم', path: '/admin', highlight: true }] : []),
  ];

  const handleNav = (path: string) => {
    setMobileMenuOpen(false);
    navigate(path);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = searchInput.trim();
    setMobileMenuOpen(false);
    if (clean) {
      navigate(`/products?q=${encodeURIComponent(clean)}`);
    } else {
      navigate('/products');
    }
  };

  const isPathActive = (path: string) => {
    if (path === '/') return basePath === '/';
    if (path === '/products?offers=true') return isOffersActive;
    if (path === '/products') return basePath === '/products' && !isOffersActive;
    if (path === '/ebooks') return basePath === '/ebooks' || basePath.startsWith('/ebook/');
    if (path.startsWith('/category/')) {
      const slug = path.split('/category/')[1];
      return basePath === path || (basePath === '/products' && searchParams.get('cat') === slug);
    }
    return basePath === path || basePath.startsWith(`${path}/`);
  };

  const accountTitle = user
    ? `حسابي${unreadCount > 0 ? ` (${unreadCount} إشعار)` : ''}`
    : 'تسجيل الدخول / حسابي';

  return (
    <div className="sticky top-0 z-40">
      {settings.showAnnouncement && settings.announcementAr && !announcementDismissed && (
        <div className="h-9 bg-[#101010] border-b border-[#C9A227]/25 px-4 flex items-center justify-between text-xs text-[#F5EBD0]">
          <span className="w-6 shrink-0" aria-hidden="true" />
          <p className="truncate text-center font-medium">{settings.announcementAr}</p>
          <button
            type="button"
            onClick={() => setAnnouncementDismissed(true)}
            aria-label="إغلاق التنبيه"
            className="p-1 text-[#C9A227]/80 hover:text-[#C9A227] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <header className="bg-[#101010] border-b border-[#C9A227]/25 text-[#F5EBD0]">
        {/* Desktop Single Horizontal Row: Logo (far right) -> Departments -> Search -> Account -> Cart */}
        <div className="hidden lg:flex max-w-[1440px] mx-auto px-4 xl:px-6 h-16 items-center gap-2.5 xl:gap-3.5">
          {/* 1. Store Logo */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              handleNav('/');
            }}
            className="font-brand text-xl xl:text-2xl font-bold tracking-tight text-[#C9A227] hover:text-[#E5C158] transition-colors whitespace-nowrap shrink-0"
          >
            {settings.storeName || 'MemoStore'}
          </a>

          {/* 2. Departments Bar beside Logo & Search (never hidden in dropdown/sidebar) */}
          <nav
            aria-label="أقسام المتجر"
            className="flex-1 min-w-0 flex items-center gap-1 xl:gap-1.5 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden py-1"
          >
            {departmentLinks.map((dept) => {
              const active = isPathActive(dept.path);
              return (
                <a
                  key={dept.path}
                  href={dept.path}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNav(dept.path);
                  }}
                  aria-current={active ? 'page' : undefined}
                  className={`whitespace-nowrap shrink-0 px-2 py-1.5 rounded-lg text-[12px] xl:text-[13px] transition-all duration-150 ${
                    active
                      ? 'bg-[#C9A227] text-[#101010] font-bold shadow-xs'
                      : 'text-[#F5EBD0] font-medium hover:text-[#C9A227] hover:bg-[#C9A227]/15'
                  }`}
                >
                  {dept.label}
                </a>
              );
            })}
          </nav>

          {/* 3. Search Bar */}
          <form onSubmit={handleSearchSubmit} className="w-40 xl:w-48 2xl:w-52 shrink-0 relative">
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="ابحث عن منتج أو كتاب..."
              aria-label="بحث في المتجر"
              className="w-full bg-[#1C1C1C] border border-[#C9A227]/80 rounded-xl pr-3.5 pl-9 py-2 text-xs text-[#F5EBD0] placeholder:text-[#F5EBD0]/50 focus:outline-none focus:border-[#C9A227] focus:ring-1 focus:ring-[#C9A227]/40 transition-colors"
            />
            <button
              type="submit"
              aria-label="تنفيذ البحث"
              className="absolute left-2 top-1/2 -translate-y-1/2 p-1 text-[#C9A227] hover:text-[#E5C158] transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
          </form>

          {/* 4. User Account Icon (+ subtle Admin link when admin) */}
          <div className="flex items-center gap-2 shrink-0">
            {isAdmin && (
              <button
                type="button"
                onClick={() => handleNav('/admin')}
                title="لوحة تحكم الإدارة"
                aria-label="لوحة تحكم الإدارة"
                className={`relative inline-flex items-center justify-center w-10 h-10 rounded-xl border transition-colors cursor-pointer shrink-0 ${
                  isPathActive('/admin')
                    ? 'border-[#C9A227] bg-[#C9A227] text-[#101010]'
                    : 'border-[#C9A227]/40 bg-[#1C1C1C] text-[#C9A227] hover:border-[#C9A227] hover:bg-[#C9A227]/15'
                }`}
              >
                <ShieldCheck className="w-5 h-5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => handleNav('/account')}
              title={accountTitle}
              aria-label={accountTitle}
              className={`relative inline-flex items-center justify-center w-10 h-10 rounded-xl border transition-colors cursor-pointer shrink-0 ${
                isPathActive('/account')
                  ? 'border-[#C9A227] bg-[#C9A227] text-[#101010]'
                  : 'border-[#C9A227]/40 bg-[#1C1C1C] text-[#C9A227] hover:border-[#C9A227] hover:bg-[#C9A227]/15'
              }`}
            >
              <User className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-1.5 -left-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C9A227] text-[#101010] text-[10px] font-bold font-mono-num flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
              {user && unreadCount === 0 && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 left-1.5 w-2 h-2 rounded-full bg-[#C9A227]"
                />
              )}
            </button>

            {/* 5. Shopping Cart Icon */}
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`سلة المشتريات (${cartCount})`}
              title="سلة المشتريات"
              className="relative inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl border border-[#C9A227]/60 bg-[#1C1C1C] text-[#C9A227] hover:bg-[#C9A227] hover:text-[#101010] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span className="text-xs font-bold font-mono-num">{cartCount}</span>
            </button>
          </div>
        </div>

        {/* Mobile & Tablet Header (< lg) */}
        <div className="lg:hidden bg-[#101010]">
          {/* Mobile Row 1: Logo + (Tablet inline Search) + Account + Cart + Menu */}
          <div className="px-3 sm:px-6 h-14 flex items-center justify-between gap-2.5">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                handleNav('/');
              }}
              className="font-brand text-xl font-bold tracking-tight text-[#C9A227] whitespace-nowrap shrink-0"
            >
              {settings.storeName || 'MemoStore'}
            </a>

            {/* Tablet inline Search Bar (sm to md) */}
            <form onSubmit={handleSearchSubmit} className="hidden sm:flex flex-1 min-w-0 max-w-md relative">
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="ابحث عن منتج أو كتاب إلكتروني..."
                aria-label="بحث في المتجر"
                className="w-full bg-[#1C1C1C] border border-[#C9A227]/80 rounded-xl pr-3.5 pl-9 py-2 text-xs text-[#F5EBD0] placeholder:text-[#F5EBD0]/50 focus:outline-none focus:border-[#C9A227]"
              />
              <button
                type="submit"
                aria-label="تنفيذ البحث"
                className="absolute left-2 top-1/2 -translate-y-1/2 p-1 text-[#C9A227] hover:text-[#E5C158] cursor-pointer"
              >
                <Search className="w-4 h-4" />
              </button>
            </form>

            {/* Account + Cart + Menu Icons (never hidden or overlapping) */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => handleNav('/admin')}
                  aria-label="لوحة تحكم الإدارة"
                  className={`inline-flex items-center justify-center w-9 h-9 rounded-xl border transition-colors shrink-0 cursor-pointer ${
                    isPathActive('/admin')
                      ? 'border-[#C9A227] bg-[#C9A227] text-[#101010]'
                      : 'border-[#C9A227]/40 bg-[#1C1C1C] text-[#C9A227] hover:border-[#C9A227]'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={() => handleNav('/account')}
                aria-label={accountTitle}
                className={`relative inline-flex items-center justify-center w-9 h-9 rounded-xl border transition-colors shrink-0 cursor-pointer ${
                  isPathActive('/account')
                    ? 'border-[#C9A227] bg-[#C9A227] text-[#101010]'
                    : 'border-[#C9A227]/40 bg-[#1C1C1C] text-[#C9A227] hover:border-[#C9A227]'
                }`}
              >
                <User className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -left-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[#C9A227] text-[#101010] text-[10px] font-bold font-mono-num flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
                {user && unreadCount === 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 left-1.5 w-1.5 h-1.5 rounded-full bg-[#C9A227]"
                  />
                )}
              </button>

              <button
                type="button"
                onClick={() => setCartOpen(true)}
                aria-label={`سلة المشتريات (${cartCount})`}
                className="relative inline-flex items-center justify-center gap-1 h-9 px-2.5 rounded-xl border border-[#C9A227]/60 bg-[#1C1C1C] text-[#C9A227] hover:bg-[#C9A227] hover:text-[#101010] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4 shrink-0" />
                <span className="text-xs font-bold font-mono-num">{cartCount}</span>
              </button>

              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-label="قائمة الروابط الإضافية"
                className="inline-flex items-center justify-center w-9 h-9 border border-[#C9A227]/40 bg-[#1C1C1C] text-[#C9A227] hover:border-[#C9A227] rounded-xl transition-colors shrink-0 cursor-pointer"
              >
                {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Mobile Search Bar (< sm) */}
          <div className="sm:hidden px-3 pb-2.5">
            <form onSubmit={handleSearchSubmit} className="relative">
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="ابحث عن منتج أو كتاب إلكتروني..."
                aria-label="بحث في المتجر"
                className="w-full bg-[#1C1C1C] border border-[#C9A227]/80 rounded-xl pr-3.5 pl-9 py-2 text-xs text-[#F5EBD0] placeholder:text-[#F5EBD0]/50 focus:outline-none focus:border-[#C9A227]"
              />
              <button
                type="submit"
                aria-label="بحث"
                className="absolute left-2 top-1/2 -translate-y-1/2 p-1 text-[#C9A227] hover:text-[#E5C158] cursor-pointer"
              >
                <Search className="w-4 h-4" />
              </button>
            </form>
          </div>

          {/* Mobile Horizontal Scrollable Departments Bar directly below header row */}
          <nav
            aria-label="أقسام المتجر على الهاتف"
            className="border-t border-[#C9A227]/20 bg-[#101010] px-3 sm:px-6 h-11 flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
          >
            {departmentLinks.map((dept) => {
              const active = isPathActive(dept.path);
              return (
                <a
                  key={dept.path}
                  href={dept.path}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNav(dept.path);
                  }}
                  aria-current={active ? 'page' : undefined}
                  className={`whitespace-nowrap shrink-0 px-2.5 py-1 rounded-lg text-xs sm:text-[13px] transition-all ${
                    active
                      ? 'bg-[#C9A227] text-[#101010] font-bold'
                      : 'text-[#F5EBD0] font-medium hover:text-[#C9A227] hover:bg-[#C9A227]/15'
                  }`}
                >
                  {dept.label}
                </a>
              );
            })}
          </nav>

          {/* Mobile Secondary Drawer (Track Order, Contact, Wishlist, FAQ, Sign In) */}
          {mobileMenuOpen && (
            <div className="border-t border-[#C9A227]/20 bg-[#101010] px-4 py-3 space-y-1 max-h-[65vh] overflow-y-auto shadow-lg">
              {mobileDrawerLinks.map((item) => {
                const active = isPathActive(item.path);
                return (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => handleNav(item.path)}
                    className={`w-full text-right px-3.5 py-2.5 rounded-xl text-sm transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#C9A227] text-[#101010] font-bold'
                        : item.highlight
                          ? 'text-[#C9A227] hover:bg-[#C9A227]/10 font-semibold'
                          : 'text-[#F5EBD0] hover:text-[#C9A227] hover:bg-[#C9A227]/10 font-medium'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
              {!user && (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => {
                    setMobileMenuOpen(false);
                    signInWithGoogle();
                  }}
                  className="w-full text-center px-4 py-2.5 mt-2 rounded-xl text-sm font-semibold border border-[#C9A227] text-[#C9A227] hover:bg-[#C9A227] hover:text-[#101010] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {authBusy ? 'جاري فتح تسجيل الدخول...' : 'تسجيل الدخول بحساب جوجل'}
                </button>
              )}
            </div>
          )}
        </div>
      </header>
    </div>
  );
}
