import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  Edit3,
  Eye,
  LayoutDashboard,
  LayoutTemplate,
  Package,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Trash2,
  TrendingUp,
  Truck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { AdminAnalyticsCharts } from '../../components/platform/AdminCharts';
import { AdminMemoAiSection } from '../../components/platform/AdminMemoAiSection';
import { AdminReferralSupportPanel } from '../../components/platform/AffiliateSections';
import { AdminStorefrontSection } from '../../components/platform/AdminStorefrontSection';
import { AdminSuppliersSection } from '../../components/platform/AdminSuppliersSection';
import { BrandLogoMark } from '../../components/platform/BrandLogo';
import { DashboardLayout, KpiBlock, type DashboardNavItem } from '../../components/platform/DashboardLayout';
import { PaginationBar, usePagination } from '../../components/platform/UiPrimitives';
import {
  ApprovalStatusLabel,
  CommissionStatusLabel,
  MediaImage,
  OrderStatusLabel,
  PaymentRecordStatusLabel,
  PaymentStatusLabel,
  ProductStatusLabel,
  WithdrawalStatusLabel,
} from '../../components/platform/StatusLabel';
import {
  ALL_ORDER_STATUSES,
  APPROVAL_STATUS_LABELS,
  COMMISSION_STATUS_LABELS,
  downloadCsvReport,
  formatDateAr,
  formatDateTimeAr,
  formatEGP,
  getExtraProductCategories,
  getProductCategoryOptions,
  getSectionBySlugOrCategory,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_RECORD_STATUS_LABELS,
  PAYOUT_METHOD_LABELS,
  PLATFORM_SECTIONS,
  PRODUCT_CATEGORIES,
  PRODUCT_STATUS_LABELS,
  productMatchesSection,
  SHIPPING_MODE_LABELS,
  WITHDRAWAL_STATUS_LABELS,
} from '../../platform/constants';
import { calculatePricingBreakdown, deriveAdminOverview, deriveAffiliateLedger } from '../../platform/ledger';
import {
  adminCreateSettlement,
  adminDeleteProduct,
  adminProcessWithdrawal,
  adminRecordPayment,
  adminSavePlatformConfig,
  adminSeedInitialPlatformData,
  adminUpdateAffiliateStatus,
  adminUpdateCommissionStatus,
  adminUpdateMerchantStatus,
  saveProductByMerchantOrAdmin,
  updateOrderStatusAndShipment,
} from '../../platform/operations';
import { usePlatform } from '../../platform/PlatformContext';
import type {
  Affiliate,
  ApprovalStatus,
  Commission,
  CommissionStatus,
  Merchant,
  MvOrder,
  MvProduct,
  OrderStatus,
  PaymentRecordStatus,
  ProductStatus,
  ShippingMode,
  Withdrawal,
  WithdrawalStatus,
} from '../../platform/types';

type AdminTab = 'overview' | 'affiliates' | 'merchants' | 'suppliers' | 'products' | 'orders' | 'finance' | 'storefront' | 'memo-ai' | 'settings';
type FinanceSection = 'commissions' | 'withdrawals' | 'settlements';

const inputCls = 'w-full px-3.5 py-2.5 text-sm ds-input';

