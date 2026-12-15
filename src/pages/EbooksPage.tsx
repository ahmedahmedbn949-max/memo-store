import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Search, SlidersHorizontal } from 'lucide-react';
import { EbookCard } from '../components/EbookCard';
import { useStore } from '../context/StoreContext';
import { useSeoMeta } from '../hooks/useSeoMeta';
import { getEffectiveEbookPrice } from '../lib/cartUtils';
import { EBOOK_CATEGORIES_LIST } from '../lib/validation';

export function EbooksPage() {
  const { ebooks, settings, currentPath } = useStore();
  const initialQ = new URLSearchParams(currentPath.split('?')[1] || '').get('q') || '';

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [onlyOffers, setOnlyOffers] = useState(false);
  const [searchQuery, setSearchQuery] = useState(initialQ);
  const [sortBy, setSortBy] = useState<'newest' | 'price_asc' | 'price_desc'>('newest');

  useEffect(() => {
    const q = new URLSearchParams(currentPath.split('?')[1] || '').get('q') || '';
    if (q) setSearchQuery(q);
  }, [currentPath]);

  const storeName = settings.storeName || 'MemoStore';

  useSeoMeta({
    title: `الكتب الإلكترونية – ${storeName}`,
    description:
      'تصفح أحدث الكتب الإلكترونية العربية بصيغة PDF في التسويق الإلكتروني، الذكاء الاصطناعي، التجارة الإلكترونية، تطوير الذات، والعمل الحر مع تحميل فوري آمن بعد الدفع.',
    canonicalPath: '/ebooks',
  });

  const categoriesList = useMemo(() => {
    const set = new Set<string>(EBOOK_CATEGORIES_LIST);
    ebooks.forEach((b) => {
      if (b.category?.trim()) set.add(b.category.trim());
    });
    return Array.from(set);
  }, [ebooks]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = ebooks.filter((b) => {
      if (selectedCategory !== 'all' && b.category !== selectedCategory) return false;
      if (onlyOffers && b.price <= getEffectiveEbookPrice(b)) return false;
      if (q) {
        const hay = `${b.title} ${b.author} ${b.category} ${b.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price_asc') {
      return [...list].sort((a, b) => getEffectiveEbookPrice(a) - getEffectiveEbookPrice(b));
    }
    if (sortBy === 'price_desc') {
      return [...list].sort((a, b) => getEffectiveEbookPrice(b) - getEffectiveEbookPrice(a));
    }
    return list;
  }, [ebooks, selectedCategory, onlyOffers, searchQuery, sortBy]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#D4AF37]">
          <BookOpen className="w-4 h-4" />
          <span>مكتبة MemoStore الرقمية</span>
        </div>
        <h1 className="text-3xl font-bold text-white">الكتب الإلكترونية</h1>
        <p className="text-sm text-neutral-400">
          كتب إلكترونية متخصصة بصيغة PDF عالية الجودة — يُفتح رابط التحميل الآمن في صفحة &quot;مكتبتي&quot; فور تأكيد الدفع.
        </p>
      </div>

      {/* Filters & Search Bar */}
      <div className="bg-[#141414] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-neutral-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث باسم الكتاب، المؤلف، أو المجال..."
              className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl pr-10 pl-4 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div className="md:col-span-3">
            <div className="relative flex items-center">
              <SlidersHorizontal className="w-4 h-4 text-neutral-400 absolute right-3.5 pointer-events-none" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="w-full bg-[#0B0B0B] border border-white/15 rounded-xl pr-10 pl-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
              >
                <option value="newest">الأحدث إضافة</option>
                <option value="price_asc">السعر: من الأقل للأعلى</option>
                <option value="price_desc">السعر: من الأعلى للأقل</option>
              </select>
            </div>
          </div>

          <div className="md:col-span-3 flex items-center">
            <button
              type="button"
              onClick={() => setOnlyOffers((v) => !v)}
              className={`w-full px-4 py-2.5 rounded-xl text-sm font-semibold border transition-colors cursor-pointer ${
                onlyOffers
                  ? 'bg-[#D4AF37] text-[#0B0B0B] border-[#D4AF37]'
                  : 'bg-[#0B0B0B] text-neutral-300 border-white/15 hover:border-[#D4AF37]/50'
              }`}
            >
              العروض والخصومات فقط
            </button>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-[#D4AF37] text-[#0B0B0B]'
                : 'bg-[#0B0B0B] text-neutral-300 border border-white/10 hover:text-white'
            }`}
          >
            الكل ({ebooks.length})
          </button>
          {categoriesList.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-[#D4AF37] text-[#0B0B0B]'
                  : 'bg-[#0B0B0B] text-neutral-300 border border-white/10 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* E-Books Grid */}
      {filtered.length === 0 ? (
        <div className="bg-[#141414] border border-white/10 rounded-2xl p-12 text-center space-y-3">
          <BookOpen className="w-10 h-10 text-[#D4AF37]/50 mx-auto" />
          <p className="text-base font-semibold text-white">
            {ebooks.length === 0
              ? 'لا توجد كتب إلكترونية منشورة حالياً'
              : 'لم يتم العثور على كتب مطابقة لبحثك'}
          </p>
          <p className="text-sm text-neutral-400">
            {ebooks.length === 0
              ? 'سيتم إضافة الكتب الإلكترونية قريباً من قِبل إدارة المتجر.'
              : 'جرّب تغيير كلمة البحث أو اختيار تصنيف آخر.'}
          </p>
          {(selectedCategory !== 'all' || onlyOffers || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                setOnlyOffers(false);
                setSearchQuery('');
              }}
              className="mt-2 px-5 py-2.5 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl cursor-pointer"
            >
              إعادة تعيين الفلاتر
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((book) => (
            <EbookCard key={book.id} ebook={book} />
          ))}
        </div>
      )}
    </div>
  );
}
