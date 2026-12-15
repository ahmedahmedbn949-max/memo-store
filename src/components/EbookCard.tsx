import React, { useState } from 'react';
import { BookOpen, Download, ShoppingCart } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getEffectiveEbookPrice } from '../lib/cartUtils';
import { downloadEbookPdf } from '../lib/ebookStorage';
import { formatEGP } from '../lib/validation';
import type { Ebook } from '../types';

export function EbookCard({ ebook }: { ebook: Ebook }) {
  const { user, libraryEbookIds, addToCart, navigate, showToast } = useStore();
  const [downloading, setDownloading] = useState(false);

  const effectivePrice = getEffectiveEbookPrice(ebook);
  const hasDiscount = ebook.price > effectivePrice;
  const discountPct = hasDiscount
    ? Math.max(1, Math.round(((ebook.price - effectivePrice) / ebook.price) * 100))
    : 0;
  const isOwned = Boolean(user && libraryEbookIds.includes(ebook.id));

  const handleDirectDownload = async () => {
    setDownloading(true);
    try {
      await downloadEbookPdf(ebook.id, ebook.pdfFileName || `${ebook.id}.pdf`);
      showToast(`بدأ تحميل "${ebook.title}"`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تحميل الكتاب', 'error');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <article className="group bg-[#141414] border border-white/10 rounded-2xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#D4AF37]/40">
      <div
        onClick={() => navigate(`/ebook/${ebook.id}`)}
        className="relative aspect-[4/3] bg-[#0E0E0E] overflow-hidden cursor-pointer flex items-center justify-center"
      >
        {ebook.coverImageUrl ? (
          <img
            src={ebook.coverImageUrl}
            alt={ebook.title}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex flex-col items-center justify-center gap-2 text-[#D4AF37]/60">
            <BookOpen className="w-12 h-12" />
            <span className="text-xs font-medium text-neutral-400">كتاب إلكتروني PDF</span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent pointer-events-none" />

        <div className="absolute bottom-3 right-3 w-10 h-10 rounded-xl bg-[#0B0B0B]/85 backdrop-blur-sm border border-[#D4AF37]/30 text-[#D4AF37] flex items-center justify-center">
          <BookOpen className="w-5 h-5" />
        </div>

        {hasDiscount && (
          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#D4AF37] text-[#0B0B0B] text-[11px] font-bold">
            خصم {discountPct}%
          </span>
        )}
      </div>

      <div className="p-5 flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-2 text-xs text-neutral-400 mb-2">
          <span className="truncate">
            {ebook.category} <span aria-hidden="true">·</span> {ebook.author}
            {typeof ebook.pageCount === 'number' && ebook.pageCount > 0 && (
              <>
                <span aria-hidden="true"> · </span>
                <span className="tabular-nums">{ebook.pageCount} صفحة</span>
              </>
            )}
          </span>
          <span className={`shrink-0 font-medium ${isOwned ? 'text-[#D4AF37]' : 'text-emerald-400'}`}>
            {isOwned ? 'في مكتبتك' : 'PDF فوري'}
          </span>
        </div>

        <h3
          onClick={() => navigate(`/ebook/${ebook.id}`)}
          className="text-base font-bold text-white group-hover:text-[#D4AF37] transition-colors cursor-pointer line-clamp-1 mb-1.5"
        >
          {ebook.title}
        </h3>

        <p className="text-sm text-neutral-400 line-clamp-2 leading-relaxed mb-4 flex-1">
          {ebook.description}
        </p>

        <div className="flex items-baseline gap-2.5 mb-4 pt-3 border-t border-white/10">
          <span className="text-lg font-bold text-[#D4AF37] tabular-nums">
            {formatEGP(effectivePrice)}
          </span>
          {hasDiscount && (
            <span className="text-xs text-neutral-500 line-through tabular-nums">
              {formatEGP(ebook.price)}
            </span>
          )}
        </div>

        {isOwned ? (
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => navigate(`/ebook/${ebook.id}`)}
              className="px-3 py-2.5 border border-white/15 text-white text-xs font-semibold rounded-xl hover:border-[#D4AF37]/50 hover:text-[#D4AF37] transition-colors whitespace-nowrap cursor-pointer"
            >
              التفاصيل
            </button>
            <button
              type="button"
              disabled={downloading || !ebook.hasPdf}
              onClick={handleDirectDownload}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl hover:bg-[#E5C158] transition-colors disabled:opacity-40 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>{downloading ? 'جاري التحميل...' : 'تحميل PDF'}</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => addToCart(ebook.id, 1, true)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 border border-white/15 text-white text-xs font-semibold rounded-xl hover:border-[#D4AF37]/50 hover:text-[#D4AF37] transition-colors whitespace-nowrap cursor-pointer"
            >
              <ShoppingCart className="w-3.5 h-3.5 shrink-0" />
              <span>أضف للسلة</span>
            </button>
            <button
              type="button"
              onClick={() => {
                addToCart(ebook.id, 1, false);
                navigate('/checkout');
              }}
              className="px-3 py-2.5 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl hover:bg-[#E5C158] transition-colors whitespace-nowrap cursor-pointer"
            >
              اشترِ الآن
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
