import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { usePlatform } from '../../platform/PlatformContext';
import { BrandLogo } from './BrandLogo';

export function PublicHeader() {
  const { user, isAdmin, merchantProfile, affiliateProfile, currentPath, navigate } = usePlatform();
  const [mobileOpen, setMobileOpen] = useState(false);
  const basePath = currentPath.split('?')[0];

  const navItems = [
    { label: 'الرئيسية', path: '/' },
    { label: 'المنتجات', path: '/products' },
    { label: 'كيف تعمل', path: '/how-it-works' },
    { label: 'انضم كتاجر', path: '/join-merchant' },
    { label: 'انضم كمسوق', path: '/join-affiliate' },
  ];

  const dashboardTarget = isAdmin
    ? { label: 'لوحة الإدارة', path: '/admin' }
    : merchantProfile
    ? { label: 'لوحة التاجر', path: '/merchant' }
    : affiliateProfile
    ? { label: 'لوحة المسوق', path: '/affiliate' }
    : user
    ? { label: 'إكمال الحساب', path: '/register' }
    : { label: 'تسجيل الدخول', path: '/login' };

  const handleNav = (path: string) => {
    setMobileOpen(false);
    navigate(path);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#E7EAF3] shadow-[0_1px_12px_rgba(32,37,74,0.03)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand mark + wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleNav('/');
          }}
          className="whitespace-nowrap shrink-0"
        >
          <BrandLogo variant="compact" theme="light" idPrefix="pub-hdr" />
        </a>

        {/* Zone 2: 5 concise single-line text links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-semibold">
          {navItems.map((item) => {
            const active = basePath === item.path;
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  handleNav(item.path);
                }}
                className={`whitespace-nowrap shrink-0 transition-colors pb-1 ${
                  active
                    ? 'text-[#3346D3] border-b-2 border-[#7657E8]'
                    : 'text-[#55607A] hover:text-[#20254A]'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleNav(dashboardTarget.path)}
            className="hidden sm:inline-flex items-center justify-center px-5 py-2 text-xs ds-btn-primary whitespace-nowrap shrink-0 cursor-pointer"
          >
            {dashboardTarget.label}
          </button>
          <button
            type="button"
            aria-label="القائمة"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 text-[#20254A] hover:bg-[#EEF0FD] rounded-xl cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden bg-white border-t border-[#E7EAF3] px-4 py-4 space-y-1 shadow-xl">
          {navItems.map((item) => (
            <button
              key={item.path}
              type="button"
              onClick={() => handleNav(item.path)}
              className={`block w-full text-start py-2.5 text-sm font-semibold border-b border-[#F1F3FA] cursor-pointer ${
                basePath === item.path ? 'text-[#3346D3]' : 'text-[#26324B]'
              }`}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => handleNav(dashboardTarget.path)}
            className="mt-3 w-full py-2.5 text-sm ds-btn-primary cursor-pointer"
          >
            {dashboardTarget.label}
          </button>
        </div>
      )}
    </header>
  );
}

export function PublicFooter() {
  const { navigate, platformConfig } = usePlatform();
  const year = new Date().getFullYear();

  const link = (label: string, path: string) => (
    <a
      href={path}
      onClick={(e) => {
        e.preventDefault();
        navigate(path);
      }}
      className="text-[#C8D0EC] hover:text-[#27C6DA] transition-colors"
    >
      {label}
    </a>
  );

  return (
    <footer className="bg-[#20254A] text-white mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          <div className="space-y-4">
            <BrandLogo variant="full" theme="dark" idPrefix="pub-ftr" />
            <p className="text-sm text-[#C8D0EC] leading-relaxed">
              منصة مصرية للتسويق بالعمولة تجمع أصحاب المصانع والتجار مع المسوقين المعتمدين، دون الاعتماد على روابط الإحالة، مع دفتر مالي شفاف وقابل للمراجعة.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-bold text-white mb-4">المنصة</h3>
            <ul className="space-y-2.5 text-sm">
              <li>{link('الصفحة الرئيسية', '/')}</li>
              <li>{link('من نحن', '/about')}</li>
              <li>{link('كيف تعمل المنصة؟', '/how-it-works')}</li>
              <li>{link('تصفح المنتجات', '/products')}</li>
              <li>{link('مساعد Memo AI', '/memo-ai')}</li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold text-white mb-4">الانضمام والحسابات</h3>
            <ul className="space-y-2.5 text-sm">
              <li>{link('انضم كتاجر', '/join-merchant')}</li>
              <li>{link('انضم كمسوق', '/join-affiliate')}</li>
              <li>{link('تسجيل الدخول', '/login')}</li>
              <li>{link('إنشاء حساب', '/register')}</li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold text-white mb-4">المساعدة والسياسات</h3>
            <ul className="space-y-2.5 text-sm">
              <li>{link('التواصل والمساعدة', '/contact')}</li>
              <li>{link('الشروط والأحكام', '/terms')}</li>
              <li>{link('سياسة الخصوصية', '/privacy')}</li>
              <li>{link('سياسة الاستبدال والإرجاع', '/return-policy')}</li>
              <li className="text-xs text-[#9BA7D1] pt-1 tabular-nums" dir="ltr">
                {platformConfig.supportEmail}
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#9BA7D1]">
          <p>© {year} MemoStore Affiliate. جميع الحقوق محفوظة في جمهورية مصر العربية.</p>
          <p>العملة الأساسية: الجنيه المصري (EGP) · الدفع عند الاستلام والدفع الإلكتروني</p>
        </div>
      </div>
    </footer>
  );
}

export function PlatformToastContainer() {
  const { toasts, dismissToast } = usePlatform();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 start-5 z-50 flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0 pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-[14px] border text-sm font-semibold bg-white shadow-[0_12px_32px_rgba(32,37,74,0.16)] ${
            t.type === 'success'
              ? 'border-[#16A36A]/35 text-[#16A36A]'
              : t.type === 'error'
              ? 'border-[#E5484D]/35 text-[#E5484D]'
              : 'border-[#2563EB]/30 text-[#2563EB]'
          }`}
        >
          <span>{t.text}</span>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            className="text-[#7B849A] hover:text-[#20254A] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
