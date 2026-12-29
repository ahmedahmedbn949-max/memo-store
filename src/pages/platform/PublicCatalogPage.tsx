import React, { useEffect, useMemo, useState } from 'react';
import { Copy, Download, ExternalLink, Lock, Search } from 'lucide-react';
import { MediaImage } from '../../components/platform/StatusLabel';
import { sanitizeBannerLink } from '../../platform/bannerStorage';
import {
  formatEGP,
  getExtraProductCategories,
  getSectionBySlugOrCategory,
  PLATFORM_SECTIONS,
  productMatchesSection,
  SHIPPING_MODE_LABELS,
} from '../../platform/constants';
import { usePlatform } from '../../platform/PlatformContext';

function readCategoryFromPath(path: string): string {
  const qs = path.split('?')[1] || '';
  const raw = new URLSearchParams(qs).get('category') || 'all';
  const matched = getSectionBySlugOrCategory(raw);
  return matched ? matched.slug : raw || 'all';
}

export function PublicCatalogPage() {
  const { publicProducts, publicBanners, bannersLoaded, loading, isApprovedAffiliate, isAdmin, currentPath, navigate } = usePlatform();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState(() => readCategoryFromPath(currentPath));

  useEffect(() => {
    setCategory(readCategoryFromPath(currentPath));
  }, [currentPath]);

  const handleSelectCategory = (slugOrCat: string) => {
    setCategory(slugOrCat);
    const nextUrl =
      slugOrCat === 'all' ? '/products' : `/products?category=${encodeURIComponent(slugOrCat)}`;
    if (window.location.pathname + window.location.search !== nextUrl) {
      window.history.replaceState({}, '', nextUrl);
    }
  };

  const extraCategories = useMemo(
    () => getExtraProductCategories(publicProducts.map((p) => p.category)),
    [publicProducts]
  );

  const activeSection = useMemo(() => getSectionBySlugOrCategory(category), [category]);

  const activeSectionBanner = useMemo(() => {
    if (!activeSection) return null;
    return (
      publicBanners.find(
        (b) => b.placement === 'section' && b.isActive && b.sectionSlug === activeSection.slug
      ) || null
    );
  }, [publicBanners, activeSection]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return publicProducts.filter((p) => {
      if (!productMatchesSection(p.category, category)) return false;
      if (!q) return true;
      const sec = getSectionBySlugOrCategory(p.category);
      return (
        p.nameAr.toLowerCase().includes(q) ||
        p.merchantName.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (sec ? sec.labelAr.toLowerCase().includes(q) : false)
      );
    });
  }, [publicProducts, search, category]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="space-y-2">
          <p className="text-xs font-bold text-[#7657E8]">كتالوج المنتجات المعتمدة</p>
          <h1 className="text-3xl font-extrabold text-[#26324B]">
            {activeSection
              ? activeSection.labelAr
              : category !== 'all'
              ? category
              : 'تصفح المنتجات الجاهزة للتسويق'}
          </h1>
          <p className="text-sm text-[#55607A]">
            {activeSection
              ? activeSection.descriptionAr
              : 'جميع المنتجات الظاهرة هنا معتمدة من الإدارة ومرفوعة من تجار ومصانع موثقة داخل مصر.'}
          </p>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-[#3346D3] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث باسم المنتج أو القسم أو التاجر..."
            className="w-full ps-10 pe-4 py-2.5 text-sm ds-input"
          />
        </div>
      </div>

      {/* Interactive Section Filters */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2">
        <button
          type="button"
          onClick={() => handleSelectCategory('all')}
          className={`px-3.5 py-2 rounded-[10px] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
            category === 'all'
              ? 'bg-[#3346D3] text-white shadow-sm'
              : 'bg-white text-[#55607A] hover:text-[#3346D3] border border-[#E7EAF3]'
          }`}
        >
          جميع المنتجات ({publicProducts.length})
        </button>
        {PLATFORM_SECTIONS.map((sec) => {
          const count = publicProducts.filter((p) => productMatchesSection(p.category, sec.slug)).length;
          return (
            <button
              key={sec.slug}
              type="button"
              onClick={() => handleSelectCategory(sec.slug)}
              className={`px-3.5 py-2 rounded-[10px] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                category === sec.slug
                  ? 'bg-[#3346D3] text-white shadow-sm'
                  : 'bg-white text-[#55607A] hover:text-[#3346D3] border border-[#E7EAF3]'
              }`}
            >
              {sec.labelAr} ({count})
            </button>
          );
        })}
        {extraCategories.map((cat) => {
          const count = publicProducts.filter((p) => p.category === cat).length;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => handleSelectCategory(cat)}
              className={`px-3.5 py-2 rounded-[10px] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                category === cat
                  ? 'bg-[#3346D3] text-white shadow-sm'
                  : 'bg-white text-[#55607A] hover:text-[#3346D3] border border-[#E7EAF3]'
              }`}
            >
              {cat} ({count})
            </button>
          );
        })}
      </div>

      {activeSection && !bannersLoaded ? (
        <div
          aria-busy="true"
          className="relative rounded-[18px] overflow-hidden border border-[#E7EAF3] min-h-[160px] sm:min-h-[210px] h-44 sm:h-56 bg-gradient-to-l from-[#EEF0FD] via-[#F7F8FF] to-[#E9FAFC] animate-pulse"
        />
      ) : activeSectionBanner ? (
        <div className="relative rounded-[18px] overflow-hidden border border-[#E7EAF3] shadow-[0_12px_32px_rgba(32,37,74,0.12)] min-h-[160px] sm:min-h-[210px] bg-[#20254A]">
          <MediaImage
            key={`desk-${activeSectionBanner.desktopImageUrl || activeSectionBanner.mobileImageUrl}`}
            src={activeSectionBanner.desktopImageUrl || activeSectionBanner.mobileImageUrl}
            alt={activeSectionBanner.titleAr}
            className="hidden sm:block w-full h-56 object-cover"
          />
          <MediaImage
            key={`mob-${activeSectionBanner.mobileImageUrl || activeSectionBanner.desktopImageUrl}`}
            src={activeSectionBanner.mobileImageUrl || activeSectionBanner.desktopImageUrl}
            alt={activeSectionBanner.titleAr}
            className="sm:hidden w-full h-44 object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-l from-[#20254A]/90 via-[#20254A]/55 to-transparent" />
          <div className="absolute inset-0 p-5 sm:p-8 flex flex-col justify-center gap-2 max-w-xl">
            <h2 className="text-xl sm:text-2xl font-extrabold text-white">{activeSectionBanner.titleAr}</h2>
            {activeSectionBanner.descriptionAr && (
              <p className="text-xs sm:text-sm text-[#E0E6FA] leading-relaxed line-clamp-2">
                {activeSectionBanner.descriptionAr}
              </p>
            )}
            {activeSectionBanner.ctaText && sanitizeBannerLink(activeSectionBanner.ctaLink) && (
              <button
                type="button"
                onClick={() => {
                  const safe = sanitizeBannerLink(activeSectionBanner.ctaLink);
                  if (safe.startsWith('/')) navigate(safe);
                  else if (safe) window.location.href = safe;
                }}
                className="self-start mt-1 px-4 py-2 text-xs ds-btn-primary cursor-pointer"
              >
                {activeSectionBanner.ctaText}
              </button>
            )}
          </div>
        </div>
      ) : null}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-96 ds-card animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="ds-card p-14 text-center space-y-3">
          <p className="text-base font-bold text-[#26324B]">لا توجد منتجات مطابقة في هذا القسم حالياً</p>
          <p className="text-sm text-[#7B849A]">
            يمكنك اختيار قسم آخر أو إعادة تعيين البحث لعرض جميع المنتجات المتاحة.
          </p>
          {(category !== 'all' || search.trim() !== '') && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                handleSelectCategory('all');
              }}
              className="mt-2 px-5 py-2 text-xs ds-btn-secondary cursor-pointer"
            >
              عرض جميع المنتجات
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((prod) => (
            <article key={prod.id} className="ds-card-interactive overflow-hidden flex flex-col">
              <div className="aspect-[4/3] w-full overflow-hidden bg-[#F7F8FF]">
                <MediaImage
                  src={prod.imageUrl}
                  alt={prod.nameAr}
                  fallbackTitle={prod.nameAr}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <p className="text-xs text-[#7B849A]">
                    {prod.category} · {prod.merchantName}
                  </p>
                  <h2 className="text-base font-bold text-[#26324B] line-clamp-2">{prod.nameAr}</h2>
                  <p className="text-xs text-[#55607A] line-clamp-2">{prod.descriptionAr}</p>
                </div>

                <div className="space-y-3 pt-3 border-t border-[#E7EAF3]">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-[#55607A]">سعر البيع</span>
                    <span className="font-mono-num tabular-nums font-bold text-[#26324B]">{formatEGP(prod.salePrice)}</span>
                  </div>
                  {(isApprovedAffiliate || isAdmin) ? (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-[#16A36A] font-semibold">عمولة المسوق</span>
                      <span className="font-mono-num tabular-nums font-bold text-[#16A36A]">
                        {formatEGP(prod.affiliateCommission)}
                      </span>
                    </div>
                  ) : (
                    <p className="text-xs text-[#2563EB] flex items-center gap-1.5 font-semibold">
                      <Lock className="w-3.5 h-3.5 text-[#7657E8]" />
                      <span>العمولة تظهر للمسوقين المعتمدين</span>
                    </p>
                  )}
                  <div className="flex items-center justify-between text-xs text-[#7B849A]">
                    <span>{prod.stock > 0 ? `متوفر (${prod.stock})` : 'نفذ المخزون'}</span>
                    <span>{SHIPPING_MODE_LABELS[prod.shippingMode]}</span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => navigate(`/product/${prod.id}`)}
                      className="flex-1 py-2 text-xs ds-btn-secondary cursor-pointer"
                    >
                      التفاصيل
                    </button>
                    {(isApprovedAffiliate || isAdmin) && (
                      <button
                        type="button"
                        onClick={() => navigate(`/affiliate?tab=new-order&productId=${prod.id}`)}
                        className="flex-1 py-2 text-xs ds-btn-primary cursor-pointer"
                      >
                        تسجيل طلب
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function PublicProductDetailPage({ productId }: { productId: string }) {
  const { publicProducts, productMedia, isApprovedAffiliate, isAdmin, navigate, showToast } = usePlatform();
  const product = publicProducts.find((p) => p.id === productId);
  const canViewAffiliateData = isApprovedAffiliate || isAdmin;

  const mediaForProduct = productMedia.filter((m) => m.productId === productId);

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <p className="text-xl font-bold text-[#26324B]">المنتج غير موجود أو غير معتمد حالياً</p>
        <button
          type="button"
          onClick={() => navigate('/products')}
          className="px-5 py-2.5 text-sm ds-btn-primary cursor-pointer"
        >
          العودة للمنتجات
        </button>
      </div>
    );
  }

  const copyText = (text: string, label: string) => {
    navigator.clipboard?.writeText(text);
    showToast(`تم نسخ ${label}`, 'success');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <button
        type="button"
        onClick={() => navigate('/products')}
        className="text-sm font-semibold text-[#55607A] hover:text-[#3346D3] cursor-pointer"
      >
        ← العودة لجميع المنتجات
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-5">
          <div className="aspect-[4/3] ds-card overflow-hidden">
            <MediaImage
              src={product.imageUrl}
              alt={product.nameAr}
              fallbackTitle={product.nameAr}
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        <div className="lg:col-span-7 space-y-6">
          <div className="space-y-2">
            <p className="text-xs text-[#7657E8] font-bold">
              {product.category} · {product.merchantName}
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#26324B]">{product.nameAr}</h1>
            <p className="text-sm text-[#55607A] leading-relaxed">{product.descriptionAr}</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 border-t border-b border-[#E7EAF3] py-5">
            <div>
              <p className="text-xs text-[#7B849A]">سعر البيع</p>
              <p className="text-xl font-extrabold text-[#26324B] font-mono-num tabular-nums mt-1">
                {formatEGP(product.salePrice)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#7B849A]">الشحن</p>
              <p className="text-base font-bold text-[#26324B] mt-1">
                {SHIPPING_MODE_LABELS[product.shippingMode]} · {formatEGP(product.shippingCost)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#7B849A]">المخزون المتاح</p>
              <p className="text-xl font-extrabold text-[#26324B] font-mono-num tabular-nums mt-1">
                {product.stock > 0 ? product.stock : 'نفذ'}
              </p>
            </div>
          </div>

          {canViewAffiliateData ? (
            <div className="p-5 rounded-2xl bg-[#E8F7F0] border border-[#16A36A]/30 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-bold text-[#16A36A]">عمولتك النهائية المعتمدة لكل قطعة</p>
                  <p className="text-3xl font-extrabold text-[#16A36A] font-mono-num tabular-nums mt-1">
                    {formatEGP(product.affiliateCommission)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate(`/affiliate?tab=new-order&productId=${product.id}`)}
                  className="px-6 py-3 text-sm ds-btn-primary cursor-pointer"
                >
                  تسجيل طلب جديد لهذا المنتج
                </button>
              </div>
            </div>
          ) : (
            <div className="ds-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-sm text-[#55607A]">
                سجّل كمسوق معتمد للاطلاع على العمولة النهائية وتحميل المكتبة التسويقية الكاملة وتسجيل الطلبات.
              </p>
              <button
                type="button"
                onClick={() => navigate('/join-affiliate')}
                className="px-5 py-2.5 text-xs ds-btn-primary whitespace-nowrap shrink-0 cursor-pointer"
              >
                انضم كمسوق
              </button>
            </div>
          )}

          {product.specsAr && (
            <div className="space-y-1.5">
              <h2 className="text-sm font-bold text-[#26324B]">المواصفات الفنية</h2>
              <p className="text-sm text-[#55607A] leading-relaxed whitespace-pre-line">{product.specsAr}</p>
            </div>
          )}

          {product.returnPolicyAr && (
            <div className="space-y-1.5">
              <h2 className="text-sm font-bold text-[#26324B]">سياسة الاستبدال والإرجاع</h2>
              <p className="text-sm text-[#55607A]">{product.returnPolicyAr}</p>
            </div>
          )}
        </div>
      </div>

      {/* Marketing Library */}
      {canViewAffiliateData && (
        <section className="space-y-6 border-t border-[#E7EAF3] pt-10">
          <h2 className="text-2xl font-extrabold text-[#26324B]">المكتبة التسويقية</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {product.marketingCopyAr && (
              <div className="ds-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#3346D3]">الوصف والنص الإعلاني الجاهز</h3>
                  <button
                    type="button"
                    onClick={() => copyText(product.marketingCopyAr || '', 'النص التسويقي')}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3346D3] hover:text-[#7657E8] cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>نسخ النص</span>
                  </button>
                </div>
                <p className="text-sm text-[#55607A] leading-relaxed whitespace-pre-line">
                  {product.marketingCopyAr}
                </p>
              </div>
            )}

            {product.videoUrl && (
              <div className="ds-card p-5 space-y-3">
                <h3 className="text-sm font-bold text-[#3346D3]">فيديو المنتج</h3>
                <a
                  href={product.videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#0E8FA3] hover:text-[#3346D3]"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>فتح أو تحميل فيديو المنتج</span>
                </a>
              </div>
            )}

            {mediaForProduct.map((m) => (
              <div key={m.id} className="ds-card p-5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-bold text-[#26324B]">{m.title}</h3>
                  {m.mediaType === 'ad_copy' ? (
                    <button
                      type="button"
                      onClick={() => copyText(m.textContent, m.title)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3346D3] cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>نسخ</span>
                    </button>
                  ) : (
                    m.url && (
                      <a
                        href={m.url}
                        download={m.title}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3346D3]"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>تحميل</span>
                      </a>
                    )
                  )}
                </div>
                {m.mediaType === 'image' && m.url && (
                  <MediaImage src={m.url} alt={m.title} className="w-full h-48 object-cover rounded-xl" />
                )}
                {m.textContent && (
                  <p className="text-sm text-[#55607A] leading-relaxed whitespace-pre-line">{m.textContent}</p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
