import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  LayoutDashboard,
  Package,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
  TrendingUp,
  Truck,
  User,
  Wallet,
} from 'lucide-react';
import { BrandLogoMark } from '../../components/platform/BrandLogo';
import { DashboardLayout, KpiBlock } from '../../components/platform/DashboardLayout';
import {
  ApprovalStatusLabel,
  MediaImage,
  OrderStatusLabel,
  PaymentStatusLabel,
  ProductStatusLabel,
  ShipmentStatusLabel,
} from '../../components/platform/StatusLabel';
import {
  formatDateAr,
  formatEGP,
  getExtraProductCategories,
  getProductCategoryOptions,
  getSectionBySlugOrCategory,
  PLATFORM_SECTIONS,
  PRODUCT_CATEGORIES,
  productMatchesSection,
  SHIPPING_MODE_LABELS,
} from '../../platform/constants';
import { deriveMerchantLedger, roundMoney } from '../../platform/ledger';
import {
  addProductMediaItem,
  removeProductMediaItem,
  saveProductByMerchantOrAdmin,
  submitMerchantApplication,
  updateOrderStatusAndShipment,
} from '../../platform/operations';
import { usePlatform } from '../../platform/PlatformContext';
import type { MvOrder, MvProduct, OrderStatus, ShippingMode } from '../../platform/types';

