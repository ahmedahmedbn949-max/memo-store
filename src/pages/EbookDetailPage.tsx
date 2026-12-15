import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Download,
  FileText,
  Lock,
  ShieldCheck,
  ShoppingCart,
  User,
} from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { useStore } from '../context/StoreContext';
import { useSeoMeta } from '../hooks/useSeoMeta';
import { db } from '../firebase';
import { getEffectiveEbookPrice } from '../lib/cartUtils';
import { downloadEbookPdf } from '../lib/ebookStorage';
import { formatEGP } from '../lib/validation';
import type { Ebook } from '../types';

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function EbookDetailPage({ ebookId }: { ebookId: string }) {
  const {
    user,
    isAdmin,
    ebooks,
    libraryEbookIds,
    orders,
    addToCart,
    navigate,
    showToast,
    settings,
  } = useStore();

  const contextBook = ebooks.find((b) => b.id === ebookId) || null;
  const [fetchedBook, setFetchedBook] = useState<Ebook | null>(null);
  const [loading, setLoading] = useState(!contextBook);
  const [downloading, setDownloading] = useState(false);
  const [downloadPct, setDownloadPct] = useState(0);

  useEffect(() => {
    if (contextBook) {
      setFetchedBook(contextBook);
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    getDoc(doc(db, 'ebooks', ebookId))
      .then((snap) => {
        if (!active) return;
        if (snap.exists()) {
          setFetchedBook({ ...(snap.data() as Omit<Ebook, 'id'>), id: snap.id });
        } else {
          setFetchedBook(null);
        }
      })
      .catch(() => {
        if (active) setFetchedBook(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [ebookId, contextBook]);

  const book = contextBook || fetchedBook;
  const storeName = settings.storeName || 'MemoStore';

  useSeoMeta({
    title: book ? `${book.title} – الكتب الإلكترونية | ${storeName}` : `تفاصيل الكتاب – ${storeName}`,
    description: book
      ? book.description.slice(0, 155)
      : 'تفاصيل الكتاب الإلكتروني المتاح للتحميل الفوري بعد تأكيد الدفع.',
    canonicalPath: `/ebook/${ebookId}`,
    ogImage: book?.coverImageUrl || undefined,
  });

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-14">
        <div className="h-96 rounded-2xl bg-[#141414] border border-white/10 animate-pulse" />
      </div>
    );
  }

  if (!book) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <BookOpen className="w-12 h-12 text-[#D4AF37]/60 mx-auto" />
        <h1 className="text-2xl font-bold text-white">الكتاب غير موجود أو غير متاح حالياً</h1>
        <p className="text-sm text-neutral-400">يمكنك تصفح بقية الكتب الإلكترونية المتاحة في المتجر.</p>
        <button
          type="button"
          onClick={() => navigate('/ebooks')}
          className="px-6 py-3 bg-[#D4AF37] text-[#0B0B0B] text-sm font-bold rounded-xl cursor-pointer"
        >
          تصفح الكتب الإلكترونية
        </button>
      </div>
    );
  }

  const effectivePrice = getEffectiveEbookPrice(book);
  const hasDiscount = book.price > effectivePrice;
  const discountPct = hasDiscount
    ? Math.max(1, Math.round(((book.price - effectivePrice) / book.price) * 100))
    : 0;

  const canDownload = isAdmin || Boolean(user && libraryEbookIds.includes(book.id));
  const pendingOrder = orders.find(
    (o) =>
      (o.status === 'awaiting_payment' || o.status === 'payment_submitted') &&
      o.items.some((it) => it.productId === book.id)
  );

  const handleDownload = async () => {
    setDownloading(true);
    setDownloadPct(5);
    try {
      await downloadEbookPdf(book.id, book.pdfFileName || `${book.id}.pdf`, setDownloadPct);
      showToast(`تم تنزيل كتاب "${book.title}" بنجاح`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تحميل ملف PDF', 'error');
    } finally {
      setDownloading(false);
      setDownloadPct(0);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Breadcrumb */}
      <nav aria-label="مسار التنقل" className="flex flex-wrap items-center gap-2 text-xs text-neutral-400">
        <button type="button" onClick={() => navigate('/')} className="hover:text-[#D4AF37] cursor-pointer">
          الرئيسية
        </button>
        <span>/</span>
        <button type="button" onClick={() => navigate('/ebooks')} className="hover:text-[#D4AF37] cursor-pointer">
          الكتب الإلكترونية
        </button>
        <span>/</span>
        <span className="text-neutral-200 truncate">{book.title}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Cover Display */}
        <div className="lg:col-span-5 bg-[#141414] border border-white/10 rounded-2xl overflow-hidden">
          <div className="relative aspect-[4/5] bg-[#0B0B0B] flex items-center justify-center">
            {book.coverImageUrl ? (
              <img
                src={book.coverImageUrl}
                alt={book.title}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="flex flex-col items-center justify-center gap-3 text-[#D4AF37]/60 p-8 text-center">
                <BookOpen className="w-16 h-16" />
                <span className="text-sm font-semibold text-neutral-300">{book.title}</span>
              </div>
            )}
            {hasDiscount && (
              <span className="absolute top-4 left-4 px-3 py-1 rounded-lg bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold">
                وفر {discountPct}%
              </span>
            )}
          </div>
        </div>

        {/* Details & Actions */}
        <div className="lg:col-span-7 bg-[#141414] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-400">
              <span className="text-[#D4AF37] font-semibold">{book.category}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <User className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>المؤلف: {book.author}</span>
              </span>
              {typeof book.pageCount === 'number' && book.pageCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <BookOpen className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span className="tabular-nums">عدد الصفحات: {book.pageCount} صفحة</span>
                  </span>
                </>
              )}
              {book.hasPdf && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-emerald-400">
                    <FileText className="w-3.5 h-3.5" />
                    <span>
                      ملف PDF {book.pdfFileSizeBytes ? `(${formatFileSize(book.pdfFileSizeBytes)})` : 'جاهز'}
                    </span>
                  </span>
                </>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-white leading-snug">{book.title}</h1>
          </div>

          {/* Price Box */}
          <div className="bg-[#0B0B0B] border border-white/10 rounded-xl p-4 flex flex-wrap items-baseline justify-between gap-4">
            <div className="flex items-baseline gap-3">
              <span className="text-3xl font-bold text-[#D4AF37] tabular-nums">
                {formatEGP(effectivePrice)}
              </span>
              {hasDiscount && (
                <span className="text-sm text-neutral-500 line-through tabular-nums">
                  {formatEGP(book.price)}
                </span>
              )}
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400 font-semibold">
              <CheckCircle2 className="w-4 h-4" />
              <span>نسخة إلكترونية أصلية قابلة للتحميل</span>
            </span>
          </div>

          {/* Description */}
          <div className="space-y-2">
            <h2 className="text-sm font-bold text-white">نبذة عن الكتاب</h2>
            <p className="text-sm text-neutral-300 leading-relaxed whitespace-pre-line">
              {book.description}
            </p>
          </div>

          {/* Verified Download OR Purchase Actions */}
          {canDownload ? (
            <div className="bg-[#0B0B0B] border border-[#D4AF37]/40 rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2 text-[#D4AF37]">
                <CheckCircle2 className="w-5 h-5" />
                <span className="text-sm font-bold">
                  {isAdmin && !libraryEbookIds.includes(book.id)
                    ? 'وضع المعاينة الإدارية (ملف PDF محمي للعملاء بعد الشراء)'
                    : 'تم تفعيل الكتاب في مكتبتك — جاهز للتحميل الآمن'}
                </span>
              </div>

              {downloading && downloadPct > 0 && (
                <div className="space-y-1">
                  <div className="flex justify-between text-xs text-[#D4AF37]">
                    <span>جاري تجهيز وتنزيل الكتاب...</span>
                    <span className="tabular-nums">{downloadPct}%</span>
                  </div>
                  <div className="h-1.5 bg-[#141414] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#D4AF37] transition-all duration-200"
                      style={{ width: `${downloadPct}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={downloading || !book.hasPdf}
                  onClick={handleDownload}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#D4AF37] text-[#0B0B0B] text-sm font-bold rounded-xl hover:bg-[#E5C158] transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {!book.hasPdf
                      ? 'ملف PDF غير مرفوع بعد'
                      : downloading
                      ? 'جاري التحميل...'
                      : 'تحميل الكتاب PDF الآن'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/account?tab=library')}
                  className="inline-flex items-center gap-2 px-5 py-3 border border-white/15 text-white text-sm font-semibold rounded-xl hover:border-[#D4AF37]/50 hover:text-[#D4AF37] transition-colors cursor-pointer"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>الذهاب إلى مكتبتي</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {pendingOrder && (
                <div className="p-4 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/40 text-xs text-neutral-200 flex flex-wrap items-center justify-between gap-3">
                  <span>
                    لديك طلب قيد المراجعة لهذا الكتاب برقم{' '}
                    <strong className="font-mono-num text-[#D4AF37]" dir="ltr">
                      {pendingOrder.orderNumber}
                    </strong>
                    . سيفتح التحميل فور تأكيد الدفع.
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate(`/track-order?num=${pendingOrder.orderNumber}`)}
                    className="text-[#D4AF37] font-bold hover:underline cursor-pointer"
                  >
                    تتبع الطلب
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => addToCart(book.id, 1, true)}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 border border-white/15 text-white text-sm font-bold rounded-xl hover:border-[#D4AF37]/50 hover:text-[#D4AF37] transition-colors cursor-pointer"
                >
                  <ShoppingCart className="w-4 h-4" />
                  <span>أضف للسلة</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    addToCart(book.id, 1, false);
                    navigate('/checkout');
                  }}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-[#D4AF37] text-[#0B0B0B] text-sm font-bold rounded-xl hover:bg-[#E5C158] transition-colors cursor-pointer"
                >
                  <span>اشترِ الآن</span>
                  <ArrowRight className="w-4 h-4 rotate-180" />
                </button>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-3 text-xs text-neutral-400 pt-2">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>ملف PDF محمي ويُفتح حصرياً في حسابك بعد تأكيد الدفع</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>دفع عبر فودافون كاش وإنستاباي</span>
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
