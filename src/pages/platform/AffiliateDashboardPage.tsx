import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Clock,
  Compass,
  Copy,
  Download,
  ExternalLink,
  Gift,
  LayoutDashboard,
  LifeBuoy,
  Link2,
  MousePointerClick,
  Package,
  Percent,
  PlusCircle,
  Search,
  Settings,
  Share2,
  ShoppingBag,
  Sparkles,
  Store,
  TrendingUp,
  Wallet,
  XCircle,
} from 'lucide-react';
import { AffiliatePerformanceCharts } from '../../components/platform/AffiliateCharts';
import { AffiliatePricingPanel } from '../../components/platform/AffiliatePricingPanel';
import { AffiliateReferralsSection, AffiliateSupportSection } from '../../components/platform/AffiliateSections';
import { BrandLogoMark } from '../../components/platform/BrandLogo';
import { DashboardLayout, KpiBlock } from '../../components/platform/DashboardLayout';
import {
  ApprovalStatusLabel,
  CommissionStatusLabel,
  MediaImage,
  OrderStatusLabel,
  WithdrawalStatusLabel,
} from '../../components/platform/StatusLabel';
import {
  COMMISSION_STATUS_LABELS,
  downloadCsvReport,
  EGYPT_GOVERNORATES,
  formatDateAr,
  formatDateTimeAr,
  formatEGP,
  getExtraProductCategories,
  getSectionBySlugOrCategory,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYOUT_METHOD_LABELS,
  PLATFORM_SECTIONS,
  productMatchesSection,
  SHIPPING_MODE_LABELS,
  WITHDRAWAL_STATUS_LABELS,
} from '../../platform/constants';
import {
  AFFILIATE_CART_EVENT,
  clearAffiliateCart,
  getAffiliateCart,
  removeFromAffiliateCart,
  type AffiliateCartItem,
} from '../../platform/affiliateCart';
import { deriveAffiliateLedger, resolveProductPricing } from '../../platform/ledger';
import {
  createAffiliateOrderAtomic,
  createOrGetAffiliateLink,
  markAllNotificationsRead,
  markPlatformNotificationRead,
  submitAffiliateApplication,
  submitAffiliateWithdrawalAtomic,
  toggleAffiliateSavedProduct,
} from '../../platform/operations';
import { usePlatform } from '../../platform/PlatformContext';
import type { CommissionStatus, MvProduct, OrderStatus, PaymentMethod, PayoutMethod } from '../../platform/types';

type AffiliateTab =
  | 'overview'
  | 'products'
  | 'saved'
  | 'explore'
  | 'orders'
  | 'sales'
  | 'wallet'
  | 'referrals'
  | 'notifications'
  | 'profile'
  | 'support'
  | 'new-order';

function normalizeInitialTab(raw: string | null): AffiliateTab {
  if (raw === 'earnings') return 'wallet';
  const valid: AffiliateTab[] = [
    'overview',
    'products',
    'saved',
    'explore',
    'orders',
    'sales',
    'wallet',
    'referrals',
    'notifications',
    'profile',
    'support',
    'new-order',
  ];
  return valid.includes(raw as AffiliateTab) ? (raw as AffiliateTab) : 'overview';
}

