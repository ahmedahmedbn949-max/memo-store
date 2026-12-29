import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  LayoutDashboard,
  Package,
  PlusCircle,
  Search,
  ShoppingBag,
  TrendingUp,
  User,
  Wallet,
  XCircle,
} from 'lucide-react';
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
  EGYPT_GOVERNORATES,
  formatDateAr,
  formatEGP,
  getExtraProductCategories,
  getSectionBySlugOrCategory,
  PAYMENT_METHOD_LABELS,
  PAYOUT_METHOD_LABELS,
  PLATFORM_SECTIONS,
  productMatchesSection,
  SHIPPING_MODE_LABELS,
} from '../../platform/constants';
import { deriveAffiliateLedger } from '../../platform/ledger';
import {
  createAffiliateOrderAtomic,
  submitAffiliateApplication,
  submitAffiliateWithdrawalAtomic,
} from '../../platform/operations';
import { usePlatform } from '../../platform/PlatformContext';
import type { MvProduct, PaymentMethod, PayoutMethod } from '../../platform/types';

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
    platformConfig,
    currentPath,
    signInWithGoogle,
    authBusy,
    navigate,
    showToast,
  } = usePlatform();

  const urlParams = new URLSearchParams(currentPath.split('?')[1] || '');
  const initialTab = urlParams.get('tab') || 'overview';
  const initialProductId = urlParams.get('productId') || '';

  const [activeTab, setActiveTab] = useState(initialTab);
  const [selectedProductId, setSelectedProductId] = useState(initialProductId);
  const [productSearch, setProductSearch] = useState('');
  const [productCategory, setProductCategory] = useState('all');
  const [mediaModalProduct, setMediaModalProduct] = useState<MvProduct | null>(null);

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

  const ledger = useMemo(() => deriveAffiliateLedger(commissions, withdrawals), [commissions, withdrawals]);

  const orderStats = useMemo(() => {
    return {
      total: orders.length,
      newCount: orders.filter((o) => o.status === 'New' || o.status === 'Pending Confirmation').length,
      inProgress: orders.filter((o) =>
        ['Confirmed', 'Processing', 'Shipped', 'Out for Delivery'].includes(o.status)
      ).length,
      delivered: orders.filter((o) => o.status === 'Delivered').length,
      cancelled: orders.filter((o) => o.status === 'Cancelled' || o.status === 'Returned').length,
      totalSales: orders
        .filter((o) => o.status !== 'Cancelled' && o.status !== 'Returned')
        .reduce((s, o) => s + (o.subtotal || 0), 0),
    };
  }, [orders]);

  const selectedProduct = publicProducts.find((p) => p.id === selectedProductId) || publicProducts[0] || null;
  const extraCategories = useMemo(
    () => getExtraProductCategories(publicProducts.map((p) => p.category)),
    [publicProducts]
  );
  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return publicProducts.filter((p) => {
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
  }, [publicProducts, productSearch, productCategory]);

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

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCreateOrder) {
      showToast('لا يمكن تسجيل الطلبات قبل اعتماد حسابك كمسوق من الإدارة.', 'error');
      return;
    }
    if (!selectedProduct) {
      showToast('يرجى اختيار منتج معتمد', 'error');
      return;
    }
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
      });
      showToast(`تم تسجيل الطلب بنجاح برقم ${res.orderNumber}`, 'success');
      setCustomerName('');
      setCustomerPhone('');
      setCustomerAltPhone('');
      setCity('');
      setAddress('');
      setNotes('');
      setOrderQty(1);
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

  const copyText = (txt: string, label: string) => {
    navigator.clipboard?.writeText(txt);
    showToast(`تم نسخ ${label}`, 'success');
  };

  const navItems = [
    { key: 'overview', label: 'الرئيسية', icon: LayoutDashboard },
    { key: 'products', label: 'المنتجات المعتمدة', icon: Package },
    { key: 'new-order', label: 'تسجيل طلب جديد', icon: PlusCircle },
    { key: 'orders', label: 'طلباتي', icon: ShoppingBag, badgeCount: orderStats.total },
    { key: 'earnings', label: 'الأرباح والسحب', icon: Wallet },
    { key: 'profile', label: 'بيانات الحساب', icon: User },
  ];

  return (
    <DashboardLayout
      roleTitle="لوحة المسوق"
      accountSubtitle={affiliateProfile?.fullName || user.displayName || user.email || ''}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
      {/* Approval Gate Notice */}
      {!canCreateOrder && affiliateProfile && (
        <div className="mb-6 p-5 rounded-2xl bg-[#E9FAFC] border border-[#27C6DA]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[#3346D3]">
              حالة حساب المسوق: <ApprovalStatusLabel status={affiliateProfile.status} />
            </p>
            <p className="text-xs text-[#26324B]">
              لا يمكنك تسجيل طلبات العملاء أو الوصول إلى عمولات المنتجات قبل موافقة إدارة المنصة على حسابك.
            </p>
          </div>
          {affiliateProfile.rejectionReason && (
            <p className="text-xs font-medium text-[#E5484D]">السبب: {affiliateProfile.rejectionReason}</p>
          )}
        </div>
      )}

      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <KpiBlock label="إجمالي الطلبات" value={orderStats.total} tone="info" icon={ShoppingBag} />
            <KpiBlock label="الطلبات الجديدة" value={orderStats.newCount} tone="warning" icon={Clock} />
            <KpiBlock label="الطلبات قيد التنفيذ" value={orderStats.inProgress} tone="violet" icon={Package} />
            <KpiBlock label="الطلبات المكتملة" value={orderStats.delivered} tone="success" icon={CheckCircle2} />
            <KpiBlock label="الطلبات الملغاة والمرتجعة" value={orderStats.cancelled} tone="danger" icon={XCircle} />
            <KpiBlock label="إجمالي المبيعات" value={formatEGP(orderStats.totalSales)} tone="primary" icon={TrendingUp} />
            <KpiBlock label="الأرباح المعلقة" value={formatEGP(ledger.pending + ledger.underReview)} tone="warning" icon={Clock} />
            <KpiBlock label="الأرباح المتاحة للسحب" value={formatEGP(ledger.availableUnreserved)} tone="success" icon={Wallet} />
            <KpiBlock label="إجمالي المبالغ المسحوبة" value={formatEGP(ledger.withdrawn)} tone="success" icon={CheckCircle2} />
          </div>

          <div className="ds-card p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-[#26324B]">جاهز لتسجيل طلب جديد؟</h2>
              <p className="text-xs text-[#55607A]">
                لا توجد روابط إحالة — كل طلب تسجله من حسابك يُنسب إليك تلقائياً بعمولة ثابتة محفوظة داخل الطلب.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('new-order')}
              className="px-5 py-2.5 text-sm ds-btn-primary whitespace-nowrap cursor-pointer"
            >
              تسجيل طلب جديد
            </button>
          </div>
        </div>
      )}

      {activeTab === 'products' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h2 className="text-xl font-bold text-[#26324B]">المنتجات المعتمدة للتسويق ({filteredProducts.length})</h2>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-[#3346D3] absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="ابحث باسم المنتج أو القسم..."
                className="w-full pr-9 pl-3 py-2 text-sm ds-input"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setProductCategory('all')}
              className={`px-3.5 py-2 rounded-[10px] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                productCategory === 'all'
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

          {filteredProducts.length === 0 ? (
            <div className="ds-card p-12 text-center text-sm text-[#55607A]">
              لا توجد منتجات معتمدة مطابقة حالياً.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredProducts.map((p) => (
                <div key={p.id} className="ds-card-interactive overflow-hidden flex flex-col">
                  <div className="aspect-[4/3] w-full bg-[#F1F3FA]">
                    <MediaImage src={p.imageUrl} alt={p.nameAr} fallbackTitle={p.nameAr} className="w-full h-full object-cover" />
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-1.5">
                      <p className="text-xs text-[#7B849A]">{p.merchantName} · {p.category}</p>
                      <h3 className="text-base font-semibold text-[#26324B] line-clamp-2">{p.nameAr}</h3>
                      <p className="text-xs text-[#55607A]">
                        {p.stock > 0 ? `متوفر (${p.stock})` : 'نفذ المخزون'} · {SHIPPING_MODE_LABELS[p.shippingMode]}
                      </p>
                    </div>
                    <div className="space-y-3 pt-3 border-t border-[#F1F3FA]">
                      <div className="flex justify-between text-sm">
                        <span className="text-[#55607A]">السعر</span>
                        <span className="font-mono-num tabular-nums font-semibold text-[#26324B]">{formatEGP(p.salePrice)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-[#16A36A] font-medium">عمولتك</span>
                        <span className="font-mono-num tabular-nums font-bold text-[#16A36A]">
                          {canCreateOrder ? formatEGP(p.affiliateCommission) : 'بعد الاعتماد'}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setMediaModalProduct(p)}
                          className="py-2 text-xs ds-btn-secondary cursor-pointer"
                        >
                          المواد التسويقية
                        </button>
                        <button
                          type="button"
                          onClick={() => copyText(`${p.nameAr}\n${p.marketingCopyAr || p.descriptionAr}\nالسعر: ${formatEGP(p.salePrice)}`, 'الوصف التسويقي')}
                          className="py-2 text-xs ds-btn-cyan cursor-pointer inline-flex items-center justify-center gap-1"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>نسخ الوصف</span>
                        </button>
                      </div>
                      <button
                        type="button"
                        disabled={!canCreateOrder || p.stock <= 0}
                        onClick={() => {
                          setSelectedProductId(p.id);
                          setActiveTab('new-order');
                        }}
                        className="w-full py-2.5 text-xs ds-btn-primary disabled:opacity-50 cursor-pointer"
                      >
                        تسجيل طلب
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'new-order' && (
        <div className="max-w-3xl space-y-6">
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-[#26324B]">تسجيل طلب جديد لعميل</h2>
            <p className="text-xs text-[#55607A]">
              يُربط الطلب تلقائياً بمعرف حسابك (<span dir="ltr">{user.email}</span>) دون إمكانية تغييره أو تعديل السعر أو العمولة.
            </p>
          </div>

          <form onSubmit={handleCreateOrder} className="ds-card p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="sm:col-span-2 space-y-1.5 text-sm">
                <span className="text-[#26324B] font-medium">المنتج *</span>
                <select
                  required
                  value={selectedProduct?.id || ''}
                  onChange={(e) => setSelectedProductId(e.target.value)}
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

            {selectedProduct && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3] text-xs">
                <div>
                  <p className="text-[#55607A]">سعر القطعة</p>
                  <p className="font-mono-num text-[#26324B] font-semibold mt-1">{formatEGP(selectedProduct.salePrice)}</p>
                </div>
                <div>
                  <p className="text-[#55607A]">الشحن ({SHIPPING_MODE_LABELS[selectedProduct.shippingMode]})</p>
                  <p className="font-mono-num text-[#26324B] font-semibold mt-1">{formatEGP(selectedProduct.shippingCost)}</p>
                </div>
                <div>
                  <p className="text-[#55607A]">إجمالي العميل</p>
                  <p className="font-mono-num text-[#3346D3] font-bold mt-1">
                    {formatEGP(selectedProduct.salePrice * orderQty + selectedProduct.shippingCost)}
                  </p>
                </div>
                <div>
                  <p className="text-[#16A36A] font-medium">عمولتك المتوقعة</p>
                  <p className="font-mono-num text-[#16A36A] font-bold mt-1">
                    {formatEGP(selectedProduct.affiliateCommission * orderQty)}
                  </p>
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
              disabled={!canCreateOrder || !selectedProduct || submittingOrder}
              className="w-full py-3 text-sm ds-btn-primary disabled:opacity-50 cursor-pointer"
            >
              {submittingOrder ? 'جارٍ تسجيل الطلب...' : 'تأكيد وتسجيل الطلب'}
            </button>
          </form>
        </div>
      )}

      {activeTab === 'orders' && (
        <div className="space-y-4">
          <h2 className="text-xl font-bold text-[#26324B]">طلباتي ({orders.length})</h2>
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
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-[#7B849A]">لم تسجل أي طلبات بعد.</td>
                  </tr>
                ) : (
                  orders.map((o) => {
                    const comm = commissions.find((c) => c.orderId === o.id);
                    return (
                      <tr key={o.id} className="hover:bg-[#FAFBFD] transition-colors">
                        <td className="py-3.5 px-4 font-mono-num text-xs font-semibold text-[#3346D3]">{o.orderNumber}</td>
                        <td className="py-3.5 px-4 text-[#26324B] font-medium">{o.productName} <span className="text-xs text-[#7B849A]">×{o.quantity}</span></td>
                        <td className="py-3.5 px-4 text-[#55607A]">{o.customerName}<br /><span className="text-xs text-[#7B849A]">{o.governorate}</span></td>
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

      {activeTab === 'earnings' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <KpiBlock label="أرباح معلقة" value={formatEGP(ledger.pending)} tone="warning" icon={Clock} />
            <KpiBlock label="قيد المراجعة" value={formatEGP(ledger.underReview)} tone="warning" icon={Clock} />
            <KpiBlock label="متاحة للسحب" value={formatEGP(ledger.availableUnreserved)} tone="success" icon={Wallet} />
            <KpiBlock label="محجوزة لطلب سحب مفتوح" value={formatEGP(ledger.reservedInOpenWithdrawals)} tone="info" icon={Package} />
            <KpiBlock label="تم سحبها" value={formatEGP(ledger.withdrawn)} tone="success" icon={CheckCircle2} />
          </div>

          <form onSubmit={handleRequestWithdrawal} className="ds-card p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-[#26324B]">تقديم طلب سحب جديد</h3>
              <p className="text-xs text-[#55607A]">
                الحد الأدنى للسحب: <span className="font-mono-num font-semibold text-[#3346D3]">{formatEGP(platformConfig.minWithdrawalAmount)}</span>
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
                المبلغ المتاح للطلب حالياً ({ledger.unreservedAvailableCommissions.length} عمولات):{' '}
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
            <h3 className="text-base font-semibold text-[#26324B]">سجل طلبات السحب</h3>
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
            <h3 className="text-base font-semibold text-[#26324B]">سجل العمولات (Ledger)</h3>
            <div className="ds-card overflow-x-auto">
              <table className="w-full text-sm text-right">
                <thead className="ds-table-head text-xs">
                  <tr>
                    <th className="py-3.5 px-4 font-semibold">رقم الطلب</th>
                    <th className="py-3.5 px-4 font-semibold">قيمة العمولة</th>
                    <th className="py-3.5 px-4 font-semibold">الحالة</th>
                    <th className="py-3.5 px-4 font-semibold">السبب / التفاصيل</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3FA]">
                  {commissions.length === 0 ? (
                    <tr><td colSpan={4} className="py-8 text-center text-[#7B849A]">لا توجد حركات عمولة بعد.</td></tr>
                  ) : (
                    commissions.map((c) => (
                      <tr key={c.id} className="hover:bg-[#FAFBFD]">
                        <td className="py-3.5 px-4 font-mono-num text-xs font-semibold text-[#3346D3]">{c.orderNumber}</td>
                        <td className="py-3.5 px-4 font-mono-num font-semibold text-[#16A36A]">{formatEGP(c.amount)}</td>
                        <td className="py-3.5 px-4"><CommissionStatusLabel status={c.status} /></td>
                        <td className="py-3.5 px-4 text-xs text-[#55607A]">{c.reason}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'profile' && affiliateProfile && (
        <form onSubmit={handleSaveProfile} className="max-w-2xl ds-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#26324B]">بيانات حساب المسوق</h2>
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
