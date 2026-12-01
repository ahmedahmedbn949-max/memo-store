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
  const { settings, currentPath, navigate } = useStore();
  const [activeTab, setActiveTab] = useState<PolicyTab>(() => getTabFromPath(currentPath));

  useEffect(() => {
    setActiveTab(getTabFromPath(currentPath));
  }, [currentPath]);

  const storeName = settings.storeName || 'MemoStore';

  useSeoMeta({
    title: `السياسات والشروط – ${storeName}`,
    description: `سياسة الاسترجاع والضمان، سياسة الخصوصية، شروط الاستخدام، وسياسة التسليم الرقمي في متجر ${storeName}.`,
    canonicalPath: '/policies',
  });

  const whatsappHref = buildWhatsAppUrl(
    settings.whatsappNumber,
    `مرحباً ${storeName}، لدي استفسار بخصوص سياسات المتجر والضمان.`
  );

  const policyTabs: { id: PolicyTab; label: string }[] = [
    { id: 'all', label: 'جميع السياسات' },
    { id: 'refund', label: 'الاسترجاع والضمان' },
    { id: 'privacy', label: 'الخصوصية وحماية البيانات' },
    { id: 'terms', label: 'الشروط والأحكام' },
    { id: 'delivery', label: 'التسليم الرقمي' },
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
          <span>الشفافية وحقوق العملاء</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold text-white">سياسات وشروط متجر {storeName}</h1>
        <p className="text-sm sm:text-base text-neutral-400 max-w-3xl leading-relaxed">
          نلتزم في {storeName} بتوضيح كافة حقوق العميل وآليات الدفع والتفعيل والضمان وحماية البيانات لضمان تجربة شراء رقمية موثوقة في جمهورية مصر العربية.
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
              <h2 className="text-xl font-bold text-white">1. سياسة الاسترجاع والاستبدال والضمان</h2>
            </div>
            <ul className="space-y-2.5 text-sm text-neutral-300 leading-relaxed list-disc list-inside">
              <li>
                جميع الاشتراكات والخدمات الرقمية المقدمة عبر {storeName} مشمولة بضمان كامل طوال المدة الموضحة في صفحة المنتج.
              </li>
              <li>
                في حال تعذر تفعيل الطلب من طرفنا أو وجود خلل تقني لم يتم حله خلال 24 ساعة من الإبلاغ، يحق للعميل استبدال الاشتراك أو استرداد كامل المبلغ المدفوع بنفس وسيلة التحويل (فودافون كاش / إنستاباي / المحفظة).
              </li>
              <li>
                نظراً لطبيعة المنتجات والاشتراكات الرقمية التي تُفعّل على حساب العميل أو تُسلم كأكواد حصرية، لا يمكن إلغاء أو استرجاع الطلب بعد تمام التفعيل والاستلام الفعلي طالما الخدمة تعمل بشكل سليم ومطابق للوصف.
              </li>
              <li>
                يشترط للاستفادة من الضمان الالتزام بشروط الاستخدام المرفقة مع تفاصيل التفعيل وعدم تغيير بيانات الحساب المشترك إذا كانت الباقة مخصصة بذلك.
              </li>
            </ul>
          </section>
        )}

        {showSection('privacy') && (
          <section className="bg-[#141414] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-2.5 text-[#D4AF37]">
              <Lock className="w-5 h-5 shrink-0" />
              <h2 className="text-xl font-bold text-white">2. سياسة الخصوصية وحماية البيانات</h2>
            </div>
            <ul className="space-y-2.5 text-sm text-neutral-300 leading-relaxed list-disc list-inside">
              <li>
                نجمع فقط البيانات الضرورية لإتمام وتفعيل طلبك (الاسم، رقم الهاتف، البريد الإلكتروني، وإثبات التحويل المالي)، ولا يتم بيعها أو مشاركتها مع أي طرف ثالث غير ذي صلة بتنفيذ الطلب.
              </li>
              <li>
                بيانات التسليم الرقمي (الأكواد أو تفاصيل الحساب أو روابط الدعوة) تُحفظ بشكل مشفر ومعزول ولا تظهر إلا لصاحب الطلب المسجل والإدارة المختصة.
              </li>
              <li>
                صور إيصالات التحويل البنكي أو المحافظ الإلكترونية تُستخدم حصراً لمراجعة وتأكيد سداد الطلب وتوثيق المعاملة.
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
              <h2 className="text-xl font-bold text-white">3. الشروط والأحكام العامة</h2>
            </div>
            <ul className="space-y-2.5 text-sm text-neutral-300 leading-relaxed list-disc list-inside">
              <li>
                جميع الأسعار المعروضة داخل المتجر بالجنيه المصري (EGP) وتخضع للتحديث الدوري حسب سياسات المزودين وتكاليف التفعيل.
              </li>
              <li>
                يتم مراجعة التحويلات عبر فودافون كاش أو إنستاباي أو المحافظ الإلكترونية يدوياً، ولا يُعتمد الطلب كمدفوع إلا بعد مطابقة المرجع أو صورة الإيصال من قِبل الإدارة.
              </li>
              <li>
                يلتزم العميل بإدخال رقم هاتف وبريد إلكتروني صحيحين عند إتمام الطلب لضمان استلام إشعارات التحديث وتفاصيل التفعيل بسلاسة.
              </li>
              <li>
                يحتفظ متجر {storeName} بالحق في إلغاء أي طلب يتضمن بيانات دفع غير صحيحة أو محاولة تحايل مالي.
              </li>
            </ul>
          </section>
        )}

        {showSection('delivery') && (
          <section className="bg-[#141414] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-2.5 text-[#D4AF37]">
              <Truck className="w-5 h-5 shrink-0" />
              <h2 className="text-xl font-bold text-white">4. سياسة التسليم الرقمي ومتابعة الطلب</h2>
            </div>
            <ul className="space-y-2.5 text-sm text-neutral-300 leading-relaxed list-disc list-inside">
              <li>
                يتم مراجعة الطلب وتنفيذ التفعيل الرقمي خلال الوقت الموضح في صفحة كل منتج (غالباً من 15 إلى 60 دقيقة خلال ساعات العمل).
              </li>
              <li>
                بمجرد اعتماد الدفع وتسليم الاشتراك، تصلك إشعارات داخل حسابك وتظهر بيانات التفعيل كاملة داخل صفحة «تتبع الطلب» وفي سجل طلباتك.
              </li>
              <li>
                تأكد دائماً من قراءة ملاحظة التفعيل الخاصة بالمنتج (سواء تفعيل على بريدك الشخصي أو تسليم حساب/كود خاص).
              </li>
            </ul>
          </section>
        )}
      </div>

      {/* Contact Footer Card */}
      <div className="bg-[#141414] border border-[#D4AF37]/25 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-white">هل لديك استفسار حول إحدى السياسات؟</h2>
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
