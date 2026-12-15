import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Search, SlidersHorizontal } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';
import { useSeoMeta } from '../hooks/useSeoMeta';
import { formatEGP, STORE_SUBCATEGORIES } from '../lib/validation';

const KNOWN_CATEGORY_LABELS: Record<string, string> = {
  electronics: 'الإلكترونيات',
  'mobile-accessories': 'إكسسوارات الموبايل',
  'audio-smartwatches': 'السماعات والساعات الذكية',
  'home-appliances': 'الأجهزة المنزلية',
  clothing: 'الملابس',
};

const KNOWN_CATEGORY_ORDER = [
  'electronics',
  'mobile-accessories',
  'audio-smartwatches',
  'home-appliances',
  'clothing',
];

export function CatalogPage({ initialCategorySlug }: { initialCategorySlug?: string }) {
  const { categories, products, shippingConfig, catalogLoading, currentPath, settings, navigate } = useStore();

  const urlParams = new URLSearchParams(currentPath.split('?')[1] || '');
  const initialCat = initialCategorySlug || urlParams.get('cat') || 'all';
  const initialOffers = urlParams.get('offers') === 'true';
  const initialQuery = urlParams.get('q') || '';

  const [selectedCat, setSelectedCat] = useState(initialCat);
  const [selectedSubcategory, setSelectedSubcategory] = useState('all');
  const [onlyOffers, setOnlyOffers] = useState(initialOffers);
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [sortBy, setSortBy] = useState<'bestselling' | 'newest' | 'price_asc' | 'price_desc'>('bestselling');

  useEffect(() => {
    const params = new URLSearchParams(currentPath.split('?')[1] || '');
    const nextCat = initialCategorySlug || params.get('cat') || 'all';
    setSelectedCat(nextCat);
    setSelectedSubcategory('all');
    setOnlyOffers(params.get('offers') === 'true');
    setSearchQuery(params.get('q') || '');
  }, [currentPath, initialCategorySlug]);

  const activeCategories = categories.filter((c) => c.isActive);
  const departmentTabs = useMemo(() => {
    const bySlug = new Map(activeCategories.map((c) => [c.slug, c]));
    const list: { slug: string; nameAr: string }[] = KNOWN_CATEGORY_ORDER.map((slug) => ({
      slug,
      nameAr: bySlug.get(slug)?.nameAr || KNOWN_CATEGORY_LABELS[slug],
    }));
    activeCategories.forEach((cat) => {
      if (!KNOWN_CATEGORY_ORDER.includes(cat.slug)) {
        list.push({ slug: cat.slug, nameAr: cat.nameAr });
      }
    });
    return list;
  }, [activeCategories]);

  const currentCategory = categories.find(
    (c) => c.slug === selectedCat || c.id === selectedCat
  );
  const storeName = settings.storeName || 'MemoStore';

  const availableSubcategories = useMemo(() => {
    if (selectedCat === 'all') return [];
    const set = new Set<string>();
    (currentCategory?.subcategories || []).forEach((s) => {
      if (s.trim()) set.add(s.trim());
    });
    (STORE_SUBCATEGORIES[selectedCat] || []).forEach((s) => set.add(s));
    products.forEach((p) => {
      const belongsToCat =
        p.categoryId === selectedCat || (currentCategory && p.categoryId === currentCategory.id);
      if (belongsToCat && p.subcategory?.trim()) {
        set.add(p.subcategory.trim());
      }
    });
    return Array.from(set);
  }, [selectedCat, currentCategory, products]);

  const pageHeading = currentCategory
    ? currentCategory.nameAr
    : selectedCat !== 'all' && KNOWN_CATEGORY_LABELS[selectedCat]
      ? KNOWN_CATEGORY_LABELS[selectedCat]
      : onlyOffers
        ? 'العروض والخصومات'
        : 'جميع المنتجات';

  const seoMeta = useMemo(() => {
    if (currentCategory || (selectedCat !== 'all' && KNOWN_CATEGORY_LABELS[selectedCat])) {
      const catName = currentCategory?.nameAr || KNOWN_CATEGORY_LABELS[selectedCat];
      return {
        title: `${catName} – ${storeName}`,
        description:
          currentCategory?.descriptionAr ||
          `تسوق أحدث منتجات ${catName} بالجنيه المصري مع الدفع عند الاستلام والشحن لجميع المحافظات عبر ${storeName}.`,
        canonicalPath: `/category/${selectedCat}`,
        ogImage: currentCategory?.imageUrl,
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: catName,
          description: currentCategory?.descriptionAr || catName,
        },
      };
    }
    if (onlyOffers) {
      return {
        title: `العروض والخصومات – ${storeName}`,
        description: `أفضل العروض والخصومات في مصر مع الدفع عند الاستلام وشحن سريع عبر ${storeName}.`,
        canonicalPath: '/products?offers=true',
        jsonLd: null,
      };
    }
    return {
      title: `جميع المنتجات – ${storeName}`,
      description: `تصفح كافة منتجات الإلكترونيات وإكسسوارات الموبايل والسماعات والساعات الذكية والأجهزة المنزلية والملابس مع الدفع عند الاستلام في ${storeName}.`,
      canonicalPath: '/products',
      jsonLd: null,
    };
  }, [currentCategory, selectedCat, onlyOffers, storeName]);

  useSeoMeta(seoMeta);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (selectedCat !== 'all') {
        const matchesDirect = p.categoryId === selectedCat;
        const matchesByCatSlug = currentCategory && p.categoryId === currentCategory.id;
        if (!matchesDirect && !matchesByCatSlug) return false;
      }
      if (selectedSubcategory !== 'all') {
        if ((p.subcategory || '').trim() !== selectedSubcategory) return false;
      }
      if (onlyOffers && p.originalPrice <= p.discountedPrice) return false;
      if (q) {
        const hay = `${p.nameAr} ${p.nameEn} ${p.shortDescAr} ${p.subcategory || ''}`.toLowerCase();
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
    if (sortBy === 'newest') {
      return [...list].sort((a, b) => {
        const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
        const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
        return tb - ta;
      });
    }
    return [...list].sort((a, b) => b.salesCount - a.salesCount);
  }, [products, selectedCat, selectedSubcategory, currentCategory, onlyOffers, searchQuery, sortBy]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold text-white">{pageHeading}</h1>
          <p className="text-sm text-neutral-400">
            جميع الأسعار بالجنيه المصري · الدفع عند الاستلام هو وسيلة الدفع الأساسية لجميع المحافظات
            {shippingConfig.freeShippingEnabled && shippingConfig.freeShippingThreshold > 0
              ? ` · شحن مجاني للطلبات فوق ${formatEGP(shippingConfig.freeShippingThreshold)}`
              : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate(searchQuery.trim() ? `/ebooks?q=${encodeURIComponent(searchQuery.trim())}` : '/ebooks')}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#141414] border border-[#D4AF37]/30 text-[#D4AF37] text-xs font-semibold rounded-xl hover:bg-[#D4AF37] hover:text-[#0B0B0B] transition-colors whitespace-nowrap self-start sm:self-auto cursor-pointer"
        >
          <BookOpen className="w-4 h-4" />
          <span>تصفح الكتب الإلكترونية</span>
        </button>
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
              placeholder="ابحث عن منتج (ساعة ذكية، سماعة، شاحن، ملابس، حذاء، جهاز منزلي)..."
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

        {/* Main Category Tabs */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              setSelectedCat('all');
              setSelectedSubcategory('all');
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              selectedCat === 'all'
                ? 'bg-[#D4AF37] text-[#0B0B0B]'
                : 'bg-[#0B0B0B] text-neutral-300 border border-white/10 hover:text-white'
            }`}
          >
            الكل ({products.length})
          </button>
          {departmentTabs.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              onClick={() => {
                setSelectedCat(cat.slug);
                setSelectedSubcategory('all');
              }}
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

        {/* Subcategory Filter Chips */}
        {selectedCat !== 'all' && availableSubcategories.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-white/10">
            <span className="text-xs text-neutral-400 ml-1">التصنيف الفرعي:</span>
            <button
              type="button"
              onClick={() => setSelectedSubcategory('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                selectedSubcategory === 'all'
                  ? 'bg-[#D4AF37]/20 text-[#D4AF37] border border-[#D4AF37]/50'
                  : 'bg-[#0B0B0B] text-neutral-400 border border-white/10 hover:text-white'
              }`}
            >
              جميع الأقسام الفرعية
            </button>
            {availableSubcategories.map((sub) => (
              <button
                key={sub}
                type="button"
                onClick={() => setSelectedSubcategory(sub)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  selectedSubcategory === sub
                    ? 'bg-[#D4AF37]/20 text-[#D4AF37] border border-[#D4AF37]/50'
                    : 'bg-[#0B0B0B] text-neutral-400 border border-white/10 hover:text-white'
                }`}
              >
                {sub}
              </button>
            ))}
          </div>
        )}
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
          <p className="text-base font-semibold text-white">لم يتم العثور على منتجات مطابقة في هذا القسم</p>
          <p className="text-sm text-neutral-400">جرب تغيير كلمة البحث أو اختيار قسم آخر من الأقسام أعلاه.</p>
          <button
            type="button"
            onClick={() => {
              setSelectedCat('all');
              setSelectedSubcategory('all');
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
