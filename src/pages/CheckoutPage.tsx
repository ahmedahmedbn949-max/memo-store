import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Banknote, BookOpen, Copy, MapPin, MessageCircle, ShieldCheck, Truck, Upload, Wallet } from 'lucide-react';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { useStore } from '../context/StoreContext';
import { useSeoMeta } from '../hooks/useSeoMeta';
import { db, getArabicFirestoreErrorMessage, logFirestoreError, OperationType } from '../firebase';
import { trackConversionEvent } from '../lib/analytics';
import { resolveCartItems } from '../lib/cartUtils';
import { compressImageToDataUrl } from '../lib/imageUtils';
import {
  calcShippingFromZones,
  clampStr,
  EGYPT_GOVERNORATE_NAMES,
  formatEGP,
  generateOrderNumber,
  isValidEgyptPhone,
  isValidEmail,
} from '../lib/validation';
import { PaymentGateway, SCHEMA_LIMITS } from '../types';

const BUILTIN_COD_GATEWAY: PaymentGateway = {
  id: 'cash-on-delivery',
  nameAr: 'الدفع عند الاستلام (كاش للمندوب)',
  providerType: 'cash_on_delivery',
  accountLabelAr: 'وسيلة السداد الأساسية',
  accountValue: 'ادفع نقداً لمندوب شركة الشحن عند الاستلام',
  instructionsAr: 'سيصلك المندوب إلى عنوانك؛ يمكنك معاينة التغليف ودفع الإجمالي نقداً عند الاستلام.',
  isActive: true,
  sortOrder: 0,
};

