import React, { useMemo, useState } from 'react';
import {
  Check,
  Download,
  Eye,
  Info,
  Link2,
  Lock,
  RotateCcw,
  ShoppingCart,
  SlidersHorizontal,
  Zap,
} from 'lucide-react';
import { addToAffiliateCart } from '../../platform/affiliateCart';
import { formatEGP } from '../../platform/constants';
import { resolveProductPricing, roundMoney } from '../../platform/ledger';
import { createOrGetAffiliateLink } from '../../platform/operations';
import { usePlatform } from '../../platform/PlatformContext';
import type { MvProduct, ProductMedia } from '../../platform/types';

export interface AffiliatePricingPanelProps {
  product: MvProduct;
  variant: 'full' | 'compact';
  extraMedia?: ProductMedia[];
  onViewDetails?: () => void;
  onQuickOrder?: (customPrice: number | null) => void;
  showInlineLinkStats?: { clicks: number; orders: number } | null;
}

async function triggerImageDownload(url: string, filename: string): Promise<boolean> {
  if (!url) return false;
  try {
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) throw new Error('fetch failed');
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
    return true;
  } catch {
    // Fallback for cross-origin assets without CORS headers
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return false;
  }
}

export function AffiliatePricingPanel({
  product,
  variant,
  extraMedia = [],
  onViewDetails,
  onQuickOrder,
  showInlineLinkStats,
}: AffiliatePricingPanelProps) {
  const { user, isApprovedAffiliate, isAdmin, navigate, showToast } = usePlatform();
  const canViewAffiliate = isApprovedAffiliate || isAdmin;

  const [customEditorOpen, setCustomEditorOpen] = useState(false);
  const [customInput, setCustomInput] = useState<string>('');
  const [appliedCustomPrice, setAppliedCustomPrice] = useState<number | null>(null);
  const [linkBusy, setLinkBusy] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [downloadingImages, setDownloadingImages] = useState(false);

  const liveCandidate = useMemo(() => {
    if (customEditorOpen && customInput.trim() !== '') {
      const n = Number(customInput);
      return Number.isFinite(n) ? roundMoney(n) : null;
    }
    return appliedCustomPrice;
  }, [customEditorOpen, customInput, appliedCustomPrice]);

  const pricing = useMemo(
    () => resolveProductPricing(product, liveCandidate),
    [product, liveCandidate]
  );

  const productImageUrls = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{ url: string; label: string }> = [];
    const add = (url: string | undefined, label: string) => {
      const clean = (url || '').trim();
      if (!clean || seen.has(clean)) return;
      seen.add(clean);
      list.push({ url: clean, label });
    };
    add(product.imageUrl, `${product.nameAr || 'product'}-main.jpg`);
    (product.extraImageUrls || []).forEach((u, idx) => {
      add(u, `${product.nameAr || 'product'}-${idx + 2}.jpg`);
    });
    extraMedia
      .filter((m) => m.mediaType === 'image' && m.url)
      .forEach((m, idx) => {
        add(m.url, `${m.title || product.nameAr || 'media'}-${idx + 1}.jpg`);
      });
    return list;
  }, [product, extraMedia]);

  const openCustomEditor = () => {
    if (!pricing.allowCustomPrice) {
      showToast('تحديد سعر بيع مخصص غير متاح لهذا المنتج حسب إعدادات الإدارة.', 'error');
      return;
    }
    setCustomInput(String(appliedCustomPrice ?? pricing.suggestedSalePrice));
    setCustomEditorOpen(true);
  };

  const handleApplyCustomPrice = () => {
    const n = Number(customInput);
    if (!Number.isFinite(n) || n <= 0) {
      showToast('يرجى إدخال سعر بيع صحيح.', 'error');
      return;
    }
    const check = resolveProductPricing(product, n);
    if (!check.isCustomPriceValid) {
      showToast(check.validationError || 'السعر أقل من الحد الأدنى المسموح به.', 'error');
      return;
    }
    setAppliedCustomPrice(check.customPriceApplied ? roundMoney(n) : null);
    setCustomEditorOpen(false);
    showToast(
      check.customPriceApplied
        ? `تم تطبيق السعر المخصص (${formatEGP(roundMoney(n))}) وتحديث الربح المتوقع.`
        : 'تمت العودة للسعر القياسي للمنتج.',
      'success'
    );
  };

  const handleResetCustomPrice = () => {
    setAppliedCustomPrice(null);
    setCustomInput(String(pricing.suggestedSalePrice));
    setCustomEditorOpen(false);
  };

  const handleAddToCart = () => {
    const validCustom =
      pricing.customPriceApplied && pricing.isCustomPriceValid ? pricing.effectiveSalePrice : null;
    addToAffiliateCart({
      productId: product.id,
      productName: product.nameAr,
      imageUrl: product.imageUrl,
      quantity: 1,
      customSalePrice: validCustom,
    });
    showToast(
      validCustom
        ? `تمت إضافة المنتج للسلة بسعر ${formatEGP(validCustom)}`
        : 'تمت إضافة المنتج إلى سلة الطلبات.',
      'success'
    );
  };

  const handleQuickOrderClick = () => {
    if (!canViewAffiliate) {
      showToast('يجب تسجيل الدخول كمسوق معتمد لتنفيذ طلب سريع.', 'error');
      navigate('/join-affiliate');
      return;
    }
    if (product.stock <= 0) {
      showToast('المنتج غير متوفر في المخزون حالياً.', 'error');
      return;
    }
    if (customEditorOpen && !pricing.isCustomPriceValid) {
      showToast(pricing.validationError || 'راجع السعر المخصص قبل إتمام الطلب.', 'error');
      return;
    }
    const validCustom =
      pricing.customPriceApplied && pricing.isCustomPriceValid ? pricing.effectiveSalePrice : null;
    if (onQuickOrder) {
      onQuickOrder(validCustom);
      return;
    }
    const qs = new URLSearchParams({
      tab: 'new-order',
      productId: product.id,
    });
    if (validCustom !== null) qs.set('customPrice', String(validCustom));
    navigate(`/affiliate?${qs.toString()}`);
  };

  const handleCopyAffiliateLink = async () => {
    if (!user || !canViewAffiliate) {
      showToast('روابط التسويق متاحة للمسوقين المعتمدين فقط.', 'error');
      navigate('/join-affiliate');
      return;
    }
    setLinkBusy(true);
    try {
      const link = await createOrGetAffiliateLink({
        affiliateUid: user.uid,
        product,
      });
      const url = `${window.location.origin}/l/${link.id}`;
      await navigator.clipboard?.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
      showToast('تم نسخ رابط التسويق الخاص بك بنجاح.', 'success');
    } catch {
      showToast('تعذر إنشاء رابط التسويق حالياً، حاول مرة أخرى.', 'error');
    } finally {
      setLinkBusy(false);
    }
  };

  const handleDownloadImages = async () => {
    if (productImageUrls.length === 0) {
      showToast('لا توجد صور متاحة للتحميل لهذا المنتج حالياً.', 'error');
      return;
    }
    setDownloadingImages(true);
    try {
      let directCount = 0;
      for (const img of productImageUrls) {
        const ok = await triggerImageDownload(img.url, img.label);
        if (ok) directCount += 1;
      }
      if (directCount === productImageUrls.length) {
        showToast(`تم تحميل ${directCount} صورة للمنتج بنجاح.`, 'success');
      } else {
        showToast(`تم تجهيز ${productImageUrls.length} صورة (بعض الصور فُتحت في تبويب منفصل لقيود المصدر).`, 'success');
      }
    } finally {
      setDownloadingImages(false);
    }
  };

  const handleViewDetails = () => {
    if (onViewDetails) {
      onViewDetails();
      return;
    }
    navigate(`/product/${encodeURIComponent(product.id)}`);
  };

  const isOutOfStock = product.stock <= 0;

  if (variant === 'compact') {
    return (
      <div className="space-y-3 pt-3 border-t border-[#E7EAF3]">
        {canViewAffiliate ? (
          <>
            <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-[11px] bg-[#F7F8FF] p-3 rounded-xl border border-[#E7EAF3]">
              <div>
                <p className="text-[#7B849A]">السعر الأساسي</p>
                <p className="font-mono-num tabular-nums font-semibold text-[#55607A] mt-0.5">
                  {formatEGP(pricing.basePrice)}
                </p>
              </div>
              <div>
                <p className="text-[#7B849A]">أقل سعر بيع</p>
                <p className="font-mono-num tabular-nums font-semibold text-[#26324B] mt-0.5">
                  {formatEGP(pricing.minSalePrice)}
                </p>
              </div>
              <div>
                <p className="text-[#7B849A]">العمولة المقترحة</p>
                <p className="font-mono-num tabular-nums font-semibold text-[#3346D3] mt-0.5">
                  {formatEGP(pricing.suggestedCommission)}
                </p>
              </div>
              <div>
                <p className="text-[#7B849A]">السعر المقترح</p>
                <p className="font-mono-num tabular-nums font-bold text-[#20254A] mt-0.5">
                  {formatEGP(pricing.suggestedSalePrice)}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#E8F7F0] border border-[#16A36A]/25">
              <span className="text-xs font-bold text-[#16A36A]">الربح المتوقع</span>
              <span className="font-mono-num tabular-nums text-sm font-extrabold text-[#16A36A]">
                {formatEGP(pricing.expectedProfit)}
              </span>
            </div>
          </>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#55607A]">السعر المقترح</span>
              <span className="font-mono-num tabular-nums font-bold text-[#26324B]">
                {formatEGP(pricing.suggestedSalePrice)}
              </span>
            </div>
            <p className="text-xs text-[#3346D3] flex items-center gap-1.5 font-medium">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>تفاصيل الربح والعمولة تظهر للمسوقين المعتمدين</span>
            </p>
          </div>
        )}

        {showInlineLinkStats && (
          <div className="flex items-center justify-between text-[11px] px-3 py-1.5 rounded-lg bg-[#F7F8FF] border border-[#E7EAF3] text-[#55607A] font-medium">
            <span>النقرات: <strong className="font-mono-num text-[#26324B]">{showInlineLinkStats.clicks}</strong></span>
            <span>الطلبات: <strong className="font-mono-num text-[#26324B]">{showInlineLinkStats.orders}</strong></span>
          </div>
        )}

        {canViewAffiliate ? (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isOutOfStock}
                onClick={handleQuickOrderClick}
                className="py-2 text-xs ds-btn-primary inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>طلب سريع</span>
              </button>
              <button
                type="button"
                disabled={isOutOfStock}
                onClick={handleAddToCart}
                className="py-2 text-xs ds-btn-secondary inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <ShoppingCart className="w-3.5 h-3.5" />
                <span>إضافة للسلة</span>
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={handleViewDetails}
                className="py-1.5 px-2 rounded-lg text-[11px] font-semibold bg-white border border-[#E7EAF3] text-[#26324B] hover:border-[#3346D3] hover:text-[#3346D3] inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
                title="عرض التفاصيل والصور"
              >
                <Eye className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">التفاصيل</span>
              </button>
              <button
                type="button"
                disabled={downloadingImages || productImageUrls.length === 0}
                onClick={handleDownloadImages}
                className="py-1.5 px-2 rounded-lg text-[11px] font-semibold bg-white border border-[#E7EAF3] text-[#26324B] hover:border-[#3346D3] hover:text-[#3346D3] inline-flex items-center justify-center gap-1 cursor-pointer transition-colors disabled:opacity-50"
                title="تحميل صور المنتج"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">الصور</span>
              </button>
              <button
                type="button"
                disabled={linkBusy}
                onClick={handleCopyAffiliateLink}
                className="py-1.5 px-2 rounded-lg text-[11px] font-semibold bg-white border border-[#E7EAF3] text-[#3346D3] hover:bg-[#F7F8FF] hover:border-[#3346D3] inline-flex items-center justify-center gap-1 cursor-pointer transition-colors disabled:opacity-50"
                title="نسخ رابط التسويق"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-[#16A36A] shrink-0" /> : <Link2 className="w-3.5 h-3.5 shrink-0" />}
                <span className="truncate">{copiedLink ? 'تم النسخ' : 'الرابط'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleViewDetails}
              className="py-2 text-xs ds-btn-secondary inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>التفاصيل والصور</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/join-affiliate')}
              className="py-2 text-xs ds-btn-primary cursor-pointer"
            >
              انضم كمسوق
            </button>
          </div>
        )}
      </div>
    );
  }

  // FULL VARIANT (Product Detail Page)
  return (
    <section
      aria-label="لوحة التسعير والأرباح للمسوقين"
      className="rounded-2xl bg-white border border-[#E7EAF3] shadow-[0_8px_28px_rgba(32,37,74,0.06)] overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 py-4 bg-[#F7F8FF] border-b border-[#E7EAF3] flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm sm:text-base font-extrabold text-[#20254A]">
            لوحة التسعير والأرباح
          </h2>
          <p className="text-[11px] text-[#55607A] mt-0.5">
            {canViewAffiliate
              ? 'السعر المقترح للبيع = أقل سعر بيع + العمولة المقترحة'
              : 'سجّل كمسوق معتمد للاطلاع على الأرباح وتفعيل التسعير المخصص ورابط التسويق'}
          </p>
        </div>
        <span className="text-[11px] font-medium text-[#55607A]">
          {product.supplierId ? 'منتج مورد خارجي' : 'منتج تاجر معتمد'}
        </span>
      </div>

      <div className="p-5 space-y-5">
        {canViewAffiliate ? (
          <>
            {/* 4-cell pricing breakdown */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3]">
                <p className="text-[11px] text-[#7B849A]">السعر الأساسي</p>
                <p className="text-base font-extrabold text-[#26324B] font-mono-num tabular-nums mt-1">
                  {formatEGP(pricing.basePrice)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3]">
                <p className="text-[11px] text-[#7B849A]">أقل سعر بيع مسموح</p>
                <p className="text-base font-extrabold text-[#26324B] font-mono-num tabular-nums mt-1">
                  {formatEGP(pricing.minSalePrice)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3]">
                <p className="text-[11px] text-[#7B849A]">العمولة المقترحة</p>
                <p className="text-base font-extrabold text-[#3346D3] font-mono-num tabular-nums mt-1">
                  {formatEGP(pricing.suggestedCommission)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#EEF0FD] border border-[#3346D3]/20">
                <p className="text-[11px] text-[#3346D3] font-semibold">السعر المقترح للبيع</p>
                <p className="text-base font-extrabold text-[#20254A] font-mono-num tabular-nums mt-1">
                  {formatEGP(pricing.suggestedSalePrice)}
                </p>
              </div>
            </div>

            {/* Expected Profit Highlight */}
            <div className="p-4 sm:p-5 rounded-xl bg-[#E8F7F0] border border-[#16A36A]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-bold text-[#16A36A]">
                  {pricing.customPriceApplied
                    ? `الربح المتوقع للمسوق (على سعر بيع مخصص ${formatEGP(pricing.effectiveSalePrice)})`
                    : 'الربح المتوقع للمسوق لكل قطعة'}
                </p>
                <p className="text-3xl font-extrabold text-[#16A36A] font-mono-num tabular-nums">
                  {formatEGP(pricing.expectedProfit)}
                </p>
                {pricing.isCappedByMax && pricing.maxCommission !== null && (
                  <p className="text-[11px] text-[#26324B]">
                    تم تطبيق الحد الأقصى للعمولة المسموح به لهذا المنتج ({formatEGP(pricing.maxCommission)}).
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {pricing.allowCustomPrice ? (
                  <button
                    type="button"
                    onClick={customEditorOpen ? () => setCustomEditorOpen(false) : openCustomEditor}
                    className="px-4 py-2.5 rounded-xl bg-white border border-[#16A36A]/40 text-xs font-bold text-[#20254A] hover:border-[#3346D3] hover:text-[#3346D3] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>{customEditorOpen ? 'إغلاق التعديل' : 'تحديد سعر بيع مخصص'}</span>
                  </button>
                ) : (
                  <span className="text-[11px] text-[#55607A] bg-white/80 px-3 py-2 rounded-lg border border-[#E7EAF3]">
                    السعر المخصص غير متاح لهذا المنتج
                  </span>
                )}
                {appliedCustomPrice !== null && !customEditorOpen && (
                  <button
                    type="button"
                    onClick={handleResetCustomPrice}
                    className="px-3 py-2.5 rounded-xl bg-white border border-[#E7EAF3] text-xs font-semibold text-[#55607A] hover:text-[#3346D3] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>إرجاع للسعر المقترح</span>
                  </button>
                )}
              </div>
            </div>

            {/* Custom Sale Price Inline Editor */}
            {customEditorOpen && pricing.allowCustomPrice && (
              <div className="p-4 rounded-xl bg-[#F7F8FF] border border-[#3346D3]/25 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                  <label className="flex-1 space-y-1 text-xs">
                    <span className="font-bold text-[#20254A]">
                      أدخل سعر البيع المخصص (الحد الأدنى: {formatEGP(pricing.minSalePrice)})
                    </span>
                    <input
                      type="number"
                      min={pricing.minSalePrice}
                      step="1"
                      value={customInput}
                      onChange={(e) => setCustomInput(e.target.value)}
                      dir="ltr"
                      className="w-full px-3.5 py-2.5 ds-input font-mono-num text-sm"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={!pricing.isCustomPriceValid}
                    onClick={handleApplyCustomPrice}
                    className="px-5 py-2.5 text-xs ds-btn-primary cursor-pointer disabled:opacity-50"
                  >
                    تطبيق السعر
                  </button>
                  <button
                    type="button"
                    onClick={handleResetCustomPrice}
                    className="px-4 py-2.5 text-xs ds-btn-secondary cursor-pointer"
                  >
                    السعر المقترح
                  </button>
                </div>

                {!pricing.isCustomPriceValid ? (
                  <p className="text-xs font-semibold text-[#E5484D]">{pricing.validationError}</p>
                ) : (
                  <p className="text-xs text-[#55607A]">
                    سيصبح الربح المتوقع:{' '}
                    <strong className="text-[#16A36A] font-mono-num">
                      {formatEGP(pricing.expectedProfit)}
                    </strong>
                    {pricing.maxCommission !== null && (
                      <span> (الحد الأقصى للعمولة: {formatEGP(pricing.maxCommission)})</span>
                    )}
                  </p>
                )}
              </div>
            )}

            {/* Commission Policy Note */}
            <div className="flex items-start gap-2 text-xs text-[#55607A] bg-[#F7F8FF] border border-[#E7EAF3] rounded-xl px-3.5 py-2.5">
              <Info className="w-4 h-4 text-[#3346D3] shrink-0 mt-0.5" />
              <span>
                لا تُحتسب العمولة كمبلغ مستحق للسحب إلا بعد تسليم الطلب فعلياً وتأكيد الإدارة للحالة كمُسلّم.
              </span>
            </div>

            {/* 5 Primary Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={isOutOfStock}
                onClick={handleQuickOrderClick}
                className="py-3 px-4 text-sm ds-btn-primary inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Zap className="w-4 h-4" />
                <span>طلب سريع</span>
              </button>
              <button
                type="button"
                disabled={isOutOfStock}
                onClick={handleAddToCart}
                className="py-3 px-4 text-sm ds-btn-secondary inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <ShoppingCart className="w-4 h-4" />
                <span>إضافة للسلة</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                disabled={linkBusy}
                onClick={handleCopyAffiliateLink}
                className="py-2.5 px-3 rounded-xl text-xs font-bold bg-[#EEF0FD] border border-[#3346D3]/25 text-[#3346D3] hover:bg-[#E1E5FB] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
              >
                {copiedLink ? <Check className="w-4 h-4 text-[#16A36A]" /> : <Link2 className="w-4 h-4" />}
                <span>{copiedLink ? 'تم نسخ رابط التسويق' : 'نسخ رابط التسويق'}</span>
              </button>
              <button
                type="button"
                disabled={downloadingImages || productImageUrls.length === 0}
                onClick={handleDownloadImages}
                className="py-2.5 px-3 rounded-xl text-xs font-bold bg-white border border-[#E7EAF3] text-[#26324B] hover:border-[#3346D3] hover:text-[#3346D3] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                <span>{downloadingImages ? 'جارٍ التحميل...' : `تحميل صور المنتج (${productImageUrls.length})`}</span>
              </button>
              <button
                type="button"
                onClick={handleViewDetails}
                className="py-2.5 px-3 rounded-xl text-xs font-bold bg-white border border-[#E7EAF3] text-[#26324B] hover:border-[#3346D3] hover:text-[#3346D3] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Eye className="w-4 h-4" />
                <span>عرض التفاصيل والصور</span>
              </button>
            </div>
          </>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3]">
                <p className="text-xs text-[#7B849A]">السعر المقترح للبيع</p>
                <p className="text-lg font-extrabold text-[#20254A] font-mono-num tabular-nums mt-1">
                  {formatEGP(pricing.suggestedSalePrice)}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F7F8FF] border border-[#E7EAF3] flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#3346D3] shrink-0" />
                <p className="text-xs text-[#55607A] leading-snug">
                  العمولة والربح والتسعير المخصص متاحة للمسوقين المعتمدين
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => navigate('/join-affiliate')}
                className="flex-1 py-3 px-5 text-sm ds-btn-primary cursor-pointer"
              >
                انضم كمسوق لعرض الأرباح والبدء بالتسويق
              </button>
              <button
                type="button"
                disabled={downloadingImages || productImageUrls.length === 0}
                onClick={handleDownloadImages}
                className="py-3 px-4 text-xs ds-btn-secondary inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                <span>تحميل الصور</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
