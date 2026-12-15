import React from 'react';
import { BookOpen, Minus, Plus, ShoppingBag, Trash2, Truck, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { resolveCartItems } from '../lib/cartUtils';
import { formatEGP } from '../lib/validation';
import { ResilientImage } from './BrandVisuals';

export function CartDrawer() {
  const {
    cart,
    cartOpen,
    setCartOpen,
    products,
    ebooks,
    shippingConfig,
    updateCartQuantity,
    removeFromCart,
    appliedCoupon,
    navigate,
  } = useStore();

  if (!cartOpen) return null;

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
  const hasPhysicalItems = physicalItems.length > 0;

  const freeShippingThreshold =
    shippingConfig.freeShippingEnabled && shippingConfig.freeShippingThreshold > 0
      ? shippingConfig.freeShippingThreshold
      : 0;
  const remainingForFreeShipping =
    freeShippingThreshold > 0 ? Math.max(0, freeShippingThreshold - subtotal) : null;

  const renderDrawerItem = (item: (typeof items)[number]) => (
    <div
      key={item.lineKey}
      className="flex gap-4 p-3.5 rounded-2xl bg-[#171717] border border-white/10"
    >
      <div className="w-20 h-16 rounded-xl overflow-hidden shrink-0 bg-[#0B0B0B] flex items-center justify-center">
        {item.kind === 'ebook' && !item.imageUrl ? (
          <BookOpen className="w-6 h-6 text-[#D4AF37]/70" />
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
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setCartOpen(false);
              navigate(item.detailPath);
            }}
            className="text-sm font-semibold text-white hover:text-[#D4AF37] text-right truncate cursor-pointer"
          >
            {item.nameAr}
          </button>
          <button
            type="button"
            onClick={() => removeFromCart(item.productId, item.selectedOption)}
            aria-label={`إزالة ${item.nameAr}`}
            className="text-neutral-500 hover:text-red-400 transition-colors cursor-pointer shrink-0"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
        <p className="text-xs text-neutral-400 mt-0.5">{item.durationLabel}</p>
        <div className="mt-3 flex items-center justify-between">
          <div className="inline-flex items-center border border-white/10 rounded-lg bg-[#0B0B0B]">
            <button
              type="button"
              onClick={() => updateCartQuantity(item.productId, item.quantity - 1, item.selectedOption)}
              aria-label="إنقاص الكمية"
              className="p-1.5 text-neutral-300 hover:text-white cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="px-2.5 text-xs font-mono-num font-semibold text-white">
              {item.quantity}
            </span>
            <button
              type="button"
              onClick={() => updateCartQuantity(item.productId, item.quantity + 1, item.selectedOption)}
              aria-label="زيادة الكمية"
              className="p-1.5 text-neutral-300 hover:text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          <span className="text-sm font-bold text-[#D4AF37] tabular-nums">
            {formatEGP(item.unitPrice * item.quantity)}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm">
      <div className="absolute inset-0" onClick={() => setCartOpen(false)} aria-hidden="true" />
      <aside
        aria-label="سلة التسوق"
        className="relative z-10 w-full max-w-md bg-[#111111] border-r border-white/10 h-full flex flex-col shadow-2xl"
      >
        <div className="px-6 py-5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#D4AF37]" />
            <h2 className="text-lg font-bold text-white">سلة التسوق</h2>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            aria-label="إغلاق السلة"
            className="p-2 text-neutral-400 hover:text-white rounded-xl hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <div className="w-14 h-14 rounded-2xl bg-[#181818] border border-white/10 flex items-center justify-center text-[#D4AF37] mb-4">
                <ShoppingBag className="w-7 h-7" />
              </div>
              <p className="text-base font-semibold text-white mb-1">سلتك فارغة حالياً</p>
              <p className="text-sm text-neutral-400 mb-6">
                تصفح المنتجات المادية والكتب الإلكترونية واختر ما يناسبك.
              </p>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setCartOpen(false);
                    navigate('/products');
                  }}
                  className="px-5 py-2.5 bg-[#D4AF37] text-[#0B0B0B] text-sm font-semibold rounded-xl hover:bg-[#E5C158] transition-colors cursor-pointer"
                >
                  تصفح المنتجات
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCartOpen(false);
                    navigate('/ebooks');
                  }}
                  className="px-5 py-2.5 border border-white/15 text-white text-sm font-semibold rounded-xl hover:border-[#D4AF37] transition-colors cursor-pointer"
                >
                  الكتب الإلكترونية
                </button>
              </div>
            </div>
          ) : (
            <>
              {physicalItems.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#D4AF37]">
                    <Truck className="w-3.5 h-3.5 shrink-0" />
                    <span>المنتجات المادية · شحن للمحافظات والدفع عند الاستلام</span>
                  </div>
                  <div className="space-y-3">{physicalItems.map(renderDrawerItem)}</div>
                </div>
              )}

              {ebookItems.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#D4AF37]">
                    <BookOpen className="w-3.5 h-3.5 shrink-0" />
                    <span>الكتب الإلكترونية · تحميل PDF من قسم مكتبتي</span>
                  </div>
                  <div className="space-y-3">{ebookItems.map(renderDrawerItem)}</div>
                </div>
              )}
            </>
          )}
        </div>

        {items.length > 0 && (
          <div className="p-6 border-t border-white/10 bg-[#0E0E0E] space-y-4">
            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-neutral-400">
                <span>المجموع الفرعي</span>
                <span className="tabular-nums text-white">{formatEGP(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-400">
                  <span>خصم ({appliedCoupon?.code})</span>
                  <span className="tabular-nums">- {formatEGP(discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-bold pt-2 border-t border-white/10">
                <span className="text-white">الإجمالي قبل الشحن</span>
                <span className="text-[#D4AF37] tabular-nums">{formatEGP(total)}</span>
              </div>
              {hasPhysicalItems && (
                <div className="flex items-center gap-2 text-xs text-neutral-300 pt-1">
                  <Truck className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                  {remainingForFreeShipping !== null ? (
                    remainingForFreeShipping === 0 ? (
                      <span className="text-emerald-400 font-semibold">شحن مجاني مفعل لهذا الطلب</span>
                    ) : (
                      <span>
                        أضف <span className="text-[#D4AF37] font-bold tabular-nums">{formatEGP(remainingForFreeShipping)}</span> للشحن المجاني
                      </span>
                    )
                  ) : (
                    <span>تُحسب تكلفة الشحن حسب المحافظة عند إتمام الطلب</span>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  navigate('/cart');
                }}
                className="px-4 py-3 border border-white/15 text-white text-sm font-semibold rounded-xl hover:bg-white/5 transition-colors cursor-pointer"
              >
                عرض السلة
              </button>
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  navigate('/checkout');
                }}
                className="px-4 py-3 bg-[#D4AF37] text-[#0B0B0B] text-sm font-bold rounded-xl hover:bg-[#E5C158] transition-colors cursor-pointer"
              >
                إتمام الطلب
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
