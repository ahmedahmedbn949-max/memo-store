import React, { useState } from 'react';
import { BookOpen, Minus, Plus, Tag, Trash2, Truck } from 'lucide-react';
import { ResilientImage } from '../components/BrandVisuals';
import { useStore } from '../context/StoreContext';
import { useSeoMeta } from '../hooks/useSeoMeta';
import { resolveCartItems } from '../lib/cartUtils';
import { formatEGP } from '../lib/validation';

export function CartPage() {
  const {
    cart,
    products,
    ebooks,
    shippingConfig,
    updateCartQuantity,
    removeFromCart,
    appliedCoupon,
    applyCouponCode,
    removeCoupon,
    navigate,
    settings,
  } = useStore();
  const [couponInput, setCouponInput] = useState('');
  const [applying, setApplying] = useState(false);

  useSeoMeta({
    title: `سلة التسوق – ${settings.storeName || 'MemoStore'}`,
    description: 'مراجعة منتجات سلة التسوق وتطبيق كوبونات الخصم قبل إتمام الطلب.',
    canonicalPath: '/cart',
  });

  const items = resolveCartItems(cart, products, ebooks);

  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  let discount = 0;
  if (appliedCoupon && subtotal >= appliedCoupon.minOrderAmount) {
    discount =
      appliedCoupon.discountType === 'percent'
        ? Math.round((subtotal * appliedCoupon.discountValue) / 100)
        : Math.min(subtotal, Math.round(appliedCoupon.discountValue));
  }
  const total = Math.max(0, subtotal - discount);
  const physicalItems = items.filter((i) => i.kind === 'product');
  const ebookItems = items.filter((i) => i.kind === 'ebook');
  const physicalSubtotal = physicalItems.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  const ebookSubtotal = ebookItems.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  const hasPhysicalItems = physicalItems.length > 0;
  const freeShippingThreshold =
    shippingConfig.freeShippingEnabled && shippingConfig.freeShippingThreshold > 0
      ? shippingConfig.freeShippingThreshold
      : 0;
  const remainingForFreeShipping =
    freeShippingThreshold > 0 ? Math.max(0, freeShippingThreshold - subtotal) : null;

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    setApplying(true);
    try {
      await applyCouponCode(couponInput);
    } finally {
      setApplying(false);
    }
  };

  const renderCartRow = (item: (typeof items)[number]) => (
    <div
      key={item.lineKey}
      className="bg-[#141414] border border-white/10 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center gap-4"
    >
      <div className="w-24 h-20 rounded-xl overflow-hidden bg-[#0B0B0B] shrink-0 flex items-center justify-center">
        {item.kind === 'ebook' && !item.imageUrl ? (
          <BookOpen className="w-7 h-7 text-[#D4AF37]/70" />
        ) : (
          <ResilientImage
            src={item.imageUrl}
            alt={item.nameAr}
            logoKey={item.logoKey}
            className="w-full h-full object-cover"
          />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <button
          type="button"
          onClick={() => navigate(item.detailPath)}
          className="text-base font-bold text-white hover:text-[#D4AF37] truncate block text-right cursor-pointer"
        >
          {item.nameAr}
        </button>
        <p className="text-xs text-neutral-400 mt-0.5">{item.durationLabel}</p>
        <p className="text-sm font-bold text-[#D4AF37] mt-1 tabular-nums">
          {formatEGP(item.unitPrice)}
        </p>
      </div>

      <div className="flex items-center gap-4 self-end sm:self-center">
        <div className="inline-flex items-center border border-white/15 rounded-xl bg-[#0B0B0B]">
          <button
            type="button"
            onClick={() => updateCartQuantity(item.productId, item.quantity - 1, item.selectedOption)}
            className="p-2 text-neutral-300 hover:text-white cursor-pointer"
          >
            <Minus className="w-4 h-4" />
          </button>
          <span className="px-3 text-sm font-mono-num font-bold text-white">{item.quantity}</span>
          <button
            type="button"
            onClick={() => updateCartQuantity(item.productId, item.quantity + 1, item.selectedOption)}
            className="p-2 text-neutral-300 hover:text-white cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
        <span className="text-sm font-bold text-white tabular-nums min-w-[80px] text-left">
          {formatEGP(item.unitPrice * item.quantity)}
        </span>
        <button
          type="button"
          onClick={() => removeFromCart(item.productId, item.selectedOption)}
          aria-label="إزالة"
          className="p-2 text-neutral-500 hover:text-red-400 transition-colors cursor-pointer"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <h1 className="text-3xl font-bold text-white">سلة التسوق</h1>

      {items.length === 0 ? (
        <div className="bg-[#141414] border border-white/10 rounded-2xl p-12 text-center space-y-4">
          <p className="text-lg font-semibold text-white">سلة التسوق فارغة</p>
          <p className="text-sm text-neutral-400">
            أضف منتجاتك المفضلة أو الكتب الإلكترونية للمتابعة إلى إتمام الطلب.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/products')}
              className="px-6 py-3 bg-[#D4AF37] text-[#0B0B0B] text-sm font-bold rounded-xl cursor-pointer"
            >
              تصفح المنتجات
            </button>
            <button
              type="button"
              onClick={() => navigate('/ebooks')}
              className="px-6 py-3 border border-white/15 text-white text-sm font-semibold rounded-xl hover:border-[#D4AF37] cursor-pointer"
            >
              تصفح الكتب الإلكترونية
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-6">
            {physicalItems.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#D4AF37]">
                    <Truck className="w-4 h-4 shrink-0" />
                    <span>المنتجات المادية ({physicalItems.length})</span>
                  </div>
                  <span className="text-xs text-neutral-400">شحن للمحافظات · الدفع عند الاستلام</span>
                </div>
                <div className="space-y-3">{physicalItems.map(renderCartRow)}</div>
              </div>
            )}

            {ebookItems.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#D4AF37]">
                    <BookOpen className="w-4 h-4 shrink-0" />
                    <span>الكتب الإلكترونية ({ebookItems.length})</span>
                  </div>
                  <span className="text-xs text-neutral-400">تسليم رقمي · تحميل PDF في مكتبتي</span>
                </div>
                <div className="space-y-3">{ebookItems.map(renderCartRow)}</div>
              </div>
            )}
          </div>

          <div className="lg:col-span-4 bg-[#141414] border border-white/10 rounded-2xl p-6 space-y-5">
            <h2 className="text-lg font-bold text-white">ملخص الطلب</h2>

            <form onSubmit={handleApplyCoupon} className="space-y-2">
              <label className="text-xs text-neutral-400 block">هل لديك كود خصم؟</label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="w-4 h-4 text-neutral-500 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="مثال: MEMO10"
                    className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl pr-9 pl-3 py-2.5 text-sm text-white uppercase font-mono-num focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={applying}
                  className="px-4 py-2.5 border border-[#D4AF37]/40 text-[#D4AF37] text-xs font-bold rounded-xl hover:bg-[#D4AF37] hover:text-[#0B0B0B] transition-colors cursor-pointer"
                >
                  تطبيق
                </button>
              </div>
              {appliedCoupon && (
                <div className="flex items-center justify-between text-xs text-emerald-400 pt-1">
                  <span>تم تفعيل الكود: {appliedCoupon.code}</span>
                  <button type="button" onClick={removeCoupon} className="text-red-400 hover:underline cursor-pointer">
                    إزالة
                  </button>
                </div>
              )}
            </form>

            <div className="space-y-2.5 text-sm pt-3 border-t border-white/10">
              {physicalItems.length > 0 && ebookItems.length > 0 && (
                <>
                  <div className="flex justify-between text-neutral-400 text-xs">
                    <span>المنتجات المادية</span>
                    <span className="text-white tabular-nums">{formatEGP(physicalSubtotal)}</span>
                  </div>
                  <div className="flex justify-between text-neutral-400 text-xs">
                    <span>الكتب الإلكترونية (بدون شحن)</span>
                    <span className="text-white tabular-nums">{formatEGP(ebookSubtotal)}</span>
                  </div>
                </>
              )}
              <div className="flex justify-between text-neutral-400">
                <span>المجموع الفرعي</span>
                <span className="text-white tabular-nums">{formatEGP(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-400">
                  <span>الخصم</span>
                  <span className="tabular-nums">- {formatEGP(discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-bold pt-3 border-t border-white/10">
                <span className="text-white">{hasPhysicalItems ? 'المجموع قبل الشحن' : 'الإجمالي النهائي'}</span>
                <span className="text-[#D4AF37] tabular-nums">{formatEGP(total)}</span>
              </div>
              {hasPhysicalItems && (
                <div className="p-3 rounded-xl bg-[#0B0B0B] border border-[#D4AF37]/25 flex items-center gap-2 text-xs">
                  <Truck className="w-4 h-4 text-[#D4AF37] shrink-0" />
                  {remainingForFreeShipping !== null ? (
                    remainingForFreeShipping === 0 ? (
                      <span className="text-emerald-400 font-semibold">طلبك مؤهل للشحن المجاني لجميع المحافظات</span>
                    ) : (
                      <span className="text-neutral-300">
                        متبقي <span className="text-[#D4AF37] font-bold tabular-nums">{formatEGP(remainingForFreeShipping)}</span> للشحن المجاني
                      </span>
                    )
                  ) : (
                    <span className="text-neutral-300">تُحسب تكلفة الشحن حسب المحافظة في صفحة إتمام الطلب</span>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => navigate('/checkout')}
              className="w-full py-3.5 bg-[#D4AF37] text-[#0B0B0B] text-sm font-bold rounded-xl hover:bg-[#E5C158] transition-colors cursor-pointer"
            >
              المتابعة لإتمام الطلب
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
