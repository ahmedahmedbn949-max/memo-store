import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Headphones,
  Home,
  Layers,
  LayoutGrid,
  ShieldCheck,
  Shirt,
  Smartphone,
  Tag,
  Truck,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { MediaImage } from '../../components/platform/StatusLabel';
import { TestimonialsSection } from '../../components/platform/TestimonialsSection';
import { sanitizeBannerLink } from '../../platform/bannerStorage';
import { BRAND_IMAGES, formatEGP, PLATFORM_SECTIONS, productMatchesSection } from '../../platform/constants';
import { DEFAULT_HOMEPAGE_SECTION_ORDER } from '../../platform/operations';
import { usePlatform } from '../../platform/PlatformContext';
import type { HomepageSectionKey, MvProduct } from '../../platform/types';

const SECTION_ICONS: Record<string, LucideIcon> = {
  electronics: Cpu,
  'mobile-accessories': Smartphone,
  'audio-smartwatches': Headphones,
  'home-appliances': Home,
  clothing: Shirt,
  ebooks: BookOpen,
  offers: Tag,
};

function ProductGridCards({
  items,
  isApprovedAffiliate,
  isAdmin,
  navigate,
}: {
  items: MvProduct[];
  isApprovedAffiliate: boolean;
  isAdmin: boolean;
  navigate: (path: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {items.map((prod) => (
        <div key={prod.id} className="ds-card-interactive overflow-hidden flex flex-col">
          <div className="aspect-[4/3] w-full overflow-hidden bg-[#F7F8FF]">
            <MediaImage
              src={prod.imageUrl}
              alt={prod.nameAr}
              fallbackTitle={prod.nameAr}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-5 flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <p className="text-xs text-[#7B849A]">
                {prod.category} · {prod.merchantName}
              </p>
              <h3 className="text-base font-bold text-[#26324B] line-clamp-2">{prod.nameAr}</h3>
            </div>

            <div className="space-y-3 pt-3 border-t border-[#E7EAF3]">
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#55607A]">سعر البيع</span>
                <span className="font-mono-num tabular-nums font-bold text-[#26324B]">
                  {formatEGP(prod.salePrice)}
                </span>
              </div>
              {isApprovedAffiliate || isAdmin ? (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#16A36A] font-semibold">عمولة المسوق</span>
                  <span className="font-mono-num tabular-nums font-bold text-[#16A36A]">
                    {formatEGP(prod.affiliateCommission)}
                  </span>
                </div>
              ) : (
                <p className="text-xs text-[#2563EB] font-semibold">العمولة النهائية تظهر للمسوقين المعتمدين</p>
              )}
              <button
                type="button"
                onClick={() => navigate(`/product/${prod.id}`)}
                className="w-full py-2.5 text-xs ds-btn-secondary cursor-pointer"
              >
                عرض التفاصيل والمكتبة التسويقية
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function HeroSkeleton() {
  return (
    <section
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 lg:pt-16"
      aria-busy="true"
      aria-label="جارٍ تحميل واجهة المنصة"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
          <div className="h-3.5 w-52 rounded-full bg-[#EEF0FD] animate-pulse" />
          <div className="space-y-3">
            <div className="h-9 sm:h-11 w-full rounded-xl bg-[#EEF0FD] animate-pulse" />
            <div className="h-9 sm:h-11 w-4/5 rounded-xl bg-[#EEF0FD] animate-pulse" />
          </div>
          <div className="space-y-2.5 max-w-xl pt-1">
            <div className="h-4 w-full rounded-lg bg-[#F1F3FA] animate-pulse" />
            <div className="h-4 w-11/12 rounded-lg bg-[#F1F3FA] animate-pulse" />
            <div className="h-4 w-2/3 rounded-lg bg-[#F1F3FA] animate-pulse" />
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <div className="h-11 w-36 rounded-xl bg-[#3346D3]/15 animate-pulse" />
            <div className="h-11 w-40 rounded-xl bg-[#EEF0FD] animate-pulse" />
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="relative h-full min-h-[300px] lg:min-h-[420px] rounded-[18px] overflow-hidden border border-[#E7EAF3] shadow-[0_16px_44px_rgba(32,37,74,0.08)] bg-gradient-to-br from-[#EEF0FD] via-[#F7F8FF] to-[#E9FAFC] animate-pulse">
            <div className="absolute bottom-5 start-5 end-5 flex items-end justify-between gap-4">
              <div className="space-y-2 flex-1 max-w-xs">
                <div className="h-3 w-28 rounded-full bg-[#3346D3]/20" />
                <div className="h-4 w-56 rounded-lg bg-[#20254A]/15" />
              </div>
              <div className="flex items-center gap-1.5">
                <div className="h-2 w-5 rounded-full bg-[#27C6DA]/50" />
                <div className="h-2 w-2 rounded-full bg-[#20254A]/15" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function ProductGridSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6" aria-busy="true">
      {[1, 2, 3].map((i) => (
        <div key={i} className="ds-card overflow-hidden flex flex-col">
          <div className="aspect-[4/3] w-full bg-[#EEF0FD] animate-pulse" />
          <div className="p-5 space-y-3">
            <div className="h-3 w-32 rounded-full bg-[#F1F3FA] animate-pulse" />
            <div className="h-5 w-4/5 rounded-lg bg-[#EEF0FD] animate-pulse" />
            <div className="pt-3 border-t border-[#E7EAF3] space-y-2.5">
              <div className="flex justify-between">
                <div className="h-3.5 w-16 rounded bg-[#F1F3FA] animate-pulse" />
                <div className="h-3.5 w-20 rounded bg-[#EEF0FD] animate-pulse" />
              </div>
              <div className="h-9 w-full rounded-xl bg-[#EEF0FD] animate-pulse" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function LandingPage() {
  const {
    publicProducts,
    publicBanners,
    homepageConfig,
    homepageConfigLoaded,
    bannersLoaded,
    loading,
    navigate,
    isApprovedAffiliate,
    isAdmin,
  } = usePlatform();
  const [bannerIdx, setBannerIdx] = useState(0);

  const heroBanners = useMemo(
    () =>
      !homepageConfigLoaded || !bannersLoaded || homepageConfig.visibility.banners === false
        ? []
        : publicBanners
            .filter((b) => b.placement === 'hero' && b.isActive)
            .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)),
    [publicBanners, homepageConfig.visibility.banners, homepageConfigLoaded, bannersLoaded]
  );

  React.useEffect(() => {
    setBannerIdx((prev) => (heroBanners.length > 0 ? prev % heroBanners.length : 0));
  }, [heroBanners.length]);

  const safeBannerIdx = heroBanners.length > 0 ? bannerIdx % heroBanners.length : 0;
  const activeBanner = heroBanners[safeBannerIdx] || null;

  const hiddenSet = useMemo(() => new Set(homepageConfig.hiddenProductIds || []), [homepageConfig.hiddenProductIds]);

  const visibleProducts = useMemo(
    () => publicProducts.filter((p) => !hiddenSet.has(p.id)),
    [publicProducts, hiddenSet]
  );

  const pickByIds = (ids: string[]) => {
    if (!ids || ids.length === 0) return [];
    const byId = new Map(visibleProducts.map((p) => [p.id, p]));
    return ids.map((id) => byId.get(id)).filter((p): p is MvProduct => Boolean(p));
  };

  const featured = useMemo(() => {
    const picked = pickByIds(homepageConfig.featuredProductIds);
    return picked.length > 0 ? picked : visibleProducts.slice(0, 3);
  }, [visibleProducts, homepageConfig.featuredProductIds]);

  const bestsellers = useMemo(
    () => pickByIds(homepageConfig.bestsellerProductIds),
    [visibleProducts, homepageConfig.bestsellerProductIds]
  );

  const newest = useMemo(
    () => pickByIds(homepageConfig.newestProductIds),
    [visibleProducts, homepageConfig.newestProductIds]
  );

  const orderedSections: HomepageSectionKey[] = useMemo(() => {
    const base =
      Array.isArray(homepageConfig.sectionOrder) && homepageConfig.sectionOrder.length > 0
        ? homepageConfig.sectionOrder.filter((k) => DEFAULT_HOMEPAGE_SECTION_ORDER.includes(k))
        : [...DEFAULT_HOMEPAGE_SECTION_ORDER];
    for (const k of DEFAULT_HOMEPAGE_SECTION_ORDER) {
      if (!base.includes(k)) base.push(k);
    }
    return base;
  }, [homepageConfig.sectionOrder]);

  const isVisible = (key: HomepageSectionKey) => homepageConfig.visibility[key] !== false;

  const handleBannerCta = (rawLink: string) => {
    const safe = sanitizeBannerLink(rawLink);
    if (!safe) return;
    if (safe.startsWith('/')) {
      navigate(safe);
    } else {
      window.location.href = safe;
    }
  };

  const renderSection = (key: HomepageSectionKey) => {
    if (!isVisible(key)) return null;

    switch (key) {
      case 'hero': {
        if (!homepageConfigLoaded || !bannersLoaded) {
          return <HeroSkeleton key="hero" />;
        }
        const desktopImg = activeBanner ? activeBanner.desktopImageUrl || activeBanner.mobileImageUrl : BRAND_IMAGES.hero;
        const mobileImg = activeBanner ? activeBanner.mobileImageUrl || activeBanner.desktopImageUrl : BRAND_IMAGES.hero;
        return (
          <section key="hero" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 lg:pt-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
                <p className="text-xs font-bold text-[#7657E8] tracking-wide">
                  MemoStore Affiliate · منصة التجار والمسوقين في مصر
                </p>
                <h1 className="text-3xl sm:text-5xl font-extrabold text-[#20254A] leading-[1.24] text-balance">
                  {activeBanner ? activeBanner.titleAr : 'اربط منتجات المصانع والتجار مباشرة بشبكة مسوقين معتمدين'}
                </h1>
                <p className="text-base text-[#55607A] leading-relaxed max-w-xl">
                  {activeBanner?.descriptionAr
                    ? activeBanner.descriptionAr
                    : 'منصة مصرية متكاملة للتسويق بالعمولة بدون روابط إحالة أو تتبع معقد. يُنسب كل طلب مباشرة لحساب المسوق الذي يسجله، مع فصل كامل بين عمولة المسوق وحصة المنصة ومستحق التاجر داخل دفتر مالي شفاف وقابل للمراجعة.'}
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  {activeBanner?.ctaText && sanitizeBannerLink(activeBanner.ctaLink) ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleBannerCta(activeBanner.ctaLink)}
                        className="px-6 py-3 text-sm ds-btn-primary cursor-pointer whitespace-nowrap"
                      >
                        {activeBanner.ctaText}
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/join-affiliate')}
                        className="px-6 py-3 text-sm ds-btn-secondary cursor-pointer whitespace-nowrap"
                      >
                        انضم كمسوق
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/join-merchant')}
                        className="px-6 py-3 text-sm ds-btn-secondary cursor-pointer whitespace-nowrap"
                      >
                        انضم كتاجر
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => navigate('/join-affiliate')}
                        className="px-6 py-3 text-sm ds-btn-primary cursor-pointer whitespace-nowrap"
                      >
                        انضم كمسوق
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/join-merchant')}
                        className="px-6 py-3 text-sm ds-btn-secondary cursor-pointer whitespace-nowrap"
                      >
                        انضم كتاجر أو مصنع
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="relative h-full min-h-[300px] lg:min-h-[420px] rounded-[18px] overflow-hidden border border-[#E7EAF3] shadow-[0_16px_44px_rgba(32,37,74,0.14)] bg-[#EEF0FD]">
                  <MediaImage
                    key={`desk-${desktopImg}`}
                    src={desktopImg}
                    alt={activeBanner?.titleAr || 'عرض منتجات التجار والمصانع على منصة MemoStore Affiliate'}
                    className="hidden sm:block w-full h-full object-cover"
                  />
                  <MediaImage
                    key={`mob-${mobileImg}`}
                    src={mobileImg}
                    alt={activeBanner?.titleAr || 'عرض منتجات التجار والمصانع على منصة MemoStore Affiliate'}
                    className="sm:hidden w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#20254A]/90 via-[#3346D3]/22 to-transparent" />

                  {heroBanners.length > 1 && (
                    <>
                      <button
                        type="button"
                        aria-label="البانر السابق"
                        onClick={() => setBannerIdx((prev) => (prev - 1 + heroBanners.length) % heroBanners.length)}
                        className="absolute top-1/2 -translate-y-1/2 start-3 w-9 h-9 rounded-full bg-white/85 hover:bg-white text-[#20254A] flex items-center justify-center shadow-md cursor-pointer"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        aria-label="البانر التالي"
                        onClick={() => setBannerIdx((prev) => (prev + 1) % heroBanners.length)}
                        className="absolute top-1/2 -translate-y-1/2 end-3 w-9 h-9 rounded-full bg-white/85 hover:bg-white text-[#20254A] flex items-center justify-center shadow-md cursor-pointer"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                    </>
                  )}

                  <div className="absolute bottom-5 start-5 end-5 flex items-end justify-between gap-4">
                    <div>
                      <p className="text-xs text-[#27C6DA] font-bold">
                        {activeBanner ? 'MemoStore Affiliate' : 'نسب مبيعات مباشرة'}
                      </p>
                      <p className="text-sm text-white font-semibold mt-0.5">
                        {activeBanner?.titleAr || 'تأكيد الطلب والشحن والتسوية عبر لوحة تحكم موحدة'}
                      </p>
                    </div>
                    {heroBanners.length > 1 ? (
                      <div className="flex items-center gap-1.5 shrink-0">
                        {heroBanners.map((b, i) => (
                          <button
                            key={b.id}
                            type="button"
                            aria-label={`بانر ${i + 1}`}
                            onClick={() => setBannerIdx(i)}
                            className={`h-2 rounded-full transition-all cursor-pointer ${
                              i === safeBannerIdx ? 'w-5 bg-[#27C6DA]' : 'w-2 bg-white/60'
                            }`}
                          />
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-white/95 font-mono-num shrink-0">EGP</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>
        );
      }

      case 'pillars':
        return (
          <section key="pillars" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 border-t border-b border-[#E7EAF3] py-7">
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#3346D3]">بدون روابط إحالة</p>
                <p className="text-xs text-[#7B849A]">كل عملية بيع تنسب تلقائياً لحساب المسوق مسجل الطلب.</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#7657E8]">موافقة الإدارة المسبقة</p>
                <p className="text-xs text-[#7B849A]">اعتماد التجار والمسوقين والمنتجات والعمولات قبل العرض.</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#0E8FA3]">دفتر مالي مستقل</p>
                <p className="text-xs text-[#7B849A]">عمولة محفوظة مع كل طلب ومنع تكرار الصرف أو السحب.</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#2563EB]">دفع عند الاستلام وإلكتروني</p>
                <p className="text-xs text-[#7B849A]">دعم شحن التاجر أو المنصة لجميع محافظات مصر.</p>
              </div>
            </div>
          </section>
        );

      case 'commission_example':
        return (
          <section key="commission_example" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="ds-card p-6 sm:p-10 space-y-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
                <div className="lg:col-span-5 space-y-3.5">
                  <p className="text-xs font-bold text-[#7657E8]">نظام العمولات ببساطة</p>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-[#20254A] leading-tight text-balance">
                    الفلوس بتتقسم إزاي في كل بيعة؟
                  </h2>
                  <p className="text-sm text-[#55607A] leading-[1.85]">
                    التاجر بيحط سعر المنتج وبيقترح عمولة المسوّق، والإدارة بتراجع السعر وتعتمد العمولة وحصة المنصة قبل ما المنتج ينزل. وأول ما تسجّل أوردر، السعر والعمولة بيتثبّتوا عليه — يعني لو سعر المنتج اتغيّر بعدين، حقك في الطلبات القديمة محفوظ زي ما هو.
                  </p>
                </div>

                <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3.5 sm:gap-4">
                  <div className="p-4 rounded-2xl bg-[#F7F8FF] border border-[#E7EAF3]">
                    <p className="text-xs text-[#7B849A] font-semibold">سعر البيع</p>
                    <p className="text-2xl font-extrabold text-[#26324B] mt-2 font-mono-num tabular-nums">1,000</p>
                    <p className="text-xs text-[#7B849A] mt-1">ج.م اللي العميل بيدفعه</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-[#E8F7F0] border border-[#16A36A]/25">
                    <p className="text-xs text-[#16A36A] font-bold">عمولة المسوّق</p>
                    <p className="text-2xl font-extrabold text-[#16A36A] mt-2 font-mono-num tabular-nums">100</p>
                    <p className="text-xs text-[#55607A] mt-1">ج.م مكسبك في القطعة</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-[#F2EEFD] border border-[#7657E8]/25">
                    <p className="text-xs text-[#7657E8] font-bold">حصة المنصة</p>
                    <p className="text-2xl font-extrabold text-[#7657E8] mt-2 font-mono-num tabular-nums">50</p>
                    <p className="text-xs text-[#55607A] mt-1">ج.م للتشغيل والمتابعة</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-[#EEF0FD] border border-[#3346D3]/22">
                    <p className="text-xs text-[#3346D3] font-bold">صافي التاجر</p>
                    <p className="text-2xl font-extrabold text-[#3346D3] mt-2 font-mono-num tabular-nums">850</p>
                    <p className="text-xs text-[#55607A] mt-1">ج.م قبل الشحن</p>
                  </div>
                </div>
              </div>

              <div className="pt-6 border-t border-[#E7EAF3] grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-1.5">
                  <h3 className="text-sm font-bold text-[#20254A]">إزاي الطلب بيتحسب باسمك؟</h3>
                  <p className="text-xs sm:text-[13px] text-[#55607A] leading-[1.8]">
                    مش محتاج روابط إحالة تضيع منك. أول ما تجيب عميل، بتسجّل بياناته من حسابك مباشرة، والأوردر والعمولة بيتنسبوا ليك أوتوماتيك.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-sm font-bold text-[#20254A]">إمتى عمولتك بتنزل وتسحبها؟</h3>
                  <p className="text-xs sm:text-[13px] text-[#55607A] leading-[1.8]">
                    بعد ما الطلب يتسلّم للعميل والفلوس تتحصّل، عمولتك بتبقى متاحة للسحب فوراً على محفظة الموبايل (فودافون كاش وغيرها) أو حسابك البنكي.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-sm font-bold text-[#20254A]">لو الطلب اتلغى أو رجع؟</h3>
                  <p className="text-xs sm:text-[13px] text-[#55607A] leading-[1.8]">
                    مفيش عمولة بتتحسب على الطلبات الملغية أو المرتجعة، وكل حركة مالية بتتسجّل بوضوح في دفتر الحساب عشان حق التاجر والمسوّق يبقى محفوظ.
                  </p>
                </div>
              </div>
            </div>
          </section>
        );

      case 'how_it_works':
        return (
          <section key="how_it_works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#7657E8]">آلية العمل</p>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#26324B]">أربع خطوات من المنتج حتى سحب العمولة</h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('/how-it-works')}
                className="inline-flex items-center gap-1.5 text-sm font-bold text-[#3346D3] hover:text-[#7657E8] transition-colors cursor-pointer"
              >
                <span>التفاصيل الكاملة</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {[
                { num: '01', icon: Layers, color: 'text-[#3346D3] bg-[#EEF0FD]', title: 'إضافة واعتماد المنتجات', desc: 'يضيف التاجر المنتج بصوره وفيديوهاته وعمولته المقترحة، وتراجعه الإدارة وتعتمده.' },
                { num: '02', icon: CheckCircle2, color: 'text-[#7657E8] bg-[#F2EEFD]', title: 'تسويق وتسجيل الطلب', desc: 'يختار المسوق المعتمد المنتج ويحمل المواد التسويقية، وعند البيع يسجل بيانات العميل مباشرة.' },
                { num: '03', icon: Truck, color: 'text-[#0E8FA3] bg-[#E9FAFC]', title: 'الشحن والتسليم', desc: 'يتجه الطلب للتاجر أو المنصة للتجهيز والشحن وإدخال رقم التتبع حتى تأكيد التسليم.' },
                { num: '04', icon: Wallet, color: 'text-[#16A36A] bg-[#E8F7F0]', title: 'التسوية والسحب', desc: 'بعد التسليم والتحصيل تصبح العمولة متاحة للسحب عبر المحافظ البنكية أو الهاتفية.' },
              ].map((step) => {
                const Icon = step.icon;
                return (
                  <div key={step.num} className="ds-card p-6 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono-num text-sm font-bold text-[#7B849A]">{step.num}.</span>
                      <span className={`w-9 h-9 rounded-xl flex items-center justify-center ${step.color}`}>
                        <Icon className="w-4.5 h-4.5" />
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-[#26324B]">{step.title}</h3>
                    <p className="text-sm text-[#55607A] leading-relaxed">{step.desc}</p>
                  </div>
                );
              })}
            </div>
          </section>
        );

      case 'sections':
        return (
          <section key="sections" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#7657E8]">أقسام المنتجات</p>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#26324B]">تصفح حسب القسم</h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('/products')}
                className="inline-flex items-center gap-1.5 text-sm font-bold text-[#3346D3] hover:text-[#7657E8] transition-colors cursor-pointer"
              >
                <span>عرض جميع الأقسام</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {PLATFORM_SECTIONS.map((sec) => {
                const Icon = SECTION_ICONS[sec.slug] || Layers;
                const count = publicProducts.filter((p) => productMatchesSection(p.category, sec.slug)).length;
                return (
                  <button
                    key={sec.slug}
                    type="button"
                    onClick={() => navigate(`/products?category=${sec.slug}`)}
                    className="ds-card-interactive p-5 text-start flex flex-col justify-between gap-4 cursor-pointer group"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${sec.accentBg} ${sec.accentText}`}>
                        <Icon className="w-5 h-5" />
                      </span>
                      <span className="text-xs font-mono-num tabular-nums font-semibold text-[#7B849A]">
                        {loading ? '...' : `${count} منتج`}
                      </span>
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-base font-bold text-[#26324B] group-hover:text-[#3346D3] transition-colors">
                        {sec.labelAr}
                      </h3>
                      <p className="text-xs text-[#55607A] leading-relaxed line-clamp-2">
                        {sec.descriptionAr}
                      </p>
                    </div>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => navigate('/products')}
                className="ds-card-interactive p-5 text-start flex flex-col justify-between gap-4 cursor-pointer group border-[#3346D3]/25 bg-[#F7F8FF]"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 bg-[#3346D3] text-white">
                    <LayoutGrid className="w-5 h-5" />
                  </span>
                  <span className="text-xs font-mono-num tabular-nums font-semibold text-[#3346D3]">
                    {loading ? '...' : `${publicProducts.length} منتج`}
                  </span>
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-[#20254A] group-hover:text-[#3346D3] transition-colors">
                    جميع المنتجات
                  </h3>
                  <p className="text-xs text-[#55607A] leading-relaxed">
                    استعرض الكتالوج الكامل لجميع الأقسام مع البحث والتصفية.
                  </p>
                </div>
              </button>
            </div>
          </section>
        );

      case 'featured_products':
        return (
          <section key="featured_products" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#7657E8]">كتالوج المنصة</p>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#26324B]">أحدث المنتجات المعتمدة للتسويق</h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('/products')}
                className="inline-flex items-center gap-1.5 text-sm font-bold text-[#3346D3] hover:text-[#7657E8] transition-colors cursor-pointer"
              >
                <span>عرض جميع المنتجات</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            </div>

            {loading || !homepageConfigLoaded ? (
              <ProductGridSkeleton />
            ) : featured.length === 0 ? (
              <div className="ds-card p-12 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-[#EEF0FD] text-[#3346D3] flex items-center justify-center mx-auto">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <p className="text-base font-bold text-[#26324B]">المنتجات قيد المراجعة والاعتماد حالياً</p>
                <p className="text-sm text-[#7B849A] max-w-md mx-auto">
                  انضم الآن كتاجر لإضافة أولى منتجاتك، أو كمسوق معتمد لتصل إلى المنتجات المعتمدة فور نشرها.
                </p>
              </div>
            ) : (
              <ProductGridCards
                items={featured}
                isApprovedAffiliate={isApprovedAffiliate}
                isAdmin={isAdmin}
                navigate={navigate}
              />
            )}
          </section>
        );

      case 'bestsellers':
        if (bestsellers.length === 0) return null;
        return (
          <section key="bestsellers" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#16A36A]">الأعلى طلباً</p>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#26324B]">المنتجات الأكثر مبيعًا</h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('/products')}
                className="inline-flex items-center gap-1.5 text-sm font-bold text-[#3346D3] hover:text-[#7657E8] transition-colors cursor-pointer"
              >
                <span>عرض الكل</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            </div>
            <ProductGridCards
              items={bestsellers}
              isApprovedAffiliate={isApprovedAffiliate}
              isAdmin={isAdmin}
              navigate={navigate}
            />
          </section>
        );

      case 'newest':
        if (newest.length === 0) return null;
        return (
          <section key="newest" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#0E8FA3]">وصل حديثاً</p>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#26324B]">المنتجات الجديدة</h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('/products')}
                className="inline-flex items-center gap-1.5 text-sm font-bold text-[#3346D3] hover:text-[#7657E8] transition-colors cursor-pointer"
              >
                <span>عرض الكل</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            </div>
            <ProductGridCards
              items={newest}
              isApprovedAffiliate={isApprovedAffiliate}
              isAdmin={isAdmin}
              navigate={navigate}
            />
          </section>
        );

      case 'testimonials':
        return <TestimonialsSection key="testimonials" />;

      case 'role_split':
        return (
          <section key="role_split" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="ds-card overflow-hidden flex flex-col">
              <div className="aspect-[16/9] w-full overflow-hidden bg-[#F7F8FF]">
                <MediaImage
                  src={BRAND_IMAGES.merchantStudio}
                  alt="للتجار والمصانع"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[#3346D3]">لأصحاب المصانع والشركات والتجار</p>
                  <h3 className="text-2xl font-extrabold text-[#26324B]">وسّع مبيعاتك بدون ميزانية إعلانات</h3>
                  <p className="text-sm text-[#55607A] leading-relaxed">
                    أضف منتجاتك وموادك التسويقية، واقترح العمولة المناسبة، واستقبل طلبات جاهزة من مسوقين معتمدين مع متابعة الشحن والمستحقات والتسويات المالية من لوحة واحدة.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/join-merchant')}
                  className="self-start px-5 py-2.5 text-sm ds-btn-primary cursor-pointer"
                >
                  تقديم طلب انضمام كتاجر
                </button>
              </div>
            </div>

            <div className="ds-card overflow-hidden flex flex-col">
              <div className="aspect-[16/9] w-full overflow-hidden bg-[#F7F8FF]">
                <MediaImage
                  src={BRAND_IMAGES.affiliateWorkspace}
                  alt="للمسوقين بالعمولة"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[#7657E8]">للمسوقين بالعمولة</p>
                  <h3 className="text-2xl font-extrabold text-[#26324B]">سوّق بحرية واسحب أرباحك عند توفر الرصيد</h3>
                  <p className="text-sm text-[#55607A] leading-relaxed">
                    تصفح المنتجات المعتمدة، حمّل الصور والفيديوهات والنصوص الإعلانية، وسجّل طلبات عملائك مباشرة باسم حسابك دون القلق من فقدان روابط التتبع أو ضياع العمولات.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/join-affiliate')}
                  className="self-start px-5 py-2.5 text-sm ds-btn-violet cursor-pointer"
                >
                  تقديم طلب انضمام كمسوق
                </button>
              </div>
            </div>
          </section>
        );
    }
  };

  if (!homepageConfigLoaded) {
    return (
      <div className="space-y-16 sm:space-y-20 pb-12">
        <HeroSkeleton />
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="h-7 w-56 rounded-xl bg-[#EEF0FD] animate-pulse" />
          <ProductGridSkeleton />
        </section>
      </div>
    );
  }

  return <div className="space-y-16 sm:space-y-20 pb-12">{orderedSections.map(renderSection)}</div>;
}