export function MerchantDashboardPage() {
  const {
    user,
    merchantProfile,
    isApprovedMerchant,
    isAdmin,
    products,
    productMedia,
    orders,
    shipments,
    payments,
    settlements,
    platformConfig,
    signInWithGoogle,
    authBusy,
    navigate,
    showToast,
  } = usePlatform();

  const [activeTab, setActiveTab] = useState('overview');
  const [editingProduct, setEditingProduct] = useState<MvProduct | null>(null);
  const [showProductForm, setShowProductForm] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState('all');

  // Product Form State (PRD §4 14 fields)
  const [nameAr, setNameAr] = useState('');
  const [descriptionAr, setDescriptionAr] = useState('');
  const [category, setCategory] = useState(PRODUCT_CATEGORIES[0]);
  const [basePrice, setBasePrice] = useState(0);
  const [salePrice, setSalePrice] = useState(0);
  const [suggestedCommission, setSuggestedCommission] = useState(0);
  const [stock, setStock] = useState(10);
  const [weightDimensions, setWeightDimensions] = useState('');
  const [shippingMode, setShippingMode] = useState<ShippingMode>('merchant');
  const [shippingCost, setShippingCost] = useState(platformConfig.defaultShippingCost || 65);
  const [returnPolicyAr, setReturnPolicyAr] = useState('استبدال واسترجاع خلال 14 يوماً ضد عيوب الصناعة.');
  const [specsAr, setSpecsAr] = useState('');
  const [marketingCopyAr, setMarketingCopyAr] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [savingProduct, setSavingProduct] = useState(false);

  // Media add state
  const [mediaProduct, setMediaProduct] = useState<MvProduct | null>(null);
  const [mediaType, setMediaType] = useState<'image' | 'video' | 'ad_copy'>('image');
  const [mediaTitle, setMediaTitle] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaText, setMediaText] = useState('');

  // Order update modal
  const [activeOrder, setActiveOrder] = useState<MvOrder | null>(null);
  const [orderNextStatus, setOrderNextStatus] = useState<OrderStatus>('Confirmed');
  const [orderCourier, setOrderCourier] = useState('');
  const [orderTracking, setOrderTracking] = useState('');
  const [orderNote, setOrderNote] = useState('');
  const [orderCancelReason, setOrderCancelReason] = useState('');

  // Profile edit
  const [pfPhone, setPfPhone] = useState(merchantProfile?.phone || '');
  const [pfAddress, setPfAddress] = useState(merchantProfile?.address || '');
  const [pfPayoutDetails, setPfPayoutDetails] = useState(merchantProfile?.payoutDetails || '');

  const ledger = useMemo(
    () => deriveMerchantLedger(orders, payments, settlements),
    [orders, payments, settlements]
  );

  const stats = useMemo(() => ({
    totalProducts: products.length,
    activeProducts: products.filter((p) => p.status === 'approved' && p.isActive).length,
    newOrders: orders.filter((o) => o.status === 'New' || o.status === 'Pending Confirmation').length,
    processing: orders.filter((o) => o.status === 'Confirmed' || o.status === 'Processing').length,
    shipped: orders.filter((o) => o.status === 'Shipped' || o.status === 'Out for Delivery').length,
    delivered: orders.filter((o) => o.status === 'Delivered').length,
  }), [products, orders]);

  const extraProductCategories = useMemo(
    () => getExtraProductCategories(products.map((p) => p.category)),
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (!productMatchesSection(p.category, productCategoryFilter)) return false;
      if (!q) return true;
      const sec = getSectionBySlugOrCategory(p.category);
      return (
        p.nameAr.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (sec ? sec.labelAr.toLowerCase().includes(q) : false)
      );
    });
  }, [products, productSearch, productCategoryFilter]);

  if (!user) {
    return (
      <div className="min-h-screen bg-[#F7F8FF] flex items-center justify-center p-4" dir="rtl">
        <div className="max-w-md w-full ds-card p-8 text-center space-y-4">
          <BrandLogoMark size={46} className="mx-auto" idPrefix="mer-auth" />
          <p className="text-xs font-bold text-[#7657E8]">لوحة التاجر</p>
          <h1 className="text-2xl font-extrabold text-[#20254A]">يرجى تسجيل الدخول أولاً</h1>
          <button type="button" disabled={authBusy} onClick={() => signInWithGoogle()} className="w-full py-3 text-sm ds-btn-primary cursor-pointer">
            {authBusy ? 'جارٍ الدخول...' : 'الدخول عبر حساب Google'}
          </button>
        </div>
      </div>
    );
  }

  if (!merchantProfile && !isAdmin) {
    return (
      <div className="min-h-screen bg-[#F7F8FF] flex items-center justify-center p-4" dir="rtl">
        <div className="max-w-md w-full ds-card p-8 text-center space-y-4">
          <BrandLogoMark size={46} className="mx-auto" idPrefix="mer-noacc" />
          <h1 className="text-2xl font-extrabold text-[#20254A]">لا يوجد حساب تاجر مرتبط</h1>
          <p className="text-sm text-[#55607A]">قدّم طلب اعتماد نشاطك التجاري أولاً لإضافة منتجاتك.</p>
          <button type="button" onClick={() => navigate('/join-merchant')} className="w-full py-3 text-sm ds-btn-primary cursor-pointer">
            تقديم طلب انضمام كتاجر
          </button>
        </div>
      </div>
    );
  }

  const openNewProduct = () => {
    setEditingProduct(null);
    setNameAr('');
    setDescriptionAr('');
    setCategory(PRODUCT_CATEGORIES[0]);
    setBasePrice(0);
    setSalePrice(0);
    setSuggestedCommission(0);
    setStock(10);
    setWeightDimensions('');
    setShippingMode('merchant');
    setShippingCost(platformConfig.defaultShippingCost || 65);
    setReturnPolicyAr('استبدال واسترجاع خلال 14 يوماً ضد عيوب الصناعة.');
    setSpecsAr('');
    setMarketingCopyAr('');
    setImageUrl('');
    setVideoUrl('');
    setShowProductForm(true);
  };

  const openEditProduct = (p: MvProduct) => {
    setEditingProduct(p);
    setNameAr(p.nameAr);
    setDescriptionAr(p.descriptionAr);
    setCategory(p.category);
    setBasePrice(p.basePrice);
    setSalePrice(p.salePrice);
    setSuggestedCommission(p.suggestedCommission);
    setStock(p.stock);
    setWeightDimensions(p.weightDimensions || '');
    setShippingMode(p.shippingMode);
    setShippingCost(p.shippingCost);
    setReturnPolicyAr(p.returnPolicyAr || '');
    setSpecsAr(p.specsAr || '');
    setMarketingCopyAr(p.marketingCopyAr || '');
    setImageUrl(p.imageUrl || '');
    setVideoUrl(p.videoUrl || '');
    setShowProductForm(true);
  };

  const feePercent = merchantProfile?.platformFeePercent ?? platformConfig.defaultPlatformFeePercent;
  const estPlatformFee = editingProduct ? editingProduct.platformFee : roundMoney((salePrice * feePercent) / 100);

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isApprovedMerchant && !isAdmin) {
      showToast('لا يمكن إضافة المنتجات قبل اعتماد حساب التاجر.', 'error');
      return;
    }
    setSavingProduct(true);
    try {
      await saveProductByMerchantOrAdmin({
        productId: editingProduct?.id,
        isAdmin: false,
        actorUid: user.uid,
        actorEmail: user.email || '',
        merchantId: merchantProfile?.id || user.uid,
        merchantUid: user.uid,
        merchantName: merchantProfile?.businessName || 'تاجر',
        nameAr,
        descriptionAr,
        category,
        basePrice,
        salePrice,
        suggestedCommission,
        affiliateCommission: suggestedCommission,
        platformFee: estPlatformFee,
        stock,
        weightDimensions,
        shippingMode,
        shippingCost,
        returnPolicyAr,
        specsAr,
        marketingCopyAr,
        imageUrl,
        videoUrl,
      });
      showToast('تم إرسال المنتج لمراجعة الإدارة واعتماد العمولة النهائية', 'success');
      setShowProductForm(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر حفظ المنتج', 'error');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleAddMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mediaProduct) return;
    try {
      await addProductMediaItem({
        productId: mediaProduct.id,
        merchantId: mediaProduct.merchantId,
        merchantUid: user.uid,
        mediaType,
        title: mediaTitle,
        url: mediaUrl,
        textContent: mediaText,
      });
      setMediaTitle('');
      setMediaUrl('');
      setMediaText('');
      showToast('تمت إضافة المادة التسويقية', 'success');
    } catch {
      showToast('تعذر إضافة المادة', 'error');
    }
  };

  const handleUpdateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrder) return;
    try {
      await updateOrderStatusAndShipment({
        order: activeOrder,
        nextStatus: orderNextStatus,
        note: orderNote || 'تحديث من التاجر',
        courierName: orderCourier,
        trackingNumber: orderTracking,
        cancelReason: orderCancelReason,
        actorUid: user.uid,
        actorEmail: user.email || '',
        actorRole: 'merchant',
      });
      showToast('تم تحديث حالة الطلب والشحنة', 'success');
      setActiveOrder(null);
    } catch {
      showToast('تعذر تحديث الطلب (تأكد أنه ليس في حالة نهائية)', 'error');
    }
  };

  const navItems = [
    { key: 'overview', label: 'الرئيسية', icon: LayoutDashboard },
    { key: 'products', label: 'منتجاتي', icon: Package, badgeCount: stats.totalProducts },
    { key: 'orders', label: 'الطلبات', icon: ShoppingBag, badgeCount: stats.newOrders },
    { key: 'shipments', label: 'الشحنات', icon: Truck },
    { key: 'finance', label: 'المستحقات والتسويات', icon: Wallet },
    { key: 'profile', label: 'ملف النشاط', icon: User },
    { key: 'memo-ai', label: 'مساعد Memo AI', icon: Sparkles },
  ];

  return (
    <DashboardLayout
      roleTitle="لوحة التاجر"
      accountSubtitle={merchantProfile?.businessName || user.email || ''}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={(key) => {
        if (key === 'memo-ai') {
          navigate('/memo-ai');
          return;
        }
        setActiveTab(key);
      }}
    >
      {!isApprovedMerchant && merchantProfile && (
        <div className="mb-6 p-5 rounded-2xl bg-[#E9FAFC] border border-[#27C6DA]/40 space-y-1">
          <p className="text-sm font-semibold text-[#3346D3]">
            حالة حساب التاجر: <ApprovalStatusLabel status={merchantProfile.status} />
          </p>
          <p className="text-xs text-[#26324B]">
            يمكنك إضافة المنتجات وإدارتها فور موافقة الإدارة على ملف نشاطك التجاري.
          </p>
        </div>
      )}

      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiBlock label="عدد المنتجات" value={stats.totalProducts} tone="primary" icon={Package} />
          <KpiBlock label="المنتجات النشطة" value={stats.activeProducts} tone="success" icon={CheckCircle2} />
          <KpiBlock label="الطلبات الجديدة" value={stats.newOrders} tone="warning" icon={Clock} />
          <KpiBlock label="قيد التجهيز" value={stats.processing} tone="info" icon={ShoppingBag} />
          <KpiBlock label="الطلبات المشحونة" value={stats.shipped} tone="violet" icon={Truck} />
          <KpiBlock label="الطلبات المكتملة" value={stats.delivered} tone="success" icon={CheckCircle2} />
          <KpiBlock label="إجمالي المبيعات" value={formatEGP(ledger.grossSales)} tone="primary" icon={TrendingUp} />
          <KpiBlock label="مستحقات التاجر الصافية" value={formatEGP(ledger.remainingBalance)} tone="success" icon={Wallet} />
        </div>
      )}

      {activeTab === 'products' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h2 className="text-xl font-bold text-[#26324B]">منتجاتي ({filteredProducts.length})</h2>
            <button
              type="button"
              disabled={!isApprovedMerchant && !isAdmin}
              onClick={openNewProduct}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm ds-btn-primary disabled:opacity-50 cursor-pointer self-start"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة منتج جديد</span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#3346D3] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="ابحث باسم المنتج أو القسم..."
                className="w-full pr-9 pl-3 py-2 text-sm ds-input"
              />
            </div>
            <select
              value={productCategoryFilter}
              onChange={(e) => setProductCategoryFilter(e.target.value)}
              className="sm:w-56 px-3 py-2 text-sm ds-input"
              aria-label="تصفية حسب القسم"
            >
              <option value="all">جميع الأقسام ({products.length})</option>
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
          </div>

          <div className="ds-card overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="ds-table-head text-xs">
                <tr>
                  <th className="py-3.5 px-4 font-semibold">المنتج</th>
                  <th className="py-3.5 px-4 font-semibold">سعر البيع</th>
                  <th className="py-3.5 px-4 font-semibold">العمولة</th>
                  <th className="py-3.5 px-4 font-semibold">المخزون</th>
                  <th className="py-3.5 px-4 font-semibold">الحالة</th>
                  <th className="py-3.5 px-4 font-semibold">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F3FA]">
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-[#7B849A]">
                      {products.length === 0 ? 'لم تقم بإضافة أي منتجات بعد.' : 'لا توجد منتجات مطابقة للبحث أو القسم المحدد.'}
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((p) => (
                    <tr key={p.id} className="hover:bg-[#FAFBFD]">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <MediaImage src={p.imageUrl} alt={p.nameAr} className="w-10 h-10 rounded-lg object-cover shrink-0 border border-[#E7EAF3]" />
                          <div>
                            <p className="font-medium text-[#26324B]">{p.nameAr}</p>
                            <p className="text-xs text-[#7B849A]">{p.category}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono-num text-[#26324B] font-medium">{formatEGP(p.salePrice)}</td>
                      <td className="py-3.5 px-4 font-mono-num text-[#16A36A] font-semibold">{formatEGP(p.affiliateCommission)}</td>
                      <td className="py-3.5 px-4 font-mono-num text-[#55607A]">{p.stock}</td>
                      <td className="py-3.5 px-4"><ProductStatusLabel status={p.status} /></td>
                      <td className="py-3.5 px-4 space-x-3 space-x-reverse whitespace-nowrap">
                        <button type="button" onClick={() => openEditProduct(p)} className="text-xs font-semibold text-[#3346D3] hover:underline cursor-pointer">تعديل</button>
                        <button type="button" onClick={() => setMediaProduct(p)} className="text-xs font-medium text-[#0E8FA3] hover:underline cursor-pointer">المكتبة التسويقية</button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'orders' && (
        <div className="space-y-4">
          <h2 className="text-xl font-bold text-[#26324B]">طلبات منتجاتي ({orders.length})</h2>
          <div className="ds-card overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="ds-table-head text-xs">
                <tr>
                  <th className="py-3.5 px-4 font-semibold">رقم الطلب</th>
                  <th className="py-3.5 px-4 font-semibold">المنتج</th>
                  <th className="py-3.5 px-4 font-semibold">العميل</th>
                  <th className="py-3.5 px-4 font-semibold">الإجمالي</th>
                  <th className="py-3.5 px-4 font-semibold">الدفع</th>
                  <th className="py-3.5 px-4 font-semibold">الحالة</th>
                  <th className="py-3.5 px-4 font-semibold">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F3FA]">
                {orders.length === 0 ? (
                  <tr><td colSpan={7} className="py-10 text-center text-[#7B849A]">لا توجد طلبات واردة بعد.</td></tr>
                ) : (
                  orders.map((o) => (
                    <tr key={o.id} className="hover:bg-[#FAFBFD]">
                      <td className="py-3.5 px-4 font-mono-num text-xs font-semibold text-[#3346D3]">{o.orderNumber}</td>
                      <td className="py-3.5 px-4 text-[#26324B] font-medium">{o.productName} ×{o.quantity}</td>
                      <td className="py-3.5 px-4 text-xs text-[#55607A]">{o.customerName} · {o.governorate}<br /><span className="font-mono-num text-[#7B849A]" dir="ltr">{o.customerPhone}</span></td>
                      <td className="py-3.5 px-4 font-mono-num text-[#26324B] font-medium">{formatEGP(o.totalAmount)}</td>
                      <td className="py-3.5 px-4"><PaymentStatusLabel status={o.paymentStatus} /></td>
                      <td className="py-3.5 px-4"><OrderStatusLabel status={o.status} /></td>
                      <td className="py-3.5 px-4">
                        {!['Delivered', 'Cancelled', 'Returned'].includes(o.status) && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveOrder(o);
                              setOrderNextStatus(o.status === 'New' ? 'Confirmed' : o.status);
                              setOrderCourier(o.courierName || '');
                              setOrderTracking(o.trackingNumber || '');
                              setOrderNote('');
                              setOrderCancelReason(o.cancelReason || '');
                            }}
                            className="text-xs font-semibold text-[#3346D3] hover:underline cursor-pointer"
                          >
                            تحديث الحالة
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'shipments' && (
        <div className="space-y-4">
          <h2 className="text-xl font-bold text-[#26324B]">الشحنات ({shipments.length})</h2>
          <div className="ds-card overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="ds-table-head text-xs">
                <tr>
                  <th className="py-3.5 px-4 font-semibold">رقم الطلب</th>
                  <th className="py-3.5 px-4 font-semibold">طريقة الشحن</th>
                  <th className="py-3.5 px-4 font-semibold">شركة الشحن</th>
                  <th className="py-3.5 px-4 font-semibold">رقم التتبع</th>
                  <th className="py-3.5 px-4 font-semibold">التكلفة</th>
                  <th className="py-3.5 px-4 font-semibold">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F3FA]">
                {shipments.length === 0 ? (
                  <tr><td colSpan={6} className="py-10 text-center text-[#7B849A]">لا توجد شحنات بعد.</td></tr>
                ) : (
                  shipments.map((s) => (
                    <tr key={s.id} className="hover:bg-[#FAFBFD]">
                      <td className="py-3.5 px-4 font-mono-num text-xs font-semibold text-[#3346D3]">{s.orderNumber}</td>
                      <td className="py-3.5 px-4 text-xs text-[#55607A]">{SHIPPING_MODE_LABELS[s.shippingMode]}</td>
                      <td className="py-3.5 px-4 text-[#26324B]">{s.courierName || '—'}</td>
                      <td className="py-3.5 px-4 font-mono-num text-[#55607A]">{s.trackingNumber || '—'}</td>
                      <td className="py-3.5 px-4 font-mono-num text-[#26324B]">{formatEGP(s.shippingCost)}</td>
                      <td className="py-3.5 px-4"><ShipmentStatusLabel status={s.status} /></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'finance' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiBlock label="إجمالي المبيعات" value={formatEGP(ledger.grossSales)} tone="primary" icon={TrendingUp} />
            <KpiBlock label="المبالغ المحصلة" value={formatEGP(ledger.collectedAmount)} tone="success" icon={CheckCircle2} />
            <KpiBlock label="عمولات المسوقين" value={formatEGP(ledger.affiliateCommissions)} tone="violet" icon={Wallet} />
            <KpiBlock label="حصة المنصة" value={formatEGP(ledger.platformFees)} tone="cyan" icon={Package} />
            <KpiBlock label="مصاريف شحن المنصة" value={formatEGP(ledger.shippingCosts)} tone="warning" icon={Truck} />
            <KpiBlock label="صافي المستحق للتاجر" value={formatEGP(ledger.netDues)} tone="info" icon={Wallet} />
            <KpiBlock label="تم صرفه بتسويات" value={formatEGP(ledger.settledPaid)} tone="success" icon={CheckCircle2} />
            <KpiBlock label="الرصيد المتبقي" value={formatEGP(ledger.remainingBalance)} tone="success" icon={Wallet} />
          </div>

          <div className="space-y-3">
            <h3 className="text-base font-semibold text-[#26324B]">سجل التسويات المالية</h3>
            <div className="ds-card overflow-x-auto">
              <table className="w-full text-sm text-right">
                <thead className="ds-table-head text-xs">
                  <tr>
                    <th className="py-3.5 px-4 font-semibold">التاريخ</th>
                    <th className="py-3.5 px-4 font-semibold">صافي التسوية</th>
                    <th className="py-3.5 px-4 font-semibold">المرجع</th>
                    <th className="py-3.5 px-4 font-semibold">الحالة</th>
                    <th className="py-3.5 px-4 font-semibold">ملاحظة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3FA]">
                  {settlements.length === 0 ? (
                    <tr><td colSpan={5} className="py-8 text-center text-[#7B849A]">لا توجد تسويات مسجلة بعد.</td></tr>
                  ) : (
                    settlements.map((s) => (
                      <tr key={s.id} className="hover:bg-[#FAFBFD]">
                        <td className="py-3.5 px-4 text-xs text-[#7B849A]">{formatDateAr(s.createdAt)}</td>
                        <td className="py-3.5 px-4 font-mono-num text-[#16A36A] font-semibold">{formatEGP(s.netAmount)}</td>
                        <td className="py-3.5 px-4 font-mono-num text-xs text-[#55607A]">{s.reference || '—'}</td>
                        <td className="py-3.5 px-4 text-xs font-semibold text-[#16A36A]">{s.status === 'paid' ? 'مدفوعة' : 'معلقة'}</td>
                        <td className="py-3.5 px-4 text-xs text-[#55607A]">{s.note || '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'profile' && merchantProfile && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await submitMerchantApplication({
                uid: user.uid,
                email: merchantProfile.email,
                businessName: merchantProfile.businessName,
                activityType: merchantProfile.activityType,
                ownerName: merchantProfile.ownerName,
                phone: pfPhone || merchantProfile.phone,
                governorate: merchantProfile.governorate,
                address: pfAddress || merchantProfile.address,
                payoutMethod: merchantProfile.payoutMethod || 'bank_transfer',
                payoutDetails: pfPayoutDetails || merchantProfile.payoutDetails || '',
                isUpdate: true,
              });
              showToast('تم حفظ بيانات التاجر', 'success');
            } catch {
              showToast('تعذر حفظ البيانات', 'error');
            }
          }}
          className="max-w-2xl ds-card p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#26324B]">{merchantProfile.businessName}</h2>
            <ApprovalStatusLabel status={merchantProfile.status} />
          </div>
          <p className="text-xs text-[#55607A]">نسبة المنصة المعتمدة: <span className="font-mono-num font-semibold text-[#3346D3]">{merchantProfile.platformFeePercent ?? platformConfig.defaultPlatformFeePercent}%</span></p>
          <label className="block space-y-1 text-sm">
            <span className="text-[#26324B] font-medium">رقم الهاتف</span>
            <input value={pfPhone} onChange={(e) => setPfPhone(e.target.value)} dir="ltr" className="w-full px-3 py-2.5 ds-input font-mono-num" />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="text-[#26324B] font-medium">العنوان</span>
            <input value={pfAddress} onChange={(e) => setPfAddress(e.target.value)} className="w-full px-3 py-2.5 ds-input" />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="text-[#26324B] font-medium">بيانات الحساب البنكي / المحفظة</span>
            <input value={pfPayoutDetails} onChange={(e) => setPfPayoutDetails(e.target.value)} className="w-full px-3 py-2.5 ds-input" />
          </label>
          <button type="submit" className="px-6 py-2.5 text-sm ds-btn-primary cursor-pointer">حفظ التعديلات</button>
        </form>
      )}

      {/* Product Add/Edit Modal */}
      {showProductForm && (
        <div className="fixed inset-0 z-50 ds-modal-backdrop flex items-center justify-center p-4">
          <form onSubmit={handleSaveProduct} className="max-w-3xl w-full max-h-[90vh] overflow-y-auto ds-modal-panel p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-[#F1F3FA] pb-3">
              <h3 className="text-lg font-bold text-[#26324B]">{editingProduct ? 'تعديل المنتج' : 'إضافة منتج جديد للمراجعة'}</h3>
              <button type="button" onClick={() => setShowProductForm(false)} className="text-xs font-medium text-[#55607A] hover:text-[#3346D3] cursor-pointer">إغلاق</button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <label className="space-y-1">
                <span className="text-[#26324B] font-medium">اسم المنتج *</span>
                <input required minLength={2} value={nameAr} onChange={(e) => setNameAr(e.target.value)} className="w-full px-3 py-2 ds-input" />
              </label>
              <label className="space-y-1">
                <span className="text-[#26324B] font-medium">القسم *</span>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full px-3 py-2 ds-input">
                  {getProductCategoryOptions(editingProduct?.category).map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[#26324B] font-medium">السعر الأساسي (ج.م) *</span>
                <input type="number" min={0} required value={basePrice} onChange={(e) => setBasePrice(Number(e.target.value) || 0)} className="w-full px-3 py-2 ds-input font-mono-num" />
              </label>
              <label className="space-y-1">
                <span className="text-[#26324B] font-medium">سعر البيع النهائي (ج.م) *</span>
                <input type="number" min={1} required value={salePrice} onChange={(e) => setSalePrice(Number(e.target.value) || 0)} className="w-full px-3 py-2 ds-input font-mono-num" />
              </label>
              <label className="space-y-1">
                <span className="text-[#26324B] font-medium">عمولة المسوق المقترحة (ج.م) *</span>
                <input type="number" min={0} required value={suggestedCommission} onChange={(e) => setSuggestedCommission(Number(e.target.value) || 0)} className="w-full px-3 py-2 ds-input font-mono-num" />
              </label>
              <label className="space-y-1">
                <span className="text-[#26324B] font-medium">الكمية المتاحة *</span>
                <input type="number" min={0} required value={stock} onChange={(e) => setStock(Number(e.target.value) || 0)} className="w-full px-3 py-2 ds-input font-mono-num" />
              </label>
              <label className="space-y-1">
                <span className="text-[#26324B] font-medium">طريقة الشحن *</span>
                <select value={shippingMode} onChange={(e) => setShippingMode(e.target.value as ShippingMode)} className="w-full px-3 py-2 ds-input">
                  <option value="merchant">شحن التاجر</option>
                  <option value="platform">شحن المنصة</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[#26324B] font-medium">تكلفة الشحن (ج.م) *</span>
                <input type="number" min={0} required value={shippingCost} onChange={(e) => setShippingCost(Number(e.target.value) || 0)} className="w-full px-3 py-2 ds-input font-mono-num" />
              </label>
              <label className="space-y-1">
                <span className="text-[#26324B] font-medium">رابط صورة المنتج</span>
                <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://..." className="w-full px-3 py-2 ds-input" dir="ltr" />
              </label>
              <label className="space-y-1">
                <span className="text-[#26324B] font-medium">رابط فيديو المنتج</span>
                <input value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} placeholder="https://..." className="w-full px-3 py-2 ds-input" dir="ltr" />
              </label>
            </div>
            <label className="block space-y-1 text-sm">
              <span className="text-[#26324B] font-medium">وصف المنتج *</span>
              <textarea required minLength={4} rows={3} value={descriptionAr} onChange={(e) => setDescriptionAr(e.target.value)} className="w-full px-3 py-2 ds-input" />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <label className="space-y-1">
                <span className="text-[#26324B] font-medium">المواصفات الفنية</span>
                <textarea rows={2} value={specsAr} onChange={(e) => setSpecsAr(e.target.value)} className="w-full px-3 py-2 ds-input" />
              </label>
              <label className="space-y-1">
                <span className="text-[#26324B] font-medium">الوصف التسويقي المقترح للمسوقين</span>
                <textarea rows={2} value={marketingCopyAr} onChange={(e) => setMarketingCopyAr(e.target.value)} className="w-full px-3 py-2 ds-input" />
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <label className="space-y-1">
                <span className="text-[#26324B] font-medium">الوزن والأبعاد</span>
                <input value={weightDimensions} onChange={(e) => setWeightDimensions(e.target.value)} className="w-full px-3 py-2 ds-input" />
              </label>
              <label className="space-y-1">
                <span className="text-[#26324B] font-medium">سياسة الاستبدال والإرجاع</span>
                <input value={returnPolicyAr} onChange={(e) => setReturnPolicyAr(e.target.value)} className="w-full px-3 py-2 ds-input" />
              </label>
            </div>
            <p className="text-xs text-[#55607A]">
              صافي التاجر التقديري بعد العمولة وحصة المنصة ({formatEGP(estPlatformFee)}):{' '}
              <strong className="font-mono-num text-[#16A36A]">{formatEGP(Math.max(0, salePrice - suggestedCommission - estPlatformFee))}</strong>
            </p>
            <button type="submit" disabled={savingProduct} className="w-full py-3 text-sm ds-btn-primary cursor-pointer">
              {savingProduct ? 'جارٍ الإرسال...' : 'إرسال المنتج للمراجعة'}
            </button>
          </form>
        </div>
      )}

      {/* Marketing Media Manager Modal */}
      {mediaProduct && (
        <div className="fixed inset-0 z-50 ds-modal-backdrop flex items-center justify-center p-4">
          <div className="max-w-xl w-full max-h-[85vh] overflow-y-auto ds-modal-panel p-6 space-y-5">
            <div className="flex justify-between items-center border-b border-[#F1F3FA] pb-3">
              <h3 className="text-base font-bold text-[#26324B]">المكتبة التسويقية: {mediaProduct.nameAr}</h3>
              <button type="button" onClick={() => setMediaProduct(null)} className="text-xs font-medium text-[#55607A] hover:text-[#3346D3] cursor-pointer">إغلاق</button>
            </div>
            <form onSubmit={handleAddMedia} className="space-y-3 border-b border-[#F1F3FA] pb-5">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <select value={mediaType} onChange={(e) => setMediaType(e.target.value as 'image' | 'video' | 'ad_copy')} className="px-3 py-2 ds-input">
                  <option value="image">صورة</option>
                  <option value="video">فيديو</option>
                  <option value="ad_copy">نص إعلاني</option>
                </select>
                <input required placeholder="عنوان المادة" value={mediaTitle} onChange={(e) => setMediaTitle(e.target.value)} className="px-3 py-2 ds-input" />
              </div>
              {mediaType !== 'ad_copy' && (
                <input required placeholder="رابط الصورة أو الفيديو" value={mediaUrl} onChange={(e) => setMediaUrl(e.target.value)} className="w-full px-3 py-2 text-sm ds-input" dir="ltr" />
              )}
              <textarea rows={2} placeholder="نص إعلاني أو وصف إضافي" value={mediaText} onChange={(e) => setMediaText(e.target.value)} className="w-full px-3 py-2 text-sm ds-input" />
              <button type="submit" className="px-4 py-2 text-xs ds-btn-primary cursor-pointer">إضافة المادة</button>
            </form>
            <div className="space-y-2">
              {productMedia.filter((m) => m.productId === mediaProduct.id).map((m) => (
                <div key={m.id} className="flex items-center justify-between p-3 rounded-lg bg-[#F7F8FF] border border-[#E7EAF3] text-sm">
                  <span className="text-[#26324B] truncate">{m.title}</span>
                  <button type="button" onClick={() => removeProductMediaItem(m.id)} className="text-[#E5484D] hover:opacity-80 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Order Status Modal */}
      {activeOrder && (
        <div className="fixed inset-0 z-50 ds-modal-backdrop flex items-center justify-center p-4">
          <form onSubmit={handleUpdateOrder} className="max-w-md w-full ds-modal-panel p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-[#F1F3FA] pb-3">
              <h3 className="text-base font-bold text-[#26324B]">تحديث الطلب #{activeOrder.orderNumber}</h3>
              <button type="button" onClick={() => setActiveOrder(null)} className="text-xs font-medium text-[#55607A] cursor-pointer">إغلاق</button>
            </div>
            <select value={orderNextStatus} onChange={(e) => setOrderNextStatus(e.target.value as OrderStatus)} className="w-full px-3 py-2.5 text-sm ds-input">
              <option value="Confirmed">مؤكد</option>
              <option value="Processing">قيد التجهيز</option>
              <option value="Shipped">تم الشحن</option>
              <option value="Out for Delivery">خرج للتوصيل</option>
              <option value="Delivered">تم التسليم</option>
              <option value="Cancelled">ملغي</option>
              <option value="Returned">مرتجع</option>
            </select>
            <input placeholder="شركة الشحن" value={orderCourier} onChange={(e) => setOrderCourier(e.target.value)} className="w-full px-3 py-2.5 text-sm ds-input" />
            <input placeholder="رقم التتبع" value={orderTracking} onChange={(e) => setOrderTracking(e.target.value)} className="w-full px-3 py-2.5 text-sm ds-input font-mono-num" dir="ltr" />
            {(orderNextStatus === 'Cancelled' || orderNextStatus === 'Returned') && (
              <input required placeholder="سبب الإلغاء أو المرتجع *" value={orderCancelReason} onChange={(e) => setOrderCancelReason(e.target.value)} className="w-full px-3 py-2.5 text-sm ds-input" />
            )}
            <input placeholder="ملاحظة لسجل الطلب" value={orderNote} onChange={(e) => setOrderNote(e.target.value)} className="w-full px-3 py-2.5 text-sm ds-input" />
            <button type="submit" className="w-full py-2.5 text-sm ds-btn-primary cursor-pointer">حفظ التحديث</button>
          </form>
        </div>
      )}
    </DashboardLayout>
  );
}
