import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Image as ImageIcon,
  LayoutGrid,
  Lock,
  Megaphone,
  MessageCircle,
  MessageSquare,
  Package,
  Plus,
  Settings,
  ShoppingBag,
  Sparkles,
  Star,
  Tag,
  TrendingUp,
  Truck,
  Users,
  Wallet,
} from 'lucide-react';
import { collection, doc, getCountFromServer, serverTimestamp, setDoc } from 'firebase/firestore';
import { AdminCatalogSection } from '../components/admin/AdminCatalogSection';
import { AdminCustomersSection } from '../components/admin/AdminCustomersSection';
import { AdminEbooksSection } from '../components/admin/AdminEbooksSection';
import { AdminGatewaysSection } from '../components/admin/AdminGatewaysSection';
import { AdminHomepageSection } from '../components/admin/AdminHomepageSection';
import { AdminMarketingSection } from '../components/admin/AdminMarketingSection';
import { AdminOrdersSection } from '../components/admin/AdminOrdersSection';
import { AdminReportsSection } from '../components/admin/AdminReportsSection';
import { AdminShippingSection } from '../components/admin/AdminShippingSection';
import { AdminWhatsAppSection } from '../components/admin/AdminWhatsAppSection';
import { useStore } from '../context/StoreContext';
import { useSeoMeta } from '../hooks/useSeoMeta';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { applyDropshippingStorePreset, initializeStoreInFirestore } from '../lib/seedData';
import { clampStr, formatEGP, normalizeEgyptWhatsApp } from '../lib/validation';

type AdminTab =
  | 'overview'
  | 'homepage'
  | 'orders'
  | 'catalog'
  | 'ebooks'
  | 'shipping'
  | 'customers'
  | 'reports'
  | 'whatsapp'
  | 'gateways'
  | 'coupons'
  | 'reviews'
  | 'content'
  | 'messages'
  | 'settings';