export function CheckoutPage() {
  const {
    user,
    userProfile,
    cart,
    products,
    ebooks,
    appliedCoupon,
    applyCouponCode,
    removeCoupon,
    clearCart,
    settings,
    paymentGateways,
    shippingZones,
    shippingConfig,
    signInWithGoogle,
    authBusy,
    authError,
    showToast,
    navigate,
  } = useStore();

  const items = resolveCartItems(cart, products, ebooks);
  const physicalItems = items.filter((i) => i.kind === 'product');
  const ebookItems = items.filter((i) => i.kind === 'ebook');
  const hasPhysicalItems = physicalItems.length > 0;
  const hasEbookItems = ebookItems.length > 0;

  // Cash on Delivery (الدفع عند الاستلام) is the sole primary method for physical orders.
  // Do NOT inject electronic payment gateways unless admin configured non-COD methods specifically for digital E-Books.
  const availableGateways = useMemo<PaymentGateway[]>(() => {
    const active = paymentGateways.filter((g) => g.isActive);
    if (hasPhysicalItems) {
      const codGateways = active.filter((g) => g.providerType === 'cash_on_delivery');
      return codGateways.length > 0 ? codGateways : [BUILTIN_COD_GATEWAY];
    }
    const digitalGateways = active.filter((g) => g.providerType !== 'cash_on_delivery');
    if (digitalGateways.length > 0) return digitalGateways;
    return [
      {
        id: 'manual-transfer-digital',
        nameAr: 'تحويل يدوي لتفعيل الكتب الإلكترونية',
        providerType: 'manual_transfer',
        accountLabelAr: 'بيانات التحويل',
        accountValue: settings.vodafoneCashNumber || settings.supportEmail || 'MemoStore',
        instructionsAr: 'أدخل مرجع التحويل أو تواصل عبر واتساب لتأكيد تفعيل الكتاب في مكتبتك.',
        isActive: true,
        sortOrder: 1,
      },
    ];
  }, [hasPhysicalItems, paymentGateways, settings.vodafoneCashNumber, settings.supportEmail]);

  const governorateChoices = useMemo(() => {
    const activeZones = shippingZones.filter((z) => z.isActive);
    const zoneNames = new Set(activeZones.map((z) => z.nameAr.trim()));
    const list: { name: string; labelCost: string }[] = [];

    for (const z of activeZones) {
      list.push({
        name: z.nameAr,
        labelCost: z.shippingCost === 0 ? 'مجاني' : formatEGP(z.shippingCost),
      });
    }

    for (const govName of EGYPT_GOVERNORATE_NAMES) {
      if (!zoneNames.has(govName)) {
        const defFee = Math.max(0, Math.round(shippingConfig.defaultShippingCost || 0));
        list.push({
          name: govName,
          labelCost: defFee > 0 ? formatEGP(defFee) : 'يُحدد من الإدارة',
        });
      }
    }

    return list;
  }, [shippingZones, shippingConfig.defaultShippingCost]);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');

  const [shippingGovernorate, setShippingGovernorate] = useState(
    governorateChoices[0]?.name || EGYPT_GOVERNORATE_NAMES[0]
  );
  const [shippingCity, setShippingCity] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [shippingNotes, setShippingNotes] = useState('');

  const [selectedGatewayId, setSelectedGatewayId] = useState<string>('');
  const [ebookDeliveryMethod, setEbookDeliveryMethod] = useState<'account_library' | 'whatsapp_and_library'>('account_library');
  const [paymentWalletNumber, setPaymentWalletNumber] = useState('');
  const [paymentReference, setPaymentReference] = useState('');
  const [proofImage, setProofImage] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const submittingRef = useRef(false);
  const orderSubmittedRef = useRef(false);

  const selectedGateway =
    availableGateways.find((g) => g.id === selectedGatewayId) || availableGateways[0];
  const isCOD = selectedGateway?.providerType === 'cash_on_delivery';

  useEffect(() => {
    if (availableGateways.length > 0 && !availableGateways.some((g) => g.id === selectedGatewayId)) {
      setSelectedGatewayId(availableGateways[0].id);
    }
  }, [availableGateways, selectedGatewayId]);

  useEffect(() => {
    if (
      governorateChoices.length > 0 &&
      !governorateChoices.some((g) => g.name === shippingGovernorate)
    ) {
      setShippingGovernorate(governorateChoices[0].name);
    }
  }, [governorateChoices, shippingGovernorate]);

  useSeoMeta({
    title: `إتمام الطلب – ${settings.storeName || 'MemoStore'}`,
    description:
      'أكمل طلبك واختر عنوان الشحن لتأكيد الطلب مع خدمة الدفع عند الاستلام.',
    canonicalPath: '/checkout',
  });

  useEffect(() => {
    if (userProfile) {
      setCustomerName((prev) => prev || userProfile.displayName || '');
      setCustomerEmail((prev) => prev || userProfile.email || '');
      setCustomerPhone((prev) => prev || userProfile.phone || '');
    } else if (user) {
      setCustomerName((prev) => prev || user.displayName || '');
      setCustomerEmail((prev) => prev || user.email || '');
    }
  }, [user, userProfile]);

  const subtotal = items.reduce(
    (sum, i) => sum + Math.round(i.unitPrice) * i.quantity,
    0
  );
  let discountAmount = 0;
  if (appliedCoupon && subtotal >= appliedCoupon.minOrderAmount) {
    discountAmount =
      appliedCoupon.discountType === 'percent'
        ? Math.round((subtotal * appliedCoupon.discountValue) / 100)
        : Math.min(subtotal, Math.round(appliedCoupon.discountValue));
  }
  const effectiveCouponCode =
    appliedCoupon && discountAmount > 0 ? appliedCoupon.code : '';

  const {
    fee: shippingCost,
    etaDays,
    isFree: isFreeShipping,
    isConfigured: isShippingConfigured,
  } = calcShippingFromZones(
    shippingGovernorate,
    subtotal,
    hasPhysicalItems,
    shippingZones,
    shippingConfig
  );
  const totalAmount = Math.max(0, subtotal + shippingCost - discountAmount);
  const remainingForFreeShipping =
    shippingConfig.freeShippingEnabled && shippingConfig.freeShippingThreshold > 0
      ? Math.max(0, shippingConfig.freeShippingThreshold - subtotal)
      : null;

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 1000, 250000);
      setProofImage(dataUrl);
      setSubmitError(null);
      showToast('تم إرفاق صورة إيصال التحويل بنجاح', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر تحميل الصورة';
      setSubmitError(msg);
      showToast(msg, 'error');
    }
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`تم نسخ ${label}`, 'info');
    } catch {
      showToast('تعذر النسخ التلقائي', 'error');
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || orderSubmittedRef.current) {
      return;
    }

    setSubmitError(null);

    if (!user) {
      const msg = 'يرجى تسجيل الدخول بحساب جوجل لإتمام الطلب ومتابعة حالة الشحن.';
      setSubmitError(msg);
      showToast(msg, 'info');
      submittingRef.current = true;
      try {
        await signInWithGoogle();
      } finally {
        submittingRef.current = false;
      }
      return;
    }

    if (!user.emailVerified) {
      const msg = 'حسابك غير موثق بالبريد الإلكتروني. يرجى تسجيل الدخول بحساب جوجل موثق لإتمام الطلب.';
      setSubmitError(msg);
      showToast(msg, 'error');
      return;
    }

    if (items.length === 0) {
      const msg = 'سلتك فارغة. يرجى إضافة منتج أولاً.';
      setSubmitError(msg);
      showToast(msg, 'error');
      return;
    }

    if (!selectedGateway) {
      const msg = 'يرجى اختيار طريقة الدفع المناسبة.';
      setSubmitError(msg);
      showToast(msg, 'error');
      return;
    }

    const cleanName = clampStr(customerName, 100);
    const cleanEmail = clampStr(customerEmail, SCHEMA_LIMITS.EMAIL_MAX);
    const cleanPhone = clampStr(customerPhone.replace(/[\s-]/g, ''), SCHEMA_LIMITS.PHONE_MAX);
    const cleanGov = hasPhysicalItems ? clampStr(shippingGovernorate, SCHEMA_LIMITS.SHIPPING_GOV_MAX) : '';
    const cleanCity = hasPhysicalItems ? clampStr(shippingCity, SCHEMA_LIMITS.SHIPPING_CITY_MAX) : '';
    const cleanAddress = hasPhysicalItems ? clampStr(shippingAddress, SCHEMA_LIMITS.SHIPPING_ADDRESS_MAX) : '';
    const cleanShippingNotes = hasPhysicalItems ? clampStr(shippingNotes, SCHEMA_LIMITS.SHIPPING_NOTES_MAX) : '';
    const cleanWallet = isCOD ? '' : clampStr(paymentWalletNumber, 40);
    const cleanRef = isCOD ? '' : clampStr(paymentReference, SCHEMA_LIMITS.PAYMENT_REF_MAX);

    if (cleanName.length < 2) {
      const msg = 'يرجى إدخال الاسم الكامل (حرفين على الأقل).';
      setSubmitError(msg);
      showToast(msg, 'error');
      return;
    }
    if (!isValidEgyptPhone(cleanPhone)) {
      const msg = 'يرجى إدخال رقم هاتف مصري صحيح (مثال: 01012345678).';
      setSubmitError(msg);
      showToast(msg, 'error');
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      const msg = 'يرجى إدخال بريد إلكتروني صحيح.';
      setSubmitError(msg);
      showToast(msg, 'error');
      return;
    }

    if (hasPhysicalItems) {
      if (!cleanGov) {
        const msg = 'يرجى اختيار المحافظة للشحن.';
        setSubmitError(msg);
        showToast(msg, 'error');
        return;
      }
      if (cleanCity.length < 2) {
        const msg = 'يرجى إدخال اسم المدينة أو المركز / المنطقة.';
        setSubmitError(msg);
        showToast(msg, 'error');
        return;
      }
      if (cleanAddress.length < 5) {
        const msg = 'يرجى إدخال العنوان التفصيلي لتسليم الشحنة (الشارع، رقم العقار، الدور).';
        setSubmitError(msg);
        showToast(msg, 'error');
        return;
      }
    }

    if (!isCOD && !cleanRef && !proofImage && !cleanWallet) {
      const msg = 'يرجى إدخال رقم المحفظة المحول منها أو رقم المرجع أو إرفاق صورة الإيصال لإثبات الدفع.';
      setSubmitError(msg);
      showToast(msg, 'error');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);

    const orderId = `ord_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    const orderNumber = generateOrderNumber();
    const hasProof = !isCOD && Boolean(cleanRef || proofImage);
    const status = isCOD ? 'new' : hasProof ? 'payment_submitted' : 'awaiting_payment';
    const refWithGateway = isCOD
      ? 'الدفع عند الاستلام (COD)'
      : cleanRef
        ? clampStr(`${selectedGateway.nameAr}: ${cleanRef}`, SCHEMA_LIMITS.PAYMENT_REF_MAX)
        : clampStr(selectedGateway.nameAr, SCHEMA_LIMITS.PAYMENT_REF_MAX);

    const batch = writeBatch(db);
    const orderRef = doc(db, 'orders', orderId);
    batch.set(orderRef, {
      orderNumber,
      userId: user.uid,
      customerName: cleanName,
      customerEmail: cleanEmail,
      customerPhone: cleanPhone,
      shippingGovernorate: cleanGov,
      shippingCity: cleanCity,
      shippingAddress: cleanAddress,
      shippingNotes: cleanShippingNotes,
      shippingCost,
      items: items.slice(0, SCHEMA_LIMITS.ORDER_ITEMS_MAX).map((i) => ({
        productId: i.productId,
        nameAr: clampStr(i.nameAr || 'منتج', SCHEMA_LIMITS.NAME_MAX),
        durationLabel: clampStr(i.durationLabel || 'قياسي', 100),
        unitPrice: Math.max(0, Math.round(i.unitPrice)),
        quantity: Math.max(1, Math.min(50, Math.round(i.quantity))),
      })),
      subtotal,
      discountAmount,
      couponCode: effectiveCouponCode,
      totalAmount,
      paymentMethod: selectedGateway.providerType,
      paymentWalletNumber: cleanWallet,
      paymentReference: refWithGateway,
      ...(hasEbookItems ? { ebookDeliveryMethod } : {}),
      status,
      adminNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (hasProof) {
      const proofId = `proof_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      batch.set(doc(db, 'orders', orderId, 'paymentProofs', proofId), {
        orderId,
        userId: user.uid,
        imageDataUrl: proofImage,
        referenceText: refWithGateway,
        walletNumber: cleanWallet,
        createdAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
      orderSubmittedRef.current = true;
      trackConversionEvent('begin_checkout_submitted', {
        currency: 'EGP',
        value: totalAmount,
        order_number: orderNumber,
      });
      clearCart();
      showToast(`تم تسجيل طلبك رقم ${orderNumber} بنجاح`, 'success');
      navigate(`/order-confirmation/${orderId}`);
    } catch (err) {
      logFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
      const msg = getArabicFirestoreErrorMessage(
        err,
        'تعذر تسجيل الطلب حالياً. يرجى التحقق من البيانات والمحاولة مرة أخرى.'
      );
      setSubmitError(msg);
      showToast(msg, 'error');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold text-white">لا توجد منتجات في السلة</h1>
        <p className="text-sm text-neutral-400">أضف منتجاتك المفضلة أولاً للمتابعة إلى صفحة الشحن وإتمام الطلب.</p>
        <button
          type="button"
          onClick={() => navigate('/products')}
          className="px-6 py-3 bg-[#D4AF37] text-[#0B0B0B] text-sm font-bold rounded-xl cursor-pointer"
        >
          تصفح المنتجات
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-white">إتمام الطلب وبيانات الشحن</h1>
        <p className="text-sm text-neutral-400">
          {hasPhysicalItems
            ? 'أدخل عنوان التوصيل بدقة لإتمام طلبك بخدمة الدفع عند الاستلام لجميع المحافظات.'
            : 'أكمل طلبك وأرفق مرجع التحويل لتفعيل الوصول في مكتبتك.'}
        </p>
      </div>

      {!user && (
        <div className="bg-[#141414] border border-[#D4AF37]/40 rounded-2xl p-6 space-y-3">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-[#D4AF37]">تسجيل الدخول لحفظ طلبك ومتابعة الشحنة</h2>
              <p className="text-sm text-neutral-300 mt-1">
                يمكنك متابعة حالة الطلب ورقم البوليصة وإشعارات التوصيل مباشرة داخل حسابك الشخصي.
              </p>
            </div>
            <button
              type="button"
              disabled={authBusy}
              onClick={signInWithGoogle}
              className="px-6 py-3 bg-[#D4AF37] text-[#0B0B0B] text-sm font-bold rounded-xl hover:bg-[#E5C158] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {authBusy ? 'جاري فتح تسجيل الدخول...' : 'تسجيل الدخول بحساب جوجل'}
            </button>
          </div>
          {authError && (
            <p role="alert" className="text-xs text-red-400 bg-red-500/10 border border-red-500/25 rounded-xl p-3 leading-relaxed">
              {authError}
            </p>
          )}
        </div>
      )}

      <form onSubmit={handleSubmitOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* Customer Information */}
          <section className="bg-[#141414] border border-white/10 rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-white">1. بيانات المستلم</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs text-neutral-300 block">الاسم الكامل *</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="الاسم الثلاثي"
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-neutral-300 block">رقم الهاتف *</label>
                <input
                  type="tel"
                  required
                  dir="ltr"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="01012345678"
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white text-right font-mono-num focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <div className="sm:col-span-2 space-y-1.5">
                <label className="text-xs text-neutral-300 block">البريد الإلكتروني (لإشعارات الطلب والشحن) *</label>
                <input
                  type="email"
                  required
                  dir="ltr"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white text-right focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            </div>
          </section>

          {/* Shipping Address for Physical Products */}
          {hasPhysicalItems && (
            <section className="bg-[#141414] border border-white/10 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-[#D4AF37]" />
                  <h2 className="text-lg font-bold text-white">2. عنوان التوصيل والشحن</h2>
                </div>
                <span className="text-xs text-[#D4AF37] font-medium">
                  {etaDays}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs text-neutral-300 block">المحافظة / المنطقة *</label>
                  <select
                    value={shippingGovernorate}
                    onChange={(e) => setShippingGovernorate(e.target.value)}
                    className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                  >
                    {governorateChoices.map((gov) => (
                      <option key={gov.name} value={gov.name}>
                        {gov.name} ({isFreeShipping ? 'شحن مجاني' : gov.labelCost})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-neutral-300 block">المدينة / المركز / الحي *</label>
                  <input
                    type="text"
                    required
                    value={shippingCity}
                    onChange={(e) => setShippingCity(e.target.value)}
                    placeholder="مثال: مدينة نصر / سموحة / الشيخ زايد"
                    className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-xs text-neutral-300 block">العنوان التفصيلي (الشارع، رقم العقار، الدور، الشقة) *</label>
                  <input
                    type="text"
                    required
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    placeholder="مثال: 18 شارع عباس العقاد، بجوار بنك مصر، الدور الرابع، شقة 8"
                    className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-xs text-neutral-300 block">ملاحظات إضافية لمندوب الشحن (اختياري)</label>
                  <input
                    type="text"
                    value={shippingNotes}
                    onChange={(e) => setShippingNotes(e.target.value)}
                    placeholder="مثال: الاتصال قبل الوصول بساعة / متاح بعد 4 عصراً"
                    className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>
            </section>
          )}

          {/* E-Book Delivery Preference */}
          {hasEbookItems && (
            <section className="bg-[#141414] border border-white/10 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-[#D4AF37]" />
                  <h2 className="text-lg font-bold text-white">
                    {hasPhysicalItems ? '3. خيار تسليم الكتب الإلكترونية' : '2. خيار تسليم الكتب الإلكترونية'}
                  </h2>
                </div>
                <span className="text-xs text-[#D4AF37] font-medium">تسليم رقمي · بدون مصاريف شحن</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setEbookDeliveryMethod('account_library')}
                  className={`p-4 rounded-xl border text-right space-y-1.5 transition-colors cursor-pointer ${
                    ebookDeliveryMethod === 'account_library'
                      ? 'bg-[#D4AF37]/15 border-[#D4AF37]'
                      : 'bg-[#0B0B0B] border-white/15 hover:border-white/30'
                  }`}
                >
                  <div className="flex items-center gap-2 text-sm font-bold text-white">
                    <BookOpen className="w-4 h-4 text-[#D4AF37] shrink-0" />
                    <span>في قسم «مكتبتي» داخل الحساب</span>
                  </div>
                  <p className="text-xs text-neutral-400 leading-relaxed">
                    يتفعل رابط تحميل ملف PDF مباشرة داخل حسابك فور تأكيد الإدارة للدفع.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setEbookDeliveryMethod('whatsapp_and_library')}
                  className={`p-4 rounded-xl border text-right space-y-1.5 transition-colors cursor-pointer ${
                    ebookDeliveryMethod === 'whatsapp_and_library'
                      ? 'bg-[#D4AF37]/15 border-[#D4AF37]'
                      : 'bg-[#0B0B0B] border-white/15 hover:border-white/30'
                  }`}
                >
                  <div className="flex items-center gap-2 text-sm font-bold text-white">
                    <MessageCircle className="w-4 h-4 text-[#D4AF37] shrink-0" />
                    <span>عبر واتساب + قسم «مكتبتي»</span>
                  </div>
                  <p className="text-xs text-neutral-400 leading-relaxed">
                    نرسل لك الكتاب على رقم الواتساب المسجل مع إتاحة التحميل الدائم في مكتبتك.
                  </p>
                </button>
              </div>
            </section>
          )}

          {/* Payment Method & Instructions */}
          <section className="bg-[#141414] border border-white/10 rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-2">
              <Wallet className="w-5 h-5 text-[#D4AF37]" />
              <h2 className="text-lg font-bold text-white">
                {hasPhysicalItems && hasEbookItems
                  ? '4. طريقة الدفع'
                  : hasPhysicalItems
                    ? '3. طريقة الدفع'
                    : '3. طريقة الدفع وإثبات التحويل'}
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {availableGateways.map((gw) => (
                <button
                  key={gw.id}
                  type="button"
                  onClick={() => setSelectedGatewayId(gw.id)}
                  className={`p-3.5 rounded-xl border text-right text-sm font-semibold transition-colors cursor-pointer ${
                    selectedGateway?.id === gw.id
                      ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-[#D4AF37]'
                      : 'bg-[#0B0B0B] border-white/15 text-neutral-300 hover:border-white/30'
                  }`}
                >
                  {gw.nameAr}
                </button>
              ))}
            </div>

            {selectedGateway && isCOD ? (
              <div className="p-5 rounded-xl bg-[#0B0B0B] border border-[#D4AF37]/30 space-y-2.5 text-sm">
                <div className="flex items-center gap-2 text-[#D4AF37] font-bold">
                  <Banknote className="w-5 h-5 shrink-0" />
                  <span>الدفع عند الاستلام (Cash on Delivery)</span>
                </div>
                <p className="text-neutral-300 leading-relaxed">
                  لا يلزم أي دفع مسبق الآن. ستدفع مبلغ{' '}
                  <span className="font-bold text-[#D4AF37] tabular-nums">{formatEGP(totalAmount)}</span>{' '}
                  نقداً لمندوب التوصيل عند استلام الشحنة والتأكد من سلامة المنتج.
                </p>
                {selectedGateway.instructionsAr && (
                  <p className="text-xs text-neutral-400">{selectedGateway.instructionsAr}</p>
                )}
              </div>
            ) : (
              selectedGateway && (
                <>
                  <div className="p-4 rounded-xl bg-[#0B0B0B] border border-[#D4AF37]/30 space-y-3 text-sm">
                    <p className="text-neutral-300">
                      يرجى تحويل مبلغ{' '}
                      <span className="font-bold text-[#D4AF37] tabular-nums">{formatEGP(totalAmount)}</span> عبر{' '}
                      <span className="font-bold text-white">{selectedGateway.nameAr}</span>:
                    </p>

                    <div className="flex items-center justify-between gap-3 bg-[#141414] px-4 py-3 rounded-xl border border-white/10">
                      <div className="min-w-0">
                        <span className="text-xs text-neutral-400 block">{selectedGateway.accountLabelAr}</span>
                        <span className="font-mono-num font-bold text-white text-base break-all" dir="ltr">
                          {selectedGateway.accountValue}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyText(selectedGateway.accountValue, selectedGateway.accountLabelAr)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D4AF37]/15 text-[#D4AF37] text-xs font-semibold shrink-0 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>نسخ</span>
                      </button>
                    </div>

                    {selectedGateway.instructionsAr && (
                      <p className="text-xs text-neutral-400 leading-relaxed">{selectedGateway.instructionsAr}</p>
                    )}
                  </div>

                  {/* Proof inputs */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs text-neutral-300 block">الرقم المحول منه / حسابك</label>
                      <input
                        type="text"
                        dir="ltr"
                        value={paymentWalletNumber}
                        onChange={(e) => setPaymentWalletNumber(e.target.value)}
                        placeholder="010xxxxxxxx"
                        className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white text-right font-mono-num focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs text-neutral-300 block">رقم مرجع العملية / الملاحظة</label>
                      <input
                        type="text"
                        value={paymentReference}
                        onChange={(e) => setPaymentReference(e.target.value)}
                        placeholder="رقم المرجع في رسالة التحويل"
                        className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs text-neutral-300 block">صورة إيصال الدفع (Screenshot)</label>
                    <label className="flex flex-col items-center justify-center gap-2 p-5 border border-dashed border-white/20 rounded-xl bg-[#0B0B0B] hover:border-[#D4AF37]/60 transition-colors cursor-pointer">
                      <Upload className="w-5 h-5 text-[#D4AF37]" />
                      <span className="text-xs text-neutral-300">
                        {proofImage ? 'تم رفع صورة الإيصال بنجاح (انقر للاستبدال)' : 'اضغط لرفع لقطة شاشة لإيصال التحويل'}
                      </span>
                      <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                    </label>
                    {proofImage && (
                      <img
                        src={proofImage}
                        alt="إيصال التحويل"
                        className="h-36 rounded-xl border border-white/10 object-contain bg-black p-1"
                      />
                    )}
                  </div>
                </>
              )
            )}
          </section>
        </div>

        {/* Order Summary Sidebar */}
        <aside className="lg:col-span-5 bg-[#141414] border border-white/10 rounded-2xl p-6 space-y-5 lg:sticky lg:top-24">
          <h2 className="text-lg font-bold text-white">ملخص الفاتورة</h2>

          {hasPhysicalItems && remainingForFreeShipping !== null && (
            <div className="p-3 rounded-xl bg-[#0B0B0B] border border-[#D4AF37]/25 flex items-center gap-2.5 text-xs">
              <Truck className="w-4 h-4 text-[#D4AF37] shrink-0" />
              {isFreeShipping ? (
                <span className="text-emerald-400 font-semibold">
                  مبروك! طلبك مؤهل للشحن المجاني لجميع المحافظات.
                </span>
              ) : (
                <span className="text-neutral-300">
                  أضف منتجات بقيمة{' '}
                  <span className="text-[#D4AF37] font-bold tabular-nums">{formatEGP(remainingForFreeShipping)}</span>{' '}
                  للحصول على شحن مجاني.
                </span>
              )}
            </div>
          )}

          {hasPhysicalItems && !isShippingConfigured && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200 leading-relaxed">
              ملاحظة: لم يتم تحديد تسعيرة شحن لهذه المحافظة من لوحة الإدارة بعد؛ سيتم تأكيد تكلفة الشحن النهائية عند مراجعة الطلب.
            </div>
          )}

          <div className="space-y-4 max-h-72 overflow-y-auto pl-1">
            {physicalItems.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#D4AF37] border-b border-white/10 pb-1">
                  ملخص المنتجات المادية (شحن للمحافظات)
                </p>
                {physicalItems.map((item) => (
                  <div key={item.lineKey} className="flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <p className="text-white font-medium truncate">{item.nameAr}</p>
                      <p className="text-xs text-neutral-400">
                        {item.durationLabel} × {item.quantity}
                      </p>
                    </div>
                    <span className="text-[#D4AF37] font-semibold tabular-nums shrink-0">
                      {formatEGP(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {ebookItems.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#D4AF37] border-b border-white/10 pb-1">
                  ملخص الكتب الإلكترونية (تسليم رقمي PDF)
                </p>
                {ebookItems.map((item) => (
                  <div key={item.lineKey} className="flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <p className="text-white font-medium truncate">{item.nameAr}</p>
                      <p className="text-xs text-neutral-400">
                        {item.durationLabel} × {item.quantity}
                      </p>
                    </div>
                    <span className="text-[#D4AF37] font-semibold tabular-nums shrink-0">
                      {formatEGP(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Inline Coupon */}
          <div className="pt-3 border-t border-white/10 space-y-2">
            <div className="flex gap-2">
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder="كود الخصم"
                className="flex-1 bg-[#0B0B0B] border border-white/15 rounded-xl px-3 py-2 text-xs text-white font-mono-num uppercase focus:outline-none focus:border-[#D4AF37]"
              />
              <button
                type="button"
                onClick={() => couponInput.trim() && applyCouponCode(couponInput)}
                className="px-4 py-2 border border-[#D4AF37]/40 text-[#D4AF37] text-xs font-bold rounded-xl hover:bg-[#D4AF37] hover:text-[#0B0B0B] transition-colors cursor-pointer"
              >
                تطبيق
              </button>
            </div>
            {appliedCoupon && (
              <div className="flex items-center justify-between text-xs text-emerald-400">
                <span>كوبون نشط: {appliedCoupon.code}</span>
                <button type="button" onClick={removeCoupon} className="text-red-400 hover:underline cursor-pointer">
                  حذف
                </button>
              </div>
            )}
          </div>

          <div className="space-y-2.5 text-sm pt-3 border-t border-white/10">
            <div className="flex justify-between text-neutral-400">
              <span>إجمالي المنتجات</span>
              <span className="text-white tabular-nums">{formatEGP(subtotal)}</span>
            </div>
            {hasPhysicalItems && (
              <div className="flex justify-between text-neutral-400">
                <span>تكلفة الشحن ({shippingGovernorate})</span>
                <span className={`tabular-nums ${isFreeShipping ? 'text-emerald-400 font-semibold' : 'text-white'}`}>
                  {!isShippingConfigured && shippingCost === 0
                    ? 'تُحدد عند التأكيد'
                    : isFreeShipping
                      ? 'مجاني'
                      : formatEGP(shippingCost)}
                </span>
              </div>
            )}
            {discountAmount > 0 && (
              <div className="flex justify-between text-emerald-400">
                <span>الخصم</span>
                <span className="tabular-nums">- {formatEGP(discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-lg font-bold pt-2 border-t border-white/10">
              <span className="text-white">{isCOD ? 'الإجمالي النهائي عند الاستلام' : 'المطلوب سداده'}</span>
              <span className="text-[#D4AF37] tabular-nums">{formatEGP(totalAmount)}</span>
            </div>
          </div>

          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 leading-relaxed"
            >
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 bg-[#D4AF37] text-[#0B0B0B] text-sm font-bold rounded-xl hover:bg-[#E5C158] transition-colors disabled:opacity-50 cursor-pointer"
          >
            {submitting
              ? 'جاري تسجيل الطلب...'
              : isCOD
                ? 'تأكيد الطلب (الدفع عند الاستلام)'
                : 'تأكيد إرسال الطلب وإثبات الدفع'}
          </button>

          <div className="flex items-center gap-2 text-xs text-neutral-400 justify-center">
            <ShieldCheck className="w-4 h-4 text-[#D4AF37] shrink-0" />
            <span>
              {hasPhysicalItems
                ? 'ضمان استبدال 14 يوماً · متابعة فورية للطلب عبر صفحة التتبع'
                : 'مراجعة سريعة للتحويل وتفعيل فوري داخل مكتبتك'}
            </span>
          </div>
        </aside>
      </form>
    </div>
  );
}