export function AffiliateDashboardPage() {
  const {
    user,
    affiliateProfile,
    isApprovedAffiliate,
    isAdmin,
    publicProducts,
    productMedia,
    orders,
    commissions,
    withdrawals,
    notifications,
    savedProducts,
    affiliateLinks,
    referrals,
    supportTickets,
    platformConfig,
    referralConfig,
    currentPath,
    signInWithGoogle,
    authBusy,
    navigate,
    showToast,
  } = usePlatform();

  const urlParams = new URLSearchParams(currentPath.split('?')[1] || '');
  const initialTab = normalizeInitialTab(urlParams.get('tab'));
  const initialProductId = urlParams.get('productId') || '';
  const initialCustomPrice = urlParams.get('customPrice') || '';

  const [activeTab, setActiveTab] = useState<AffiliateTab>(initialTab);
  const [selectedProductId, setSelectedProductId] = useState(initialProductId);
  const [customPriceInput, setCustomPriceInput] = useState(initialCustomPrice);
  const [cartItems, setCartItems] = useState<AffiliateCartItem[]>(() => getAffiliateCart());
  const [productSearch, setProductSearch] = useState('');
  const [productCategory, setProductCategory] = useState('all');
  const [selectedMerchantFilter, setSelectedMerchantFilter] = useState('all');
  const [mediaModalProduct, setMediaModalProduct] = useState<MvProduct | null>(null);
  const [linkBusyId, setLinkBusyId] = useState<string | null>(null);
  const [saveBusyId, setSaveBusyId] = useState<string | null>(null);

  // Orders & sales filter state
  const [ordersSearch, setOrdersSearch] = useState('');
  const [ordersStatusFilter, setOrdersStatusFilter] = useState<'all' | OrderStatus>('all');
  const [salesSearch, setSalesSearch] = useState('');
  const [salesOrderStatus, setSalesOrderStatus] = useState<'all' | OrderStatus>('all');
  const [salesCommissionStatus, setSalesCommissionStatus] = useState<'all' | CommissionStatus>('all');
  const [notifFilter, setNotifFilter] = useState<'all' | 'unread'>('all');

  // Order form state
  const [orderQty, setOrderQty] = useState(1);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAltPhone, setCustomerAltPhone] = useState('');
  const [governorate, setGovernorate] = useState('القاهرة');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [notes, setNotes] = useState('');
  const [submittingOrder, setSubmittingOrder] = useState(false);

  useEffect(() => {
    const syncCart = () => setCartItems(getAffiliateCart());
    window.addEventListener(AFFILIATE_CART_EVENT, syncCart);
    return () => window.removeEventListener(AFFILIATE_CART_EVENT, syncCart);
  }, []);

  useEffect(() => {
    const qs = new URLSearchParams(currentPath.split('?')[1] || '');
    const pid = qs.get('productId');
    const cp = qs.get('customPrice');
    if (pid) setSelectedProductId(pid);
    if (cp !== null) setCustomPriceInput(cp);
  }, [currentPath]);

  // Withdrawal form state
  const [wMethod, setWMethod] = useState<PayoutMethod>(affiliateProfile?.payoutMethod || 'mobile_wallet');
  const [wBeneficiary, setWBeneficiary] = useState(affiliateProfile?.fullName || '');
  const [wDetails, setWDetails] = useState(affiliateProfile?.payoutDetails || '');
  const [submittingWithdrawal, setSubmittingWithdrawal] = useState(false);

  // Profile edit state
  const [pPhone, setPPhone] = useState(affiliateProfile?.phone || '');
  const [pChannels, setPChannels] = useState(affiliateProfile?.marketingChannels || '');
  const [pGov, setPGov] = useState(affiliateProfile?.governorate || 'القاهرة');
  const [pPayoutMethod, setPPayoutMethod] = useState<PayoutMethod>(affiliateProfile?.payoutMethod || 'mobile_wallet');
  const [pPayoutDetails, setPPayoutDetails] = useState(affiliateProfile?.payoutDetails || '');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (!affiliateProfile) return;
    setWMethod(affiliateProfile.payoutMethod || 'mobile_wallet');
    setWBeneficiary((prev) => prev || affiliateProfile.fullName || '');
    setWDetails((prev) => prev || affiliateProfile.payoutDetails || '');
    setPPhone(affiliateProfile.phone || '');
    setPChannels(affiliateProfile.marketingChannels || '');
    setPGov(affiliateProfile.governorate || 'القاهرة');
    setPPayoutMethod(affiliateProfile.payoutMethod || 'mobile_wallet');
    setPPayoutDetails(affiliateProfile.payoutDetails || '');
  }, [affiliateProfile]);

  const ledger = useMemo(() => deriveAffiliateLedger(commissions, withdrawals), [commissions, withdrawals]);

  const savedProductIds = useMemo(() => new Set(savedProducts.map((s) => s.productId)), [savedProducts]);
  const savedProductList = useMemo(
    () => publicProducts.filter((p) => savedProductIds.has(p.id)),
    [publicProducts, savedProductIds]
  );

  const linkByProductId = useMemo(() => {
    const map = new Map<string, (typeof affiliateLinks)[number]>();
    for (const l of affiliateLinks) {
      map.set(l.productId, l);
    }
    return map;
  }, [affiliateLinks]);

  const ordersCountByProductId = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of orders) {
      if (o.status === 'Cancelled' || o.status === 'Returned') continue;
      map.set(o.productId, (map.get(o.productId) || 0) + 1);
    }
    return map;
  }, [orders]);

  const totalClicks = useMemo(
    () => affiliateLinks.reduce((sum, l) => sum + (l.clicksCount || 0), 0),
    [affiliateLinks]
  );

  const orderStats = useMemo(() => {
    const total = orders.length;
    const underReview = orders.filter((o) =>
      ['New', 'Pending Confirmation', 'Confirmed', 'Processing', 'Shipped', 'Out for Delivery'].includes(o.status)
    ).length;
    const delivered = orders.filter((o) => o.status === 'Delivered').length;
    const cancelled = orders.filter((o) => o.status === 'Cancelled' || o.status === 'Returned').length;
    const totalSales = orders
      .filter((o) => o.status !== 'Cancelled' && o.status !== 'Returned')
      .reduce((s, o) => s + (o.subtotal || 0), 0);
    const totalCommissionsEarned = commissions
      .filter((c) => c.status !== 'rejected')
      .reduce((s, c) => s + (c.amount || 0), 0);
    const conversionRate = totalClicks > 0 ? ((total / totalClicks) * 100).toFixed(1) : '0.0';

    return {
      total,
      underReview,
      delivered,
      cancelled,
      totalSales,
      totalCommissionsEarned,
      conversionRate,
    };
  }, [orders, commissions, totalClicks]);

  const merchantShowcases = useMemo(() => {
    const map = new Map<
      string,
      {
        merchantId: string;
        merchantName: string;
        productsCount: number;
        maxCommission: number;
        categories: Set<string>;
        sampleImage?: string;
      }
    >();
    for (const p of publicProducts) {
      const existing = map.get(p.merchantId) || {
        merchantId: p.merchantId,
        merchantName: p.merchantName,
        productsCount: 0,
        maxCommission: 0,
        categories: new Set<string>(),
        sampleImage: p.imageUrl,
      };
      existing.productsCount += 1;
      existing.maxCommission = Math.max(existing.maxCommission, p.affiliateCommission || 0);
      if (p.category) existing.categories.add(p.category);
      if (!existing.sampleImage && p.imageUrl) existing.sampleImage = p.imageUrl;
      map.set(p.merchantId, existing);
    }
    return Array.from(map.values()).sort((a, b) => b.productsCount - a.productsCount);
  }, [publicProducts]);

  const selectedProduct = publicProducts.find((p) => p.id === selectedProductId) || publicProducts[0] || null;
  const orderPricing = useMemo(() => {
    if (!selectedProduct) return null;
    const raw = customPriceInput.trim();
    const parsed = raw !== '' && Number.isFinite(Number(raw)) ? Number(raw) : null;
    return resolveProductPricing(selectedProduct, parsed);
  }, [selectedProduct, customPriceInput]);
  const extraCategories = useMemo(
    () => getExtraProductCategories(publicProducts.map((p) => p.category)),
    [publicProducts]
  );

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return publicProducts.filter((p) => {
      if (selectedMerchantFilter !== 'all' && p.merchantId !== selectedMerchantFilter) return false;
      if (!productMatchesSection(p.category, productCategory)) return false;
      if (!q) return true;
      const sec = getSectionBySlugOrCategory(p.category);
      return (
        p.nameAr.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.merchantName.toLowerCase().includes(q) ||
        (sec ? sec.labelAr.toLowerCase().includes(q) : false)
      );
    });
  }, [publicProducts, productSearch, productCategory, selectedMerchantFilter]);

  const filteredOrders = useMemo(() => {
    const q = ordersSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (ordersStatusFilter !== 'all' && o.status !== ordersStatusFilter) return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.productName.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.merchantName.toLowerCase().includes(q)
      );
    });
  }, [orders, ordersSearch, ordersStatusFilter]);

  const salesRows = useMemo(() => {
    const q = salesSearch.trim().toLowerCase();
    return orders
      .map((o) => ({
        order: o,
        commission: commissions.find((c) => c.orderId === o.id) || null,
      }))
      .filter(({ order, commission }) => {
        if (salesOrderStatus !== 'all' && order.status !== salesOrderStatus) return false;
        if (salesCommissionStatus !== 'all' && commission?.status !== salesCommissionStatus) return false;
        if (!q) return true;
        return (
          order.orderNumber.toLowerCase().includes(q) ||
          order.productName.toLowerCase().includes(q) ||
          order.merchantName.toLowerCase().includes(q)
        );
      });
  }, [orders, commissions, salesSearch, salesOrderStatus, salesCommissionStatus]);

  const walletTransactions = useMemo(() => {
    const items: Array<{
      id: string;
      kind: 'commission' | 'withdrawal';
      title: string;
      amount: number;
      statusLabel: string;
      dateMs: number;
      dateText: string;
      note: string;
    }> = [];
    for (const c of commissions) {
      items.push({
        id: `c-${c.id}`,
        kind: 'commission',
        title: `عمولة طلب #${c.orderNumber}`,
        amount: c.amount,
        statusLabel: COMMISSION_STATUS_LABELS[c.status] || c.status,
        dateMs: c.createdAt?.toMillis?.() || 0,
        dateText: formatDateTimeAr(c.createdAt),
        note: c.reason || '',
      });
    }
    for (const w of withdrawals) {
      items.push({
        id: `w-${w.id}`,
        kind: 'withdrawal',
        title: `طلب سحب (${PAYOUT_METHOD_LABELS[w.method]})`,
        amount: -w.amount,
        statusLabel: WITHDRAWAL_STATUS_LABELS[w.status] || w.status,
        dateMs: w.createdAt?.toMillis?.() || 0,
        dateText: formatDateTimeAr(w.createdAt),
        note: w.transferReference || w.adminNote || w.accountDetails || '',
      });
    }
    return items.sort((a, b) => b.dateMs - a.dateMs);
  }, [commissions, withdrawals]);

  const unreadNotifsCount = useMemo(() => notifications.filter((n) => !n.isRead).length, [notifications]);
  const visibleNotifications = useMemo(
    () => (notifFilter === 'unread' ? notifications.filter((n) => !n.isRead) : notifications),
    [notifications, notifFilter]
  );

  if (!user) {
    return (
      <div className="min-h-screen bg-[#F7F8FF] flex items-center justify-center p-4" dir="rtl">
        <div className="max-w-md w-full ds-card p-8 text-center space-y-4">
          <BrandLogoMark size={46} className="mx-auto" idPrefix="aff-auth" />
          <p className="text-xs font-bold text-[#7657E8]">لوحة المسوق</p>
          <h1 className="text-2xl font-extrabold text-[#20254A]">يرجى تسجيل الدخول أولاً</h1>
          <button
            type="button"
            disabled={authBusy}
            onClick={() => signInWithGoogle()}
            className="w-full py-3 text-sm ds-btn-primary cursor-pointer"
          >
            {authBusy ? 'جارٍ الدخول...' : 'الدخول عبر حساب Google'}
          </button>
        </div>
      </div>
    );
  }

  if (!affiliateProfile && !isAdmin) {
    return (
      <div className="min-h-screen bg-[#F7F8FF] flex items-center justify-center p-4" dir="rtl">
        <div className="max-w-md w-full ds-card p-8 text-center space-y-4">
          <BrandLogoMark size={46} className="mx-auto" idPrefix="aff-noacc" />
          <h1 className="text-2xl font-extrabold text-[#20254A]">لا يوجد حساب مسوق مرتبط</h1>
          <p className="text-sm text-[#55607A]">قدّم طلب الانضمام كمسوق أولاً ليتم اعتماده من الإدارة.</p>
          <button
            type="button"
            onClick={() => navigate('/join-affiliate')}
            className="w-full py-3 text-sm ds-btn-primary cursor-pointer"
          >
            تقديم طلب انضمام كمسوق
          </button>
        </div>
      </div>
    );
  }

  const canCreateOrder = isApprovedAffiliate || isAdmin;

  const copyText = (txt: string, label: string) => {
    navigator.clipboard?.writeText(txt);
    showToast(`تم نسخ ${label}`, 'success');
  };

  const handleToggleSave = async (product: MvProduct) => {
    if (!user) return;
    setSaveBusyId(product.id);
    const isSaved = savedProductIds.has(product.id);
    try {
      await toggleAffiliateSavedProduct({
        affiliateUid: user.uid,
        productId: product.id,
        save: !isSaved,
      });
      showToast(isSaved ? 'تمت إزالة المنتج من المحفوظات' : 'تم حفظ المنتج في قائمتك', 'success');
    } catch {
      showToast('تعذر تحديث المحفوظات', 'error');
    } finally {
      setSaveBusyId(null);
    }
  };

  const handleGenerateAndCopyLink = async (product: MvProduct) => {
    if (!canCreateOrder) {
      showToast('تُفعّل روابط التسويق بعد اعتماد حسابك من الإدارة.', 'error');
      return;
    }
    setLinkBusyId(product.id);
    try {
      const link = await createOrGetAffiliateLink({ affiliateUid: user.uid, product });
      const url = `${window.location.origin}/p/${link.id}`;
      copyText(url, 'الرابط التسويقي');
    } catch {
      showToast('تعذر إنشاء الرابط التسويقي', 'error');
    } finally {
      setLinkBusyId(null);
    }
  };

  const handleShareLink = async (product: MvProduct) => {
    if (!canCreateOrder) {
      showToast('تُفعّل روابط التسويق بعد اعتماد حسابك من الإدارة.', 'error');
      return;
    }
    setLinkBusyId(product.id);
    try {
      const link = await createOrGetAffiliateLink({ affiliateUid: user.uid, product });
      const url = `${window.location.origin}/p/${link.id}`;
      if (navigator.share) {
        await navigator.share({
          title: product.nameAr,
          text: `${product.nameAr} — ${formatEGP(product.salePrice)}`,
          url,
        });
      } else {
        copyText(url, 'الرابط التسويقي');
      }
    } catch {
      // ignore cancelled share
    } finally {
      setLinkBusyId(null);
    }
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCreateOrder) {
      showToast('لا يمكن تسجيل الطلبات قبل اعتماد حسابك كمسوق من الإدارة.', 'error');
      return;
    }
    if (!selectedProduct || !orderPricing) {
      showToast('يرجى اختيار منتج معتمد', 'error');
      return;
    }
    if (!orderPricing.isCustomPriceValid) {
      showToast(orderPricing.validationError || 'سعر البيع المخصص غير صالح.', 'error');
      return;
    }
    const customSalePrice = orderPricing.customPriceApplied ? orderPricing.effectiveSalePrice : null;
    setSubmittingOrder(true);
    try {
      const res = await createAffiliateOrderAtomic({
        product: selectedProduct,
        affiliateUid: user.uid,
        affiliateName: affiliateProfile?.fullName || user.displayName || 'مسوق',
        actorEmail: user.email || '',
        actorRole: isAdmin && !isApprovedAffiliate ? 'admin' : 'affiliate',
        quantity: orderQty,
        customerName,
        customerPhone,
        customerAltPhone,
        governorate,
        city,
        address,
        paymentMethod,
        notes,
        customSalePrice,
      });
      showToast(`تم تسجيل الطلب بنجاح برقم ${res.orderNumber}`, 'success');
      setCustomerName('');
      setCustomerPhone('');
      setCustomerAltPhone('');
      setCity('');
      setAddress('');
      setNotes('');
      setOrderQty(1);
      setCustomPriceInput('');
      setActiveTab('orders');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تسجيل الطلب', 'error');
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleRequestWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCreateOrder) {
      showToast('حسابك غير معتمد بعد.', 'error');
      return;
    }
    setSubmittingWithdrawal(true);
    try {
      await submitAffiliateWithdrawalAtomic({
        affiliateUid: user.uid,
        affiliateName: affiliateProfile?.fullName || user.displayName || 'مسوق',
        actorEmail: user.email || '',
        commissions: ledger.unreservedAvailableCommissions,
        method: wMethod,
        beneficiaryName: wBeneficiary || affiliateProfile?.fullName || '',
        accountDetails: wDetails || affiliateProfile?.payoutDetails || '',
        minWithdrawalAmount: platformConfig.minWithdrawalAmount,
      });
      showToast('تم إرسال طلب السحب وقفل الرصيد المخصص له لمنع التكرار', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تقديم طلب السحب', 'error');
    } finally {
      setSubmittingWithdrawal(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!affiliateProfile) return;
    setSavingProfile(true);
    try {
      await submitAffiliateApplication({
        uid: user.uid,
        email: affiliateProfile.email,
        fullName: affiliateProfile.fullName,
        phone: pPhone || affiliateProfile.phone,
        governorate: pGov || affiliateProfile.governorate,
        marketingChannels: pChannels || affiliateProfile.marketingChannels,
        experienceNote: affiliateProfile.experienceNote,
        payoutMethod: pPayoutMethod,
        payoutDetails: pPayoutDetails,
        isUpdate: true,
      });
      showToast('تم تحديث بيانات حساب المسوق', 'success');
    } catch {
      showToast('تعذر تحديث البيانات', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleExportSales = () => {
    const headers = [
      'رقم الطلب',
      'اسم المنتج',
      'اسم التاجر',
      'تاريخ الطلب',
      'قيمة الطلب',
      'عمولة المسوق',
      'حالة الطلب',
      'حالة العمولة',
    ];
    const rows = salesRows.map(({ order, commission }) => [
      order.orderNumber,
      order.productName,
      order.merchantName,
      formatDateAr(order.createdAt),
      order.totalAmount,
      order.totalAffiliateCommission,
      ORDER_STATUS_LABELS[order.status] || order.status,
      commission ? COMMISSION_STATUS_LABELS[commission.status] || commission.status : '—',
    ]);
    downloadCsvReport(`memostore-affiliate-sales-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
    showToast('تم تصدير تقرير المبيعات والأرباح', 'success');
  };

  // Exact 11 items + pinned "تسجيل الخروج" in DashboardLayout = 12 sidebar items
  const navItems = [
    { key: 'overview', label: 'لوحة التحكم', icon: LayoutDashboard },
    { key: 'products', label: 'المنتجات', icon: Package },
    { key: 'saved', label: 'المحفوظات', icon: Bookmark, badgeCount: savedProductList.length || undefined },
    { key: 'explore', label: 'استعراض المنتجات والتجار', icon: Compass },
    { key: 'orders', label: 'طلباتي', icon: ShoppingBag, badgeCount: orderStats.total || undefined },
    { key: 'sales', label: 'المبيعات والأرباح', icon: TrendingUp },
    { key: 'wallet', label: 'المحفظة والسحب', icon: Wallet },
    { key: 'referrals', label: 'رابط الدعوة والإحالات', icon: Gift },
    { key: 'notifications', label: 'الإشعارات', icon: Bell, badgeCount: unreadNotifsCount || undefined },
    { key: 'profile', label: 'الإعدادات', icon: Settings },
    { key: 'support', label: 'التواصل مع الدعم', icon: LifeBuoy },
    { key: 'memo-ai', label: 'مساعد Memo AI', icon: Sparkles },
  ];

  const renderProductCard = (p: MvProduct) => {
    const isSaved = savedProductIds.has(p.id);
    const link = linkByProductId.get(p.id);
    const productOrders = ordersCountByProductId.get(p.id) || 0;
    return (
      <div key={p.id} className="ds-card-interactive overflow-hidden flex flex-col">
        <div className="aspect-[4/3] w-full bg-[#F1F3FA] relative overflow-hidden">
          <MediaImage src={p.imageUrl} alt={p.nameAr} fallbackTitle={p.nameAr} className="w-full h-full object-cover" />
          <button
            type="button"
            disabled={saveBusyId === p.id}
            onClick={() => handleToggleSave(p)}
            aria-label={isSaved ? 'إزالة من المحفوظات' : 'حفظ المنتج'}
            className={`absolute top-3 left-3 w-9 h-9 rounded-xl flex items-center justify-center shadow-sm border cursor-pointer transition-colors ${
              isSaved
                ? 'bg-[#3346D3] text-white border-[#3346D3]'
                : 'bg-white/95 text-[#55607A] border-[#E7EAF3] hover:text-[#3346D3]'
            }`}
          >
            {isSaved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
          </button>
        </div>

        <div className="p-5 flex-1 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs text-[#7B849A]">
              <span className="truncate">{p.merchantName}</span>
              <span className="shrink-0 text-[#3346D3] font-medium">{p.category}</span>
            </div>
            <h3 className="text-base font-bold text-[#26324B] line-clamp-2">{p.nameAr}</h3>
            <p className="text-xs text-[#55607A]">
              {p.stock > 0 ? `متوفر (${p.stock})` : 'نفذ المخزون'} · {SHIPPING_MODE_LABELS[p.shippingMode]}
            </p>
          </div>

          <AffiliatePricingPanel
            product={p}
            variant="compact"
            showInlineLinkStats={link ? { clicks: link.clicksCount, orders: productOrders } : null}
            onQuickOrder={(customPrice) => {
              setSelectedProductId(p.id);
              setCustomPriceInput(customPrice !== null ? String(customPrice) : '');
              setActiveTab('new-order');
            }}
          />

          <div className="flex items-center justify-between gap-2 text-[11px] pt-1">
            <button
              type="button"
              onClick={() => setMediaModalProduct(p)}
              className="text-[#3346D3] hover:text-[#20254A] font-semibold cursor-pointer"
            >
              المواد والنصوص التسويقية
            </button>
            <button
              type="button"
              disabled={linkBusyId === p.id || !canCreateOrder}
              onClick={() => handleShareLink(p)}
              className="inline-flex items-center gap-1 text-[#55607A] hover:text-[#3346D3] font-semibold cursor-pointer disabled:opacity-50"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>مشاركة</span>
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <DashboardLayout
      roleTitle="لوحة المسوّق"
      accountSubtitle={affiliateProfile?.fullName || user.displayName || user.email || ''}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={(key) => {
        if (key === 'memo-ai') {
          navigate('/memo-ai');
          return;
        }
        setActiveTab(normalizeInitialTab(key));
      }}
      headerActions={
        <button
          type="button"
          onClick={() => setActiveTab('new-order')}
          className="px-3.5 py-2 text-xs ds-btn-primary inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
        >
          <PlusCircle className="w-4 h-4" />
          <span className="hidden sm:inline">تسجيل طلب</span>
        </button>
      }
    >
      {/* Approval Gate Notice */}
      {!canCreateOrder && affiliateProfile && (
        <div className="mb-6 p-5 rounded-2xl bg-[#E9FAFC] border border-[#27C6DA]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[#3346D3]">
              حالة حساب المسوق: <ApprovalStatusLabel status={affiliateProfile.status} />
            </p>
            <p className="text-xs text-[#26324B]">
              لا يمكنك تسجيل طلبات العملاء أو إنشاء الروابط التسويقية قبل موافقة إدارة المنصة على حسابك.
            </p>
          </div>
          {affiliateProfile.rejectionReason && (
            <p className="text-xs font-medium text-[#E5484D]">السبب: {affiliateProfile.rejectionReason}</p>
          )}
        </div>
      )}

      {/* 1. OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            <KpiBlock label="إجمالي المبيعات" value={formatEGP(orderStats.totalSales)} tone="primary" icon={TrendingUp} />
            <KpiBlock label="إجمالي الطلبات" value={orderStats.total} tone="info" icon={ShoppingBag} />
            <KpiBlock label="طلبات قيد المراجعة" value={orderStats.underReview} tone="warning" icon={Clock} />
            <KpiBlock label="الطلبات المكتملة" value={orderStats.delivered} tone="success" icon={CheckCircle2} />
            <KpiBlock label="الطلبات الملغاة" value={orderStats.cancelled} tone="danger" icon={XCircle} />
            <KpiBlock label="إجمالي العمولات" value={formatEGP(orderStats.totalCommissionsEarned)} tone="violet" icon={TrendingUp} />
            <KpiBlock label="الأرباح المعلقة" value={formatEGP(ledger.pending + ledger.underReview)} tone="warning" icon={Clock} />
            <KpiBlock label="الرصيد المتاح للسحب" value={formatEGP(ledger.availableUnreserved)} tone="success" icon={Wallet} />
            <KpiBlock label="نقرات الروابط التسويقية" value={totalClicks} tone="info" icon={MousePointerClick} />
            <KpiBlock label="معدل التحويل" value={`${orderStats.conversionRate}%`} tone="primary" icon={Percent} />
          </div>

          <AffiliatePerformanceCharts orders={orders} commissions={commissions} />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="ds-card p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h3 className="text-base font-bold text-[#26324B]">ابدأ بتسويق المنتجات المعتمدة</h3>
                <p className="text-xs text-[#55607A]">
                  أنشئ رابطك التسويقي الخاص لكل منتج وتابع النقرات وسجّل الطلبات مباشرة.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('products')}
                className="px-5 py-2.5 text-xs ds-btn-primary whitespace-nowrap cursor-pointer"
              >
                استعراض المنتجات
              </button>
            </div>
            <div className="ds-card p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h3 className="text-base font-bold text-[#26324B]">هل لديك طلب عميل جاهز؟</h3>
                <p className="text-xs text-[#55607A]">
                  سجّل بيانات العميل مباشرة وسيتم تثبيت عمولتك تلقائياً على الطلب.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('new-order')}
                className="px-5 py-2.5 text-xs ds-btn-violet whitespace-nowrap cursor-pointer"
              >
                تسجيل طلب جديد
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. PRODUCTS */}
      {activeTab === 'products' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-[#26324B]">الكتالوج المركزي للمنتجات ({filteredProducts.length})</h2>
              <p className="text-xs text-[#7B849A] mt-0.5">اختر منتجاتك، احفظها، أنشئ رابطك التسويقي الخاص أو سجّل طلبات مباشرة.</p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-[#3346D3] absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="ابحث باسم المنتج أو التاجر أو القسم..."
                className="w-full pr-9 pl-3 py-2 text-sm ds-input"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => {
                setProductCategory('all');
                setSelectedMerchantFilter('all');
              }}
              className={`px-3.5 py-2 rounded-[10px] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                productCategory === 'all' && selectedMerchantFilter === 'all'
                  ? 'bg-[#3346D3] text-white shadow-sm'
                  : 'bg-white text-[#55607A] hover:text-[#3346D3] border border-[#E7EAF3]'
              }`}
            >
              جميع المنتجات ({publicProducts.length})
            </button>
            {PLATFORM_SECTIONS.map((sec) => {
              const count = publicProducts.filter((p) => productMatchesSection(p.category, sec.slug)).length;
              return (
                <button
                  key={sec.slug}
                  type="button"
                  onClick={() => setProductCategory(sec.slug)}
                  className={`px-3.5 py-2 rounded-[10px] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    productCategory === sec.slug
                      ? 'bg-[#3346D3] text-white shadow-sm'
                      : 'bg-white text-[#55607A] hover:text-[#3346D3] border border-[#E7EAF3]'
                  }`}
                >
                  {sec.labelAr} ({count})
                </button>
              );
            })}
            {extraCategories.map((cat) => {
              const count = publicProducts.filter((p) => p.category === cat).length;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setProductCategory(cat)}
                  className={`px-3.5 py-2 rounded-[10px] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    productCategory === cat
                      ? 'bg-[#3346D3] text-white shadow-sm'
                      : 'bg-white text-[#55607A] hover:text-[#3346D3] border border-[#E7EAF3]'
                  }`}
                >
                  {cat} ({count})
                </button>
              );
            })}
          </div>

          {selectedMerchantFilter !== 'all' && (
            <div className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-[#EEF0FD] border border-[#3346D3]/20 text-xs">
              <span className="font-semibold text-[#3346D3]">
                عرض منتجات التاجر: {merchantShowcases.find((m) => m.merchantId === selectedMerchantFilter)?.merchantName || ''}
              </span>
              <button
                type="button"
                onClick={() => setSelectedMerchantFilter('all')}
                className="font-bold text-[#20254A] hover:text-[#3346D3] cursor-pointer"
              >
                إلغاء التصفية
              </button>
            </div>
          )}

          {filteredProducts.length === 0 ? (
            <div className="ds-card p-12 text-center text-sm text-[#55607A]">
              لا توجد منتجات معتمدة مطابقة لخيارات البحث الحالية.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredProducts.map(renderProductCard)}
            </div>
          )}
        </div>
      )}

      {/* 3. SAVED PRODUCTS */}
      {activeTab === 'saved' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-[#26324B]">المنتجات المحفوظة ({savedProductList.length})</h2>
              <p className="text-xs text-[#7B849A] mt-0.5">قائمة منتجاتك المفضلة لإنشاء روابطها ومشاركتها بسرعة.</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('products')}
              className="px-4 py-2 text-xs ds-btn-secondary cursor-pointer self-start"
            >
              تصفح المزيد من المنتجات
            </button>
          </div>
          {savedProductList.length === 0 ? (
            <div className="ds-card p-12 text-center space-y-3">
              <Bookmark className="w-8 h-8 text-[#7B849A] mx-auto" />
              <p className="text-sm text-[#55607A]">لم تحفظ أي منتجات بعد. اضغط على أيقونة الحفظ على أي منتج لإضافته هنا.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {savedProductList.map(renderProductCard)}
            </div>
          )}
        </div>
      )}

      {/* 4. EXPLORE PRODUCTS & MERCHANTS */}
      {activeTab === 'explore' && (
        <div className="space-y-8">
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-[#26324B]">استعراض التجار والأقسام</h2>
            <p className="text-xs text-[#7B849A]">تصفح كل تاجر معتمد ككيان مستقل داخل الكتالوج الموحد واختر منتجاته للتسويق.</p>
          </div>

          <section className="space-y-4">
            <h3 className="text-base font-bold text-[#26324B] flex items-center gap-2">
              <Store className="w-4 h-4 text-[#3346D3]" />
              <span>التجار المعتمدون ({merchantShowcases.length})</span>
            </h3>
            {merchantShowcases.length === 0 ? (
              <div className="ds-card p-10 text-center text-sm text-[#7B849A]">لا يوجد تجار معتمدون حالياً.</div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {merchantShowcases.map((m) => (
                  <div key={m.merchantId} className="ds-card-interactive p-5 space-y-4">
                    <div className="flex items-start gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-[#EEF0FD] text-[#3346D3] flex items-center justify-center shrink-0">
                        <Store className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-bold text-[#26324B] truncate">{m.merchantName}</h4>
                        <p className="text-xs text-[#7B849A] mt-0.5">{m.productsCount} منتج معتمد</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {Array.from(m.categories).slice(0, 3).map((cat) => (
                        <span key={cat} className="px-2.5 py-1 rounded-lg bg-[#F7F8FF] border border-[#E7EAF3] text-[11px] font-medium text-[#55607A]">
                          {cat}
                        </span>
                      ))}
                    </div>
                    <div className="flex items-center justify-between pt-3 border-t border-[#F1F3FA] text-xs">
                      <span className="text-[#16A36A] font-semibold">أعلى عمولة: {formatEGP(m.maxCommission)}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedMerchantFilter(m.merchantId);
                          setProductCategory('all');
                          setActiveTab('products');
                        }}
                        className="font-bold text-[#3346D3] hover:text-[#7657E8] cursor-pointer"
                      >
                        عرض المنتجات
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-4">
            <h3 className="text-base font-bold text-[#26324B]">تصفح حسب القسم</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {PLATFORM_SECTIONS.map((sec) => {
                const count = publicProducts.filter((p) => productMatchesSection(p.category, sec.slug)).length;
                return (
                  <button
                    key={sec.slug}
                    type="button"
                    onClick={() => {
                      setSelectedMerchantFilter('all');
                      setProductCategory(sec.slug);
                      setActiveTab('products');
                    }}
                    className="ds-card-interactive p-5 text-right space-y-1.5 cursor-pointer"
                  >
                    <p className="text-sm font-bold text-[#26324B]">{sec.labelAr}</p>
                    <p className="text-xs text-[#7B849A]">{count} منتج معتمد</p>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* 5. ORDERS */}
      {activeTab === 'orders' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-xl font-bold text-[#26324B]">طلباتي ({filteredOrders.length})</h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-4 h-4 text-[#3346D3] absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  value={ordersSearch}
                  onChange={(e) => setOrdersSearch(e.target.value)}
                  placeholder="بحث برقم الطلب أو العميل..."
                  className="pr-9 pl-3 py-2 text-xs ds-input w-56"
                />
              </div>
              <select
                value={ordersStatusFilter}
                onChange={(e) => setOrdersStatusFilter(e.target.value as 'all' | OrderStatus)}
                className="px-3 py-2 text-xs ds-input"
              >
                <option value="all">كل الحالات</option>
                {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((st) => (
                  <option key={st} value={st}>{ORDER_STATUS_LABELS[st]}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="ds-card overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="ds-table-head text-xs">
                <tr>
                  <th className="py-3.5 px-4 font-semibold">رقم الطلب</th>
                  <th className="py-3.5 px-4 font-semibold">المنتج</th>
                  <th className="py-3.5 px-4 font-semibold">العميل</th>
                  <th className="py-3.5 px-4 font-semibold">التاريخ</th>
                  <th className="py-3.5 px-4 font-semibold">الإجمالي</th>
                  <th className="py-3.5 px-4 font-semibold">العمولة</th>
                  <th className="py-3.5 px-4 font-semibold">حالة الطلب</th>
                  <th className="py-3.5 px-4 font-semibold">حالة العمولة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F3FA]">
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-[#7B849A]">لا توجد طلبات مطابقة حالياً.</td>
                  </tr>
                ) : (
                  filteredOrders.map((o) => {
                    const comm = commissions.find((c) => c.orderId === o.id);
                    return (
                      <tr key={o.id} className="hover:bg-[#FAFBFD] transition-colors">
                        <td className="py-3.5 px-4 font-mono-num text-xs font-semibold text-[#3346D3]">{o.orderNumber}</td>
                        <td className="py-3.5 px-4 text-[#26324B] font-medium">
                          {o.productName} <span className="text-xs text-[#7B849A]">×{o.quantity}</span>
                        </td>
                        <td className="py-3.5 px-4 text-[#55607A]">
                          {o.customerName}
                          <br />
                          <span className="text-xs text-[#7B849A]">{o.governorate}</span>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#7B849A]">{formatDateAr(o.createdAt)}</td>
                        <td className="py-3.5 px-4 font-mono-num tabular-nums text-[#26324B] font-medium">{formatEGP(o.totalAmount)}</td>
                        <td className="py-3.5 px-4 font-mono-num tabular-nums text-[#16A36A] font-semibold">{formatEGP(o.totalAffiliateCommission)}</td>
                        <td className="py-3.5 px-4"><OrderStatusLabel status={o.status} /></td>
                        <td className="py-3.5 px-4">{comm ? <CommissionStatusLabel status={comm.status} /> : '—'}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. SALES & EARNINGS */}
      {activeTab === 'sales' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-[#26324B]">سجل المبيعات والأرباح ({salesRows.length})</h2>
              <p className="text-xs text-[#7B849A] mt-0.5">تفاصيل كاملة لكل عملية بيع وعمولتها مع إمكانية التصدير إلى Excel / CSV.</p>
            </div>
            <button
              type="button"
              onClick={handleExportSales}
              disabled={salesRows.length === 0}
              className="px-4 py-2 text-xs ds-btn-primary inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 self-start"
            >
              <Download className="w-4 h-4" />
              <span>تصدير Excel / CSV</span>
            </button>
          </div>

          <div className="ds-card p-4 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#3346D3] absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                value={salesSearch}
                onChange={(e) => setSalesSearch(e.target.value)}
                placeholder="ابحث برقم الطلب أو المنتج أو التاجر..."
                className="w-full pr-9 pl-3 py-2 text-xs ds-input"
              />
            </div>
            <select
              value={salesOrderStatus}
              onChange={(e) => setSalesOrderStatus(e.target.value as 'all' | OrderStatus)}
              className="px-3 py-2 text-xs ds-input"
            >
              <option value="all">كل حالات الطلب</option>
              {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((st) => (
                <option key={st} value={st}>{ORDER_STATUS_LABELS[st]}</option>
              ))}
            </select>
            <select
              value={salesCommissionStatus}
              onChange={(e) => setSalesCommissionStatus(e.target.value as 'all' | CommissionStatus)}
              className="px-3 py-2 text-xs ds-input"
            >
              <option value="all">كل حالات العمولة</option>
              {(Object.keys(COMMISSION_STATUS_LABELS) as CommissionStatus[]).map((st) => (
                <option key={st} value={st}>{COMMISSION_STATUS_LABELS[st]}</option>
              ))}
            </select>
          </div>

          <div className="ds-card overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="ds-table-head text-xs">
                <tr>
                  <th className="py-3.5 px-4 font-semibold">رقم الطلب</th>
                  <th className="py-3.5 px-4 font-semibold">اسم المنتج</th>
                  <th className="py-3.5 px-4 font-semibold">اسم التاجر</th>
                  <th className="py-3.5 px-4 font-semibold">تاريخ الطلب</th>
                  <th className="py-3.5 px-4 font-semibold">قيمة الطلب</th>
                  <th className="py-3.5 px-4 font-semibold">عمولة المسوّق</th>
                  <th className="py-3.5 px-4 font-semibold">حالة الطلب</th>
                  <th className="py-3.5 px-4 font-semibold">حالة العمولة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F3FA]">
                {salesRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-[#7B849A]">لا توجد مبيعات مطابقة للتصفية الحالية.</td>
                  </tr>
                ) : (
                  salesRows.map(({ order, commission }) => (
                    <tr key={order.id} className="hover:bg-[#FAFBFD]">
                      <td className="py-3.5 px-4 font-mono-num text-xs font-semibold text-[#3346D3]">{order.orderNumber}</td>
                      <td className="py-3.5 px-4 text-[#26324B] font-medium">{order.productName}</td>
                      <td className="py-3.5 px-4 text-[#55607A]">{order.merchantName}</td>
                      <td className="py-3.5 px-4 text-xs text-[#7B849A]">{formatDateAr(order.createdAt)}</td>
                      <td className="py-3.5 px-4 font-mono-num font-semibold text-[#26324B]">{formatEGP(order.totalAmount)}</td>
                      <td className="py-3.5 px-4 font-mono-num font-bold text-[#16A36A]">{formatEGP(order.totalAffiliateCommission)}</td>
                      <td className="py-3.5 px-4"><OrderStatusLabel status={order.status} /></td>
                      <td className="py-3.5 px-4">{commission ? <CommissionStatusLabel status={commission.status} /> : '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 7. WALLET & WITHDRAWALS */}
      {activeTab === 'wallet' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <KpiBlock label="الرصيد القابل للسحب" value={formatEGP(ledger.availableUnreserved)} tone="success" icon={Wallet} />
            <KpiBlock label="الرصيد المعلق" value={formatEGP(ledger.pending + ledger.underReview)} tone="warning" icon={Clock} />
            <KpiBlock label="محجوز لطلب مفتوح" value={formatEGP(ledger.reservedInOpenWithdrawals)} tone="info" icon={Package} />
            <KpiBlock label="إجمالي الأرباح" value={formatEGP(orderStats.totalCommissionsEarned)} tone="violet" icon={TrendingUp} />
            <KpiBlock label="إجمالي المسحوب" value={formatEGP(ledger.withdrawn)} tone="success" icon={CheckCircle2} />
          </div>

          <form onSubmit={handleRequestWithdrawal} className="ds-card p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="text-base font-bold text-[#26324B]">تقديم طلب سحب جديد</h3>
              <p className="text-xs text-[#55607A]">
                الحد الأدنى للسحب: <span className="font-mono-num font-semibold text-[#3346D3]">{formatEGP(platformConfig.minWithdrawalAmount)}</span>
                {' · '}{platformConfig.withdrawalMethodsLabel}
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="space-y-1 text-xs">
                <span className="text-[#26324B] font-medium">وسيلة السحب</span>
                <select value={wMethod} onChange={(e) => setWMethod(e.target.value as PayoutMethod)} className="w-full px-3 py-2.5 text-sm ds-input">
                  <option value="mobile_wallet">محفظة الهاتف المحمول</option>
                  <option value="bank_transfer">تحويل بنكي</option>
                  <option value="other">وسيلة أخرى</option>
                </select>
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-[#26324B] font-medium">اسم المستفيد</span>
                <input required value={wBeneficiary} onChange={(e) => setWBeneficiary(e.target.value)} className="w-full px-3 py-2.5 text-sm ds-input" />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-[#26324B] font-medium">رقم المحفظة / الحساب البنكي</span>
                <input required minLength={4} value={wDetails} onChange={(e) => setWDetails(e.target.value)} className="w-full px-3 py-2.5 text-sm ds-input" />
              </label>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
              <p className="text-xs text-[#55607A]">
                لا يمكن سحب العمولات قبل اعتماد استحقاقها. المتاح حالياً ({ledger.unreservedAvailableCommissions.length} عمولات):{' '}
                <strong className="font-mono-num text-[#16A36A]">{formatEGP(ledger.availableUnreserved)}</strong>
              </p>
              <button
                type="submit"
                disabled={submittingWithdrawal || ledger.availableUnreserved < platformConfig.minWithdrawalAmount || ledger.unreservedAvailableCommissions.length === 0}
                className="px-6 py-2.5 text-sm ds-btn-primary disabled:opacity-50 cursor-pointer"
              >
                {submittingWithdrawal ? 'جارٍ إرسال الطلب...' : 'تقديم طلب السحب'}
              </button>
            </div>
          </form>

          <div className="space-y-3">
            <h3 className="text-base font-bold text-[#26324B]">سجل طلبات السحب</h3>
            <div className="ds-card overflow-x-auto">
              <table className="w-full text-sm text-right">
                <thead className="ds-table-head text-xs">
                  <tr>
                    <th className="py-3.5 px-4 font-semibold">التاريخ</th>
                    <th className="py-3.5 px-4 font-semibold">المبلغ</th>
                    <th className="py-3.5 px-4 font-semibold">الوسيلة</th>
                    <th className="py-3.5 px-4 font-semibold">الحالة</th>
                    <th className="py-3.5 px-4 font-semibold">مرجع / ملاحظة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3FA]">
                  {withdrawals.length === 0 ? (
                    <tr><td colSpan={5} className="py-8 text-center text-[#7B849A]">لا توجد طلبات سحب بعد.</td></tr>
                  ) : (
                    withdrawals.map((w) => (
                      <tr key={w.id} className="hover:bg-[#FAFBFD]">
                        <td className="py-3.5 px-4 text-xs text-[#7B849A]">{formatDateAr(w.createdAt)}</td>
                        <td className="py-3.5 px-4 font-mono-num text-[#16A36A] font-semibold">{formatEGP(w.amount)}</td>
                        <td className="py-3.5 px-4 text-[#55607A]">{PAYOUT_METHOD_LABELS[w.method]}</td>
                        <td className="py-3.5 px-4"><WithdrawalStatusLabel status={w.status} /></td>
                        <td className="py-3.5 px-4 text-xs text-[#55607A]">{w.transferReference || w.adminNote || '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-base font-bold text-[#26324B]">سجل الحركات المالية ({walletTransactions.length})</h3>
            <div className="ds-card overflow-x-auto">
              <table className="w-full text-sm text-right">
                <thead className="ds-table-head text-xs">
                  <tr>
                    <th className="py-3.5 px-4 font-semibold">العملية</th>
                    <th className="py-3.5 px-4 font-semibold">التاريخ</th>
                    <th className="py-3.5 px-4 font-semibold">القيمة</th>
                    <th className="py-3.5 px-4 font-semibold">الحالة</th>
                    <th className="py-3.5 px-4 font-semibold">التفاصيل</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3FA]">
                  {walletTransactions.length === 0 ? (
                    <tr><td colSpan={5} className="py-8 text-center text-[#7B849A]">لا توجد حركات مالية بعد.</td></tr>
                  ) : (
                    walletTransactions.map((tx) => (
                      <tr key={tx.id} className="hover:bg-[#FAFBFD]">
                        <td className="py-3.5 px-4 font-semibold text-[#26324B]">{tx.title}</td>
                        <td className="py-3.5 px-4 text-xs text-[#7B849A] whitespace-nowrap">{tx.dateText}</td>
                        <td className={`py-3.5 px-4 font-mono-num font-bold whitespace-nowrap ${tx.amount >= 0 ? 'text-[#16A36A]' : 'text-[#E5484D]'}`}>
                          {tx.amount >= 0 ? `+${formatEGP(tx.amount)}` : formatEGP(tx.amount)}
                        </td>
                        <td className="py-3.5 px-4 text-xs font-semibold text-[#3346D3]">{tx.statusLabel}</td>
                        <td className="py-3.5 px-4 text-xs text-[#55607A]">{tx.note || '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 8. REFERRALS */}
      {activeTab === 'referrals' && (
        <AffiliateReferralsSection
          userUid={user.uid}
          isApproved={canCreateOrder}
          referrals={referrals}
          referralConfig={referralConfig}
          onCopy={copyText}
        />
      )}

      {/* 9. NOTIFICATIONS */}
      {activeTab === 'notifications' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-[#26324B]">الإشعارات ({notifications.length})</h2>
              <p className="text-xs text-[#7B849A]">تحديثات الطلبات والمبيعات والعمولات والسحوبات وتنبيهات الإدارة.</p>
            </div>
            <div className="flex items-center gap-2">
              <div className="inline-flex p-1 rounded-xl bg-white border border-[#E7EAF3]">
                <button
                  type="button"
                  onClick={() => setNotifFilter('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${notifFilter === 'all' ? 'bg-[#3346D3] text-white' : 'text-[#55607A]'}`}
                >
                  الكل
                </button>
                <button
                  type="button"
                  onClick={() => setNotifFilter('unread')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${notifFilter === 'unread' ? 'bg-[#3346D3] text-white' : 'text-[#55607A]'}`}
                >
                  غير المقروء ({unreadNotifsCount})
                </button>
              </div>
              {unreadNotifsCount > 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    await markAllNotificationsRead(notifications.filter((n) => !n.isRead).map((n) => n.id));
                    showToast('تم تحديد جميع الإشعارات كمقروءة', 'success');
                  }}
                  className="px-3.5 py-2 text-xs ds-btn-secondary cursor-pointer"
                >
                  قراءة الكل
                </button>
              )}
            </div>
          </div>

          {visibleNotifications.length === 0 ? (
            <div className="ds-card p-12 text-center space-y-2">
              <Bell className="w-8 h-8 text-[#7B849A] mx-auto" />
              <p className="text-sm text-[#55607A]">لا توجد إشعارات في هذا العرض حالياً.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {visibleNotifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => {
                    if (!n.isRead) markPlatformNotificationRead(n.id);
                  }}
                  className={`ds-card p-4 sm:p-5 flex items-start justify-between gap-4 transition-colors cursor-pointer ${
                    !n.isRead ? 'border-r-4 border-r-[#3346D3] bg-[#F5F6FF]' : ''
                  }`}
                >
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-[#26324B]">{n.titleAr}</p>
                    <p className="text-xs text-[#55607A] leading-relaxed">{n.messageAr}</p>
                    <p className="text-[11px] text-[#7B849A]">{formatDateTimeAr(n.createdAt)}</p>
                  </div>
                  {!n.isRead && (
                    <span className="shrink-0 px-2.5 py-1 rounded-lg bg-[#3346D3] text-white text-[11px] font-semibold">
                      جديد
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 10. PROFILE / SETTINGS */}
      {activeTab === 'profile' && affiliateProfile && (
        <form onSubmit={handleSaveProfile} className="max-w-2xl ds-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#26324B]">إعدادات حساب المسوّق</h2>
            <ApprovalStatusLabel status={affiliateProfile.status} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1 text-sm">
              <span className="text-[#26324B] font-medium">الهاتف</span>
              <input value={pPhone} onChange={(e) => setPPhone(e.target.value)} dir="ltr" className="w-full px-3 py-2.5 ds-input font-mono-num" />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-[#26324B] font-medium">المحافظة</span>
              <select value={pGov} onChange={(e) => setPGov(e.target.value)} className="w-full px-3 py-2.5 ds-input">
                {EGYPT_GOVERNORATES.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-[#26324B] font-medium">وسيلة السحب المفضلة</span>
              <select value={pPayoutMethod} onChange={(e) => setPPayoutMethod(e.target.value as PayoutMethod)} className="w-full px-3 py-2.5 ds-input">
                <option value="mobile_wallet">محفظة الهاتف المحمول</option>
                <option value="bank_transfer">تحويل بنكي</option>
                <option value="other">وسيلة أخرى</option>
              </select>
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-[#26324B] font-medium">بيانات الاستلام</span>
              <input value={pPayoutDetails} onChange={(e) => setPPayoutDetails(e.target.value)} className="w-full px-3 py-2.5 ds-input" />
            </label>
          </div>
          <label className="block space-y-1 text-sm">
            <span className="text-[#26324B] font-medium">قنوات التسويق</span>
            <input value={pChannels} onChange={(e) => setPChannels(e.target.value)} className="w-full px-3 py-2.5 ds-input" />
          </label>
          <button type="submit" disabled={savingProfile} className="px-6 py-2.5 text-sm ds-btn-primary cursor-pointer">
            {savingProfile ? 'جارٍ الحفظ...' : 'حفظ التعديلات'}
          </button>
        </form>
      )}

      {/* 11. SUPPORT */}
      {activeTab === 'support' && (
        <AffiliateSupportSection
          userUid={user.uid}
          userName={affiliateProfile?.fullName || user.displayName || 'مسوق'}
          userEmail={user.email || ''}
          tickets={supportTickets}
          supportPhone={platformConfig.supportPhone}
          supportEmail={platformConfig.supportEmail}
          onToast={showToast}
        />
      )}

      {/* NEW ORDER FLOW */}
      {activeTab === 'new-order' && (
        <div className="max-w-3xl space-y-6">
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-[#26324B]">تسجيل طلب جديد لعميل</h2>
            <p className="text-xs text-[#55607A]">
              يُربط الطلب تلقائياً بمعرف حسابك (<span dir="ltr">{user.email}</span>). يمكنك رفع سعر البيع عن الحد الأدنى المسموح عند تفعيل ذلك للمنتج.
            </p>
          </div>

          {cartItems.length > 0 && (
            <div className="ds-card p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-[#20254A]">
                  سلة المنتجات المحفوظة ({cartItems.length})
                </p>
                <button
                  type="button"
                  onClick={() => {
                    clearAffiliateCart();
                    setCartItems([]);
                  }}
                  className="text-xs font-semibold text-[#E5484D] hover:underline cursor-pointer"
                >
                  تفريغ السلة
                </button>
              </div>
              <div className="space-y-2">
                {cartItems.map((item) => (
                  <div
                    key={item.productId}
                    className="flex flex-wrap items-center justify-between gap-3 p-2.5 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3] text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-[#26324B] truncate">{item.productName}</p>
                      <p className="text-[#55607A] font-mono-num">
                        الكمية: {item.quantity}
                        {item.customSalePrice ? ` · سعر مخصص: ${formatEGP(item.customSalePrice)}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedProductId(item.productId);
                          setOrderQty(item.quantity);
                          setCustomPriceInput(item.customSalePrice ? String(item.customSalePrice) : '');
                          showToast('تم تحميل بيانات المنتج في نموذج الطلب.', 'success');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#3346D3] text-white font-semibold cursor-pointer"
                      >
                        تطبيق في الطلب
                      </button>
                      <button
                        type="button"
                        onClick={() => setCartItems(removeFromAffiliateCart(item.productId))}
                        className="px-2.5 py-1.5 rounded-lg border border-[#E7EAF3] text-[#55607A] hover:text-[#E5484D] cursor-pointer"
                      >
                        حذف
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <form onSubmit={handleCreateOrder} className="ds-card p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="sm:col-span-2 space-y-1.5 text-sm">
                <span className="text-[#26324B] font-medium">المنتج *</span>
                <select
                  required
                  value={selectedProduct?.id || ''}
                  onChange={(e) => {
                    setSelectedProductId(e.target.value);
                    setCustomPriceInput('');
                  }}
                  className="w-full px-3.5 py-2.5 ds-input"
                >
                  {publicProducts.length === 0 && <option value="">لا توجد منتجات معتمدة</option>}
                  {publicProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nameAr} — {formatEGP(p.salePrice)} (عمولة {formatEGP(p.affiliateCommission)})
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5 text-sm">
                <span className="text-[#26324B] font-medium">الكمية *</span>
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, selectedProduct?.stock || 1)}
                  required
                  value={orderQty}
                  onChange={(e) => setOrderQty(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full px-3.5 py-2.5 ds-input font-mono-num"
                />
              </label>
            </div>

            {selectedProduct && orderPricing && (
              <div className="space-y-3">
                {orderPricing.allowCustomPrice && (
                  <div className="p-3.5 rounded-xl bg-[#EEF0FD] border border-[#3346D3]/20 flex flex-col sm:flex-row sm:items-end gap-3 text-xs">
                    <label className="flex-1 space-y-1">
                      <span className="font-bold text-[#20254A]">
                        سعر بيع مخصص للقطعة (اختياري — أقل سعر مسموح: {formatEGP(orderPricing.minSalePrice)})
                      </span>
                      <input
                        type="number"
                        min={orderPricing.minSalePrice}
                        step="1"
                        value={customPriceInput}
                        onChange={(e) => setCustomPriceInput(e.target.value)}
                        placeholder={`السعر المقترح ${orderPricing.suggestedSalePrice}`}
                        dir="ltr"
                        className="w-full px-3 py-2 ds-input font-mono-num text-sm bg-white"
                      />
                    </label>
                    {customPriceInput.trim() !== '' && (
                      <button
                        type="button"
                        onClick={() => setCustomPriceInput('')}
                        className="px-3.5 py-2 rounded-lg bg-white border border-[#E7EAF3] font-semibold text-[#55607A] hover:text-[#3346D3] cursor-pointer"
                      >
                        استخدام السعر القياسي
                      </button>
                    )}
                  </div>
                )}

                {!orderPricing.isCustomPriceValid && (
                  <p className="text-xs font-semibold text-[#E5484D]">{orderPricing.validationError}</p>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3] text-xs">
                  <div>
                    <p className="text-[#55607A]">سعر القطعة</p>
                    <p className="font-mono-num text-[#26324B] font-semibold mt-1">
                      {formatEGP(orderPricing.effectiveSalePrice)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#55607A]">الشحن ({SHIPPING_MODE_LABELS[selectedProduct.shippingMode]})</p>
                    <p className="font-mono-num text-[#26324B] font-semibold mt-1">
                      {formatEGP(selectedProduct.shippingCost)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#55607A]">إجمالي العميل</p>
                    <p className="font-mono-num text-[#3346D3] font-bold mt-1">
                      {formatEGP(orderPricing.effectiveSalePrice * orderQty + selectedProduct.shippingCost)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#E8F7F0] border border-[#16A36A]/25 px-2.5 py-1.5">
                    <p className="text-[#16A36A] font-semibold">ربحك المتوقع</p>
                    <p className="font-mono-num text-[#16A36A] font-extrabold mt-0.5">
                      {formatEGP(orderPricing.expectedProfit * orderQty)}
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1.5 text-sm">
                <span className="text-[#26324B] font-medium">اسم العميل *</span>
                <input required minLength={2} value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="w-full px-3.5 py-2.5 ds-input" />
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="text-[#26324B] font-medium">رقم الهاتف *</span>
                <input required minLength={8} value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="010xxxxxxxx" dir="ltr" className="w-full px-3.5 py-2.5 ds-input font-mono-num" />
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="text-[#26324B] font-medium">رقم هاتف بديل (اختياري)</span>
                <input value={customerAltPhone} onChange={(e) => setCustomerAltPhone(e.target.value)} dir="ltr" className="w-full px-3.5 py-2.5 ds-input font-mono-num" />
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="text-[#26324B] font-medium">المحافظة *</span>
                <select value={governorate} onChange={(e) => setGovernorate(e.target.value)} className="w-full px-3.5 py-2.5 ds-input">
                  {EGYPT_GOVERNORATES.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="text-[#26324B] font-medium">المدينة أو المركز *</span>
                <input required minLength={2} value={city} onChange={(e) => setCity(e.target.value)} className="w-full px-3.5 py-2.5 ds-input" />
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="text-[#26324B] font-medium">طريقة الدفع *</span>
                <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)} className="w-full px-3.5 py-2.5 ds-input">
                  <option value="cod">الدفع عند الاستلام (COD)</option>
                  <option value="electronic">الدفع الإلكتروني</option>
                </select>
              </label>
            </div>

            <label className="block space-y-1.5 text-sm">
              <span className="text-[#26324B] font-medium">العنوان بالتفصيل *</span>
              <input required minLength={5} value={address} onChange={(e) => setAddress(e.target.value)} className="w-full px-3.5 py-2.5 ds-input" />
            </label>

            <label className="block space-y-1.5 text-sm">
              <span className="text-[#26324B] font-medium">ملاحظات إضافية</span>
              <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full px-3.5 py-2.5 ds-input" />
            </label>

            <button
              type="submit"
              disabled={!canCreateOrder || !selectedProduct || !orderPricing?.isCustomPriceValid || submittingOrder}
              className="w-full py-3 text-sm ds-btn-primary disabled:opacity-50 cursor-pointer"
            >
              {submittingOrder ? 'جارٍ تسجيل الطلب...' : 'تأكيد وتسجيل الطلب'}
            </button>
          </form>
        </div>
      )}

      {/* Marketing Library Modal */}
      {mediaModalProduct && (
        <div className="fixed inset-0 z-50 ds-modal-backdrop flex items-center justify-center p-4">
          <div className="max-w-2xl w-full max-h-[85vh] overflow-y-auto ds-modal-panel p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-[#F1F3FA] pb-4">
              <div>
                <p className="text-xs font-semibold text-[#0E8FA3]">المكتبة التسويقية</p>
                <h3 className="text-lg font-bold text-[#26324B]">{mediaModalProduct.nameAr}</h3>
              </div>
              <button
                type="button"
                onClick={() => setMediaModalProduct(null)}
                className="text-xs font-medium text-[#55607A] hover:text-[#3346D3] cursor-pointer"
              >
                إغلاق
              </button>
            </div>

            {mediaModalProduct.imageUrl && (
              <div className="space-y-2">
                <MediaImage src={mediaModalProduct.imageUrl} alt={mediaModalProduct.nameAr} className="w-full h-56 object-cover rounded-xl border border-[#E7EAF3]" />
                <a href={mediaModalProduct.imageUrl} download={`${mediaModalProduct.id}.jpg`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3346D3]">
                  <Download className="w-4 h-4" />
                  <span>تحميل الصورة الرئيسية</span>
                </a>
              </div>
            )}

            {mediaModalProduct.videoUrl && (
              <a href={mediaModalProduct.videoUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm font-semibold text-[#0E8FA3] hover:text-[#3346D3]">
                <ExternalLink className="w-4 h-4" />
                <span>فتح / تحميل فيديو المنتج</span>
              </a>
            )}

            {mediaModalProduct.marketingCopyAr && (
              <div className="p-4 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3] space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-semibold text-[#3346D3]">نص إعلاني جاهز</span>
                  <button type="button" onClick={() => copyText(mediaModalProduct.marketingCopyAr || '', 'النص الإعلاني')} className="text-xs font-semibold text-[#0E8FA3] hover:text-[#3346D3] cursor-pointer">
                    نسخ
                  </button>
                </div>
                <p className="text-sm text-[#26324B] whitespace-pre-line">{mediaModalProduct.marketingCopyAr}</p>
              </div>
            )}

            <div className="space-y-3">
              {productMedia.filter((m) => m.productId === mediaModalProduct.id).map((m) => (
                <div key={m.id} className="p-4 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3] space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium text-[#26324B]">{m.title}</span>
                    {m.mediaType === 'ad_copy' ? (
                      <button type="button" onClick={() => copyText(m.textContent, m.title)} className="text-xs font-semibold text-[#3346D3] cursor-pointer">نسخ</button>
                    ) : (
                      m.url && <a href={m.url} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-[#3346D3]">تحميل</a>
                    )}
                  </div>
                  {m.textContent && <p className="text-xs text-[#55607A] whitespace-pre-line">{m.textContent}</p>}
                </div>
              ))}
            </div>
            <div className="text-xs text-[#7B849A]">
              طريقة الدفع للعميل: {PAYMENT_METHOD_LABELS.cod} أو {PAYMENT_METHOD_LABELS.electronic}
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