export function AdminDashboardPage() {
  const {
    user,
    isAdmin,
    orders,
    products,
    categories,
    paymentGateways,
    whatsappNumbers,
    signInWithGoogle,
    authBusy,
    authError,
    showToast,
    settings,
  } = useStore();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [customerCount, setCustomerCount] = useState<number>(0);
  const [initializing, setInitializing] = useState(false);
  const [confirmPreset, setConfirmPreset] = useState(false);
  const [applyingPreset, setApplyingPreset] = useState(false);

  const [quickStoreName, setQuickStoreName] = useState(settings.storeName);
  const [quickAnnouncement, setQuickAnnouncement] = useState(settings.announcementAr);
  const [quickShowAnnouncement, setQuickShowAnnouncement] = useState(settings.showAnnouncement);
  const [quickWhatsapp, setQuickWhatsapp] = useState(settings.whatsappNumber);
  const [savingQuickStore, setSavingQuickStore] = useState(false);

  useSeoMeta({
    title: `لوحة تحكم المالك – ${settings.storeName || 'MemoStore'}`,
    description: 'لوحة تحكم إدارة متجر MemoStore الخاصة بمالك المتجر.',
    canonicalPath: '/admin',
  });

  useEffect(() => {
    setQuickStoreName(settings.storeName);
    setQuickAnnouncement(settings.announcementAr);
    setQuickShowAnnouncement(settings.showAnnouncement);
    setQuickWhatsapp(settings.whatsappNumber);
  }, [settings]);

  useEffect(() => {
    if (!isAdmin) return;
    getCountFromServer(collection(db, 'users'))
      .then((snap) => setCustomerCount(snap.data().count))
      .catch(() => {});
  }, [isAdmin, orders.length]);

  const stats = useMemo(() => {
    const validSalesOrders = orders.filter(
      (o) =>
        o.status === 'confirmed' ||
        o.status === 'preparing' ||
        o.status === 'payment_verified' ||
        o.status === 'shipped' ||
        o.status === 'delivered'
    );
    const totalSales = validSalesOrders.reduce((s, o) => s + o.totalAmount, 0);
    const pendingOrders = orders.filter(
      (o) =>
        o.status === 'new' ||
        o.status === 'confirming' ||
        o.status === 'awaiting_payment' ||
        o.status === 'payment_submitted'
    ).length;
    const completedOrders = orders.filter((o) => o.status === 'delivered').length;

    const buckets: { label: string; amount: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dayKey = d.toISOString().slice(0, 10);
      const label = new Intl.DateTimeFormat('ar-EG', { weekday: 'short' }).format(d);
      const dayTotal = validSalesOrders
        .filter((o) => {
          const ts = (o.createdAt as { toDate?: () => Date })?.toDate?.();
          return ts ? ts.toISOString().slice(0, 10) === dayKey : false;
        })
        .reduce((s, o) => s + o.totalAmount, 0);
      buckets.push({ label, amount: dayTotal });
    }

    return { totalSales, totalOrders: orders.length, pendingOrders, completedOrders, buckets };
  }, [orders]);

  if (!user || !isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="bg-[#141414] border border-[#D4AF37]/30 rounded-2xl p-8 text-center space-y-4">
          <Lock className="w-10 h-10 text-[#D4AF37] mx-auto" />
          <h1 className="text-2xl font-bold text-white">لوحة مخصصة لمالك المتجر فقط</h1>
          <p className="text-sm text-neutral-400 leading-relaxed">
            الوصول إلى لوحة التحكم محصور حصرياً على حساب مالك متجر MemoStore المعتمد.
          </p>
          {!user ? (
            <div className="space-y-3">
              <button
                type="button"
                disabled={authBusy}
                onClick={signInWithGoogle}
                className="px-6 py-3 bg-[#D4AF37] text-[#0B0B0B] text-sm font-bold rounded-xl disabled:opacity-60 cursor-pointer"
              >
                {authBusy ? 'جاري فتح تسجيل الدخول عبر جوجل...' : 'تسجيل الدخول بحساب جوجل'}
              </button>
              {authError && (
                <p role="alert" className="text-xs text-red-400 bg-red-500/10 border border-red-500/25 rounded-xl p-3 leading-relaxed">
                  {authError}
                </p>
              )}
            </div>
          ) : (
            <p className="text-xs text-red-400">
              الحساب الحالي ({user.email}) ليس حساب مالك المتجر.
            </p>
          )}
        </div>
      </div>
    );
  }

  const handleInitStore = async () => {
    setInitializing(true);
    try {
      await initializeStoreInFirestore();
      showToast('تم تهيئة بيانات المتجر الافتراضية بنجاح', 'success');
    } catch {
      showToast('تعذر التهيئة', 'error');
    } finally {
      setInitializing(false);
    }
  };

  const handleApplyDropshippingPreset = async () => {
    setApplyingPreset(true);
    try {
      await applyDropshippingStorePreset(settings);
      setConfirmPreset(false);
      showToast('تم تفعيل أقسام المتجر الأساسية وإعدادات الدفع عند الاستلام بنجاح (دون حذف بياناتك)', 'success');
    } catch {
      showToast('تعذر إضافة الأقسام الأساسية', 'error');
    } finally {
      setApplyingPreset(false);
    }
  };

  const handleSaveQuickStore = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedWa = normalizeEgyptWhatsApp(quickWhatsapp);
    if (normalizedWa.length < 8) {
      showToast('يرجى إدخال رقم واتساب صحيح (مثال: 01012345678)', 'error');
      return;
    }
    const cleanName = clampStr(quickStoreName || 'MemoStore', 60);
    if (cleanName.length < 2) {
      showToast('يرجى إدخال اسم متجر لا يقل عن حرفين', 'error');
      return;
    }

    setSavingQuickStore(true);
    try {
      await setDoc(doc(db, 'settings', 'store'), {
        storeName: cleanName,
        announcementAr: clampStr(quickAnnouncement, 200),
        showAnnouncement: Boolean(quickShowAnnouncement),
        vodafoneCashNumber: clampStr(settings.vodafoneCashNumber || '01000000000', 25),
        instaPayHandle: clampStr(settings.instaPayHandle || 'memostore@instapay', 80),
        otherWalletsInfo: clampStr(settings.otherWalletsInfo || '', 240),
        whatsappNumber: clampStr(normalizedWa, 25),
        supportEmail: clampStr(settings.supportEmail || 'support@memostore.eg', 160),
        facebookUrl: clampStr(settings.facebookUrl || '', 240),
        instagramUrl: clampStr(settings.instagramUrl || '', 240),
        tiktokUrl: clampStr(settings.tiktokUrl || '', 240),
        gaMeasurementId: clampStr(settings.gaMeasurementId || '', 40),
        metaPixelId: clampStr(settings.metaPixelId || '', 40),
        updatedAt: serverTimestamp(),
      });
      showToast('تم حفظ إعدادات التحكم السريع للمتجر بنجاح', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'settings/store');
    } finally {
      setSavingQuickStore(false);
    }
  };

  const navItems: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'نظرة عامة والتحكم السريع', icon: BarChart3 },
    { id: 'orders', label: `الطلبات (${orders.length})`, icon: ShoppingBag },
    { id: 'catalog', label: `المنتجات والأقسام (${products.length})`, icon: Package },
    { id: 'ebooks', label: 'الكتب الإلكترونية', icon: BookOpen },
    { id: 'shipping', label: 'إعدادات الشحن والمحافظات', icon: Truck },
    { id: 'customers', label: `العملاء (${customerCount})`, icon: Users },
    { id: 'reports', label: 'تقارير المبيعات والأرباح', icon: TrendingUp },
    { id: 'homepage', label: 'بانر وإعدادات الرئيسية', icon: ImageIcon },
    { id: 'whatsapp', label: `أرقام الواتساب (${whatsappNumbers.length + 1})`, icon: MessageCircle },
    { id: 'gateways', label: `بوابات الدفع (${paymentGateways.length})`, icon: Wallet },
    { id: 'coupons', label: 'الكوبونات', icon: Tag },
    { id: 'reviews', label: 'التقييمات', icon: Star },
    { id: 'content', label: 'الأسئلة الشائعة (FAQ)', icon: Megaphone },
    { id: 'messages', label: 'رسائل العملاء', icon: MessageSquare },
    { id: 'settings', label: 'إعدادات المتجر الكاملة', icon: Settings },
  ];

  const maxChartVal = Math.max(100, ...stats.buckets.map((b) => b.amount));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Admin Sidebar */}
        <aside className="lg:col-span-3 bg-[#141414] border border-white/10 rounded-2xl p-4 space-y-2 lg:sticky lg:top-24">
          <div className="px-3 py-2 border-b border-white/10 mb-2">
            <span className="text-xs text-[#D4AF37] font-semibold block">لوحة تحكم مالك المتجر</span>
            <span className="text-sm font-bold text-white truncate block">{user.displayName}</span>
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  tab === item.id
                    ? 'bg-[#D4AF37] text-[#0B0B0B]'
                    : 'text-neutral-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Admin Viewport */}
        <div className="lg:col-span-9 space-y-6">
          {categories.length === 0 && products.length === 0 && (
            <div className="bg-[#141414] border border-[#D4AF37]/40 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-bold text-[#D4AF37]">تهيئة المتجر الأولية</h2>
                <p className="text-xs text-neutral-300 mt-0.5">
                  أضف أقسام الدروب شيبينج والمنتجات المبدئية وبوابات الدفع الافتراضية إلى قاعدة البيانات.
                </p>
              </div>
              <button
                type="button"
                disabled={initializing}
                onClick={handleInitStore}
                className="px-4 py-2 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl whitespace-nowrap cursor-pointer"
              >
                {initializing ? 'جاري التهيئة...' : 'تهيئة البيانات الأساسية'}
              </button>
            </div>
          )}

          {tab === 'overview' && (
            <div className="space-y-6">
              {/* Non-destructive Catalog & Preset Initialization */}
              <div className="bg-gradient-to-l from-[#D4AF37]/15 via-[#141414] to-[#141414] border border-[#D4AF37]/35 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-[#D4AF37]">
                    <Sparkles className="w-4 h-4" />
                    <h2 className="text-sm font-bold">تفعيل أقسام المتجر الـ 5 الأساسية وإعدادات الشحن</h2>
                  </div>
                  <p className="text-xs text-neutral-300 leading-relaxed">
                    يُضيف أقسام الإلكترونيات وإكسسوارات الموبايل والسماعات والساعات والأجهزة المنزلية والملابس مع بوابة الدفع عند الاستلام دون حذف أي طلبات أو منتجات أو كتب إلكترونية حالية.
                  </p>
                </div>

                {!confirmPreset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmPreset(true)}
                    className="px-4 py-2.5 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl hover:bg-[#E5C158] transition-colors whitespace-nowrap cursor-pointer shrink-0"
                  >
                    تفعيل الأقسام الأساسية
                  </button>
                ) : (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={applyingPreset}
                      onClick={handleApplyDropshippingPreset}
                      className="px-4 py-2 bg-emerald-600 text-white text-xs font-bold rounded-xl hover:bg-emerald-500 whitespace-nowrap cursor-pointer"
                    >
                      {applyingPreset ? 'جاري الإضافة...' : 'تأكيد الإضافة (آمن)'}
                    </button>
                    <button
                      type="button"
                      disabled={applyingPreset}
                      onClick={() => setConfirmPreset(false)}
                      className="px-3 py-2 border border-white/15 text-xs text-neutral-300 rounded-xl hover:text-white cursor-pointer"
                    >
                      إلغاء
                    </button>
                  </div>
                )}
              </div>
              {/* Quick Owner Store Control & Shortcuts */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <form
                  onSubmit={handleSaveQuickStore}
                  className="lg:col-span-7 bg-[#141414] border border-[#D4AF37]/30 rounded-2xl p-5 space-y-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[#D4AF37]">
                      <Settings className="w-4 h-4" />
                      <h2 className="text-sm font-bold">التحكم السريع بالمتجر والواتساب</h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab('whatsapp')}
                      className="text-xs text-[#D4AF37] hover:underline cursor-pointer"
                    >
                      إدارة كل الأرقام ({whatsappNumbers.length + 1})
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="space-y-1">
                      <label className="text-neutral-400 block">اسم المتجر</label>
                      <input
                        type="text"
                        required
                        value={quickStoreName}
                        onChange={(e) => setQuickStoreName(e.target.value)}
                        className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-neutral-400 block">رقم الواتساب الرئيسي</label>
                      <input
                        type="text"
                        required
                        dir="ltr"
                        value={quickWhatsapp}
                        onChange={(e) => setQuickWhatsapp(e.target.value)}
                        placeholder="01012345678"
                        className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-sm text-white font-mono-num text-right focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <label className="text-neutral-400">شريط التنبيه أعلى المتجر</label>
                      <label className="inline-flex items-center gap-1.5 text-neutral-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={quickShowAnnouncement}
                          onChange={(e) => setQuickShowAnnouncement(e.target.checked)}
                        />
                        <span>إظهار الشريط</span>
                      </label>
                    </div>
                    <input
                      type="text"
                      value={quickAnnouncement}
                      onChange={(e) => setQuickAnnouncement(e.target.value)}
                      placeholder="الدفع عند الاستلام متاح لجميع المحافظات · إلكترونيات وإكسسوارات أصلية..."
                      className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingQuickStore}
                      className="px-5 py-2.5 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl hover:bg-[#E5C158] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {savingQuickStore ? 'جاري الحفظ...' : 'حفظ التعديلات في المتجر'}
                    </button>
                  </div>
                </form>

                <div className="lg:col-span-5 bg-[#141414] border border-white/10 rounded-2xl p-5 flex flex-col justify-between gap-3">
                  <span className="text-sm font-bold text-white">إدارة سريعة لكل أقسام المتجر</span>
                  <div className="grid grid-cols-1 gap-2">
                    <button
                      type="button"
                      onClick={() => setTab('shipping')}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl hover:bg-[#E5C158] transition-colors cursor-pointer"
                    >
                      <Truck className="w-4 h-4" />
                      <span>إعدادات وأسعار الشحن للمحافظات</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('catalog')}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#0B0B0B] border border-[#D4AF37]/40 text-[#D4AF37] text-xs font-bold rounded-xl hover:bg-[#D4AF37] hover:text-[#0B0B0B] transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>تعديل المنتجات والأسعار والمخزون</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('reports')}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#0B0B0B] border border-white/15 text-white text-xs font-bold rounded-xl hover:border-[#D4AF37] hover:text-[#D4AF37] transition-colors cursor-pointer"
                    >
                      <TrendingUp className="w-4 h-4" />
                      <span>تقارير المبيعات والأرباح</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('customers')}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#0B0B0B] border border-white/15 text-white text-xs font-bold rounded-xl hover:border-[#D4AF37] hover:text-[#D4AF37] transition-colors cursor-pointer"
                    >
                      <Users className="w-4 h-4" />
                      <span>سجل العملاء والطلبات ({customerCount})</span>
                    </button>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setTab('orders')}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#0B0B0B] border border-white/15 text-neutral-200 text-xs font-semibold rounded-xl hover:border-[#D4AF37] hover:text-[#D4AF37] transition-colors cursor-pointer"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>إدارة الطلبات</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab('homepage')}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#0B0B0B] border border-white/15 text-neutral-200 text-xs font-semibold rounded-xl hover:border-[#D4AF37] hover:text-[#D4AF37] transition-colors cursor-pointer"
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>البانر والرئيسية</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* KPI Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
                {[
                  { label: 'إجمالي المبيعات المؤكدة', value: formatEGP(stats.totalSales), accent: true },
                  { label: 'إجمالي الطلبات', value: String(stats.totalOrders) },
                  { label: 'طلبات بانتظار المراجعة', value: String(stats.pendingOrders) },
                  { label: 'طلبات مكتملة', value: String(stats.completedOrders) },
                  { label: 'إجمالي العملاء', value: String(customerCount) },
                ].map((kpi) => (
                  <div key={kpi.label} className="bg-[#141414] border border-white/10 rounded-2xl p-5 space-y-2">
                    <span className="text-xs text-neutral-400 block">{kpi.label}</span>
                    <span
                      className={`text-xl font-bold tabular-nums block ${
                        kpi.accent ? 'text-[#D4AF37]' : 'text-white'
                      }`}
                    >
                      {kpi.value}
                    </span>
                  </div>
                ))}
              </div>

              {/* Revenue Chart (7-Day Bar Chart) */}
              <div className="bg-[#141414] border border-white/10 rounded-2xl p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <LayoutGrid className="w-4 h-4 text-[#D4AF37]" />
                    <h2 className="text-base font-bold text-white">إحصائيات الإيرادات (آخر 7 أيام)</h2>
                  </div>
                  <span className="text-xs text-neutral-400">بالجنيه المصري (EGP)</span>
                </div>

                <div className="h-52 flex items-end justify-between gap-3 pt-6 border-b border-white/10 pb-2">
                  {stats.buckets.map((b, idx) => {
                    const heightPct = Math.max(6, Math.round((b.amount / maxChartVal) * 100));
                    return (
                      <div key={idx} className="flex-1 flex flex-col items-center justify-end h-full gap-2">
                        <span className="text-[11px] font-mono-num text-neutral-300 tabular-nums">
                          {b.amount > 0 ? Math.round(b.amount) : '0'}
                        </span>
                        <div className="w-full max-w-[44px] flex-1 flex items-end">
                          <div
                            style={{ height: `${heightPct}%` }}
                            className="w-full rounded-t-lg bg-gradient-to-t from-[#9A7B22] to-[#D4AF37] transition-all duration-300"
                          />
                        </div>
                        <span className="text-xs text-neutral-400">{b.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'homepage' && <AdminHomepageSection />}
          {tab === 'orders' && <AdminOrdersSection />}
          {tab === 'catalog' && <AdminCatalogSection />}
          {tab === 'ebooks' && <AdminEbooksSection />}
          {tab === 'shipping' && <AdminShippingSection />}
          {tab === 'customers' && <AdminCustomersSection />}
          {tab === 'reports' && <AdminReportsSection />}
          {tab === 'whatsapp' && <AdminWhatsAppSection />}
          {tab === 'gateways' && <AdminGatewaysSection />}
          {tab === 'coupons' && <AdminMarketingSection section="coupons" />}
          {tab === 'reviews' && <AdminMarketingSection section="reviews" />}
          {tab === 'content' && <AdminMarketingSection section="content" />}
          {tab === 'messages' && <AdminMarketingSection section="messages" />}
          {tab === 'settings' && <AdminMarketingSection section="settings" />}
        </div>
      </div>
    </div>
  );
}

