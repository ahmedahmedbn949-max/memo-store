import React, { useEffect, useMemo, useState } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';
import { useSeoMeta } from '../hooks/useSeoMeta';

export function CatalogPage({ initialCategorySlug }: { initialCategorySlug?: string }) {
  const { categories, products, catalogLoading, currentPath, settings } = useStore();

  const urlParams = new URLSearchParams(currentPath.split('?')[1] || '');
  const initialCat = initialCategorySlug || urlParams.get('cat') || 'all';
  const initialOffers = urlParams.get('offers') === 'true';

  const [selectedCat, setSelectedCat] = useState(initialCat);
  const [onlyOffers, setOnlyOffers] = useState(initialOffers);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'bestselling' | 'price_asc' | 'price_desc'>('bestselling');

  useEffect(() => {
    const params = new URLSearchParams(currentPath.split('?')[1] || '');
    setSelectedCat(initialCategorySlug || params.get('cat') || 'all');
    setOnlyOffers(params.get('offers') === 'true');
  }, [currentPath, initialCategorySlug]);

  const activeCategories = categories.filter((c) => c.isActive);
  const currentCategory = categories.find(
    (c) => c.slug === selectedCat || c.id === selectedCat
  );
  const storeName = settings.storeName || 'MemoStore';

  const seoMeta = useMemo(() => {
    if (currentCategory) {
      return {
        title: `${currentCategory.nameAr} – اشتراكات ${currentCategory.nameEn} | ${storeName}`,
        description:
          currentCategory.descriptionAr ||
          `تسوق اشتراكات ${currentCategory.nameAr} الأصلية بالجنيه المصري عبر ${storeName}.`,
        canonicalPath: `/category/${currentCategory.slug}`,
        ogImage: currentCategory.imageUrl,
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: currentCategory.nameAr,
          description: currentCategory.descriptionAr,
        },
      };
    }
    if (onlyOffers) {
      return {
        title: `العروض والخصومات على الاشتراكات الرقمية – ${storeName}`,
        description: `أفضل العروض والخصومات الحصرية على الاشتراكات الرقمية في مصر بالجنيه المصري عبر ${storeName}.`,
        canonicalPath: '/products?offers=true',
        jsonLd: null,
      };
    }
    return {
      title: `تصفح الاشتراكات الرقمية – ${storeName}`,
      description: `تصفح جميع الاشتراكات الرقمية في مصر مع أسعار الجنيه المصري وخيارات الدفع عبر فودافون كاش وإنستاباي في ${storeName}.`,
      canonicalPath: '/products',
      jsonLd: null,
    };
  }, [currentCategory, onlyOffers, storeName]);

  useSeoMeta(seoMeta);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (selectedCat !== 'all' && p.categoryId !== selectedCat) return false;
      if (onlyOffers && p.originalPrice <= p.discountedPrice) return false;
      if (q) {
        const hay = `${p.nameAr} ${p.nameEn} ${p.shortDescAr}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price_asc') {
      return [...list].sort((a, b) => a.discountedPrice - b.discountedPrice);
    }
    if (sortBy === 'price_desc') {
      return [...list].sort((a, b) => b.discountedPrice - a.discountedPrice);
    }
    return [...list].sort((a, b) => b.salesCount - a.salesCount);
  }, [products, selectedCat, onlyOffers, searchQuery, sortBy]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-white">كتالوج الاشتراكات الرقمية</h1>
        <p className="text-sm text-neutral-400">
          جميع الأسعار بالجنيه المصري وشاملة الضمان طوال فترة الاشتراك
        </p>
      </div>

      {/* Filters Bar */}
      <div className="bg-[#141414] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-neutral-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث عن اشتراك (مثل ChatGPT, Adobe, Netflix)..."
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
                <option value="bestselling">الأكثر مبيعاً</option>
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
            onClick={() => setSelectedCat('all')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              selectedCat === 'all'
                ? 'bg-[#D4AF37] text-[#0B0B0B]'
                : 'bg-[#0B0B0B] text-neutral-300 border border-white/10 hover:text-white'
            }`}
          >
            الكل ({products.length})
          </button>
          {activeCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCat(cat.slug)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                selectedCat === cat.slug
                  ? 'bg-[#D4AF37] text-[#0B0B0B]'
                  : 'bg-[#0B0B0B] text-neutral-300 border border-white/10 hover:text-white'
              }`}
            >
              {cat.nameAr}
            </button>
          ))}
        </div>
      </div>

      {/* Product Grid */}
      {catalogLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-96 rounded-2xl bg-[#141414] border border-white/10 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-[#141414] border border-white/10 rounded-2xl p-12 text-center space-y-3">
          <p className="text-base font-semibold text-white">لم يتم العثور على اشتراكات مطابقة لبحثك</p>
          <p className="text-sm text-neutral-400">جرب تغيير كلمة البحث أو اختيار قسم آخر.</p>
          <button
            type="button"
            onClick={() => {
              setSelectedCat('all');
              setOnlyOffers(false);
              setSearchQuery('');
            }}
            className="mt-2 px-5 py-2.5 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl cursor-pointer"
          >
            إعادة تعيين الفلاتر
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
