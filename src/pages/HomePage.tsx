import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Banknote,
  ChevronDown,
  MessageCircle,
  PackageCheck,
  RefreshCw,
  Sparkles,
  Star,
  Truck,
} from 'lucide-react';
import { CategoryIcon, ResilientImage } from '../components/BrandVisuals';
import { EbookCard } from '../components/EbookCard';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';
import { useSeoMeta } from '../hooks/useSeoMeta';
import { trackConversionEvent } from '../lib/analytics';
import { applyDropshippingStorePreset, CATEGORY_IMAGES, HERO_IMAGE_PATH } from '../lib/seedData';
import {
  buildWhatsAppUrl,
  DEFAULT_HOMEPAGE_SECTION_ORDER,
  sanitizeHref,
  sanitizeImageSrc,
} from '../lib/validation';
import type { HomepageSectionKey } from '../types';

interface DepartmentTile {
  key: string;
  nameAr: string;
  descriptionAr: string;
  imageUrl: string;
  iconSlug: string;
  targetUrl: string;
}

export function HomePage() {
  const {
    categories,
    products,
    ebooks,
    banners,
    faqs,
    reviews,
    settings,
    homepageConfig,
    shippingConfig,
    catalogLoading,
    isAdmin,
    navigate,
    showToast,
  } = useStore();

  const [openFaqId, setOpenFaqId] = useState<string | null>(null);
  const [initializing, setInitializing] = useState(false);

  useSeoMeta({
    title: `${settings.storeName || 'MemoStore'} – الإلكترونيات والملابس والأجهزة المنزلية والكتب الإلكترونية`,
    description:
      'تسوّق أحدث الإلكترونيات، إكسسوارات الموبايل، السماعات والساعات الذكية، الأجهزة المنزلية، الملابس، والكتب الإلكترونية في مصر مع الدفع عند الاستلام والشحن لجميع المحافظات.',
    canonicalPath: '/',
  });

  const activeCategories = categories.filter((c) => c.isActive);
  const activeBanners = banners.filter((b) => b.isActive);
  const activeFaqs = faqs.filter((f) => f.isActive);
  const approvedReviews = reviews.filter((r) => r.isApproved);

  const storeDepartmentTiles = useMemo<DepartmentTile[]>(() => {
    const bySlug = new Map(activeCategories.map((c) => [c.slug, c]));
    const electronics = bySlug.get('electronics');
    const mobileAcc = bySlug.get('mobile-accessories');
    const audioWatch = bySlug.get('audio-smartwatches');
    const homeApp = bySlug.get('home-appliances');
    const clothing = bySlug.get('clothing');

    const coreEight: DepartmentTile[] = [
      {
        key: 'electronics',
        nameAr: electronics?.nameAr || 'الإلكترونيات',
        descriptionAr:
          electronics?.descriptionAr ||
          'هواتف وأجهزة ذكية، شواحن وكابلات، وإكسسوارات تقنية للمكتب والمنزل.',
        imageUrl: electronics?.imageUrl || CATEGORY_IMAGES['electronics'],
        iconSlug: 'electronics',
        targetUrl: '/category/electronics',
      },
      {
        key: 'mobile-accessories',
        nameAr: mobileAcc?.nameAr || 'إكسسوارات الموبايل',
        descriptionAr:
          mobileAcc?.descriptionAr ||
          'شواحن سريعة، كابلات متينة، حوامل MagSafe، وباور بانك لجميع الهواتف.',
        imageUrl: mobileAcc?.imageUrl || CATEGORY_IMAGES['mobile-accessories'],
        iconSlug: 'mobile-accessories',
        targetUrl: '/category/mobile-accessories',
      },
      {
        key: 'audio-smartwatches',
        nameAr: audioWatch?.nameAr || 'السماعات والساعات الذكية',
        descriptionAr:
          audioWatch?.descriptionAr ||
          'ساعات ذكية بشاشات AMOLED وسماعات لاسلكية عازلة للضوضاء ANC.',
        imageUrl: audioWatch?.imageUrl || CATEGORY_IMAGES['audio-smartwatches'],
        iconSlug: 'audio-smartwatches',
        targetUrl: '/category/audio-smartwatches',
      },
      {
        key: 'home-appliances',
        nameAr: homeApp?.nameAr || 'الأجهزة المنزلية',
        descriptionAr:
          homeApp?.descriptionAr ||
          'أدوات المطبخ، أجهزة منزلية صغيرة، ومستلزمات عملية وحديثة للمنزل.',
        imageUrl: homeApp?.imageUrl || CATEGORY_IMAGES['home-appliances'],
        iconSlug: 'home-appliances',
        targetUrl: '/category/home-appliances',
      },
      {
        key: 'clothing',
        nameAr: clothing?.nameAr || 'الملابس',
        descriptionAr:
          clothing?.descriptionAr ||
          'ملابس رجالي وحريمي وأطفال وأحذية وحقائب وإكسسوارات عصرية.',
        imageUrl: clothing?.imageUrl || CATEGORY_IMAGES['clothing'],
        iconSlug: 'clothing',
        targetUrl: '/category/clothing',
      },
      {
        key: 'ebooks',
        nameAr: 'الكتب الإلكترونية',
        descriptionAr:
          'كتب PDF متخصصة في التسويق، الذكاء الاصطناعي، التجارة الإلكترونية، والعمل الحر.',
        imageUrl: CATEGORY_IMAGES['ebooks'],
        iconSlug: 'ebooks',
        targetUrl: '/ebooks',
      },
      {
        key: 'offers',
        nameAr: 'العروض والخصومات',
        descriptionAr: 'تخفيضات حصرية وعروض يومية على مختارات MemoStore المميزة.',
        imageUrl: CATEGORY_IMAGES['offers'],
        iconSlug: 'offers',
        targetUrl: '/products?offers=true',
      },
      {
        key: 'all-products',
        nameAr: 'جميع المنتجات',
        descriptionAr: 'تصفح الكتالوج الكامل لجميع الأقسام المادية والفلترة السريعة.',
        imageUrl: HERO_IMAGE_PATH,
        iconSlug: 'electronics',
        targetUrl: '/products',
      },
    ];

    const knownKeys = new Set([
      'electronics',
      'mobile-accessories',
      'audio-smartwatches',
      'home-appliances',
      'clothing',
    ]);
    const extraCustom = activeCategories
      .filter((c) => !knownKeys.has(c.slug))
      .map<DepartmentTile>((c) => ({
        key: c.id,
        nameAr: c.nameAr,
        descriptionAr: c.descriptionAr,
        imageUrl: c.imageUrl,
        iconSlug: c.slug,
        targetUrl: `/category/${c.slug}`,
      }));

    return [...coreEight, ...extraCustom];
  }, [activeCategories]);

  const bestSellerProducts = useMemo(() => {
    const flagged = products.filter((p) => p.isBestSeller);
    const source = flagged.length > 0 ? flagged : products;
    return [...source].sort((a, b) => b.salesCount - a.salesCount).slice(0, 6);
  }, [products]);

  const newestProducts = useMemo(() => {
    return [...products]
      .sort((a, b) => {
        const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
        const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
        return tb - ta;
      })
      .slice(0, 6);
  }, [products]);

  const discountedProducts = useMemo(() => {
    return products
      .filter((p) => p.originalPrice > p.discountedPrice)
      .sort((a, b) => {
        const da = (a.originalPrice - a.discountedPrice) / a.originalPrice;
        const db = (b.originalPrice - b.discountedPrice) / b.originalPrice;
        return db - da;
      })
      .slice(0, 6);
  }, [products]);

  const featuredEbooks = useMemo(() => {
    return ebooks.slice(0, 6);
  }, [ebooks]);

  const effectiveSectionOrder = useMemo<HomepageSectionKey[]>(() => {
    const configured = homepageConfig.sectionOrder;
    if (!configured || configured.length === 0) {
      return [...DEFAULT_HOMEPAGE_SECTION_ORDER];
    }
    const validSet = new Set<HomepageSectionKey>(DEFAULT_HOMEPAGE_SECTION_ORDER);
    const seen = new Set<HomepageSectionKey>();
    const merged: HomepageSectionKey[] = [];
    for (const key of configured) {
      if (validSet.has(key) && !seen.has(key)) {
        seen.add(key);
        merged.push(key);
      }
    }
    for (const key of DEFAULT_HOMEPAGE_SECTION_ORDER) {
      if (!seen.has(key)) {
        merged.push(key);
      }
    }
    return merged;
  }, [homepageConfig.sectionOrder]);

  const handleInitStore = async () => {
    setInitializing(true);
    try {
      await applyDropshippingStorePreset(settings);
      showToast('تم تثبيت الأقسام الرئيسية وإعدادات المتجر بنجاح', 'success');
    } catch {
      showToast('تعذر تهيئة البيانات. تأكد من صلاحيات المشرف.', 'error');
    } finally {
      setInitializing(false);
    }
  };

  const whatsappHref = buildWhatsAppUrl(
    settings.whatsappNumber,
    'مرحباً MemoStore، أود الاستفسار عن المنتجات والكتب الإلكترونية المتاحة وتفاصيل الشحن.'
  );

  const renderSection = (key: HomepageSectionKey) => {
    switch (key) {
      case 'categories': {
        if (!homepageConfig.showCategoriesSection) return null;
        return (
          <section key="categories" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-white">
                  {homepageConfig.categoriesTitleAr || 'أقسام المتجر الرئيسية'}
                </h2>
                {homepageConfig.categoriesSubtitleAr && (
                  <p className="text-sm text-neutral-400 mt-1.5">{homepageConfig.categoriesSubtitleAr}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => navigate('/products')}
                className="text-sm font-semibold text-[#D4AF37] hover:underline whitespace-nowrap cursor-pointer self-start sm:self-auto"
              >
                عرض كل المنتجات
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {storeDepartmentTiles.map((dept) => (
                <button
                  key={dept.key}
                  type="button"
                  onClick={() => navigate(dept.targetUrl)}
                  className="group text-right bg-[#141414] border border-white/10 rounded-2xl overflow-hidden flex flex-col hover:border-[#D4AF37]/50 transition-all hover:-translate-y-0.5 cursor-pointer"
                >
                  <div className="relative aspect-[4/3] w-full bg-[#0B0B0B] overflow-hidden">
                    <ResilientImage
                      src={dept.imageUrl}
                      alt={dept.nameAr}
                      logoKey={dept.iconSlug}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                    <div className="absolute bottom-3 right-3 w-10 h-10 rounded-xl bg-[#0B0B0B]/85 border border-[#D4AF37]/40 text-[#D4AF37] flex items-center justify-center">
                      <CategoryIcon slug={dept.iconSlug} className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-white group-hover:text-[#D4AF37] transition-colors">
                        {dept.nameAr}
                      </h3>
                      <p className="text-xs text-neutral-400 line-clamp-2 mt-1 leading-relaxed">
                        {dept.descriptionAr}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D4AF37] pt-1">
                      <span>استكشاف القسم</span>
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        );
      }

      case 'bestsellers': {
        const visible =
          homepageConfig.showProductsSection && homepageConfig.showBestSellersSection !== false;
        if (!visible) return null;
        return (
          <section key="bestsellers" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-white">المنتجات الأكثر مبيعًا</h2>
                <p className="text-sm text-neutral-400 mt-1.5">
                  الأكثر طلباً من عملاء MemoStore مع الدفع عند الاستلام
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/products')}
                className="text-sm font-semibold text-[#D4AF37] hover:underline whitespace-nowrap cursor-pointer self-start sm:self-auto"
              >
                تصفح الكل
              </button>
            </div>

            {catalogLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-96 rounded-2xl bg-[#141414] border border-white/10 animate-pulse" />
                ))}
              </div>
            ) : bestSellerProducts.length === 0 ? (
              <div className="bg-[#141414] border border-white/10 rounded-2xl p-8 text-center">
                <p className="text-neutral-400 text-sm">لا توجد منتجات مضافة بعد. يمكنك إضافة المنتجات من لوحة الإدارة.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {bestSellerProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}
          </section>
        );
      }

      case 'newest': {
        const visible =
          homepageConfig.showProductsSection && homepageConfig.showNewestSection !== false;
        if (!visible || newestProducts.length === 0) return null;
        return (
          <section key="newest" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-white">أحدث المنتجات</h2>
                <p className="text-sm text-neutral-400 mt-1.5">
                  أحدث ما وصل إلى أقسام الإلكترونيات والملابس والأجهزة المنزلية
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/products')}
                className="text-sm font-semibold text-[#D4AF37] hover:underline whitespace-nowrap cursor-pointer self-start sm:self-auto"
              >
                عرض جميع المنتجات
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {newestProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </section>
        );
      }

      case 'offers': {
        const visible = homepageConfig.showOffersSection !== false;
        if (!visible || discountedProducts.length === 0) return null;
        return (
          <section key="offers" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-white">العروض والخصومات</h2>
                <p className="text-sm text-neutral-400 mt-1.5">
                  منتجات مختارة بأسعار مخفضة لفترة محدودة
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/products?offers=true')}
                className="text-sm font-semibold text-[#D4AF37] hover:underline whitespace-nowrap cursor-pointer self-start sm:self-auto"
              >
                عرض كل العروض
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {discountedProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </section>
        );
      }

      case 'ebooks': {
        const visible = homepageConfig.showEbooksSection !== false;
        if (!visible) return null;
        return (
          <section key="ebooks" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-white">الكتب الإلكترونية المميزة</h2>
                <p className="text-sm text-neutral-400 mt-1.5">
                  كتب PDF احترافية في التسويق، الذكاء الاصطناعي، التجارة الإلكترونية والعمل الحر
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/ebooks')}
                className="text-sm font-semibold text-[#D4AF37] hover:underline whitespace-nowrap cursor-pointer self-start sm:self-auto"
              >
                استعراض مكتبة الكتب
              </button>
            </div>

            {featuredEbooks.length === 0 ? (
              <div className="bg-[#141414] border border-white/10 rounded-2xl p-8 flex flex-col sm:flex-row items-center justify-between gap-4">
                <p className="text-sm text-neutral-400">
                  يتم تجهيز الكتب الإلكترونية الجديدة حالياً في مكتبة MemoStore الرقمية.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/ebooks')}
                  className="px-5 py-2.5 bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold rounded-xl whitespace-nowrap cursor-pointer"
                >
                  زيارة قسم الكتب الإلكترونية
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {featuredEbooks.map((book) => (
                  <EbookCard key={book.id} ebook={book} />
                ))}
              </div>
            )}
          </section>
        );
      }

      case 'whyUs': {
        if (!homepageConfig.showWhyUsSection) return null;
        return (
          <section key="whyUs" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-bold text-white">مميزات التسوق من MemoStore</h2>
              <p className="text-sm text-neutral-400 mt-1.5">
                معايير اختيار وفحص وتوصيل مصممة لتجربة شراء مريحة وموثوقة في مصر
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                {
                  icon: PackageCheck,
                  title: 'منتجات مفحوصة بعناية',
                  desc: 'فحص دقيق للجودة والتغليف المحكم قبل خروج كل شحنة من مستودعاتنا.',
                },
                {
                  icon: Banknote,
                  title: 'الدفع عند الاستلام',
                  desc: 'ادفع نقداً لمندوب الشحن فور استلام المنتجات المادية والتأكد من سلامتها.',
                },
                {
                  icon: Truck,
                  title: 'شحن لجميع المحافظات',
                  desc: 'تغطية شاملة لـ 27 محافظة مع تزويدك برقم التتبع وشركة الشحن.',
                },
                {
                  icon: RefreshCw,
                  title: 'ضمان استبدال 14 يوماً',
                  desc: 'حق الفحص والاستبدال خلال 14 يوماً مع خدمة عملاء متجاوبة عبر واتساب.',
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="bg-[#141414] border border-white/10 rounded-2xl p-6 space-y-3"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="text-base font-bold text-white">{item.title}</h3>
                    <p className="text-sm text-neutral-400 leading-relaxed">{item.desc}</p>
                  </div>
                );
              })}
            </div>
          </section>
        );
      }

      case 'reviews': {
        if (!homepageConfig.showReviewsSection || approvedReviews.length === 0) return null;
        return (
          <section key="reviews" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-white">آراء عملائنا</h2>
              <p className="text-sm text-neutral-400 mt-1.5">تجارب حقيقية لعملاء استلموا طلباتهم عبر المتجر</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {approvedReviews.slice(0, 6).map((rev) => {
                const prod = products.find((p) => p.id === rev.productId);
                return (
                  <div key={rev.id} className="bg-[#141414] border border-white/10 rounded-2xl p-6 space-y-4">
                    <div className="flex items-center gap-1 text-[#D4AF37]">
                      {Array.from({ length: 5 }).map((_, idx) => (
                        <Star
                          key={idx}
                          className={`w-4 h-4 ${idx < rev.rating ? 'fill-current' : 'text-neutral-700'}`}
                        />
                      ))}
                    </div>
                    <p className="text-sm text-neutral-200 leading-relaxed">«{rev.commentAr}»</p>
                    <div className="pt-3 border-t border-white/10 text-xs text-neutral-400">
                      <span className="font-semibold text-white">{rev.authorName}</span>
                      {prod && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span>{prod.nameAr}</span>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      }

      case 'faqs': {
        if (!homepageConfig.showFaqsSection || activeFaqs.length === 0) return null;
        return (
          <section key="faqs" className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="text-center space-y-2">
              <h2 className="text-2xl sm:text-3xl font-bold text-white">الأسئلة الشائعة</h2>
              <p className="text-sm text-neutral-400">
                إجابات واضحة حول الشحن والدفع عند الاستلام وتحميل الكتب الإلكترونية
              </p>
            </div>

            <div className="space-y-3">
              {activeFaqs.map((faq) => {
                const isOpen = openFaqId === faq.id;
                return (
                  <div key={faq.id} className="bg-[#141414] border border-white/10 rounded-2xl overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                      className="w-full px-6 py-4 flex items-center justify-between gap-4 text-right text-sm sm:text-base font-semibold text-white hover:text-[#D4AF37] transition-colors cursor-pointer"
                    >
                      <span>{faq.questionAr}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#D4AF37] shrink-0 transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-6 pb-5 text-sm text-neutral-300 leading-relaxed border-t border-white/5 pt-3">
                        {faq.answerAr}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      }

      default:
        return null;
    }
  };

  return (
    <div className="space-y-20 pb-8">
      {/* Empty Store Bootstrap Notice for Admin (non-destructive categories setup only) */}
      {!catalogLoading && categories.length === 0 && products.length === 0 && isAdmin && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
          <div className="bg-[#141414] border border-[#D4AF37]/40 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-[#D4AF37] mb-1">تهيئة أقسام المتجر في قاعدة البيانات</h2>
              <p className="text-sm text-neutral-300">
                يمكنك إنشاء الأقسام الخمسة الرئيسية (الإلكترونيات، إكسسوارات الموبايل، السماعات والساعات الذكية، الأجهزة المنزلية، الملابس) وإعدادات المتجر بضغطة واحدة.
              </p>
            </div>
            <button
              type="button"
              disabled={initializing}
              onClick={handleInitStore}
              className="px-5 py-3 bg-[#D4AF37] text-[#0B0B0B] text-sm font-bold rounded-xl hover:bg-[#E5C158] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {initializing ? 'جاري التهيئة...' : 'تثبيت الأقسام والإعدادات'}
            </button>
          </div>
        </section>
      )}

      {/* 4. Hero Banner */}
      {homepageConfig.showHeroSection && (
        <section className="relative pt-10 sm:pt-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center space-y-6 py-4">
                <p className="text-xs font-semibold text-[#D4AF37] tracking-wide">
                  {homepageConfig.heroEyebrowAr}
                </p>
                <h1 className="text-3xl sm:text-5xl font-bold text-white leading-[1.25]">
                  {homepageConfig.heroTitleAr}
                </h1>
                <p className="text-base sm:text-lg text-neutral-300 leading-relaxed max-w-xl">
                  {homepageConfig.heroSubtitleAr}
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <button
                    type="button"
                    onClick={() => navigate(sanitizeHref(homepageConfig.heroPrimaryCtaUrl) || '/products')}
                    className="inline-flex items-center gap-2 px-7 py-3.5 bg-[#D4AF37] text-[#0B0B0B] text-sm font-bold rounded-xl hover:bg-[#E5C158] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>{homepageConfig.heroPrimaryCtaAr}</span>
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(sanitizeHref(homepageConfig.heroSecondaryCtaUrl) || '/ebooks')}
                    className="px-6 py-3.5 border border-white/15 text-white text-sm font-semibold rounded-xl hover:border-[#D4AF37]/50 hover:text-[#D4AF37] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {homepageConfig.heroSecondaryCtaAr}
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-4 pt-6 border-t border-white/10 text-xs sm:text-sm">
                  <div>
                    <span className="block font-bold text-white">الدفع عند الاستلام</span>
                    <span className="text-neutral-400">سداد نقدي آمن للمندوب</span>
                  </div>
                  <div>
                    <span className="block font-bold text-white">شحن للمحافظات</span>
                    <span className="text-neutral-400">
                      {shippingConfig.freeShippingEnabled && shippingConfig.freeShippingThreshold > 0
                        ? `شحن مجاني فوق ${shippingConfig.freeShippingThreshold.toLocaleString('ar-EG')} ج.م`
                        : 'تسعير واضح حسب المحافظة'}
                    </span>
                  </div>
                  <div>
                    <span className="block font-bold text-white">كتب PDF فورية</span>
                    <span className="text-neutral-400">مكتبة رقمية بعد الدفع</span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="relative h-full min-h-[280px] sm:min-h-[380px] rounded-2xl overflow-hidden border border-white/10 bg-[#141414]">
                  <ResilientImage
                    src={sanitizeImageSrc(homepageConfig.heroImageUrl) || HERO_IMAGE_PATH}
                    alt={homepageConfig.heroTitleAr || 'MemoStore'}
                    logoKey="electronics"
                    className="w-full h-full lg:h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent pointer-events-none" />
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Active Admin Promotional Banners */}
      {homepageConfig.showPromoBanners && activeBanners.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          {activeBanners.map((banner) => {
            const safeBannerImg = sanitizeImageSrc(banner.imageUrl);
            return (
              <div
                key={banner.id}
                className="bg-[#141414] border border-[#D4AF37]/30 rounded-2xl overflow-hidden flex flex-col md:flex-row items-stretch justify-between"
              >
                {safeBannerImg && (
                  <div className="md:w-64 lg:w-72 h-44 md:h-auto bg-[#0B0B0B] shrink-0 overflow-hidden">
                    <ResilientImage
                      src={safeBannerImg}
                      alt={banner.titleAr}
                      logoKey="custom"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className="flex-1 p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                  <div className="space-y-2">
                    <h2 className="text-xl sm:text-2xl font-bold text-[#D4AF37]">{banner.titleAr}</h2>
                    {banner.subtitleAr && (
                      <p className="text-sm text-neutral-300 max-w-2xl">{banner.subtitleAr}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(sanitizeHref(banner.targetUrl) || '/products')}
                    className="px-6 py-3 bg-[#D4AF37] text-[#0B0B0B] text-sm font-bold rounded-xl hover:bg-[#E5C158] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {banner.ctaTextAr}
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Ordered Storefront Sections (5..12) */}
      {effectiveSectionOrder.map((secKey) => renderSection(secKey))}

      {/* 13. Contact CTA Section */}
      {homepageConfig.showContactCtaSection && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-[#141414] border border-[#D4AF37]/25 rounded-2xl p-8 sm:p-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#D4AF37]">
                <Sparkles className="w-4 h-4" />
                <span>دعم مباشر قبل وبعد الشراء</span>
              </div>
              <h2 className="text-2xl font-bold text-white">{homepageConfig.contactCtaTitleAr}</h2>
              {homepageConfig.contactCtaSubtitleAr && (
                <p className="text-sm text-neutral-300 max-w-2xl">
                  {homepageConfig.contactCtaSubtitleAr}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => navigate('/contact')}
                className="px-6 py-3 border border-white/15 text-white text-sm font-semibold rounded-xl hover:border-[#D4AF37]/50 hover:text-[#D4AF37] transition-colors whitespace-nowrap cursor-pointer"
              >
                نموذج التواصل
              </button>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackConversionEvent('whatsapp_click', { source: 'home_cta' })}
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#D4AF37] text-[#0B0B0B] text-sm font-bold rounded-xl hover:bg-[#E5C158] transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4" />
                <span>تواصل عبر واتساب</span>
              </a>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
