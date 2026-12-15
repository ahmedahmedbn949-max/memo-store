import React, { useEffect, useState } from 'react';
import { FileText, Lock, MessageCircle, RefreshCw, ShieldCheck, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useSeoMeta } from '../hooks/useSeoMeta';
import { trackConversionEvent } from '../lib/analytics';
import { buildWhatsAppUrl } from '../lib/validation';

export type PolicyTab = 'all' | 'refund' | 'privacy' | 'terms' | 'delivery';

function getTabFromPath(currentPath: string): PolicyTab {
  const [pathname, search = ''] = currentPath.split('?');
  const params = new URLSearchParams(search);
  const tabParam = params.get('tab');
  if (tabParam === 'refund' || tabParam === 'privacy' || tabParam === 'terms' || tabParam === 'delivery') {
    return tabParam;
  }
  const clean = pathname.replace(/\/+$/, '');
  if (clean === '/privacy') return 'privacy';
  if (clean === '/terms') return 'terms';
  if (clean === '/refund-policy') return 'refund';
  return 'all';
}

export function PoliciesPage() {
  const { settings, shippingConfig, currentPath, navigate } = useStore();
  const [activeTab, setActiveTab] = useState<PolicyTab>(() => getTabFromPath(currentPath));

  useEffect(() => {
    setActiveTab(getTabFromPath(currentPath));
  }, [currentPath]);

  const storeName = settings.storeName || 'MemoStore';

  useSeoMeta({
    title: `السياسات والشروط – ${storeName}`,
    description: `سياسة الاستبدال والاسترجاع 14 يوماً، سياسة الشحن والتوصيل في مصر، سياسة الخصوصية، والشروط والأحكام في متجر ${storeName}.`,
    canonicalPath: '/policies',
  });

  const whatsappHref = buildWhatsAppUrl(
    settings.whatsappNumber,
    `مرحباً ${storeName}، لدي استفسار بخصوص سياسات المتجر والشحن.`
  );

  const policyTabs: { id: PolicyTab; label: string }[] = [
    { id: 'all', label: 'جميع السياسات' },
    { id: 'refund', label: 'الاستبدال والاسترجاع 14 يوماً' },
    { id: 'delivery', label: 'الشحن والتوصيل' },
    { id: 'privacy', label: 'الخصوصية وحماية البيانات' },
    { id: 'terms', label: 'الشروط والأحكام' },
  ];

  const handleSelectTab = (tab: PolicyTab) => {
    setActiveTab(tab);
    navigate(tab === 'all' ? '/policies' : `/policies?tab=${tab}`);
  };

  const showSection = (id: Exclude<PolicyTab, 'all'>) => activeTab === 'all' || activeTab === id;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="space-y-3">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#D4AF37]">
          <ShieldCheck className="w-4 h-4" />
          <span>الشفافية وحقوق المتسوق</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold text-white">سياسات وشروط متجر {storeName}</h1>
        <p className="text-sm sm:text-base text-neutral-400 max-w-3xl leading-relaxed">
          نلتزم في {storeName} بتوضيح كافة حقوق العميل وآليات الشحن لجميع محافظات مصر والدفع عند الاستلام والاستبدال والاسترجاع وحماية البيانات وفق المعايير التجارية المعتمدة.
        </p>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2 p-1.5 bg-[#141414] border border-white/10 rounded-2xl">
        {policyTabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => handleSelectTab(item.id)}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === item.id
                ? 'bg-[#D4AF37] text-[#0B0B0B]'
                : 'text-neutral-300 hover:text-white hover:bg-white/5'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Policy Sections */}
      <div className="space-y-6">
        {showSection('refund') && (
          <section className="bg-[#141414] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-2.5 text-[#D4AF37]">
              <RefreshCw className="w-5 h-5 shrink-0" />
              <h2 className="text-xl font-bold text-white">1. سياسة الاستبدال والاسترجاع (14 يوماً)</h2>
            </div>
            <ul className="space-y-2.5 text-sm text-neutral-300 leading-relaxed list-disc list-inside">
              <li>
                يحق للعميل طلب الاستبدال أو الاسترجاع خلال 14 يوماً من تاريخ استلام الشحنة في حال وجود عيب صناعة أو تلف أثناء النقل أو اختلاف المواصفات عن المعروض.
              </li>
              <li>
                في حالة الاستبدال لوجود عيب مصنعي، يتحمل المتجر كامل تكاليف الشحن ذهاباً وإياباً ويتم إرسال بديل جديد أو استرداد كامل المبلغ المدفوع بالوسيلة المتفق عليها مع العميل.
              </li>
              <li>
                يشترط لإتمام الاسترجاع بالحالة السليمة أن يكون المنتج في عبوته الأصلية غير المستخدمة وبكامل ملحقاته وكابلاته ودليل الاستخدام.
              </li>
              <li>
                المنتجات الرقمية والكتب الإلكترونية غير قابلة للاسترجاع بعد إتاحة رابط التحميل الآمن داخل مكتبة العميل.
              </li>
            </ul>
          </section>
        )}

        {showSection('delivery') && (
          <section className="bg-[#141414] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-2.5 text-[#D4AF37]">
              <Truck className="w-5 h-5 shrink-0" />
              <h2 className="text-xl font-bold text-white">2. سياسة الشحن والتوصيل في مصر</h2>
            </div>
            <ul className="space-y-2.5 text-sm text-neutral-300 leading-relaxed list-disc list-inside">
              <li>
                تُجهز وتُفحص الطلبات وتُسلم لشركات الشحن خلال 24 ساعة من تأكيد الطلب، وتصل وفق مدة التوصيل المحددة لكل محافظة في صفحة إتمام الطلب.
              </li>
              <li>
                {shippingConfig.freeShippingEnabled && shippingConfig.freeShippingThreshold > 0
                  ? `الشحن مجاني تلقائياً للطلبات التي تتجاوز قيمتها ${shippingConfig.freeShippingThreshold} ج.م، وتُحتسب مصاريف كل محافظة بوضوح قبل تأكيد الطلب.`
                  : shippingConfig.notesAr || 'تُحدد مصاريف الشحن حسب المحافظة وتظهر بوضوح في صفحة إتمام الطلب قبل التأكيد.'}
              </li>
              <li>
                بمجرد تسليم الطلب للمندوب أو شركة الشحن، يظهر اسم الشركة ورقم البوليصة مباشرة في صفحة «تتبع الطلب» وفي إشعارات حسابك.
              </li>
              <li>
                يتواصل مندوب الشحن هاتفياً مع العميل لتنسيق موعد التسليم؛ يرجى التأكد من صحة رقم الهاتف والعنوان التفصيلي أثناء إتمام الطلب.
              </li>
            </ul>
          </section>
        )}

        {showSection('privacy') && (
          <section className="bg-[#141414] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-2.5 text-[#D4AF37]">
              <Lock className="w-5 h-5 shrink-0" />
              <h2 className="text-xl font-bold text-white">3. سياسة الخصوصية وحماية البيانات</h2>
            </div>
            <ul className="space-y-2.5 text-sm text-neutral-300 leading-relaxed list-disc list-inside">
              <li>
                نجمع فقط البيانات اللازمة لشحن وتوصيل طلبك وتأكيد الطلب (الاسم، رقم الهاتف، المحافظة والعنوان التفصيلي، البريد الإلكتروني)، ولا نشارك بيانات التوصيل إلا مع شركة الشحن المختصة بتسليم طلبك.
              </li>
              <li>
                سجل طلباتك وبيانات عناوينك محفوظة بصورة معزولة ولا يطلع عليها سوى صاحب الحساب والإدارة المختصة.
              </li>
              <li>
                يمكنك في أي وقت التواصل معنا عبر البريد الإلكتروني{' '}
                <span dir="ltr" className="text-white font-mono-num">
                  {settings.supportEmail}
                </span>{' '}
                لطلب تحديث أو حذف بيانات حسابك الشخصية.
              </li>
            </ul>
          </section>
        )}

        {showSection('terms') && (
          <section className="bg-[#141414] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-2.5 text-[#D4AF37]">
              <FileText className="w-5 h-5 shrink-0" />
              <h2 className="text-xl font-bold text-white">4. الشروط والأحكام العامة</h2>
            </div>
            <ul className="space-y-2.5 text-sm text-neutral-300 leading-relaxed list-disc list-inside">
              <li>
                جميع الأسعار المعروضة داخل المتجر بالجنيه المصري (EGP)، وتُحسب مصاريف الشحن حسب المحافظة عند اختيار العنوان في صفحة إتمام الطلب.
              </li>
              <li>
                تعتمد الطلبات على خدمة الدفع عند الاستلام (COD) كخيار أساسي، ويلتزم العميل بالرد على مكالمات تأكيد الطلب وتنسيق الاستلام مع المندوب.
              </li>
              <li>
                في حال وجود وسائل دفع أو تحقق يدوية لبعض المنتجات الرقمية، يُعتمد الطلب بعد مراجعة الإدارة المختصة.
              </li>
              <li>
                يحتفظ متجر {storeName} بالحق في إلغاء الطلبات التي تتضمن عناوين أو أرقام هواتف غير صحيحة أو متكررة الرفض دون سبب.
              </li>
            </ul>
          </section>
        )}
      </div>

      {/* Contact Footer Card */}
      <div className="bg-[#141414] border border-[#D4AF37]/25 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-white">هل لديك استفسار حول الشحن أو الضمان؟</h2>
          <p className="text-xs sm:text-sm text-neutral-400">
            فريق الدعم متاح للرد على أي توضيحات قبل إتمام طلبك.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/faq')}
            className="px-4 py-2.5 border border-white/15 text-white text-xs sm:text-sm font-semibold rounded-xl hover:border-[#D4AF37]/50 hover:text-[#D4AF37] transition-colors whitespace-nowrap cursor-pointer"
          >
            الأسئلة الشائعة
          </button>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackConversionEvent('whatsapp_click', { source: 'policies_page' })}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#D4AF37] text-[#0B0B0B] text-xs sm:text-sm font-bold rounded-xl hover:bg-[#E5C158] transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4" />
            <span>تواصل عبر واتساب</span>
          </a>
        </div>
      </div>
    </div>
  );
}
