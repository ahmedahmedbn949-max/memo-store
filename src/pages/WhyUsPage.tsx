import React from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Headphones,
  Lock,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  Star,
  Wallet,
  Zap,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useSeoMeta } from '../hooks/useSeoMeta';
import { trackConversionEvent } from '../lib/analytics';
import { buildWhatsAppUrl } from '../lib/validation';

export function WhyUsPage() {
  const { settings, products, categories, reviews, navigate } = useStore();
  const storeName = settings.storeName || 'MemoStore';

  useSeoMeta({
    title: `لماذا نحن – ${storeName}`,
    description: `اكتشف لماذا يثق العملاء في ${storeName} لشراء الاشتراكات الرقمية في مصر: تفعيل رسمي، ضمان كامل المدة، دفع بالجنيه عبر فودافون كاش وإنستاباي، ودعم مباشر عبر واتساب.`,
    canonicalPath: '/why-us',
  });

  const approvedReviews = reviews.filter((r) => r.isApproved);
  const whatsappHref = buildWhatsAppUrl(
    settings.whatsappNumber,
    `مرحباً ${storeName}، أود الاستفسار عن الباقات المتاحة.`
  );

  const pillars = [
    {
      icon: ShieldCheck,
      title: 'اشتراكات أصلية 100% ومضمونة',
      desc: 'نلتزم بتوفير اشتراكات وتراخيص رقمية موثوقة ومفعلة بطرق رسمية مع ضمان حقيقي يغطي كامل فترة الاشتراك.',
    },
    {
      icon: Wallet,
      title: 'الدفع بالجنيه المصري بدون بطاقات دولارية',
      desc: 'ادفع بسهولة بالجنيه المصري عبر فودافون كاش، إنستاباي، أو المحافظ الإلكترونية المصرية بدون تعقيدات الدفع الدولي.',
    },
    {
      icon: Zap,
      title: 'تأكيد يدوي دقيق وتسليم سريع',
      desc: 'تتم مراجعة كل تحويل مالي يدوياً بدقة عالية ثم إرسال بيانات التفعيل مباشرة داخل حسابك وصفحة تتبع الطلب.',
    },
    {
      icon: Lock,
      title: 'خصوصية وأمان تام لبيانات التفعيل',
      desc: 'بيانات حسابك وأكواد التفعيل تُحفظ بشكل معزول وآمن ولا تظهر لأي طرف غير صاحب الطلب المعتمد.',
    },
    {
      icon: RefreshCw,
      title: 'التزام واضح بالاستبدال والضمان',
      desc: 'في حال واجهتك أي مشكلة تقنية لم تُحل خلال مدة الضمان، نلتزم بالاستبدال الفوري أو معالجة المشكلة بأسرع وقت.',
    },
    {
      icon: Headphones,
      title: 'دعم بشري مباشر عبر واتساب',
      desc: 'فريق دعم متواجد لمساعدتك قبل اختيار الباقة وبعد التفعيل في أي استفسار تقني أو تجديد.',
    },
  ];

  const steps = [
    {
      num: '01',
      title: 'اختر اشتراكك المناسب',
      desc: 'تصفح الأقسام المتنوعة وحدد الباقة والمدة المناسبة لعملك أو دراستك.',
    },
    {
      num: '02',
      title: 'حوّل بالجنيه المصري',
      desc: 'اختر الدفع عبر فودافون كاش أو إنستاباي أو المحافظ الإلكترونية المتاحة عند إتمام الطلب.',
    },
    {
      num: '03',
      title: 'أرسل مرجع أو صورة التحويل',
      desc: 'ارفق رقم التحويل أو لقطة الشاشة ليقوم فريقنا بمطابقة السداد وتأكيده.',
    },
    {
      num: '04',
      title: 'استلم تفعيلك بضمان كامل',
      desc: 'يصلك إشعار فوري وتظهر بيانات التفعيل داخل صفحة تتبع الطلب وحسابك.',
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-16">
      {/* Intro Header */}
      <section className="max-w-3xl space-y-4">
        <p className="text-xs font-semibold text-[#D4AF37]">
          مزايا الشراء من {storeName}
        </p>
        <h1 className="text-3xl sm:text-5xl font-bold text-white leading-[1.25]">
          لماذا يختارنا العملاء في مصر لاشتراكاتهم الرقمية؟
        </h1>
        <p className="text-base text-neutral-300 leading-relaxed">
          صُمم متجر {storeName} ليحل مشكلة الدفع الدولي وتذبذب الاشتراكات، ويمنحك تجربة شراء مصرية واضحة تجمع بين السعر التنافسي بالجنيه المصري، التسليم المنظم، والضمان الكامل طوال فترة الباقة.
        </p>

        <div className="grid grid-cols-3 gap-4 pt-5 border-t border-white/10 text-xs sm:text-sm max-w-xl">
          <div>
            <span className="block font-bold text-[#D4AF37] text-lg tabular-nums">
              {products.length > 0 ? `+${products.length}` : 'متجددة'}
            </span>
            <span className="text-neutral-400">خدمة واشتراك رقمي</span>
          </div>
          <div>
            <span className="block font-bold text-white text-lg tabular-nums">
              {categories.filter((c) => c.isActive).length || 6}
            </span>
            <span className="text-neutral-400">أقسام متخصصة</span>
          </div>
          <div>
            <span className="block font-bold text-white text-lg tabular-nums">100%</span>
            <span className="text-neutral-400">دفع محلي بالجنيه</span>
          </div>
        </div>
      </section>

      {/* Core Pillars */}
      <section className="space-y-6">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-white">ركائز الجودة والأمان في {storeName}</h2>
          <p className="text-sm text-neutral-400 mt-1.5">كل تفصيلة في المتجر مبنية لراحتك وحماية معاملاتك الرقمية</p>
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
          <h2 className="text-2xl font-bold text-white">كيف ننفذ طلبك من الدفع حتى التفعيل؟</h2>
          <p className="text-sm text-neutral-400 mt-1">أربع خطوات واضحة بدون خطوات معقدة أو رسوم خفية</p>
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
              <p className="text-sm text-neutral-400 mt-1">تقييمات منشورة من عملاء قاموا بالتفعيل عبر المتجر</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/products')}
              className="text-xs sm:text-sm font-semibold text-[#D4AF37] hover:underline cursor-pointer"
            >
              تصفح الاشتراكات المتاحة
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
            <span>جاهز لبدء اشتراكك؟</span>
          </div>
          <h2 className="text-2xl font-bold text-white">اختر باقتك الآن أو استشر فريقنا مجاناً</h2>
          <p className="text-sm text-neutral-300 max-w-2xl">
            يمكنك تصفح جميع الاشتراكات المتاحة أو مراجعة سياسات الضمان والاسترجاع أو التواصل المباشر عبر واتساب.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/policies')}
            className="px-5 py-3 border border-white/15 text-white text-xs sm:text-sm font-semibold rounded-xl hover:border-[#D4AF37]/50 hover:text-[#D4AF37] transition-colors whitespace-nowrap cursor-pointer"
          >
            السياسات والضمان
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
