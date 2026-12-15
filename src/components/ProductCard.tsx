import React from 'react';
import { Heart, ShoppingCart } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatEGP } from '../lib/validation';
import type { Product } from '../types';
import { ResilientImage, ServiceLogoMark } from './BrandVisuals';

export function ProductCard({ product }: { product: Product }) {
  const { categories, addToCart, navigate, wishlistIds, toggleWishlist } = useStore();
  const category = categories.find((c) => c.id === product.categoryId);
  const isSaved = wishlistIds.includes(product.id);
  const available = product.inStock && product.stockCount > 0;
  const hasDiscount = product.originalPrice > product.discountedPrice;

  return (
    <article className="group bg-[#141414] border border-white/10 rounded-2xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#D4AF37]/40">
      {/* Visual Backdrop (4:3 uniform aspect) */}
      <div
        onClick={() => navigate(`/product/${product.slug}`)}
        className="relative aspect-[4/3] bg-[#0E0E0E] overflow-hidden cursor-pointer"
      >
        <ResilientImage
          src={product.imageUrl}
          alt={product.nameAr}
          logoKey={product.logoKey}
          fallbackTitle={product.nameEn}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent pointer-events-none" />

        {/* Subtle service mark in corner */}
        <div className="absolute bottom-3 right-3 w-10 h-10 rounded-xl bg-[#0B0B0B]/85 backdrop-blur-sm border border-[#D4AF37]/30 text-[#D4AF37] flex items-center justify-center">
          <ServiceLogoMark logoKey={product.logoKey} className="w-5 h-5" />
        </div>

        {/* Wishlist Heart */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleWishlist(product.id);
          }}
          aria-label={isSaved ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
          className={`absolute top-3 left-3 p-2.5 rounded-xl backdrop-blur-sm border transition-colors cursor-pointer ${
            isSaved
              ? 'bg-[#D4AF37] text-[#0B0B0B] border-[#D4AF37]'
              : 'bg-[#0B0B0B]/75 text-neutral-300 border-white/15 hover:text-[#D4AF37]'
          }`}
        >
          <Heart className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
        </button>
      </div>

      {/* Card Content */}
      <div className="p-5 flex-1 flex flex-col">
        {/* Clean Unboxed Metadata (Zero-Pill Rule) */}
        <div className="flex items-center justify-between gap-2 text-xs text-neutral-400 mb-2">
          <span className="truncate">
            {category?.nameAr || 'منتج مختار'}
            {product.subcategory ? (
              <>
                <span aria-hidden="true"> · </span>
                <span className="text-neutral-300">{product.subcategory}</span>
              </>
            ) : (
              <>
                <span aria-hidden="true"> · </span>
                {product.durationLabel}
              </>
            )}
          </span>
          <span className={`shrink-0 font-medium ${available ? 'text-emerald-400' : 'text-red-400'}`}>
            {available ? `متوفر (${product.stockCount})` : 'غير متوفر حالياً'}
          </span>
        </div>

        <h3
          onClick={() => navigate(`/product/${product.slug}`)}
          className="text-base font-bold text-white group-hover:text-[#D4AF37] transition-colors cursor-pointer line-clamp-1 mb-1.5"
        >
          {product.nameAr}
        </h3>

        <p className="text-sm text-neutral-400 line-clamp-2 leading-relaxed mb-4 flex-1">
          {product.shortDescAr}
        </p>

        {/* Pricing */}
        <div className="flex items-baseline justify-between gap-2.5 mb-4 pt-3 border-t border-white/10">
          <div className="flex items-baseline gap-2.5">
            <span className="text-lg font-bold text-[#D4AF37] tabular-nums">
              {formatEGP(product.discountedPrice)}
            </span>
            {hasDiscount && (
              <span className="text-xs text-neutral-500 line-through tabular-nums">
                {formatEGP(product.originalPrice)}
              </span>
            )}
          </div>
          {hasDiscount && (
            <span className="text-[11px] font-semibold text-emerald-400 tabular-nums">
              وفر {Math.round(((product.originalPrice - product.discountedPrice) / product.originalPrice) * 100)}%
            </span>
          )}
        </div>

        {/* Actions */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={!available}
            onClick={() => addToCart(product.id, 1, true)}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 border border-white/15 text-white text-xs font-semibold rounded-xl hover:border-[#D4AF37]/50 hover:text-[#D4AF37] transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer"
          >
            <ShoppingCart className="w-3.5 h-3.5 shrink-0" />
            <span>أضف للسلة</span>
          </button>
          <button
            type="button"
            disabled={!available}
            onClick={() => {
              addToCart(product.id, 1, false);
              navigate('/checkout');
            }}
            className="px-3 py-2.5 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl hover:bg-[#E5C158] transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer"
          >
            اشترِ الآن
          </button>
        </div>
      </div>
    </article>
  );
}
