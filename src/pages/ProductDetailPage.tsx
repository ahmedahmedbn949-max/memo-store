import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, Heart, Minus, Plus, ShieldCheck, ShoppingCart, Star, Truck } from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { ResilientImage, ServiceLogoMark } from '../components/BrandVisuals';
import { useStore } from '../context/StoreContext';
import { useSeoMeta } from '../hooks/useSeoMeta';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { clampStr, formatEGP, formatTimestampAr, sanitizeImageSrc } from '../lib/validation';
import { SCHEMA_LIMITS } from '../types';

export function ProductDetailPage({ slug }: { slug: string }) {
  const {
    products,
    categories,
    reviews,
    user,
    wishlistIds,
    toggleWishlist,
    addToCart,
    navigate,
    signInWithGoogle,
    showToast,
    settings,
    shippingConfig,
  } = useStore();

  const [qty, setQty] = useState(1);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});

  const product = products.find((p) => p.slug === slug || p.id === slug);
  const category = product ? categories.find((c) => c.id === product.categoryId || c.slug === product.categoryId) : undefined;
  const productReviews = product
    ? reviews.filter((r) => r.productId === product.id && r.isApproved)
    : [];

  const galleryImages = useMemo(() => {
    if (!product) return [];
    const raw = [product.imageUrl, ...(product.images || [])]
      .map((src) => sanitizeImageSrc(src || ''))
      .filter(Boolean);
    return Array.from(new Set(raw));
  }, [product]);

  useEffect(() => {
    setActiveImageIndex(0);
    setQty(1);
    if (product?.variants && product.variants.length > 0) {
      const defaults: Record<string, string> = {};
      for (const v of product.variants) {
        if (v.name && v.options.length > 0) {
          defaults[v.name] = v.options[0];
        }
      }
      setSelectedVariants(defaults);
    } else {
      setSelectedVariants({});
    }
  }, [product]);

  const selectedOptionString = useMemo(() => {
    if (!product?.variants || product.variants.length === 0) return undefined;
    const parts = product.variants
      .map((v) => selectedVariants[v.name] || v.options[0] || '')
      .filter(Boolean);
    return parts.length > 0 ? parts.join(' · ') : undefined;
  }, [product, selectedVariants]);

  const storeName = settings.storeName || 'MemoStore';

  const seoMeta = useMemo(() => {
    if (!product) {
      return {
        title: `المنتج غير موجود – ${storeName}`,
        description: `تصفح أحدث الإلكترونيات والأجهزة المنزلية المتاحة في متجر ${storeName}.`,
        canonicalPath: `/product/${slug}`,
        jsonLd: null,
      };
    }
    return {
      title: `${product.nameAr} – ${storeName}`,
      description: `${product.shortDescAr} السعر: ${product.discountedPrice} ج.م.${category ? ` قسم: ${category.nameAr}.` : ''}`,
      canonicalPath: `/product/${product.slug}`,
      ogType: 'product' as const,
      ogImage: product.imageUrl,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: product.nameAr,
        description: product.fullDescAr,
        category: category?.nameAr || undefined,
        brand: { '@type': 'Brand', name: storeName },
        offers: {
          '@type': 'Offer',
          priceCurrency: 'EGP',
          price: String(product.discountedPrice),
          availability:
            product.inStock && product.stockCount > 0
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
        },
      },
    };
  }, [product, category, slug, storeName]);

  useSeoMeta(seoMeta);

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold text-white">المنتج غير موجود</h1>
        <p className="text-sm text-neutral-400">ربما تم نقل هذا المنتج أو إزالته من الكتالوج.</p>
        <button
          type="button"
          onClick={() => navigate('/products')}
          className="px-6 py-3 bg-[#D4AF37] text-[#0B0B0B] text-sm font-bold rounded-xl cursor-pointer"
        >
          العودة للمنتجات
        </button>
      </div>
    );
  }

  const available = product.inStock && product.stockCount > 0;
  const maxSelectableQty = Math.min(20, Math.max(1, product.stockCount));
  const isSaved = wishlistIds.includes(product.id);
  const discountPercent =
    product.originalPrice > product.discountedPrice
      ? Math.round(((product.originalPrice - product.discountedPrice) / product.originalPrice) * 100)
      : 0;

  const activeGallerySrc = galleryImages[activeImageIndex] || product.imageUrl;

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      await signInWithGoogle();
      return;
    }
    const cleanComment = clampStr(comment, SCHEMA_LIMITS.REVIEW_COMMENT_MAX);
    if (cleanComment.length < 4) {
      showToast('يرجى كتابة تعليق لا يقل عن 4 أحرف', 'error');
      return;
    }
    setSubmittingReview(true);
    const reviewId = `rev_${user.uid.slice(0, 12)}_${Date.now().toString(36)}`;
    try {
      await setDoc(doc(db, 'reviews', reviewId), {
        productId: product.id,
        userId: user.uid,
        authorName: clampStr(user.displayName || 'عميل MemoStore', 80),
        rating,
        commentAr: cleanComment,
        isApproved: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setComment('');
      showToast('شكراً لتقييمك! سيظهر التقييم بعد مراجعة الإدارة.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `reviews/${reviewId}`);
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-16">
      <button
        type="button"
        onClick={() => navigate('/products')}
        className="inline-flex items-center gap-2 text-sm text-neutral-400 hover:text-[#D4AF37] transition-colors cursor-pointer"
      >
        <ArrowRight className="w-4 h-4" />
        <span>العودة إلى الكتالوج</span>
      </button>

      {/* Contiguous Purchase Module */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Sticky Multi-Image Media Gallery */}
        <div className="lg:col-span-6 lg:sticky lg:top-28 space-y-3">
          <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-[#141414] border border-white/10">
            <ResilientImage
              src={activeGallerySrc}
              alt={product.nameAr}
              logoKey={product.logoKey}
              fallbackTitle={product.nameEn}
              className="w-full h-full object-cover"
            />
            <div className="absolute bottom-4 right-4 w-12 h-12 rounded-xl bg-[#0B0B0B]/85 border border-[#D4AF37]/40 text-[#D4AF37] flex items-center justify-center">
              <ServiceLogoMark logoKey={product.logoKey} className="w-6 h-6" />
            </div>
          </div>

          {galleryImages.length > 1 && (
            <div className="grid grid-cols-5 sm:grid-cols-6 gap-2.5">
              {galleryImages.map((imgSrc, idx) => (
                <button
                  key={`${imgSrc}-${idx}`}
                  type="button"
                  onClick={() => setActiveImageIndex(idx)}
                  aria-label={`عرض الصورة ${idx + 1}`}
                  className={`aspect-square rounded-xl overflow-hidden border transition-all cursor-pointer bg-[#141414] ${
                    activeImageIndex === idx
                      ? 'border-[#D4AF37] ring-1 ring-[#D4AF37]/60'
                      : 'border-white/10 opacity-70 hover:opacity-100'
                  }`}
                >
                  <ResilientImage
                    src={imgSrc}
                    alt={`${product.nameAr} - صورة ${idx + 1}`}
                    logoKey={product.logoKey}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Purchase Details */}
        <div className="lg:col-span-6 bg-[#141414] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-neutral-400">
              <span>
                {category?.nameAr || 'منتج مختار'}
                {product.subcategory && (
                  <>
                    <span aria-hidden="true"> · </span>
                    <span className="text-[#D4AF37]">{product.subcategory}</span>
                  </>
                )}
                <span aria-hidden="true"> · </span>
                {selectedOptionString || product.durationLabel}
              </span>
              <span className={available ? 'text-emerald-400 font-semibold' : 'text-red-400 font-semibold'}>
                {available ? `متوفر (${product.stockCount} قطعة)` : 'نفدت الكمية حالياً'}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-white">{product.nameAr}</h1>
            <p className="text-sm text-neutral-300 leading-relaxed">{product.fullDescAr}</p>
          </div>

          <div className="flex items-baseline gap-3 py-4 border-y border-white/10">
            <span className="text-3xl font-bold text-[#D4AF37] tabular-nums">
              {formatEGP(product.discountedPrice)}
            </span>
            {product.originalPrice > product.discountedPrice && (
              <>
                <span className="text-base text-neutral-500 line-through tabular-nums">
                  {formatEGP(product.originalPrice)}
                </span>
                <span className="text-xs font-semibold text-emerald-400">وفر {discountPercent}%</span>
              </>
            )}
          </div>

          {/* Interactive Product Options / Variants */}
          {product.variants && product.variants.length > 0 && (
            <div className="space-y-4">
              {product.variants.map((variant) => (
                <div key={variant.name} className="space-y-2">
                  <span className="text-xs font-semibold text-neutral-300 block">
                    {variant.name}: <span className="text-[#D4AF37]">{selectedVariants[variant.name] || variant.options[0]}</span>
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {variant.options.map((opt) => {
                      const isSelected = (selectedVariants[variant.name] || variant.options[0]) === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setSelectedVariants((prev) => ({ ...prev, [variant.name]: opt }))}
                          className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#D4AF37] text-[#0B0B0B] border-[#D4AF37]'
                              : 'bg-[#0B0B0B] text-neutral-300 border-white/15 hover:border-[#D4AF37]/50'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Key Features */}
          {product.features.length > 0 && (
            <div className="space-y-2.5">
              <h2 className="text-sm font-bold text-white">أبرز المميزات:</h2>
              <ul className="space-y-2">
                {product.features.map((feat, idx) => (
                  <li key={idx} className="flex items-center gap-2.5 text-sm text-neutral-300">
                    <Check className="w-4 h-4 text-[#D4AF37] shrink-0" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Technical Specifications Table */}
          {product.specs && product.specs.length > 0 && (
            <div className="space-y-2.5">
              <h2 className="text-sm font-bold text-white">المواصفات الفنية:</h2>
              <div className="rounded-xl border border-white/10 overflow-hidden bg-[#0B0B0B]">
                <table className="w-full text-xs sm:text-sm text-right">
                  <tbody className="divide-y divide-white/10">
                    {product.specs.map((spec, idx) => (
                      <tr key={`${spec.label}-${idx}`}>
                        <th className="py-2.5 px-4 font-semibold text-neutral-400 bg-white/[0.02] w-2/5">
                          {spec.label}
                        </th>
                        <td className="py-2.5 px-4 text-white">{spec.value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Shipping & COD Notes */}
          <div className="space-y-2.5">
            <div className="p-4 rounded-xl bg-[#0B0B0B] border border-white/10 flex items-start gap-3 text-xs text-neutral-300">
              <Truck className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
              <span>
                {product.deliveryNoteAr || 'يتم احتساب تكلفة الشحن تلقائياً عند إتمام الطلب وفقاً لمحافظتك.'}
                {shippingConfig.freeShippingEnabled && shippingConfig.freeShippingThreshold > 0
                  ? ` (شحن مجاني للطلبات فوق ${formatEGP(shippingConfig.freeShippingThreshold)})`
                  : ''}
              </span>
            </div>
            <div className="p-3.5 rounded-xl bg-[#0B0B0B] border border-white/10 flex items-center gap-3 text-xs text-neutral-300">
              <ShieldCheck className="w-4 h-4 text-[#D4AF37] shrink-0" />
              <span>الدفع عند الاستلام (كاش للمندوب) + ضمان استبدال 14 يوماً</span>
            </div>
          </div>

          {/* Quantity & Actions */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-4">
              <span className="text-sm text-neutral-300">الكمية:</span>
              <div className="inline-flex items-center border border-white/15 rounded-xl bg-[#0B0B0B]">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="p-2.5 text-neutral-300 hover:text-white cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="px-4 text-sm font-mono-num font-bold text-white">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(maxSelectableQty, q + 1))}
                  className="p-2.5 text-neutral-300 hover:text-white cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                disabled={!available}
                onClick={() => {
                  addToCart(product.id, qty, false, selectedOptionString);
                  navigate('/checkout');
                }}
                className="flex-1 px-6 py-3.5 bg-[#D4AF37] text-[#0B0B0B] text-sm font-bold rounded-xl hover:bg-[#E5C158] transition-colors disabled:opacity-40 cursor-pointer"
              >
                اشترِ الآن
              </button>
              <button
                type="button"
                disabled={!available}
                onClick={() => addToCart(product.id, qty, true, selectedOptionString)}
                className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3.5 border border-white/15 text-white text-sm font-semibold rounded-xl hover:border-[#D4AF37]/50 hover:text-[#D4AF37] transition-colors disabled:opacity-40 cursor-pointer"
              >
                <ShoppingCart className="w-4 h-4" />
                <span>أضف للسلة</span>
              </button>
              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                aria-label="المفضلة"
                className={`p-3.5 rounded-xl border transition-colors cursor-pointer ${
                  isSaved
                    ? 'bg-[#D4AF37] text-[#0B0B0B] border-[#D4AF37]'
                    : 'border-white/15 text-neutral-300 hover:text-[#D4AF37]'
                }`}
              >
                <Heart className={`w-5 h-5 ${isSaved ? 'fill-current' : ''}`} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <section className="border-t border-white/10 pt-12 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-7 space-y-5">
          <h2 className="text-xl font-bold text-white">تقييمات العملاء ({productReviews.length})</h2>
          {productReviews.length === 0 ? (
            <p className="text-sm text-neutral-400">لا توجد تقييمات منشورة لهذا المنتج بعد. كن أول من يقيّمه.</p>
          ) : (
            <div className="space-y-4">
              {productReviews.map((r) => (
                <div key={r.id} className="bg-[#141414] border border-white/10 rounded-2xl p-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-white">{r.authorName}</span>
                    <div className="flex items-center gap-1 text-[#D4AF37]">
                      {Array.from({ length: 5 }).map((_, idx) => (
                        <Star key={idx} className={`w-3.5 h-3.5 ${idx < r.rating ? 'fill-current' : 'text-neutral-700'}`} />
                      ))}
                    </div>
                  </div>
                  <p className="text-sm text-neutral-300">{r.commentAr}</p>
                  <p className="text-xs text-neutral-500">{formatTimestampAr(r.createdAt)}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5">
          <form onSubmit={handleReviewSubmit} className="bg-[#141414] border border-white/10 rounded-2xl p-6 space-y-4">
            <h3 className="text-base font-bold text-white">أضف تقييمك</h3>
            <div className="flex items-center gap-2">
              <span className="text-xs text-neutral-400">التقييم:</span>
              {[1, 2, 3, 4, 5].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setRating(num)}
                  className="p-1 text-[#D4AF37] cursor-pointer"
                >
                  <Star className={`w-5 h-5 ${num <= rating ? 'fill-current' : 'text-neutral-700'}`} />
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="شارك تجربتك مع هذا المنتج وجودة التغليف والشحن..."
              className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl p-3 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#D4AF37]"
            />
            <button
              type="submit"
              disabled={submittingReview}
              className="w-full py-3 bg-[#D4AF37] text-[#0B0B0B] text-sm font-bold rounded-xl hover:bg-[#E5C158] transition-colors cursor-pointer"
            >
              {user ? (submittingReview ? 'جاري الإرسال...' : 'إرسال التقييم') : 'سجّل الدخول لإرسال تقييم'}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
