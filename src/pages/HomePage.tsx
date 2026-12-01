import React, { useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  Headphones,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Star,
  Wallet,
  Zap,
} from 'lucide-react';
import { CategoryIcon, ResilientImage } from '../components/BrandVisuals';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';
import { useSeoMeta } from '../hooks/useSeoMeta';
import { trackConversionEvent } from '../lib/analytics';
import { HERO_IMAGE_PATH, initializeStoreInFirestore } from '../lib/seedData';
import { buildWhatsAppUrl, sanitizeHref, sanitizeImageSrc } from '../lib/validation';

export function HomePage() {
  const {
    categories,
    products,
    banners,
    faqs,
    reviews,
    settings,
    homepageConfig,
    catalogLoading,
    isAdmin,
    navigate,
    showToast,
  } = useStore();

  const [activeTab, setActiveTab] = useState<'featured' | 'bestsellers' | 'offers'>('featured');
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);
  const [initializing, setInitializing] = useState(false);

  useSeoMeta({
    title: `${settings.storeName || 'MemoStore'} – كل خدماتك واشتراكاتك الرقمية في مكان واحد`,
    description:
      'متجر MemoStore للاشتراكات الرقمية في مصر بالجنيه المصري. اشترك في أدوات الذكاء الاصطناعي، التصميم، الإنتاجية والترفيه عبر فودافون كاش وإنستاباي.',
    canonicalPath: '/',
  });

  const activeCategories = categories.filter((c) => c.isActive);
  const activeBanners = banners.filter((b) => b.isActive);
  const activeFaqs = faqs.filter((f) => f.isActive);
  const approvedReviews = reviews.filter((r) => r.isApproved);

  const displayedProducts = products.filter((p) => {
    if (activeTab === 'featured') return p.isFeatured;
    if (activeTab === 'bestsellers') return p.isBestSeller;
    return p.originalPrice > p.discountedPrice;
  });

  const fallbackProducts = displayedProducts.length > 0 ? displayedProducts.slice(0, 6) : products.slice(0, 6);

  const handleInitStore = async () => {
    setInitializing(true);
    try {
      await initializeStoreInFirestore();
      showToast('تم تهيئة الأقسام والمنتجات والإعدادات الافتراضية في قاعدة البيانات بنجاح', 'success');
    } catch {
      showToast('تعذر تهيئة البيانات. تأكد من صلاحيات المشرف.', 'error');
    } finally {
      setInitializing(false);
    }
  };

  const whatsappHref = buildWhatsAppUrl(
    settings.whatsappNumber,
    'مرحباً MemoStore، أود الاستفسار عن الاشتراكات المتاحة.'
  );

  return (
    <div className="space-y-20 pb-8">
      {/* Empty Store Bootstrap Banner for Admin */}
      {!catalogLoading && categories.length === 0 && products.length === 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
          <div className="bg-[#141414] border border-[#D4AF37]/40 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-[#D4AF37] mb-1">قاعدة بيانات المتجر فارغة حالياً</h2>
              <p className="text-sm text-neutral-300">
                {isAdmin
                  ? 'بصفتك مدير المتجر، يمكنك تهيئة الأقسام الستة والمنتجات والإعدادات الافتراضية في Firestore بضغطة واحدة.'
                  : 'يقوم فريق المتجر حالياً بتجهيز الكتالوج الرقمي. يرجى العودة خلال لحظات.'}
              </p>
            </div>
            {isAdmin && (
              <button
                type="button"
                disabled={initializing}
                onClick={handleInitStore}
                className="px-5 py-3 bg-[#D4AF37] text-[#0B0B0B] text-sm font-bold rounded-xl hover:bg-[#E5C158] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {initializing ? 'جاري التهيئة...' : 'تهيئة المتجر الآن'}
              </button>
            )}
          </div>
        </section>
      )}

      {/* Hero Section */}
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
                    onClick={() => navigate(sanitizeHref(homepageConfig.heroSecondaryCtaUrl) || '/track-order')}
                    className="px-6 py-3.5 border border-white/15 text-white text-sm font-semibold rounded-xl hover:border-[#D4AF37]/50 hover:text-[#D4AF37] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {homepageConfig.heroSecondaryCtaAr}
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-4 pt-6 border-t border-white/10 text-xs sm:text-sm">
                  <div>
                    <span className="block font-bold text-white tabular-nums">100% أصلية</span>
                    <span className="text-neutral-400">تفعيل رسمي ومضمون</span>
                  </div>
                  <div>
                    <span className="block font-bold text-white">دفع مصري</span>
                    <span className="text-neutral-400">فودافون كاش وإنستاباي</span>
                  </div>
                  <div>
                    <span className="block font-bold text-white">تسليم مؤمن</span>
                    <span className="text-neutral-400">تتبع مباشر للطلب</span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="relative h-full min-h-[280px] sm:min-h-[380px] rounded-2xl overflow-hidden border border-white/10 bg-[#141414]">
                  <ResilientImage
                    src={sanitizeImageSrc(homepageConfig.heroImageUrl) || HERO_IMAGE_PATH}
                    alt={homepageConfig.heroTitleAr || 'MemoStore الاشتراكات الرقمية الفاخرة'}
                    logoKey="custom"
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

      {/* Categories Section */}
      {homepageConfig.showCategoriesSection && activeCategories.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-white">{homepageConfig.categoriesTitleAr}</h2>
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

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {activeCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => navigate(`/products?cat=${cat.slug}`)}
                className="group text-right bg-[#141414] border border-white/10 rounded-2xl p-5 flex items-center gap-4 hover:border-[#D4AF37]/50 transition-colors cursor-pointer"
              >
                <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#0B0B0B] border border-white/10 shrink-0 relative">
                  <ResilientImage
                    src={cat.imageUrl}
                    alt={cat.nameAr}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-black/30 flex items-center justify-center text-[#D4AF37]">
                    <CategoryIcon slug={cat.slug} className="w-5 h-5" />
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-bold text-white group-hover:text-[#D4AF37] transition-colors truncate">
                    {cat.nameAr}
                  </h3>
                  <p className="text-xs text-neutral-400 line-clamp-2 mt-1">{cat.descriptionAr}</p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Featured / Best-Selling / Offers Products */}
      {homepageConfig.showProductsSection && (
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-white">{homepageConfig.productsTitleAr}</h2>
            {homepageConfig.productsSubtitleAr && (
              <p className="text-sm text-neutral-400 mt-1.5">{homepageConfig.productsSubtitleAr}</p>
            )}
          </div>

          <div className="inline-flex items-center p-1 bg-[#141414] border border-white/10 rounded-xl self-start">
            <button
              type="button"
              onClick={() => setActiveTab('featured')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'featured' ? 'bg-[#D4AF37] text-[#0B0B0B]' : 'text-neutral-300 hover:text-white'
              }`}
            >
              المميزة
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('bestsellers')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'bestsellers' ? 'bg-[#D4AF37] text-[#0B0B0B]' : 'text-neutral-300 hover:text-white'
              }`}
            >
              الأكثر مبيعاً
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('offers')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'offers' ? 'bg-[#D4AF37] text-[#0B0B0B]' : 'text-neutral-300 hover:text-white'
              }`}
            >
              العروض والخصومات
            </button>
          </div>
        </div>

        {catalogLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-96 rounded-2xl bg-[#141414] border border-white/10 animate-pulse" />
            ))}
          </div>
        ) : fallbackProducts.length === 0 ? (
          <div className="bg-[#141414] border border-white/10 rounded-2xl p-10 text-center">
            <p className="text-neutral-400 text-sm">لا توجد منتجات منشورة في هذا القسم حالياً.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {fallbackProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>
      )}

      {/* Why Choose MemoStore */}
      {homepageConfig.showWhyUsSection && (
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="max-w-2xl">
          <h2 className="text-2xl sm:text-3xl font-bold text-white">لماذا تختار MemoStore؟</h2>
          <p className="text-sm text-neutral-400 mt-1.5">معايير خدمة مصممة خصيصاً لتجربة شراء رقمية آمنة وسلسة في مصر</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              icon: ShieldCheck,
              title: 'اشتراكات أصلية ومضمونة',
              desc: 'تفعيل رسمي ومباشر مع ضمان كامل طوال فترة الاشتراك دون انقطاع.',
            },
            {
              icon: Wallet,
              title: 'طرق دفع مصرية مرنة',
              desc: 'ادفع بالجنيه المصري عبر فودافون كاش أو إنستاباي أو أي محفظة إلكترونية.',
            },
            {
              icon: Zap,
              title: 'مراجعة وتفعيل سريع',
              desc: 'تأكيد يدوي دقيق لإيصال الدفع وتسليم آمن لبيانات الاشتراك في حسابك.',
            },
            {
              icon: Headphones,
              title: 'دعم فني عبر واتساب',
              desc: 'فريق دعم متجاوب لمساعدتك قبل وبعد الشراء عبر صفحة التواصل وواتساب.',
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
      )}

      {/* Customer Reviews */}
      {homepageConfig.showReviewsSection && approvedReviews.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-white">آراء عملائنا</h2>
            <p className="text-sm text-neutral-400 mt-1.5">تجارب حقيقية لعملاء قاموا بتفعيل اشتراكاتهم عبر المتجر</p>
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
      )}

      {/* FAQ Section */}
      {homepageConfig.showFaqsSection && activeFaqs.length > 0 && (
        <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="text-center space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold text-white">الأسئلة الشائعة</h2>
            <p className="text-sm text-neutral-400">إجابات واضحة حول الدفع والتفعيل والضمان</p>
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
      )}

      {/* Contact CTA Section */}
      {homepageConfig.showContactCtaSection && (
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-[#141414] border border-[#D4AF37]/25 rounded-2xl p-8 sm:p-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#D4AF37]">
              <Sparkles className="w-4 h-4" />
              <span>استشارة مجانية لاختيار الباقة</span>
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
