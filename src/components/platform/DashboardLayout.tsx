import React, { useState } from 'react';
import { Bell, LogOut, Menu, Search, X } from 'lucide-react';
import { formatDateTimeAr } from '../../platform/constants';
import { markPlatformNotificationRead } from '../../platform/operations';
import { usePlatform } from '../../platform/PlatformContext';
import { BrandLogo } from './BrandLogo';

export interface DashboardNavItem {
  key: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeCount?: number;
}

export function DashboardLayout({
  roleTitle,
  accountSubtitle,
  navItems,
  activeTab,
  onSelectTab,
  headerActions,
  searchValue,
  onSearchChange,
  searchPlaceholder,
  children,
}: {
  roleTitle: string;
  accountSubtitle: string;
  navItems: DashboardNavItem[];
  activeTab: string;
  onSelectTab: (key: string) => void;
  headerActions?: React.ReactNode;
  searchValue?: string;
  onSearchChange?: (val: string) => void;
  searchPlaceholder?: string;
  children: React.ReactNode;
}) {
  const { user, notifications, logout, navigate } = usePlatform();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const activeItem = navItems.find((i) => i.key === activeTab);
  const profileInitial = (user?.displayName || user?.email || 'M').trim().charAt(0).toUpperCase();

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#20254A] text-white">
      <div className="h-16 px-4 flex items-center justify-between border-b border-white/10 shrink-0">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="cursor-pointer whitespace-nowrap min-w-0"
          aria-label="العودة للرئيسية"
        >
          <BrandLogo variant="compact" theme="dark" idPrefix="dash-sb" />
        </button>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 text-[#C8D0EC] hover:text-white cursor-pointer"
          aria-label="إغلاق القائمة"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="mx-3 mt-4 p-3.5 rounded-2xl bg-white/[0.06] border border-white/10">
        <p className="text-[11px] font-bold text-[#27C6DA]">{roleTitle}</p>
        <p className="text-sm font-semibold text-white truncate mt-0.5">{accountSubtitle}</p>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = item.key === activeTab;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                onSelectTab(item.key);
                setSidebarOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-[12px] text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
                active
                  ? 'ds-gradient-brand text-white shadow-[0_6px_16px_rgba(51,70,211,0.38)]'
                  : 'text-[#C8D0EC] hover:bg-white/[0.08] hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#27C6DA]' : 'text-[#8F9AC4]'}`} />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                <span
                  className={`text-xs font-mono-num tabular-nums font-bold ${
                    active ? 'text-[#A5F0F9]' : 'text-[#27C6DA]'
                  }`}
                >
                  {item.badgeCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-white/10 space-y-1 shrink-0">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="w-full text-start px-3.5 py-2 text-xs font-semibold text-[#C8D0EC] hover:text-white hover:bg-white/[0.08] rounded-[10px] transition-colors cursor-pointer"
        >
          العودة للموقع العام
        </button>
        <button
          type="button"
          onClick={logout}
          className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#FF9EA1] hover:bg-[#E5484D]/20 hover:text-white rounded-[10px] transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>تسجيل الخروج</span>
        </button>
      </div>
    </div>
  );

  return (
    <div dir="rtl" className="min-h-screen bg-[#F7F8FF] text-[#26324B] flex">
      {/* Desktop Premium Deep Indigo Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen shadow-[2px_0_24px_rgba(32,37,74,0.12)]">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-[#20254A]/55 backdrop-blur-xs" onClick={() => setSidebarOpen(false)} />
          <div className="relative w-72 max-w-[85vw] h-full z-10 shadow-2xl">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-[#E7EAF3] shadow-[0_1px_12px_rgba(32,37,74,0.03)] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 text-[#20254A] hover:bg-[#EEF0FD] rounded-xl cursor-pointer"
              aria-label="فتح القائمة"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-[#7B849A] hidden sm:inline">{roleTitle}</span>
              <span className="text-[#D3D9EC] hidden sm:inline">/</span>
              <h1 className="font-bold text-[#20254A] truncate">{activeItem?.label || roleTitle}</h1>
            </div>
          </div>

          {onSearchChange && (
            <div className="hidden md:flex items-center relative flex-1 max-w-xs lg:max-w-sm">
              <Search className="w-4 h-4 text-[#7B849A] absolute start-3.5 pointer-events-none" />
              <input
                type="search"
                value={searchValue || ''}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder || 'بحث سريع...'}
                className="w-full ps-10 pe-3.5 py-2 text-xs ds-input bg-[#F7F8FF] border-[#E7EAF3]"
              />
            </div>
          )}

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {headerActions}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative p-2 text-[#55607A] hover:text-[#3346D3] hover:bg-[#F7F8FF] rounded-xl transition-colors cursor-pointer"
                aria-label="الإشعارات"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-0.5 end-0.5 text-[10px] font-mono-num bg-[#7657E8] text-white font-bold px-1 rounded">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute end-0 mt-2 w-80 max-w-[90vw] bg-white border border-[#E7EAF3] rounded-2xl shadow-xl overflow-hidden z-50">
                  <div className="px-4 py-3 border-b border-[#E7EAF3] flex items-center justify-between bg-[#FAFBFD]">
                    <span className="text-sm font-bold text-[#20254A]">الإشعارات</span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-[#7B849A] hover:text-[#20254A] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-[#F1F3FA]">
                    {notifications.length === 0 ? (
                      <p className="p-5 text-xs text-[#7B849A] text-center">لا توجد إشعارات حالياً</p>
                    ) : (
                      notifications.slice(0, 15).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            if (!n.isRead) markPlatformNotificationRead(n.id);
                          }}
                          className={`w-full text-start p-4 transition-colors cursor-pointer hover:bg-[#F7F8FF] ${
                            n.isRead ? 'opacity-75' : 'bg-[#EEF0FD]/55'
                          }`}
                        >
                          <p className="text-xs font-bold text-[#20254A]">{n.titleAr}</p>
                          <p className="text-xs text-[#55607A] mt-1 leading-relaxed">{n.messageAr}</p>
                          <p className="text-[11px] text-[#7B849A] mt-1.5">{formatDateTimeAr(n.createdAt)}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 ps-2 border-s border-[#E7EAF3]">
              <div
                className="w-8 h-8 rounded-full ds-gradient-brand text-white text-xs font-bold flex items-center justify-center shrink-0 shadow-sm"
                title={user?.email || ''}
              >
                {profileInitial}
              </div>
              <span className="hidden xl:inline text-xs font-semibold text-[#55607A] truncate max-w-[160px]" dir="ltr">
                {user?.email}
              </span>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}

export type KpiTone = 'default' | 'primary' | 'violet' | 'cyan' | 'success' | 'warning' | 'danger' | 'info';

export function KpiBlock({
  label,
  value,
  sub,
  tone = 'default',
  highlight = false,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  sub?: string;
  tone?: KpiTone;
  highlight?: boolean;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  const effectiveTone: KpiTone = highlight ? 'success' : tone;
  const styles: Record<KpiTone, { card: string; value: string; iconBox: string }> = {
    default: {
      card: 'border-[#E7EAF3]',
      value: 'text-[#20254A]',
      iconBox: 'bg-[#F7F8FF] text-[#55607A]',
    },
    primary: {
      card: 'border-[#3346D3]/22',
      value: 'text-[#3346D3]',
      iconBox: 'bg-[#EEF0FD] text-[#3346D3]',
    },
    violet: {
      card: 'border-[#7657E8]/22',
      value: 'text-[#7657E8]',
      iconBox: 'bg-[#F2EEFD] text-[#7657E8]',
    },
    cyan: {
      card: 'border-[#27C6DA]/32',
      value: 'text-[#0E8FA3]',
      iconBox: 'bg-[#E9FAFC] text-[#0E8FA3]',
    },
    info: {
      card: 'border-[#2563EB]/22',
      value: 'text-[#2563EB]',
      iconBox: 'bg-[#EBF2FF] text-[#2563EB]',
    },
    success: {
      card: 'border-[#16A36A]/25',
      value: 'text-[#16A36A]',
      iconBox: 'bg-[#E8F7F0] text-[#16A36A]',
    },
    warning: {
      card: 'border-[#F59E0B]/30',
      value: 'text-[#B45309]',
      iconBox: 'bg-[#FEF6E7] text-[#B45309]',
    },
    danger: {
      card: 'border-[#E5484D]/25',
      value: 'text-[#E5484D]',
      iconBox: 'bg-[#FDECEC] text-[#E5484D]',
    },
  };

  const s = styles[effectiveTone];

  return (
    <div
      className={`p-5 rounded-2xl bg-white border shadow-[0_1px_2px_rgba(32,37,74,0.04),0_8px_24px_rgba(32,37,74,0.05)] hover:shadow-[0_8px_20px_rgba(51,70,211,0.08),0_16px_32px_rgba(32,37,74,0.07)] transition-all ${s.card}`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-semibold text-[#7B849A] leading-snug">{label}</p>
        {Icon && (
          <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${s.iconBox}`}>
            <Icon className="w-4 h-4" />
          </span>
        )}
      </div>
      <p className={`text-2xl font-extrabold mt-2.5 tabular-nums font-mono-num ${s.value}`}>{value}</p>
      {sub && <p className="text-xs text-[#7B849A] mt-1">{sub}</p>}
    </div>
  );
}