export function AdminDashboardPage() {
  const {
    user,
    authReady,
    isAdmin,
    merchants,
    affiliates,
    products,
    orders,
    commissions,
    payments,
    withdrawals,
    settlements,
    auditLogs,
    platformConfig,
    signInWithGoogle,
    authBusy,
    navigate,
    showToast,
  } = usePlatform();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [financeSection, setFinanceSection] = useState<FinanceSection>('withdrawals');
  const [seeding, setSeeding] = useState(false);

  // Filters
  const [affFilter, setAffFilter] = useState<'all' | ApprovalStatus>('all');
  const [affSearch, setAffSearch] = useState('');
  const [merFilter, setMerFilter] = useState<'all' | ApprovalStatus>('all');
  const [merSearch, setMerSearch] = useState('');
  const [prodFilter, setProdFilter] = useState<'all' | ProductStatus>('all');
  const [prodCategoryFilter, setProdCategoryFilter] = useState('all');
  const [prodSearch, setProdSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatus>('all');
  const [orderMerchantFilter, setOrderMerchantFilter] = useState('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [commFilter, setCommFilter] = useState<'all' | CommissionStatus>('all');
  const [withFilter, setWithFilter] = useState<'all' | WithdrawalStatus>('all');

  // Modals
  const [selectedAffiliate, setSelectedAffiliate] = useState<Affiliate | null>(null);
  const [affActionModal, setAffActionModal] = useState<{ affiliate: Affiliate; status: ApprovalStatus } | null>(null);
  const [affReason, setAffReason] = useState('');

  const [selectedMerchant, setSelectedMerchant] = useState<Merchant | null>(null);
  const [merActionModal, setMerActionModal] = useState<{ merchant: Merchant; status: ApprovalStatus } | null>(null);
  const [merFeePercent, setMerFeePercent] = useState('5');
  const [merReason, setMerReason] = useState('');

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<MvProduct | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<MvProduct | null>(null);

  const [orderModal, setOrderModal] = useState<MvOrder | null>(null);
  const [paymentModalOrder, setPaymentModalOrder] = useState<MvOrder | null>(null);

  const [commissionModal, setCommissionModal] = useState<Commission | null>(null);
  const [withdrawalModal, setWithdrawalModal] = useState<Withdrawal | null>(null);
  const [settlementModalOpen, setSettlementModalOpen] = useState(false);

  const [busy, setBusy] = useState(false);

  const overview = useMemo(
    () =>
      deriveAdminOverview({
        merchants,
        affiliates,
        products,
        orders,
        commissions,
        withdrawals,
      }),
    [merchants, affiliates, products, orders, commissions, withdrawals]
  );

  // Filtered lists
  const filteredAffiliates = useMemo(() => {
    const q = affSearch.trim().toLowerCase();
    return affiliates.filter((a) => {
      if (affFilter !== 'all' && a.status !== affFilter) return false;
      if (!q) return true;
      return (
        a.fullName.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q) ||
        a.phone.toLowerCase().includes(q)
      );
    });
  }, [affiliates, affFilter, affSearch]);

  const filteredMerchants = useMemo(() => {
    const q = merSearch.trim().toLowerCase();
    return merchants.filter((m) => {
      if (merFilter !== 'all' && m.status !== merFilter) return false;
      if (!q) return true;
      return (
        m.businessName.toLowerCase().includes(q) ||
        m.ownerName.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.phone.toLowerCase().includes(q)
      );
    });
  }, [merchants, merFilter, merSearch]);

  const extraProductCategories = useMemo(
    () => getExtraProductCategories(products.map((p) => p.category)),
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = prodSearch.trim().toLowerCase();
    const list = products.filter((p) => {
      if (prodFilter !== 'all' && p.status !== prodFilter) return false;
      if (!productMatchesSection(p.category, prodCategoryFilter)) return false;
      if (!q) return true;
      const sec = getSectionBySlugOrCategory(p.category);
      return (
        p.nameAr.toLowerCase().includes(q) ||
        p.merchantName.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (sec ? sec.labelAr.toLowerCase().includes(q) : false)
      );
    });
    return [...list].sort((a, b) => {
      if (a.status === 'pending_review' && b.status !== 'pending_review') return -1;
      if (b.status === 'pending_review' && a.status !== 'pending_review') return 1;
      return (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);
    });
  }, [products, prodFilter, prodCategoryFilter, prodSearch]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) return false;
      if (orderMerchantFilter !== 'all' && o.merchantId !== orderMerchantFilter) return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        o.affiliateName.toLowerCase().includes(q) ||
        o.productName.toLowerCase().includes(q)
      );
    });
  }, [orders, orderStatusFilter, orderMerchantFilter, orderSearch]);

  const filteredCommissions = useMemo(
    () => commissions.filter((c) => commFilter === 'all' || c.status === commFilter),
    [commissions, commFilter]
  );

  const filteredWithdrawals = useMemo(
    () => withdrawals.filter((w) => withFilter === 'all' || w.status === withFilter),
    [withdrawals, withFilter]
  );

  // Pagination (10 rows per page)
  const affPager = usePagination(filteredAffiliates, 10);
  const merPager = usePagination(filteredMerchants, 10);
  const prodPager = usePagination(filteredProducts, 10);
  const orderPager = usePagination(filteredOrders, 10);
  const withPager = usePagination(filteredWithdrawals, 10);
  const commPager = usePagination(filteredCommissions, 10);

  // Unified header search synced with the active tab
  const headerSearchValue =
    activeTab === 'affiliates'
      ? affSearch
      : activeTab === 'merchants'
      ? merSearch
      : activeTab === 'products'
      ? prodSearch
      : orderSearch;

  const handleHeaderSearch = (val: string) => {
    if (activeTab === 'affiliates') setAffSearch(val);
    else if (activeTab === 'merchants') setMerSearch(val);
    else if (activeTab === 'products') setProdSearch(val);
    else {
      setOrderSearch(val);
      if (activeTab === 'overview' && val.trim().length > 0) setActiveTab('orders');
    }
  };

  const paymentsByOrderId = useMemo(() => {
    const map = new Map<string, (typeof payments)[number]>();
    for (const p of payments) map.set(p.orderId, p);
    return map;
  }, [payments]);

  // Auth Guard
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F7F8FF] flex items-center justify-center text-[#55607A] text-sm" dir="rtl">
        جارٍ التحقق من صلاحيات الإدارة...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#F7F8FF] flex items-center justify-center px-4" dir="rtl">
        <div className="max-w-md w-full ds-card p-8 text-center space-y-5">
          <BrandLogoMark size={48} className="mx-auto" idPrefix="adm-auth" />
          <h1 className="text-2xl font-extrabold text-[#20254A]">لوحة إدارة المنصة</h1>
          <p className="text-sm text-[#55607A]">سجّل دخولك بحساب الإدارة المعتمد للوصول إلى جميع الأدوات والتقارير.</p>
          <button
            type="button"
            disabled={authBusy}
            onClick={() => signInWithGoogle()}
            className="w-full py-3 text-sm ds-btn-primary cursor-pointer disabled:opacity-60"
          >
            {authBusy ? 'جارٍ الدخول...' : 'الدخول عبر حساب Google'}
          </button>
          <button type="button" onClick={() => navigate('/')} className="text-xs font-medium text-[#55607A] hover:text-[#3346D3] cursor-pointer">
            العودة إلى الرئيسية
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#F7F8FF] flex items-center justify-center px-4" dir="rtl">
        <div className="max-w-md w-full ds-card border-[#E5484D]/35 p-8 text-center space-y-4">
          <h1 className="text-xl font-bold text-[#26324B]">غير مصرح لك بالوصول</h1>
          <p className="text-sm text-[#55607A]">هذه اللوحة مخصصة لمدير المنصة فقط.</p>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="px-6 py-2.5 text-sm ds-btn-primary cursor-pointer"
          >
            العودة إلى الرئيسية
          </button>
        </div>
      </div>
    );
  }

  const navItems: DashboardNavItem[] = [
    { key: 'overview', label: 'نظرة عامة', icon: LayoutDashboard },
    { key: 'affiliates', label: 'المسوقون', icon: Users, badgeCount: overview.pendingAffiliates },
    { key: 'merchants', label: 'التجار والمصانع', icon: Store, badgeCount: overview.pendingMerchants },
    { key: 'suppliers', label: 'إدارة الموردين', icon: Truck },
    { key: 'products', label: 'المنتجات والمراجعة', icon: Package, badgeCount: overview.pendingProducts },
    { key: 'orders', label: 'الطلبات والشحن', icon: ClipboardList, badgeCount: overview.newOrders },
    { key: 'finance', label: 'المالية والسحوبات', icon: Wallet, badgeCount: overview.pendingWithdrawals },
    { key: 'storefront', label: 'إدارة واجهة المنصة', icon: LayoutTemplate },
    { key: 'memo-ai', label: 'إدارة Memo AI', icon: Sparkles },
    { key: 'settings', label: 'الإعدادات والسجل', icon: Settings },
  ];

  const handleSeedDemo = async () => {
    setSeeding(true);
    try {
      await adminSeedInitialPlatformData(user.uid, user.email || '');
      showToast('تمت تهيئة إعدادات المنصة وإضافة تاجر ومنتجات نموذجية بنجاح', 'success');
    } catch {
      showToast('تعذر تنفيذ التهيئة. تحقق من صلاحيات قاعدة البيانات.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleConfirmAffiliateAction = async () => {
    if (!affActionModal) return;
    setBusy(true);
    try {
      await adminUpdateAffiliateStatus({
        affiliate: affActionModal.affiliate,
        status: affActionModal.status,
        rejectionReason: affActionModal.status === 'rejected' ? affReason : undefined,
        adminUid: user.uid,
        adminEmail: user.email || '',
      });
      showToast(`تم تحديث حالة المسوق إلى: ${APPROVAL_STATUS_LABELS[affActionModal.status]}`, 'success');
      setAffActionModal(null);
      setAffReason('');
    } catch {
      showToast('تعذر تحديث حالة المسوق.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmMerchantAction = async () => {
    if (!merActionModal) return;
    setBusy(true);
    try {
      const feeNum = Number(merFeePercent);
      await adminUpdateMerchantStatus({
        merchant: merActionModal.merchant,
        status: merActionModal.status,
        platformFeePercent:
          merActionModal.status === 'approved' && Number.isFinite(feeNum) ? feeNum : undefined,
        rejectionReason: merActionModal.status === 'rejected' ? merReason : undefined,
        adminUid: user.uid,
        adminEmail: user.email || '',
      });
      showToast(`تم تحديث حالة التاجر إلى: ${APPROVAL_STATUS_LABELS[merActionModal.status]}`, 'success');
      setMerActionModal(null);
      setMerReason('');
    } catch {
      showToast('تعذر تحديث حالة التاجر.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const exportOrdersCsv = () => {
    downloadCsvReport(
      'memostore-orders.csv',
      ['رقم الطلب', 'التاريخ', 'المنتج', 'التاجر', 'المسوق', 'العميل', 'الهاتف', 'المحافظة', 'الكمية', 'الإجمالي', 'عمولة المسوق', 'حصة المنصة', 'صافي التاجر', 'حالة الطلب', 'الدفع'],
      filteredOrders.map((o) => [
        o.orderNumber,
        formatDateAr(o.createdAt),
        o.productName,
        o.merchantName,
        o.affiliateName,
        o.customerName,
        o.customerPhone,
        o.governorate,
        o.quantity,
        o.totalAmount,
        o.totalAffiliateCommission,
        o.totalPlatformFee,
        o.totalMerchantNet,
        ORDER_STATUS_LABELS[o.status] || o.status,
        o.paymentStatus,
      ])
    );
    showToast('تم تصدير تقرير الطلبات بنجاح', 'success');
  };

  const exportCommissionsCsv = () => {
    downloadCsvReport(
      'memostore-commissions.csv',
      ['رقم الطلب', 'التاريخ', 'معرف المسوق', 'عمولة المسوق', 'حصة المنصة', 'صافي التاجر', 'الحالة', 'السبب'],
      commissions.map((c) => [
        c.orderNumber,
        formatDateAr(c.createdAt),
        c.affiliateUid,
        c.amount,
        c.platformFee,
        c.merchantNet,
        COMMISSION_STATUS_LABELS[c.status] || c.status,
        c.reason,
      ])
    );
    showToast('تم تصدير تقرير العمولات بنجاح', 'success');
  };

  const exportSettlementsCsv = () => {
    downloadCsvReport(
      'memostore-settlements.csv',
      ['النوع', 'الاسم', 'إجمالي المبيعات', 'العمولات', 'رسوم المنصة', 'خصومات الشحن', 'صافي التسوية', 'المرجع', 'الحالة', 'التاريخ'],
      settlements.map((s) => [
        s.partyType === 'merchant' ? 'تاجر' : 'مسوق',
        s.partyName,
        s.grossSales,
        s.affiliateCommissions,
        s.platformFees,
        s.shippingDeductions,
        s.netAmount,
        s.reference,
        s.status === 'paid' ? 'مدفوعة' : 'معلقة',
        formatDateAr(s.createdAt),
      ])
    );
    showToast('تم تصدير تقرير التسويات بنجاح', 'success');
  };

  return (
    <DashboardLayout
      roleTitle="إدارة المنصة"
      accountSubtitle={user.displayName || user.email || 'Admin'}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={(k) => setActiveTab(k as AdminTab)}
      searchValue={headerSearchValue}
      onSearchChange={handleHeaderSearch}
      searchPlaceholder={
        activeTab === 'affiliates'
          ? 'ابحث عن مسوق...'
          : activeTab === 'merchants'
          ? 'ابحث عن تاجر...'
          : activeTab === 'products'
          ? 'ابحث عن منتج...'
          : 'ابحث برقم الطلب أو العميل...'
      }
      headerActions={
        activeTab === 'products' ? (
          <button
            type="button"
            onClick={() => {
              setEditingProduct(null);
              setProductModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs ds-btn-primary cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">إضافة منتج</span>
          </button>
        ) : undefined
      }
    >
      {/* 1. OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold text-[#26324B]">الملخص التنفيذي للمنصة</h2>
              <p className="text-sm text-[#55607A] mt-1">متابعة لحظية للتجار والمسوقين والمنتجات والطلبات والتدفقات المالية.</p>
            </div>
            {products.length === 0 && (
              <button
                type="button"
                disabled={seeding}
                onClick={handleSeedDemo}
                className="px-4 py-2.5 text-xs ds-btn-primary disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {seeding ? 'جارٍ التهيئة...' : 'تهيئة إعدادات ومنتجات نموذجية'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
            <KpiBlock label="إجمالي المبيعات (ج.م)" value={formatEGP(overview.totalSales)} tone="primary" icon={TrendingUp} />
            <KpiBlock label="إيرادات المنصة المحققة" value={formatEGP(overview.platformRevenue)} tone="violet" icon={Wallet} />
            <KpiBlock label="إجمالي عمولات المسوقين" value={formatEGP(overview.totalAffiliateCommissions)} tone="success" icon={CheckCircle2} />
            <KpiBlock label="طلبات السحب المفتوحة" value={overview.pendingWithdrawals} sub={formatEGP(overview.pendingWithdrawalsAmount)} tone="warning" icon={Clock} />
            <KpiBlock label="إجمالي الطلبات" value={overview.totalOrders} sub={`جديد: ${overview.newOrders}`} tone="info" icon={ShoppingBag} />
            <KpiBlock label="الطلبات المكتملة" value={overview.completedOrders} tone="success" icon={CheckCircle2} />
            <KpiBlock label="الملغاة / المرتجعة" value={overview.cancelledOrders} tone="danger" icon={X} />
            <KpiBlock label="إجمالي التجار" value={overview.totalMerchants} sub={`بانتظار الاعتماد: ${overview.pendingMerchants}`} tone="primary" icon={Store} />
            <KpiBlock label="إجمالي المسوقين" value={overview.totalAffiliates} sub={`بانتظار الاعتماد: ${overview.pendingAffiliates}`} tone="violet" icon={Users} />
            <KpiBlock label="إجمالي المنتجات" value={overview.totalProducts} sub={`بانتظار المراجعة: ${overview.pendingProducts}`} tone="cyan" icon={Package} />
          </div>

          <AdminAnalyticsCharts orders={orders} />

          {/* Pending Queues */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="ds-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#26324B]">طلبات انضمام مسوقين</h3>
                <button type="button" onClick={() => setActiveTab('affiliates')} className="text-xs font-semibold text-[#3346D3] hover:underline cursor-pointer">
                  إدارة ({overview.pendingAffiliates})
                </button>
              </div>
              {affiliates.filter((a) => a.status === 'pending').length === 0 ? (
                <p className="text-xs text-[#7B849A] py-4">لا توجد طلبات مسوقين معلقة حالياً.</p>
              ) : (
                <div className="divide-y divide-[#F1F3FA]">
                  {affiliates
                    .filter((a) => a.status === 'pending')
                    .slice(0, 4)
                    .map((a) => (
                      <div key={a.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <p className="text-[#26324B] font-medium truncate">{a.fullName}</p>
                          <p className="text-[#7B849A] truncate">{a.governorate}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveTab('affiliates')}
                          className="text-[#0E8FA3] font-semibold shrink-0 cursor-pointer"
                        >
                          مراجعة
                        </button>
                      </div>
                    ))}
                </div>
              )}
            </div>

            <div className="ds-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#26324B]">طلبات انضمام تجار</h3>
                <button type="button" onClick={() => setActiveTab('merchants')} className="text-xs font-semibold text-[#3346D3] hover:underline cursor-pointer">
                  إدارة ({overview.pendingMerchants})
                </button>
              </div>
              {merchants.filter((m) => m.status === 'pending').length === 0 ? (
                <p className="text-xs text-[#7B849A] py-4">لا توجد طلبات تجار معلقة حالياً.</p>
              ) : (
                <div className="divide-y divide-[#F1F3FA]">
                  {merchants
                    .filter((m) => m.status === 'pending')
                    .slice(0, 4)
                    .map((m) => (
                      <div key={m.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <p className="text-[#26324B] font-medium truncate">{m.businessName}</p>
                          <p className="text-[#7B849A] truncate">{m.activityType}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveTab('merchants')}
                          className="text-[#0E8FA3] font-semibold shrink-0 cursor-pointer"
                        >
                          مراجعة
                        </button>
                      </div>
                    ))}
                </div>
              )}
            </div>

            <div className="ds-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#26324B]">منتجات بانتظار المراجعة</h3>
                <button type="button" onClick={() => setActiveTab('products')} className="text-xs font-semibold text-[#3346D3] hover:underline cursor-pointer">
                  إدارة ({overview.pendingProducts})
                </button>
              </div>
              {products.filter((p) => p.status === 'pending_review').length === 0 ? (
                <p className="text-xs text-[#7B849A] py-4">جميع المنتجات تمت مراجعتها.</p>
              ) : (
                <div className="divide-y divide-[#F1F3FA]">
                  {products
                    .filter((p) => p.status === 'pending_review')
                    .slice(0, 4)
                    .map((p) => (
                      <div key={p.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <p className="text-[#26324B] font-medium truncate">{p.nameAr}</p>
                          <p className="text-[#7B849A] truncate">{p.merchantName}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProduct(p);
                            setProductModalOpen(true);
                          }}
                          className="text-[#0E8FA3] font-semibold shrink-0 cursor-pointer"
                        >
                          اعتماد
                        </button>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. AFFILIATES */}
      {activeTab === 'affiliates' && (
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row gap-3 justify-between">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {(['all', 'pending', 'approved', 'rejected', 'suspended'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setAffFilter(s)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                    affFilter === s
                      ? 'bg-[#3346D3] text-white shadow-sm'
                      : 'bg-white border border-[#E7EAF3] text-[#55607A] hover:text-[#3346D3]'
                  }`}
                >
                  {s === 'all' ? `الكل (${affiliates.length})` : APPROVAL_STATUS_LABELS[s]}
                </button>
              ))}
            </div>
            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-[#3346D3] absolute right-3 top-1/2 -translate-y-1/2" />
              <input value={affSearch} onChange={(e) => setAffSearch(e.target.value)} placeholder="بحث بالاسم أو الهاتف..." className={`${inputCls} pr-9`} />
            </div>
          </div>

          <div className="ds-card overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="ds-table-head text-xs">
                <tr>
                  <th className="py-3.5 px-4 font-semibold">المسوق</th>
                  <th className="py-3.5 px-4 font-semibold">المحافظة / الهاتف</th>
                  <th className="py-3.5 px-4 font-semibold">قنوات التسويق</th>
                  <th className="py-3.5 px-4 font-semibold">الطلبات</th>
                  <th className="py-3.5 px-4 font-semibold">الحالة</th>
                  <th className="py-3.5 px-4 font-semibold">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F3FA]">
                {filteredAffiliates.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-[#7B849A] text-xs">
                      لا يوجد مسوقون مطابقون.
                    </td>
                  </tr>
                ) : (
                  affPager.pagedItems.map((aff) => {
                    const affOrdersCount = orders.filter((o) => o.affiliateUid === aff.userUid).length;
                    return (
                      <tr key={aff.id} className="hover:bg-[#FAFBFD]">
                        <td className="py-3.5 px-4">
                          <p className="font-medium text-[#26324B]">{aff.fullName}</p>
                          <p className="text-xs text-[#7B849A]" dir="ltr">{aff.email}</p>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#55607A]">
                          <p>{aff.governorate}</p>
                          <p className="font-mono-num tabular-nums text-[#7B849A]" dir="ltr">{aff.phone}</p>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#55607A] max-w-[200px] truncate">{aff.marketingChannels}</td>
                        <td className="py-3.5 px-4 font-mono-num tabular-nums text-[#26324B] font-medium">{affOrdersCount}</td>
                        <td className="py-3.5 px-4">
                          <ApprovalStatusLabel status={aff.status} />
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() => setSelectedAffiliate(aff)}
                              className="p-1.5 text-[#55607A] hover:text-[#3346D3] cursor-pointer"
                              title="عرض الملف والمستحقات"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            {aff.status !== 'approved' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setAffReason('');
                                  setAffActionModal({ affiliate: aff, status: 'approved' });
                                }}
                                className="text-xs font-semibold text-[#16A36A] hover:underline cursor-pointer"
                              >
                                اعتماد
                              </button>
                            )}
                            {aff.status === 'pending' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setAffReason('');
                                  setAffActionModal({ affiliate: aff, status: 'rejected' });
                                }}
                                className="text-xs font-semibold text-[#E5484D] hover:underline cursor-pointer"
                              >
                                رفض
                              </button>
                            )}
                            {aff.status === 'approved' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setAffReason('');
                                  setAffActionModal({ affiliate: aff, status: 'suspended' });
                                }}
                                className="text-xs font-semibold text-[#B45309] hover:underline cursor-pointer"
                              >
                                إيقاف
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
            <PaginationBar
              page={affPager.page}
              totalPages={affPager.totalPages}
              totalItems={affPager.totalItems}
              pageSize={affPager.pageSize}
              onPageChange={affPager.setPage}
            />
          </div>
        </div>
      )}

      {/* 3. MERCHANTS */}
      {activeTab === 'merchants' && (
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row gap-3 justify-between">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {(['all', 'pending', 'approved', 'rejected', 'suspended'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setMerFilter(s)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                    merFilter === s
                      ? 'bg-[#3346D3] text-white shadow-sm'
                      : 'bg-white border border-[#E7EAF3] text-[#55607A] hover:text-[#3346D3]'
                  }`}
                >
                  {s === 'all' ? `الكل (${merchants.length})` : APPROVAL_STATUS_LABELS[s]}
                </button>
              ))}
            </div>
            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-[#3346D3] absolute right-3 top-1/2 -translate-y-1/2" />
              <input value={merSearch} onChange={(e) => setMerSearch(e.target.value)} placeholder="بحث باسم المتجر أو المالك..." className={`${inputCls} pr-9`} />
            </div>
          </div>

          <div className="ds-card overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="ds-table-head text-xs">
                <tr>
                  <th className="py-3.5 px-4 font-semibold">النشاط التجاري</th>
                  <th className="py-3.5 px-4 font-semibold">المسؤول / الهاتف</th>
                  <th className="py-3.5 px-4 font-semibold">نسبة المنصة</th>
                  <th className="py-3.5 px-4 font-semibold">المنتجات / الطلبات</th>
                  <th className="py-3.5 px-4 font-semibold">الحالة</th>
                  <th className="py-3.5 px-4 font-semibold">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F3FA]">
                {filteredMerchants.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-[#7B849A] text-xs">
                      لا يوجد تجار مطابقون.
                    </td>
                  </tr>
                ) : (
                  merPager.pagedItems.map((mer) => {
                    const pCount = products.filter((p) => p.merchantId === mer.id).length;
                    const oCount = orders.filter((o) => o.merchantId === mer.id).length;
                    return (
                      <tr key={mer.id} className="hover:bg-[#FAFBFD]">
                        <td className="py-3.5 px-4">
                          <p className="font-medium text-[#26324B]">{mer.businessName}</p>
                          <p className="text-xs text-[#7B849A]">{mer.activityType} · {mer.governorate}</p>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#55607A]">
                          <p>{mer.ownerName}</p>
                          <p className="font-mono-num tabular-nums text-[#7B849A]" dir="ltr">{mer.phone}</p>
                        </td>
                        <td className="py-3.5 px-4 font-mono-num tabular-nums font-semibold text-[#3346D3]">
                          {mer.platformFeePercent ?? platformConfig.defaultPlatformFeePercent}%
                        </td>
                        <td className="py-3.5 px-4 text-xs font-mono-num tabular-nums text-[#55607A]">
                          {pCount} منتج / {oCount} طلب
                        </td>
                        <td className="py-3.5 px-4">
                          <ApprovalStatusLabel status={mer.status} />
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() => setSelectedMerchant(mer)}
                              className="p-1.5 text-[#55607A] hover:text-[#3346D3] cursor-pointer"
                              title="تفاصيل التاجر"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            {mer.status !== 'approved' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setMerFeePercent(String(mer.platformFeePercent ?? platformConfig.defaultPlatformFeePercent));
                                  setMerReason('');
                                  setMerActionModal({ merchant: mer, status: 'approved' });
                                }}
                                className="text-xs font-semibold text-[#16A36A] hover:underline cursor-pointer"
                              >
                                اعتماد
                              </button>
                            )}
                            {mer.status === 'pending' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setMerReason('');
                                  setMerActionModal({ merchant: mer, status: 'rejected' });
                                }}
                                className="text-xs font-semibold text-[#E5484D] hover:underline cursor-pointer"
                              >
                                رفض
                              </button>
                            )}
                            {mer.status === 'approved' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setMerReason('');
                                  setMerActionModal({ merchant: mer, status: 'suspended' });
                                }}
                                className="text-xs font-semibold text-[#B45309] hover:underline cursor-pointer"
                              >
                                إيقاف
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
            <PaginationBar
              page={merPager.page}
              totalPages={merPager.totalPages}
              totalItems={merPager.totalItems}
              pageSize={merPager.pageSize}
              onPageChange={merPager.setPage}
            />
          </div>
        </div>
      )}

      {/* 4. PRODUCTS */}
      {activeTab === 'products' && (
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row gap-3 justify-between">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {(['all', 'pending_review', 'approved', 'rejected', 'hidden'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setProdFilter(s)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                    prodFilter === s
                      ? 'bg-[#3346D3] text-white shadow-sm'
                      : 'bg-white border border-[#E7EAF3] text-[#55607A] hover:text-[#3346D3]'
                  }`}
                >
                  {s === 'all' ? `الكل (${products.length})` : PRODUCT_STATUS_LABELS[s]}
                </button>
              ))}
            </div>
            <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
              <select
                value={prodCategoryFilter}
                onChange={(e) => setProdCategoryFilter(e.target.value)}
                className={`${inputCls} sm:w-52`}
                aria-label="تصفية المنتجات حسب القسم"
              >
                <option value="all">جميع الأقسام</option>
                {PLATFORM_SECTIONS.map((sec) => {
                  const count = products.filter((p) => productMatchesSection(p.category, sec.slug)).length;
                  return (
                    <option key={sec.slug} value={sec.slug}>
                      {sec.labelAr} ({count})
                    </option>
                  );
                })}
                {extraProductCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat} ({products.filter((p) => p.category === cat).length})
                  </option>
                ))}
              </select>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-[#3346D3] absolute right-3 top-1/2 -translate-y-1/2" />
                <input value={prodSearch} onChange={(e) => setProdSearch(e.target.value)} placeholder="بحث بالمنتج أو القسم أو التاجر..." className={`${inputCls} pr-9`} />
              </div>
            </div>
          </div>

          <div className="ds-card overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="ds-table-head text-xs">
                <tr>
                  <th className="py-3.5 px-4 font-semibold">المنتج</th>
                  <th className="py-3.5 px-4 font-semibold">التاجر</th>
                  <th className="py-3.5 px-4 font-semibold">سعر البيع</th>
                  <th className="py-3.5 px-4 font-semibold">عمولة المسوق</th>
                  <th className="py-3.5 px-4 font-semibold">حصة المنصة</th>
                  <th className="py-3.5 px-4 font-semibold">صافي التاجر</th>
                  <th className="py-3.5 px-4 font-semibold">المخزون</th>
                  <th className="py-3.5 px-4 font-semibold">الحالة</th>
                  <th className="py-3.5 px-4 font-semibold">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F3FA]">
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-10 text-center text-[#7B849A] text-xs">
                      لا توجد منتجات مطابقة.
                    </td>
                  </tr>
                ) : (
                  prodPager.pagedItems.map((p) => (
                    <tr key={p.id} className="hover:bg-[#FAFBFD]">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3 min-w-[200px]">
                          <MediaImage src={p.imageUrl} alt={p.nameAr} className="w-11 h-11 rounded-lg object-cover shrink-0 border border-[#E7EAF3]" />
                          <div className="min-w-0">
                            <p className="font-medium text-[#26324B] truncate max-w-[200px]">{p.nameAr}</p>
                            <p className="text-xs text-[#7B849A]">{p.category}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#55607A]">{p.merchantName}</td>
                      <td className="py-3 px-4 font-mono-num tabular-nums text-[#26324B] font-medium">{formatEGP(p.salePrice)}</td>
                      <td className="py-3 px-4 font-mono-num tabular-nums text-[#16A36A] font-semibold">{formatEGP(p.affiliateCommission)}</td>
                      <td className="py-3 px-4 font-mono-num tabular-nums text-[#0E8FA3] font-medium">{formatEGP(p.platformFee)}</td>
                      <td className="py-3 px-4 font-mono-num tabular-nums text-[#3346D3] font-semibold">{formatEGP(p.merchantNet)}</td>
                      <td className="py-3 px-4 font-mono-num tabular-nums text-[#55607A]">{p.stock}</td>
                      <td className="py-3 px-4">
                        <ProductStatusLabel status={p.status} />
                        {!p.isActive && p.status === 'approved' && (
                          <p className="text-[11px] text-[#7B849A] mt-0.5">غير معروض</p>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProduct(p);
                              setProductModalOpen(true);
                            }}
                            className="p-1.5 text-[#55607A] hover:text-[#3346D3] cursor-pointer"
                            title="مراجعة وتعديل التسعير"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingProduct(p)}
                            className="p-1.5 text-[#7B849A] hover:text-[#E5484D] cursor-pointer"
                            title="حذف المنتج"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            <PaginationBar
              page={prodPager.page}
              totalPages={prodPager.totalPages}
              totalItems={prodPager.totalItems}
              pageSize={prodPager.pageSize}
              onPageChange={prodPager.setPage}
            />
          </div>
        </div>
      )}

      {/* 5. ORDERS */}
      {activeTab === 'orders' && (
        <div className="space-y-6">
          <div className="flex flex-col lg:flex-row gap-3 justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-[#3346D3] absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="بحث برقم الطلب / العميل / المسوق..."
                  className={`${inputCls} pr-9`}
                />
              </div>
              <select
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value as 'all' | OrderStatus)}
                className="px-3.5 py-2.5 text-xs ds-input"
              >
                <option value="all">جميع الحالات</option>
                {ALL_ORDER_STATUSES.map((s) => (
                  <option key={s} value={s}>{ORDER_STATUS_LABELS[s]}</option>
                ))}
              </select>
              <select
                value={orderMerchantFilter}
                onChange={(e) => setOrderMerchantFilter(e.target.value)}
                className="px-3.5 py-2.5 text-xs ds-input"
              >
                <option value="all">جميع التجار</option>
                {merchants.map((m) => (
                  <option key={m.id} value={m.id}>{m.businessName}</option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={exportOrdersCsv}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs ds-btn-secondary cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>تصدير CSV</span>
            </button>
          </div>

          <div className="ds-card overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="ds-table-head text-xs">
                <tr>
                  <th className="py-3.5 px-4 font-semibold">رقم الطلب</th>
                  <th className="py-3.5 px-4 font-semibold">المنتج / التاجر</th>
                  <th className="py-3.5 px-4 font-semibold">المسوق</th>
                  <th className="py-3.5 px-4 font-semibold">العميل / المحافظة</th>
                  <th className="py-3.5 px-4 font-semibold">الإجمالي</th>
                  <th className="py-3.5 px-4 font-semibold">العمولة</th>
                  <th className="py-3.5 px-4 font-semibold">الدفع</th>
                  <th className="py-3.5 px-4 font-semibold">الحالة</th>
                  <th className="py-3.5 px-4 font-semibold">إدارة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F3FA]">
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-10 text-center text-[#7B849A] text-xs">
                      لا توجد طلبات مطابقة.
                    </td>
                  </tr>
                ) : (
                  orderPager.pagedItems.map((o) => (
                    <tr key={o.id} className="hover:bg-[#FAFBFD]">
                      <td className="py-3.5 px-4">
                        <p className="font-mono-num text-xs font-semibold text-[#3346D3]">{o.orderNumber}</p>
                        <p className="text-[11px] text-[#7B849A]">{formatDateAr(o.createdAt)}</p>
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        <p className="text-[#26324B] font-medium truncate max-w-[180px]">{o.productName} ×{o.quantity}</p>
                        <p className="text-[#7B849A]">{o.merchantName}</p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#55607A]">{o.affiliateName}</td>
                      <td className="py-3.5 px-4 text-xs">
                        <p className="text-[#26324B] font-medium">{o.customerName}</p>
                        <p className="text-[#7B849A]">{o.governorate} · <span dir="ltr" className="font-mono-num">{o.customerPhone}</span></p>
                      </td>
                      <td className="py-3.5 px-4 font-mono-num tabular-nums text-[#26324B] font-medium">{formatEGP(o.totalAmount)}</td>
                      <td className="py-3.5 px-4 font-mono-num tabular-nums text-[#16A36A] font-semibold">{formatEGP(o.totalAffiliateCommission)}</td>
                      <td className="py-3.5 px-4">
                        <PaymentStatusLabel status={o.paymentStatus} />
                        <p className="text-[11px] text-[#7B849A]">{o.paymentMethod === 'cod' ? 'COD' : 'إلكتروني'}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <OrderStatusLabel status={o.status} />
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5 whitespace-nowrap">
                          <button type="button" onClick={() => setOrderModal(o)} className="text-xs font-semibold text-[#3346D3] hover:underline cursor-pointer">
                            تحديث
                          </button>
                          <button type="button" onClick={() => setPaymentModalOrder(o)} className="text-xs font-medium text-[#0E8FA3] hover:underline cursor-pointer">
                            الدفع
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            <PaginationBar
              page={orderPager.page}
              totalPages={orderPager.totalPages}
              totalItems={orderPager.totalItems}
              pageSize={orderPager.pageSize}
              onPageChange={orderPager.setPage}
            />
          </div>
        </div>
      )}

      {/* 6. FINANCE */}
      {activeTab === 'finance' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiBlock label="إيرادات المنصة المحققة" value={formatEGP(overview.platformRevenue)} tone="violet" icon={Wallet} />
            <KpiBlock label="إجمالي عمولات المسوقين" value={formatEGP(overview.totalAffiliateCommissions)} tone="success" icon={CheckCircle2} />
            <KpiBlock label="سحوبات قيد المعالجة" value={formatEGP(overview.pendingWithdrawalsAmount)} sub={`${overview.pendingWithdrawals} طلبات`} tone="warning" icon={Clock} />
            <KpiBlock label="عدد التسويات المسجلة" value={settlements.length} tone="info" icon={ClipboardList} />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {([
                { k: 'withdrawals', label: `طلبات السحب (${withdrawals.length})` },
                { k: 'commissions', label: `دفتر العمولات (${commissions.length})` },
                { k: 'settlements', label: `التسويات (${settlements.length})` },
              ] as const).map((sec) => (
                <button
                  key={sec.k}
                  type="button"
                  onClick={() => setFinanceSection(sec.k)}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                    financeSection === sec.k
                      ? 'bg-[#3346D3] text-white shadow-sm'
                      : 'bg-white border border-[#E7EAF3] text-[#55607A] hover:text-[#3346D3]'
                  }`}
                >
                  {sec.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {financeSection === 'settlements' && (
                <button
                  type="button"
                  onClick={() => setSettlementModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs ds-btn-primary cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>تسجيل تسوية</span>
                </button>
              )}
              <button
                type="button"
                onClick={financeSection === 'commissions' ? exportCommissionsCsv : financeSection === 'settlements' ? exportSettlementsCsv : exportOrdersCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs ds-btn-secondary cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>تصدير CSV</span>
              </button>
            </div>
          </div>

          {financeSection === 'withdrawals' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {(['all', 'new', 'under_review', 'approved', 'transferring', 'completed', 'rejected'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setWithFilter(s)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                      withFilter === s
                        ? 'bg-[#E9FAFC] text-[#3346D3] border border-[#27C6DA]/40'
                        : 'bg-white text-[#55607A] border border-[#E7EAF3]'
                    }`}
                  >
                    {s === 'all' ? 'الكل' : WITHDRAWAL_STATUS_LABELS[s]}
                  </button>
                ))}
              </div>
              <div className="ds-card overflow-x-auto">
                <table className="w-full text-sm text-right">
                  <thead className="ds-table-head text-xs">
                    <tr>
                      <th className="py-3.5 px-4 font-semibold">المسوق</th>
                      <th className="py-3.5 px-4 font-semibold">المبلغ</th>
                      <th className="py-3.5 px-4 font-semibold">وسيلة السحب</th>
                      <th className="py-3.5 px-4 font-semibold">بيانات الحساب</th>
                      <th className="py-3.5 px-4 font-semibold">الحالة</th>
                      <th className="py-3.5 px-4 font-semibold">المرجع</th>
                      <th className="py-3.5 px-4 font-semibold">إجراء</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F3FA]">
                    {filteredWithdrawals.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-[#7B849A] text-xs">لا توجد طلبات سحب.</td>
                      </tr>
                    ) : (
                      withPager.pagedItems.map((w) => (
                        <tr key={w.id} className="hover:bg-[#FAFBFD]">
                          <td className="py-3.5 px-4">
                            <p className="text-[#26324B] font-medium">{w.affiliateName}</p>
                            <p className="text-[11px] text-[#7B849A]">{formatDateTimeAr(w.createdAt)}</p>
                          </td>
                          <td className="py-3.5 px-4 font-mono-num tabular-nums font-bold text-[#16A36A]">{formatEGP(w.amount)}</td>
                          <td className="py-3.5 px-4 text-xs text-[#55607A]">{PAYOUT_METHOD_LABELS[w.method]}</td>
                          <td className="py-3.5 px-4 text-xs text-[#55607A]">
                            <p>{w.beneficiaryName}</p>
                            <p className="font-mono-num text-[#7B849A]" dir="ltr">{w.accountDetails}</p>
                          </td>
                          <td className="py-3.5 px-4"><WithdrawalStatusLabel status={w.status} /></td>
                          <td className="py-3.5 px-4 text-xs font-mono-num text-[#55607A]">{w.transferReference || '—'}</td>
                          <td className="py-3.5 px-4">
                            <button type="button" onClick={() => setWithdrawalModal(w)} className="text-xs font-semibold text-[#3346D3] hover:underline cursor-pointer">
                              معالجة
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
                <PaginationBar
                  page={withPager.page}
                  totalPages={withPager.totalPages}
                  totalItems={withPager.totalItems}
                  pageSize={withPager.pageSize}
                  onPageChange={withPager.setPage}
                />
              </div>
            </div>
          )}

          {financeSection === 'commissions' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {(['all', 'pending', 'under_review', 'available', 'withdrawn', 'rejected'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setCommFilter(s)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                      commFilter === s
                        ? 'bg-[#E9FAFC] text-[#3346D3] border border-[#27C6DA]/40'
                        : 'bg-white text-[#55607A] border border-[#E7EAF3]'
                    }`}
                  >
                    {s === 'all' ? 'الكل' : COMMISSION_STATUS_LABELS[s]}
                  </button>
                ))}
              </div>
              <div className="ds-card overflow-x-auto">
                <table className="w-full text-sm text-right">
                  <thead className="ds-table-head text-xs">
                    <tr>
                      <th className="py-3.5 px-4 font-semibold">رقم الطلب</th>
                      <th className="py-3.5 px-4 font-semibold">عمولة المسوق</th>
                      <th className="py-3.5 px-4 font-semibold">حصة المنصة</th>
                      <th className="py-3.5 px-4 font-semibold">صافي التاجر</th>
                      <th className="py-3.5 px-4 font-semibold">الحالة</th>
                      <th className="py-3.5 px-4 font-semibold">ملاحظة</th>
                      <th className="py-3.5 px-4 font-semibold">تحديث</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F3FA]">
                    {filteredCommissions.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-[#7B849A] text-xs">لا توجد قيود عمولات.</td>
                      </tr>
                    ) : (
                      commPager.pagedItems.map((c) => (
                        <tr key={c.id} className="hover:bg-[#FAFBFD]">
                          <td className="py-3.5 px-4 font-mono-num text-xs font-semibold text-[#3346D3]">{c.orderNumber}</td>
                          <td className="py-3.5 px-4 font-mono-num tabular-nums font-semibold text-[#16A36A]">{formatEGP(c.amount)}</td>
                          <td className="py-3.5 px-4 font-mono-num tabular-nums text-[#0E8FA3] font-medium">{formatEGP(c.platformFee)}</td>
                          <td className="py-3.5 px-4 font-mono-num tabular-nums text-[#3346D3] font-semibold">{formatEGP(c.merchantNet)}</td>
                          <td className="py-3.5 px-4"><CommissionStatusLabel status={c.status} /></td>
                          <td className="py-3.5 px-4 text-xs text-[#55607A] max-w-[200px] truncate">{c.reason}</td>
                          <td className="py-3.5 px-4">
                            <button type="button" onClick={() => setCommissionModal(c)} className="text-xs font-semibold text-[#3346D3] hover:underline cursor-pointer">
                              تغيير الحالة
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
                <PaginationBar
                  page={commPager.page}
                  totalPages={commPager.totalPages}
                  totalItems={commPager.totalItems}
                  pageSize={commPager.pageSize}
                  onPageChange={commPager.setPage}
                />
              </div>
            </div>
          )}

          {financeSection === 'settlements' && (
            <div className="ds-card overflow-x-auto">
              <table className="w-full text-sm text-right">
                <thead className="ds-table-head text-xs">
                  <tr>
                    <th className="py-3.5 px-4 font-semibold">الجهة</th>
                    <th className="py-3.5 px-4 font-semibold">إجمالي المبيعات</th>
                    <th className="py-3.5 px-4 font-semibold">العمولات / الرسوم</th>
                    <th className="py-3.5 px-4 font-semibold">خصومات الشحن</th>
                    <th className="py-3.5 px-4 font-semibold">صافي التسوية</th>
                    <th className="py-3.5 px-4 font-semibold">المرجع</th>
                    <th className="py-3.5 px-4 font-semibold">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3FA]">
                  {settlements.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-[#7B849A] text-xs">لم يتم تسجيل تسويات بعد.</td>
                    </tr>
                  ) : (
                    settlements.map((s) => (
                      <tr key={s.id} className="hover:bg-[#FAFBFD]">
                        <td className="py-3.5 px-4">
                          <p className="text-[#26324B] font-medium">{s.partyName}</p>
                          <p className="text-xs text-[#7B849A]">{s.partyType === 'merchant' ? 'تاجر' : 'مسوق'} · {formatDateAr(s.createdAt)}</p>
                        </td>
                        <td className="py-3.5 px-4 font-mono-num tabular-nums text-[#26324B]">{formatEGP(s.grossSales)}</td>
                        <td className="py-3.5 px-4 text-xs font-mono-num tabular-nums text-[#55607A]">
                          {formatEGP(s.affiliateCommissions)} / {formatEGP(s.platformFees)}
                        </td>
                        <td className="py-3.5 px-4 font-mono-num tabular-nums text-[#55607A]">{formatEGP(s.shippingDeductions)}</td>
                        <td className="py-3.5 px-4 font-mono-num tabular-nums font-bold text-[#16A36A]">{formatEGP(s.netAmount)}</td>
                        <td className="py-3.5 px-4 text-xs font-mono-num text-[#55607A]">{s.reference || '—'}</td>
                        <td className="py-3.5 px-4 text-xs font-semibold">
                          <span className={s.status === 'paid' ? 'text-[#16A36A]' : 'text-[#0E8FA3]'}>
                            {s.status === 'paid' ? 'مدفوعة' : 'معلقة'}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* 6.5 STOREFRONT & BANNER MANAGEMENT */}
      {activeTab === 'storefront' && <AdminStorefrontSection />}

      {/* 6.8 MEMO AI MANAGEMENT */}
      {activeTab === 'memo-ai' && <AdminMemoAiSection />}

      {/* 6.9 SUPPLIERS MANAGEMENT */}
      {activeTab === 'suppliers' && <AdminSuppliersSection />}

      {/* 7. SETTINGS & AUDIT LOGS */}
      {activeTab === 'settings' && (
        <div className="space-y-10">
          <PlatformSettingsForm
            config={platformConfig}
            adminUid={user.uid}
            adminEmail={user.email || ''}
            onSaved={() => showToast('تم حفظ إعدادات المنصة بنجاح', 'success')}
          />

          <AdminReferralSupportPanel
            adminUid={user.uid}
            adminEmail={user.email || ''}
          />

          <section className="space-y-4">
            <h3 className="text-lg font-bold text-[#26324B]">سجل التدقيق والعمليات (Audit Log)</h3>
            <div className="ds-card overflow-x-auto">
              <table className="w-full text-xs text-right">
                <thead className="ds-table-head">
                  <tr>
                    <th className="py-3 px-4 font-semibold">التاريخ</th>
                    <th className="py-3 px-4 font-semibold">المنفّذ</th>
                    <th className="py-3 px-4 font-semibold">العملية</th>
                    <th className="py-3 px-4 font-semibold">التفاصيل</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3FA]">
                  {auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-[#7B849A]">لا توجد سجلات بعد.</td>
                    </tr>
                  ) : (
                    auditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-[#FAFBFD]">
                        <td className="py-3 px-4 text-[#7B849A] whitespace-nowrap">{formatDateTimeAr(log.createdAt)}</td>
                        <td className="py-3 px-4 text-[#55607A]" dir="ltr">{log.actorEmail} ({log.actorRole})</td>
                        <td className="py-3 px-4 font-mono-num font-semibold text-[#3346D3]">{log.action}</td>
                        <td className="py-3 px-4 text-[#26324B]">{log.details}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* === MODALS === */}

      {selectedAffiliate && (
        <ModalShell title={`ملف المسوق: ${selectedAffiliate.fullName}`} onClose={() => setSelectedAffiliate(null)}>
          {(() => {
            const affComms = commissions.filter((c) => c.affiliateUid === selectedAffiliate.userUid);
            const affWiths = withdrawals.filter((w) => w.affiliateUid === selectedAffiliate.userUid);
            const affOrders = orders.filter((o) => o.affiliateUid === selectedAffiliate.userUid);
            const ledger = deriveAffiliateLedger(affComms, affWiths);
            return (
              <div className="space-y-5 text-sm">
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3]">
                    <p className="text-[#7B849A]">الهاتف</p>
                    <p className="text-[#26324B] font-mono-num font-medium mt-1" dir="ltr">{selectedAffiliate.phone}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3]">
                    <p className="text-[#7B849A]">المحافظة</p>
                    <p className="text-[#26324B] font-medium mt-1">{selectedAffiliate.governorate}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3] col-span-2">
                    <p className="text-[#7B849A]">بيانات السحب</p>
                    <p className="text-[#26324B] font-medium mt-1">
                      {selectedAffiliate.payoutMethod ? PAYOUT_METHOD_LABELS[selectedAffiliate.payoutMethod] : '—'} · {selectedAffiliate.payoutDetails || '—'}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-[#E8F7F0] border border-[#16A36A]/30">
                    <p className="text-[#16A36A] font-medium">المتاح للسحب</p>
                    <p className="text-[#16A36A] font-bold font-mono-num mt-1">{formatEGP(ledger.availableUnreserved)}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3]">
                    <p className="text-[#55607A]">المعلق</p>
                    <p className="text-[#26324B] font-mono-num font-semibold mt-1">{formatEGP(ledger.pending)}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#E8F7F0] border border-[#16A36A]/25">
                    <p className="text-[#55607A]">تم سحبه</p>
                    <p className="text-[#16A36A] font-mono-num font-semibold mt-1">{formatEGP(ledger.withdrawn)}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#EEF0FD] border border-[#3346D3]/25">
                    <p className="text-[#55607A]">الطلبات</p>
                    <p className="text-[#3346D3] font-mono-num font-bold mt-1">{affOrders.length}</p>
                  </div>
                </div>
              </div>
            );
          })()}
        </ModalShell>
      )}

      {affActionModal && (
        <ModalShell
          title={`تأكيد ${APPROVAL_STATUS_LABELS[affActionModal.status]} المسوق`}
          onClose={() => setAffActionModal(null)}
        >
          <div className="space-y-4">
            <p className="text-sm text-[#55607A]">
              المسوق: <strong className="text-[#26324B]">{affActionModal.affiliate.fullName}</strong>
            </p>
            {affActionModal.status === 'rejected' && (
              <label className="block space-y-1.5 text-sm">
                <span className="text-[#26324B] font-medium">سبب الرفض</span>
                <textarea rows={3} value={affReason} onChange={(e) => setAffReason(e.target.value)} className={inputCls} />
              </label>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAffActionModal(null)} className="px-4 py-2 text-xs ds-btn-secondary cursor-pointer">
                إلغاء
              </button>
              <button type="button" disabled={busy} onClick={handleConfirmAffiliateAction} className="px-4 py-2 text-xs ds-btn-primary cursor-pointer">
                {busy ? 'جارٍ الحفظ...' : 'تأكيد'}
              </button>
            </div>
          </div>
        </ModalShell>
      )}

      {selectedMerchant && (
        <ModalShell title={`ملف التاجر: ${selectedMerchant.businessName}`} onClose={() => setSelectedMerchant(null)}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3]">
              <p className="text-[#7B849A]">المسؤول</p>
              <p className="text-[#26324B] font-medium mt-1">{selectedMerchant.ownerName}</p>
            </div>
            <div className="p-3 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3]">
              <p className="text-[#7B849A]">الهاتف</p>
              <p className="text-[#26324B] font-mono-num font-medium mt-1" dir="ltr">{selectedMerchant.phone}</p>
            </div>
            <div className="p-3 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3] col-span-full">
              <p className="text-[#7B849A]">العنوان</p>
              <p className="text-[#26324B] font-medium mt-1">{selectedMerchant.governorate} — {selectedMerchant.address}</p>
            </div>
            <div className="p-3 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3]">
              <p className="text-[#7B849A]">السجل التجاري</p>
              <p className="text-[#26324B] font-mono-num mt-1">{selectedMerchant.commercialReg || '—'}</p>
            </div>
            <div className="p-3 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3]">
              <p className="text-[#7B849A]">البطاقة الضريبية</p>
              <p className="text-[#26324B] font-mono-num mt-1">{selectedMerchant.taxId || '—'}</p>
            </div>
            <div className="p-3 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3] col-span-full">
              <p className="text-[#7B849A]">بيانات التحصيل</p>
              <p className="text-[#26324B] font-medium mt-1">
                {selectedMerchant.payoutMethod ? PAYOUT_METHOD_LABELS[selectedMerchant.payoutMethod] : '—'} · {selectedMerchant.payoutDetails || '—'}
              </p>
            </div>
          </div>
        </ModalShell>
      )}

      {merActionModal && (
        <ModalShell
          title={`تحديث حالة التاجر: ${merActionModal.merchant.businessName}`}
          onClose={() => setMerActionModal(null)}
        >
          <div className="space-y-4">
            {merActionModal.status === 'approved' && (
              <label className="block space-y-1.5 text-sm">
                <span className="text-[#26324B] font-medium">نسبة عمولة المنصة الافتراضية لهذا التاجر (%)</span>
                <input type="number" min={0} max={50} step={0.5} value={merFeePercent} onChange={(e) => setMerFeePercent(e.target.value)} className={inputCls} />
              </label>
            )}
            {merActionModal.status === 'rejected' && (
              <label className="block space-y-1.5 text-sm">
                <span className="text-[#26324B] font-medium">سبب الرفض</span>
                <textarea rows={3} value={merReason} onChange={(e) => setMerReason(e.target.value)} className={inputCls} />
              </label>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setMerActionModal(null)} className="px-4 py-2 text-xs ds-btn-secondary cursor-pointer">
                إلغاء
              </button>
              <button type="button" disabled={busy} onClick={handleConfirmMerchantAction} className="px-4 py-2 text-xs ds-btn-primary cursor-pointer">
                {busy ? 'جارٍ الحفظ...' : 'تأكيد'}
              </button>
            </div>
          </div>
        </ModalShell>
      )}

      {productModalOpen && (
        <AdminProductModal
          product={editingProduct}
          merchants={merchants}
          defaultFeePercent={platformConfig.defaultPlatformFeePercent}
          defaultShippingCost={platformConfig.defaultShippingCost}
          adminUid={user.uid}
          adminEmail={user.email || ''}
          onClose={() => setProductModalOpen(false)}
          onSaved={() => {
            setProductModalOpen(false);
            showToast('تم حفظ ومراجعة المنتج بنجاح', 'success');
          }}
        />
      )}

      {deletingProduct && (
        <ModalShell title="تأكيد حذف المنتج" onClose={() => setDeletingProduct(null)}>
          <div className="space-y-4">
            <p className="text-sm text-[#55607A]">
              هل تريد حذف المنتج <strong className="text-[#26324B]">{deletingProduct.nameAr}</strong> نهائياً؟
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeletingProduct(null)} className="px-4 py-2 text-xs ds-btn-secondary cursor-pointer">
                إلغاء
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await adminDeleteProduct(deletingProduct.id, deletingProduct.nameAr, user.uid, user.email || '');
                    showToast('تم حذف المنتج', 'info');
                    setDeletingProduct(null);
                  } catch {
                    showToast('تعذر حذف المنتج', 'error');
                  } finally {
                    setBusy(false);
                  }
                }}
                className="px-4 py-2 rounded-lg bg-[#E5484D] text-white text-xs font-semibold cursor-pointer"
              >
                حذف نهائي
              </button>
            </div>
          </div>
        </ModalShell>
      )}

      {orderModal && (
        <AdminOrderModal
          order={orderModal}
          adminUid={user.uid}
          adminEmail={user.email || ''}
          onClose={() => setOrderModal(null)}
          onSaved={() => {
            setOrderModal(null);
            showToast('تم تحديث حالة الطلب والشحنة', 'success');
          }}
        />
      )}

      {paymentModalOrder && (
        <AdminPaymentModal
          order={paymentModalOrder}
          existingStatus={paymentsByOrderId.get(paymentModalOrder.id)?.status || 'pending'}
          existingRef={paymentsByOrderId.get(paymentModalOrder.id)?.reference || ''}
          existingCollector={paymentsByOrderId.get(paymentModalOrder.id)?.collectedBy || ''}
          adminUid={user.uid}
          adminEmail={user.email || ''}
          onClose={() => setPaymentModalOrder(null)}
          onSaved={() => {
            setPaymentModalOrder(null);
            showToast('تم تحديث سجل الدفع والتحصيل', 'success');
          }}
        />
      )}

      {commissionModal && (
        <AdminCommissionModal
          commission={commissionModal}
          adminUid={user.uid}
          adminEmail={user.email || ''}
          onClose={() => setCommissionModal(null)}
          onSaved={() => {
            setCommissionModal(null);
            showToast('تم تحديث حالة العمولة', 'success');
          }}
        />
      )}

      {withdrawalModal && (
        <AdminWithdrawalModal
          withdrawal={withdrawalModal}
          adminUid={user.uid}
          adminEmail={user.email || ''}
          onClose={() => setWithdrawalModal(null)}
          onSaved={() => {
            setWithdrawalModal(null);
            showToast('تم تحديث طلب السحب بنجاح', 'success');
          }}
        />
      )}

      {settlementModalOpen && (
        <AdminSettlementModal
          merchants={merchants}
          affiliates={affiliates}
          orders={orders}
          adminUid={user.uid}
          adminEmail={user.email || ''}
          onClose={() => setSettlementModalOpen(false)}
          onSaved={() => {
            setSettlementModalOpen(false);
            showToast('تم تسجيل التسوية المالية', 'success');
          }}
        />
      )}
    </DashboardLayout>
  );
}

function ModalShell({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 ds-modal-backdrop flex items-center justify-center p-4" dir="rtl">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto ds-modal-panel">
        <div className="sticky top-0 bg-white px-6 py-4 border-b border-[#F1F3FA] flex items-center justify-between gap-4 rounded-t-[20px]">
          <h3 className="text-base font-bold text-[#26324B]">{title}</h3>
          <button type="button" onClick={onClose} className="p-1 text-[#7B849A] hover:text-[#3346D3] cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

function AdminProductModal({
  product,
  merchants,
  defaultFeePercent,
  defaultShippingCost,
  adminUid,
  adminEmail,
  onClose,
  onSaved,
}: {
  product: MvProduct | null;
  merchants: Merchant[];
  defaultFeePercent: number;
  defaultShippingCost: number;
  adminUid: string;
  adminEmail: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { showToast } = usePlatform();
  const [merchantId, setMerchantId] = useState(product?.merchantId || merchants[0]?.id || 'platform-direct');
  const [nameAr, setNameAr] = useState(product?.nameAr || '');
  const [category, setCategory] = useState(product?.category || PRODUCT_CATEGORIES[0]);
  const [descriptionAr, setDescriptionAr] = useState(product?.descriptionAr || '');
  const [basePrice, setBasePrice] = useState(String(product?.basePrice ?? 0));
  const [salePrice, setSalePrice] = useState(String(product?.salePrice ?? 1000));
  const [affiliateCommission, setAffiliateCommission] = useState(
    String(product?.affiliateCommission ?? product?.suggestedCommission ?? 100)
  );
  const suggestedCommission = product?.suggestedCommission ?? Number(affiliateCommission);
  const [platformFee, setPlatformFee] = useState(
    String(product?.platformFee ?? Math.round(((product?.salePrice ?? 1000) * defaultFeePercent) / 100))
  );
  const [stock, setStock] = useState(String(product?.stock ?? 10));
  const [shippingMode, setShippingMode] = useState<ShippingMode>(product?.shippingMode || 'merchant');
  const [shippingCost, setShippingCost] = useState(String(product?.shippingCost ?? defaultShippingCost));
  const [imageUrl, setImageUrl] = useState(product?.imageUrl || '');
  const [videoUrl, setVideoUrl] = useState(product?.videoUrl || '');
  const [specsAr, setSpecsAr] = useState(product?.specsAr || '');
  const [marketingCopyAr, setMarketingCopyAr] = useState(product?.marketingCopyAr || '');
  const [returnPolicyAr, setReturnPolicyAr] = useState(product?.returnPolicyAr || '');
  const [status, setStatus] = useState<ProductStatus>(product?.status === 'pending_review' ? 'approved' : product?.status || 'approved');
  const [isActive, setIsActive] = useState(product ? product.isActive : true);
  const [rejectionReason, setRejectionReason] = useState(product?.rejectionReason || '');
  const [saving, setSaving] = useState(false);

  const breakdown = calculatePricingBreakdown(Number(salePrice), Number(affiliateCommission), Number(platformFee));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!breakdown.isValid) {
      showToast('صافي التاجر يجب أن يكون صفراً أو أكثر.', 'error');
      return;
    }
    setSaving(true);
    const chosenMer = merchants.find((m) => m.id === merchantId);
    try {
      await saveProductByMerchantOrAdmin({
        productId: product?.id,
        isAdmin: true,
        actorUid: adminUid,
        actorEmail: adminEmail,
        merchantId: product?.merchantId || chosenMer?.id || 'platform-direct',
        merchantUid: product?.merchantUid || chosenMer?.ownerUid || adminUid,
        merchantName: product?.merchantName || chosenMer?.businessName || 'MemoStore Affiliate',
        nameAr,
        descriptionAr,
        category,
        basePrice: Number(basePrice),
        salePrice: Number(salePrice),
        suggestedCommission: Number(suggestedCommission),
        affiliateCommission: Number(affiliateCommission),
        platformFee: Number(platformFee),
        stock: Number(stock),
        shippingMode,
        shippingCost: Number(shippingCost),
        imageUrl,
        videoUrl,
        specsAr,
        marketingCopyAr,
        returnPolicyAr,
        status,
        isActive,
        rejectionReason,
      });
      onSaved();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر حفظ المنتج', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell title={product ? `مراجعة وتعديل: ${product.nameAr}` : 'إضافة منتج جديد (إدارة)'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {!product && (
            <label className="space-y-1 text-xs sm:col-span-2">
              <span className="text-[#26324B] font-medium">التاجر المالك للمنتج</span>
              <select value={merchantId} onChange={(e) => setMerchantId(e.target.value)} className={inputCls}>
                {merchants.map((m) => (
                  <option key={m.id} value={m.id}>{m.businessName}</option>
                ))}
                {merchants.length === 0 && <option value="platform-direct">MemoStore Affiliate</option>}
              </select>
            </label>
          )}
          <label className="space-y-1 text-xs">
            <span className="text-[#26324B] font-medium">اسم المنتج *</span>
            <input required value={nameAr} onChange={(e) => setNameAr(e.target.value)} className={inputCls} />
          </label>
          <label className="space-y-1 text-xs">
            <span className="text-[#26324B] font-medium">التصنيف</span>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls}>
              {getProductCategoryOptions(product?.category).map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
        </div>

        <label className="block space-y-1 text-xs">
          <span className="text-[#26324B] font-medium">الوصف *</span>
          <textarea required rows={3} value={descriptionAr} onChange={(e) => setDescriptionAr(e.target.value)} className={inputCls} />
        </label>

        {/* Pricing Breakdown */}
        <div className="p-4 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3] space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-[#55607A]">التكلفة / الأساسي</span>
              <input type="number" min={0} value={basePrice} onChange={(e) => setBasePrice(e.target.value)} className={inputCls} />
            </label>
            <label className="space-y-1">
              <span className="text-[#26324B] font-semibold">سعر البيع النهائي</span>
              <input type="number" min={1} value={salePrice} onChange={(e) => setSalePrice(e.target.value)} className={inputCls} />
            </label>
            <label className="space-y-1">
              <span className="text-[#16A36A] font-semibold">عمولة المسوق النهائية</span>
              <input type="number" min={0} value={affiliateCommission} onChange={(e) => setAffiliateCommission(e.target.value)} className={inputCls} />
            </label>
            <label className="space-y-1">
              <span className="text-[#0E8FA3] font-semibold">حصة المنصة (ج.م)</span>
              <input type="number" min={0} value={platformFee} onChange={(e) => setPlatformFee(e.target.value)} className={inputCls} />
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-2 border-t border-[#E7EAF3]">
            <span className="text-[#55607A]">
              العمولة المقترحة من التاجر: <strong className="text-[#26324B] font-mono-num">{formatEGP(Number(suggestedCommission))}</strong>
            </span>
            <span className={breakdown.merchantNet >= 0 ? 'text-[#3346D3] font-semibold' : 'text-[#E5484D] font-semibold'}>
              صافي التاجر المحسوب: <span className="font-mono-num">{formatEGP(breakdown.merchantNet)}</span>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-[#26324B] font-medium">المخزون</span>
            <input type="number" min={0} value={stock} onChange={(e) => setStock(e.target.value)} className={inputCls} />
          </label>
          <label className="space-y-1">
            <span className="text-[#26324B] font-medium">طريقة الشحن</span>
            <select value={shippingMode} onChange={(e) => setShippingMode(e.target.value as ShippingMode)} className={inputCls}>
              <option value="merchant">{SHIPPING_MODE_LABELS.merchant}</option>
              <option value="platform">{SHIPPING_MODE_LABELS.platform}</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[#26324B] font-medium">تكلفة الشحن (ج.م)</span>
            <input type="number" min={0} value={shippingCost} onChange={(e) => setShippingCost(e.target.value)} className={inputCls} />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-[#26324B] font-medium">رابط الصورة الرئيسية</span>
            <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://..." className={inputCls} dir="ltr" />
          </label>
          <label className="space-y-1">
            <span className="text-[#26324B] font-medium">رابط فيديو المنتج</span>
            <input value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} placeholder="https://..." className={inputCls} dir="ltr" />
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="text-[#26324B] font-medium">المواصفات الفنية</span>
            <textarea rows={2} value={specsAr} onChange={(e) => setSpecsAr(e.target.value)} className={inputCls} />
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="text-[#26324B] font-medium">النص التسويقي الجاهز للمسوقين</span>
            <textarea rows={2} value={marketingCopyAr} onChange={(e) => setMarketingCopyAr(e.target.value)} className={inputCls} />
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="text-[#26324B] font-medium">سياسة الاستبدال والإرجاع</span>
            <input value={returnPolicyAr} onChange={(e) => setReturnPolicyAr(e.target.value)} className={inputCls} />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2 border-t border-[#F1F3FA]">
          <label className="space-y-1">
            <span className="text-[#26324B] font-medium">قرار المراجعة</span>
            <select value={status} onChange={(e) => setStatus(e.target.value as ProductStatus)} className={inputCls}>
              <option value="approved">معتمد للعرض</option>
              <option value="pending_review">في انتظار المراجعة</option>
              <option value="rejected">مرفوض</option>
              <option value="hidden">مخفي</option>
            </select>
          </label>
          <label className="flex items-center gap-2.5 pt-5 cursor-pointer">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="w-4 h-4 accent-[#3346D3]" />
            <span className="text-[#26324B] font-medium">نشط وظاهر في الكتالوج العام</span>
          </label>
          {status === 'rejected' && (
            <label className="space-y-1 sm:col-span-2">
              <span className="text-[#26324B] font-medium">سبب الرفض</span>
              <input value={rejectionReason} onChange={(e) => setRejectionReason(e.target.value)} className={inputCls} />
            </label>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-xs ds-btn-secondary cursor-pointer">
            إلغاء
          </button>
          <button type="submit" disabled={saving} className="px-5 py-2 text-xs ds-btn-primary cursor-pointer">
            {saving ? 'جارٍ الحفظ...' : 'حفظ واعتماد'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function AdminOrderModal({
  order,
  adminUid,
  adminEmail,
  onClose,
  onSaved,
}: {
  order: MvOrder;
  adminUid: string;
  adminEmail: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { showToast } = usePlatform();
  const [nextStatus, setNextStatus] = useState<OrderStatus>(order.status);
  const [note, setNote] = useState('');
  const [courierName, setCourierName] = useState(order.courierName || '');
  const [trackingNumber, setTrackingNumber] = useState(order.trackingNumber || '');
  const [deliveryProofUrl, setDeliveryProofUrl] = useState(order.deliveryProofUrl || '');
  const [cancelReason, setCancelReason] = useState(order.cancelReason || '');
  const [autoCommission, setAutoCommission] = useState<'' | CommissionStatus>('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateOrderStatusAndShipment({
        order,
        nextStatus,
        note: note || `تحديث الإدارة إلى ${ORDER_STATUS_LABELS[nextStatus]}`,
        courierName,
        trackingNumber,
        deliveryProofUrl,
        cancelReason,
        actorUid: adminUid,
        actorEmail: adminEmail,
        actorRole: 'admin',
        autoMarkCommissionStatus: autoCommission || undefined,
      });
      onSaved();
    } catch {
      showToast('تعذر تحديث الطلب', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell title={`إدارة الطلب #${order.orderNumber}`} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div className="p-3.5 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3] space-y-1">
          <p className="text-[#26324B] font-semibold">{order.productName} (×{order.quantity})</p>
          <p className="text-[#55607A]">العميل: {order.customerName} — {order.governorate}، {order.city}، {order.address}</p>
          <p className="text-[#55607A]" dir="ltr">{order.customerPhone}{order.customerAltPhone ? ` / ${order.customerAltPhone}` : ''}</p>
          <p className="text-[#16A36A] font-semibold">الدفع: {PAYMENT_METHOD_LABELS[order.paymentMethod]} · عمولة المسوق: {formatEGP(order.totalAffiliateCommission)}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-[#26324B] font-medium">حالة الطلب</span>
            <select value={nextStatus} onChange={(e) => setNextStatus(e.target.value as OrderStatus)} className={inputCls}>
              {ALL_ORDER_STATUSES.map((s) => (
                <option key={s} value={s}>{ORDER_STATUS_LABELS[s]}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[#26324B] font-medium">تحديث العمولة تلقائياً (اختياري)</span>
            <select value={autoCommission} onChange={(e) => setAutoCommission(e.target.value as '' | CommissionStatus)} className={inputCls}>
              <option value="">بدون تغيير تلقائي</option>
              <option value="under_review">قيد المراجعة</option>
              <option value="available">متاحة للسحب</option>
              <option value="rejected">مرفوضة / ملغاة</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[#26324B] font-medium">شركة الشحن</span>
            <input value={courierName} onChange={(e) => setCourierName(e.target.value)} className={inputCls} />
          </label>
          <label className="space-y-1">
            <span className="text-[#26324B] font-medium">رقم التتبع</span>
            <input value={trackingNumber} onChange={(e) => setTrackingNumber(e.target.value)} className={inputCls} dir="ltr" />
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="text-[#26324B] font-medium">رابط إثبات التسليم (اختياري)</span>
            <input value={deliveryProofUrl} onChange={(e) => setDeliveryProofUrl(e.target.value)} className={inputCls} dir="ltr" />
          </label>
          {(nextStatus === 'Cancelled' || nextStatus === 'Returned') && (
            <label className="space-y-1 sm:col-span-2">
              <span className="text-[#26324B] font-medium">سبب الإلغاء أو الإرجاع</span>
              <input value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} className={inputCls} />
            </label>
          )}
          <label className="space-y-1 sm:col-span-2">
            <span className="text-[#26324B] font-medium">ملاحظة في سجل الطلب</span>
            <input value={note} onChange={(e) => setNote(e.target.value)} className={inputCls} />
          </label>
        </div>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 ds-btn-secondary cursor-pointer">
            إلغاء
          </button>
          <button type="submit" disabled={saving} className="px-5 py-2 ds-btn-primary cursor-pointer">
            {saving ? 'جارٍ الحفظ...' : 'حفظ التحديث'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function AdminPaymentModal({
  order,
  existingStatus,
  existingRef,
  existingCollector,
  adminUid,
  adminEmail,
  onClose,
  onSaved,
}: {
  order: MvOrder;
  existingStatus: PaymentRecordStatus;
  existingRef: string;
  existingCollector: string;
  adminUid: string;
  adminEmail: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { showToast } = usePlatform();
  const [recordStatus, setRecordStatus] = useState<PaymentRecordStatus>(existingStatus);
  const [reference, setReference] = useState(existingRef);
  const [collectedBy, setCollectedBy] = useState(existingCollector);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await adminRecordPayment({
        order,
        recordStatus,
        reference,
        collectedBy,
        adminUid,
        adminEmail,
      });
      onSaved();
    } catch {
      showToast('تعذر تحديث الدفع', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell title={`سجل الدفع للطلب #${order.orderNumber}`} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div className="flex items-center justify-between p-3 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3]">
          <span className="text-[#55607A]">قيمة الطلب</span>
          <span className="font-mono-num text-base font-bold text-[#3346D3]">{formatEGP(order.totalAmount)}</span>
        </div>
        <div className="flex items-center gap-2 text-[#55607A]">
          <span>الحالة الحالية:</span>
          <PaymentRecordStatusLabel status={existingStatus} />
        </div>
        <label className="block space-y-1">
          <span className="text-[#26324B] font-medium">حالة التحصيل الجديدة</span>
          <select value={recordStatus} onChange={(e) => setRecordStatus(e.target.value as PaymentRecordStatus)} className={inputCls}>
            {(['pending', 'collected', 'verified', 'refunded'] as const).map((s) => (
              <option key={s} value={s}>{PAYMENT_RECORD_STATUS_LABELS[s]}</option>
            ))}
          </select>
        </label>
        <label className="block space-y-1">
          <span className="text-[#26324B] font-medium">رقم المرجع / الإيصال</span>
          <input value={reference} onChange={(e) => setReference(e.target.value)} className={inputCls} dir="ltr" />
        </label>
        <label className="block space-y-1">
          <span className="text-[#26324B] font-medium">جهة التحصيل (شركة الشحن / بوابة الدفع)</span>
          <input value={collectedBy} onChange={(e) => setCollectedBy(e.target.value)} className={inputCls} />
        </label>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 ds-btn-secondary cursor-pointer">
            إلغاء
          </button>
          <button type="submit" disabled={saving} className="px-5 py-2 ds-btn-primary cursor-pointer">
            {saving ? 'جارٍ الحفظ...' : 'حفظ الدفع'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function AdminCommissionModal({
  commission,
  adminUid,
  adminEmail,
  onClose,
  onSaved,
}: {
  commission: Commission;
  adminUid: string;
  adminEmail: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { showToast } = usePlatform();
  const [status, setStatus] = useState<CommissionStatus>(commission.status);
  const [reason, setReason] = useState(commission.reason || '');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await adminUpdateCommissionStatus({ commission, status, reason, adminUid, adminEmail });
      onSaved();
    } catch {
      showToast('تعذر تحديث العمولة', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell title={`عمولة الطلب #${commission.orderNumber}`} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <p className="text-[#55607A]">
          قيمة العمولة: <strong className="text-[#16A36A] font-mono-num">{formatEGP(commission.amount)}</strong>
        </p>
        <label className="block space-y-1">
          <span className="text-[#26324B] font-medium">الحالة الجديدة</span>
          <select value={status} onChange={(e) => setStatus(e.target.value as CommissionStatus)} className={inputCls}>
            {(['pending', 'under_review', 'available', 'rejected'] as const).map((s) => (
              <option key={s} value={s}>{COMMISSION_STATUS_LABELS[s]}</option>
            ))}
          </select>
        </label>
        <label className="block space-y-1">
          <span className="text-[#26324B] font-medium">السبب / الملاحظة</span>
          <textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls} />
        </label>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 ds-btn-secondary cursor-pointer">
            إلغاء
          </button>
          <button type="submit" disabled={saving} className="px-5 py-2 ds-btn-primary cursor-pointer">
            {saving ? 'جارٍ الحفظ...' : 'حفظ الحالة'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function AdminWithdrawalModal({
  withdrawal,
  adminUid,
  adminEmail,
  onClose,
  onSaved,
}: {
  withdrawal: Withdrawal;
  adminUid: string;
  adminEmail: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { showToast } = usePlatform();
  const [nextStatus, setNextStatus] = useState<WithdrawalStatus>(withdrawal.status);
  const [transferReference, setTransferReference] = useState(withdrawal.transferReference || '');
  const [adminNote, setAdminNote] = useState(withdrawal.adminNote || '');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await adminProcessWithdrawal({
        withdrawal,
        nextStatus,
        transferReference,
        adminNote,
        adminUid,
        adminEmail,
      });
      onSaved();
    } catch {
      showToast('تعذر معالجة طلب السحب', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell title={`معالجة طلب سحب: ${withdrawal.affiliateName}`} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div className="p-3.5 rounded-xl bg-[#E8F7F0] border border-[#16A36A]/30 space-y-1">
          <p className="text-base font-bold text-[#16A36A] font-mono-num">{formatEGP(withdrawal.amount)}</p>
          <p className="text-[#26324B] font-medium">{PAYOUT_METHOD_LABELS[withdrawal.method]} — {withdrawal.beneficiaryName}</p>
          <p className="text-[#55607A] font-mono-num" dir="ltr">{withdrawal.accountDetails}</p>
        </div>

        <label className="block space-y-1">
          <span className="text-[#26324B] font-medium">حالة طلب السحب</span>
          <select value={nextStatus} onChange={(e) => setNextStatus(e.target.value as WithdrawalStatus)} className={inputCls}>
            {(['new', 'under_review', 'approved', 'transferring', 'completed', 'rejected'] as const).map((s) => (
              <option key={s} value={s}>{WITHDRAWAL_STATUS_LABELS[s]}</option>
            ))}
          </select>
        </label>
        {nextStatus === 'completed' && (
          <p className="text-[#16A36A] font-medium flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            <span>سيتم تحويل جميع العمولات المرتبطة ({withdrawal.commissionIds.length}) إلى حالة «تم سحبها».</span>
          </p>
        )}
        {nextStatus === 'rejected' && (
          <p className="text-[#0E8FA3] font-medium">عند الرفض سيتم تحرير أقفال العمولات ليعود الرصيد متاحاً للمسوق تلقائياً.</p>
        )}
        <label className="block space-y-1">
          <span className="text-[#26324B] font-medium">رقم مرجع التحويل</span>
          <input value={transferReference} onChange={(e) => setTransferReference(e.target.value)} className={inputCls} dir="ltr" />
        </label>
        <label className="block space-y-1">
          <span className="text-[#26324B] font-medium">ملاحظة الإدارة للمسوق</span>
          <textarea rows={2} value={adminNote} onChange={(e) => setAdminNote(e.target.value)} className={inputCls} />
        </label>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 ds-btn-secondary cursor-pointer">
            إلغاء
          </button>
          <button type="submit" disabled={saving} className="px-5 py-2 ds-btn-primary cursor-pointer">
            {saving ? 'جارٍ التنفيذ...' : 'تأكيد المعالجة'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function AdminSettlementModal({
  merchants,
  affiliates,
  orders,
  adminUid,
  adminEmail,
  onClose,
  onSaved,
}: {
  merchants: Merchant[];
  affiliates: Affiliate[];
  orders: MvOrder[];
  adminUid: string;
  adminEmail: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { showToast } = usePlatform();
  const [partyType, setPartyType] = useState<'merchant' | 'affiliate'>('merchant');
  const [partyId, setPartyId] = useState(merchants[0]?.id || '');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [status, setStatus] = useState<'pending' | 'paid'>('paid');
  const [shippingDeductions, setShippingDeductions] = useState('0');
  const [netOverride, setNetOverride] = useState('');
  const [saving, setSaving] = useState(false);

  const selectedMerchant = partyType === 'merchant' ? merchants.find((m) => m.id === partyId) : undefined;
  const selectedAffiliate = partyType === 'affiliate' ? affiliates.find((a) => a.id === partyId) : undefined;

  const autoCalc = useMemo(() => {
    if (partyType === 'merchant' && selectedMerchant) {
      const delivered = orders.filter((o) => o.merchantId === selectedMerchant.id && o.status === 'Delivered');
      const grossSales = delivered.reduce((s, o) => s + (o.subtotal || 0), 0);
      const affiliateCommissions = delivered.reduce((s, o) => s + (o.totalAffiliateCommission || 0), 0);
      const platformFees = delivered.reduce((s, o) => s + (o.totalPlatformFee || 0), 0);
      const ship = delivered.filter((o) => o.shippingMode === 'platform').reduce((s, o) => s + (o.shippingCost || 0), 0);
      return { grossSales, affiliateCommissions, platformFees, ship, net: Math.max(0, grossSales - affiliateCommissions - platformFees - ship) };
    }
    if (partyType === 'affiliate' && selectedAffiliate) {
      const delivered = orders.filter((o) => o.affiliateUid === selectedAffiliate.userUid && o.status === 'Delivered');
      const grossSales = delivered.reduce((s, o) => s + (o.subtotal || 0), 0);
      const affiliateCommissions = delivered.reduce((s, o) => s + (o.totalAffiliateCommission || 0), 0);
      return { grossSales, affiliateCommissions, platformFees: 0, ship: 0, net: affiliateCommissions };
    }
    return { grossSales: 0, affiliateCommissions: 0, platformFees: 0, ship: 0, net: 0 };
  }, [partyType, selectedMerchant, selectedAffiliate, orders]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const partyName = selectedMerchant?.businessName || selectedAffiliate?.fullName || '';
    const partyUid = selectedMerchant?.ownerUid || selectedAffiliate?.userUid || '';
    if (!partyName || !partyUid) {
      showToast('اختر تاجراً أو مسوقاً أولاً', 'error');
      return;
    }
    const shipDed = Number(shippingDeductions) || 0;
    const finalNet = netOverride.trim() ? Number(netOverride) : Math.max(0, autoCalc.net - shipDed);
    setSaving(true);
    try {
      await adminCreateSettlement({
        partyType,
        partyId,
        partyUid,
        partyName,
        grossSales: autoCalc.grossSales,
        affiliateCommissions: autoCalc.affiliateCommissions,
        platformFees: autoCalc.platformFees,
        shippingDeductions: shipDed || autoCalc.ship,
        netAmount: finalNet,
        reference,
        note,
        status,
        adminUid,
        adminEmail,
      });
      onSaved();
    } catch {
      showToast('تعذر تسجيل التسوية', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell title="تسجيل تسوية مالية جديدة" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-[#26324B] font-medium">نوع الجهة</span>
            <select
              value={partyType}
              onChange={(e) => {
                const next = e.target.value as 'merchant' | 'affiliate';
                setPartyType(next);
                setPartyId(next === 'merchant' ? merchants[0]?.id || '' : affiliates[0]?.id || '');
              }}
              className={inputCls}
            >
              <option value="merchant">تاجر</option>
              <option value="affiliate">مسوق</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[#26324B] font-medium">اختر الحساب</span>
            <select value={partyId} onChange={(e) => setPartyId(e.target.value)} className={inputCls}>
              {partyType === 'merchant'
                ? merchants.map((m) => <option key={m.id} value={m.id}>{m.businessName}</option>)
                : affiliates.map((a) => <option key={a.id} value={a.id}>{a.fullName}</option>)}
            </select>
          </label>
        </div>

        <div className="p-3.5 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3] grid grid-cols-2 gap-2">
          <p className="text-[#55607A]">مبيعات مسلّمة: <span className="text-[#26324B] font-mono-num font-semibold">{formatEGP(autoCalc.grossSales)}</span></p>
          <p className="text-[#55607A]">صافي مقترح: <span className="text-[#16A36A] font-mono-num font-bold">{formatEGP(autoCalc.net)}</span></p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-[#26324B] font-medium">خصومات شحن إضافية</span>
            <input type="number" min={0} value={shippingDeductions} onChange={(e) => setShippingDeductions(e.target.value)} className={inputCls} />
          </label>
          <label className="space-y-1">
            <span className="text-[#26324B] font-medium">صافي التسوية (اختياري)</span>
            <input type="number" min={0} placeholder={String(autoCalc.net)} value={netOverride} onChange={(e) => setNetOverride(e.target.value)} className={inputCls} />
          </label>
          <label className="space-y-1">
            <span className="text-[#26324B] font-medium">رقم المرجع البنكي / الإيصال</span>
            <input value={reference} onChange={(e) => setReference(e.target.value)} className={inputCls} dir="ltr" />
          </label>
          <label className="space-y-1">
            <span className="text-[#26324B] font-medium">الحالة</span>
            <select value={status} onChange={(e) => setStatus(e.target.value as 'pending' | 'paid')} className={inputCls}>
              <option value="paid">مدفوعة</option>
              <option value="pending">معلقة</option>
            </select>
          </label>
        </div>
        <label className="block space-y-1">
          <span className="text-[#26324B] font-medium">ملاحظة</span>
          <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} className={inputCls} />
        </label>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 ds-btn-secondary cursor-pointer">
            إلغاء
          </button>
          <button type="submit" disabled={saving} className="px-5 py-2 ds-btn-primary cursor-pointer">
            {saving ? 'جارٍ الحفظ...' : 'حفظ التسوية'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function PlatformSettingsForm({
  config,
  adminUid,
  adminEmail,
  onSaved,
}: {
  config: {
    minWithdrawalAmount: number;
    defaultPlatformFeePercent: number;
    defaultShippingCost: number;
    withdrawalMethodsLabel: string;
    supportPhone: string;
    supportEmail: string;
  };
  adminUid: string;
  adminEmail: string;
  onSaved: () => void;
}) {
  const { showToast } = usePlatform();
  const [minWithdrawalAmount, setMinWithdrawalAmount] = useState(String(config.minWithdrawalAmount));
  const [defaultPlatformFeePercent, setDefaultPlatformFeePercent] = useState(String(config.defaultPlatformFeePercent));
  const [defaultShippingCost, setDefaultShippingCost] = useState(String(config.defaultShippingCost));
  const [withdrawalMethodsLabel, setWithdrawalMethodsLabel] = useState(config.withdrawalMethodsLabel);
  const [supportPhone, setSupportPhone] = useState(config.supportPhone);
  const [supportEmail, setSupportEmail] = useState(config.supportEmail);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await adminSavePlatformConfig(
        {
          minWithdrawalAmount: Number(minWithdrawalAmount) || 0,
          defaultPlatformFeePercent: Number(defaultPlatformFeePercent) || 0,
          defaultShippingCost: Number(defaultShippingCost) || 0,
          withdrawalMethodsLabel,
          supportPhone,
          supportEmail,
        },
        adminUid,
        adminEmail
      );
      onSaved();
    } catch {
      showToast('تعذر حفظ الإعدادات', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="ds-card p-6 space-y-5 max-w-3xl">
      <h2 className="text-lg font-bold text-[#26324B]">إعدادات المنصة المالية والتواصل</h2>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
        <label className="space-y-1.5">
          <span className="text-[#26324B] font-medium">الحد الأدنى للسحب (ج.م)</span>
          <input type="number" min={0} value={minWithdrawalAmount} onChange={(e) => setMinWithdrawalAmount(e.target.value)} className={inputCls} />
        </label>
        <label className="space-y-1.5">
          <span className="text-[#26324B] font-medium">نسبة المنصة الافتراضية (%)</span>
          <input type="number" min={0} max={50} step={0.5} value={defaultPlatformFeePercent} onChange={(e) => setDefaultPlatformFeePercent(e.target.value)} className={inputCls} />
        </label>
        <label className="space-y-1.5">
          <span className="text-[#26324B] font-medium">تكلفة الشحن الافتراضية (ج.م)</span>
          <input type="number" min={0} value={defaultShippingCost} onChange={(e) => setDefaultShippingCost(e.target.value)} className={inputCls} />
        </label>
      </div>
      <label className="block space-y-1.5 text-xs">
        <span className="text-[#26324B] font-medium">وسائل السحب المتاحة (نص وصفي)</span>
        <input value={withdrawalMethodsLabel} onChange={(e) => setWithdrawalMethodsLabel(e.target.value)} className={inputCls} />
      </label>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <label className="space-y-1.5">
          <span className="text-[#26324B] font-medium">هاتف الدعم الفني</span>
          <input value={supportPhone} onChange={(e) => setSupportPhone(e.target.value)} className={inputCls} dir="ltr" />
        </label>
        <label className="space-y-1.5">
          <span className="text-[#26324B] font-medium">البريد الإلكتروني للدعم</span>
          <input type="email" value={supportEmail} onChange={(e) => setSupportEmail(e.target.value)} className={inputCls} dir="ltr" />
        </label>
      </div>
      <button type="submit" disabled={saving} className="px-6 py-2.5 text-sm ds-btn-primary cursor-pointer">
        {saving ? 'جارٍ الحفظ...' : 'حفظ الإعدادات'}
      </button>
    </form>
  );
}
