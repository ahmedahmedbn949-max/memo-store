import React from 'react';
import {
  ArrowLeft,
  Banknote,
  CheckCircle2,
  Headphones,
  MessageCircle,
  PackageCheck,
  RefreshCw,
  ShieldCheck,
  Star,
  Truck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useSeoMeta } from '../hooks/useSeoMeta';
import { trackConversionEvent } from '../lib/analytics';
import { buildWhatsAppUrl } from '../lib/validation';

export function WhyUsPage() {
  const { settings, shippingConfig, products, categories, reviews, navigate } = useStore();
  const storeName = settings.storeName || 'MemoStore';

  useSeoMeta({
    title: `لماذا نحن – ${storeName}`,
    description: `اكتشف لماذا يثق المتسوقون في مصر بمتجر ${storeName}: منتجات مختارة ومفحوصة، الدفع عند الاستلام، شحن لجميع المحافظات، وضمان استبدال 14 يوماً.`,
    canonicalPath: '/why-us',
  });

  const approvedReviews = reviews.filter((r) => r.isApproved);
  const whatsappHref = buildWhatsAppUrl(
    settings.whatsappNumber,
    `مرحباً ${storeName}، أود الاستفسار عن المنتجات المتاحة وتفاصيل الشحن.`
  );

  const pillars = [
    {
      icon: PackageCheck,
      title: 'انتقاء وفحص جودة قبل الشحن',
      desc: 'نختار الإلكترونيات والإكسسوارات والأجهزة العملية الأكثر اعتمادية، وتخضع كل قطعة لفحص وتغليف محكم قبل خروجها مع شركة الشحن.',
    },
    {
      icon: Banknote,
      title: 'الدفع عند الاستلام بكل أمان',
      desc: 'اطلب منتجك الآن وادفع نقداً لمندوب التوصيل عند باب منزلك بعد استلام الشحنة دون أي مخاطرة مسبقة.',
    },
    {
      icon: Truck,
      title: 'تغطية شاملة لمحافظات مصر',
      desc: 'نتعاون مع شركات شحن موثوقة للوصول إلى القاهرة والجيزة والإسكندرية والدلتا والصعيد وفق تكلفة وموعد واضحين لكل محافظة.',
    },
    {
      icon: ShieldCheck,
      title: 'تتبع مباشر برقم البوليصة',
      desc: 'بمجرد شحن الطلب تظهر بيانات شركة الشحن ورقم البوليصة في صفحة تتبع الطلب ويصلك إشعار داخل حسابك.',
    },
    {
      icon: RefreshCw,
      title: 'ضمان استبدال واسترجاع 14 يوماً',
      desc: 'نلتزم بسياسة استبدال واسترجاع واضحة لمدة 14 يوماً في حال وجود أي عيب مصنعي أو عدم مطابقة للمواصفات.',
    },
    {
      icon: Headphones,
      title: 'خدمة عملاء متجاوبة عبر واتساب',
      desc: 'فريق دعم حقيقي جاهز لمساعدتك في اختيار المنتج أو تعديل موعد الاستلام مع شركة الشحن.',
    },
  ];

  const steps = [
    {
      num: '01',
      title: 'اختر منتجاتك المفضلة',
      desc: 'تصفح الأقسام المتنوعة وأضف المنتجات المناسبة إلى سلتك مع استعراض المواصفات والأسعار.',
    },
    {
      num: '02',
      title: 'حدد عنوان التوصيل والدفع',
      desc: 'أدخل محافظتك وعنوانك بالتفصيل مع تأكيد الطلب بخدمة الدفع عند الاستلام.',
    },
    {
      num: '03',
      title: 'تجهيز وتغليف وشحن خلال 24 ساعة',
      desc: 'يفحص فريقنا الطلب ويُسلمه لشركة الشحن مع إرسال اسم الشركة ورقم البوليصة لحسابك.',
    },
    {
      num: '04',
      title: 'استلام الطلب بضمان 14 يوماً',
      desc: 'استلم شحنتك في موعدها مع ضمان كامل للاستبدال أو الاسترجاع وفق سياستنا الواضحة.',
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-16">
      {/* Intro Header */}
      <section className="max-w-3xl space-y-4">
        <p className="text-xs font-semibold text-[#D4AF37]">
          تجربة تسوق متكاملة في {storeName}
        </p>
        <h1 className="text-3xl sm:text-5xl font-bold text-white leading-[1.25]">
          لماذا يتسوق العملاء في مصر منتجاتهم من {storeName}؟
        </h1>
        <p className="text-base text-neutral-300 leading-relaxed">
          صُمم متجر {storeName} ليقدم لك منتجات عصرية وعملية مختارة بعناية من موردين موثوقين، مع تغليف آمن، شحن سريع لجميع محافظات مصر، وخيارات الدفع عند الاستلام دون مخاطرة.
        </p>

        <div className="grid grid-cols-3 gap-4 pt-5 border-t border-white/10 text-xs sm:text-sm max-w-xl">
          <div>
            <span className="block font-bold text-[#D4AF37] text-lg tabular-nums">
              {products.length > 0 ? `+${products.length}` : 'متجددة'}
            </span>
            <span className="text-neutral-400">منتج مختار بعناية</span>
          </div>
          <div>
            <span className="block font-bold text-white text-lg tabular-nums">
              {categories.filter((c) => c.isActive).length || 5}
            </span>
            <span className="text-neutral-400">أقسام متخصصة</span>
          </div>
          <div>
            <span className="block font-bold text-white text-lg tabular-nums">14 يوماً</span>
            <span className="text-neutral-400">ضمان استبدال واسترجاع</span>
          </div>
        </div>
      </section>

      {/* Core Pillars */}
      <section className="space-y-6">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-white">ركائز الثقة والجودة في {storeName}</h2>
          <p className="text-sm text-neutral-400 mt-1.5">كل مرحلة من اختيار المنتج حتى وصوله لباب بيتك خاضعة للمتابعة</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {pillars.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="bg-[#141414] border border-white/10 rounded-2xl p-6 space-y-3">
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

      {/* How It Works */}
      <section className="bg-[#141414] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-white">كيف يصل طلبك من متجرنا إلى باب منزلك؟</h2>
          <p className="text-sm text-neutral-400 mt-1">أربع خطوات واضحة بدون رسوم مخفية أو تعقيد</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {steps.map((step) => (
            <div key={step.num} className="bg-[#0B0B0B] border border-white/10 rounded-xl p-5 space-y-2.5">
              <span className="font-mono-num text-sm font-bold text-[#D4AF37] tabular-nums block">
                {step.num}
              </span>
              <h3 className="text-sm font-bold text-white">{step.title}</h3>
              <p className="text-xs text-neutral-400 leading-relaxed">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Reviews Proof */}
      {approvedReviews.length > 0 && (
        <section className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold text-white">تجارب عملائنا الفعلية</h2>
              <p className="text-sm text-neutral-400 mt-1">تقييمات منشورة من عملاء استلموا شحناتهم عبر المتجر</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/products')}
              className="text-xs sm:text-sm font-semibold text-[#D4AF37] hover:underline cursor-pointer"
            >
              تصفح المنتجات المتاحة
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {approvedReviews.slice(0, 3).map((rev) => {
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

      {/* Bottom Action Card */}
      <section className="bg-[#141414] border border-[#D4AF37]/25 rounded-2xl p-6 sm:p-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#D4AF37]">
            <CheckCircle2 className="w-4 h-4" />
            <span>جاهز لاكتشاف منتجاتنا؟</span>
          </div>
          <h2 className="text-2xl font-bold text-white">
            {shippingConfig.freeShippingEnabled && shippingConfig.freeShippingThreshold > 0
              ? `اطلب الآن واستمتع بشحن مجاني فوق ${shippingConfig.freeShippingThreshold} ج.م`
              : 'اطلب الآن مع خدمة الدفع عند الاستلام لجميع المحافظات'}
          </h2>
          <p className="text-sm text-neutral-300 max-w-2xl">
            يمكنك تصفح كافة المنتجات المتاحة أو مراجعة سياسات الشحن والاستبدال أو التواصل المباشر عبر واتساب.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/policies')}
            className="px-5 py-3 border border-white/15 text-white text-xs sm:text-sm font-semibold rounded-xl hover:border-[#D4AF37]/50 hover:text-[#D4AF37] transition-colors whitespace-nowrap cursor-pointer"
          >
            السياسات والشحن
          </button>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackConversionEvent('whatsapp_click', { source: 'why_us_page' })}
            className="inline-flex items-center gap-2 px-5 py-3 border border-[#D4AF37]/40 text-[#D4AF37] text-xs sm:text-sm font-semibold rounded-xl hover:bg-[#D4AF37]/10 transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4" />
            <span>واتساب الدعم</span>
          </a>
          <button
            type="button"
            onClick={() => navigate('/products')}
            className="inline-flex items-center gap-2 px-6 py-3 bg-[#D4AF37] text-[#0B0B0B] text-xs sm:text-sm font-bold rounded-xl hover:bg-[#E5C158] transition-colors whitespace-nowrap cursor-pointer"
          >
            <span>تصفح المنتجات</span>
            <ArrowLeft className="w-4 h-4" />
          </button>
        </div>
      </section>
    </div>
  );
}
