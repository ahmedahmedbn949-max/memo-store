import React from 'react';
import { HelpCircle, Mail, MessageSquare, ShieldCheck } from 'lucide-react';
import { usePlatform } from '../../platform/PlatformContext';

export function AboutPage() {
  const { navigate } = usePlatform();
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
      <div className="space-y-3">
        <p className="text-xs font-bold text-[#7657E8]">من نحن</p>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#26324B]">عن منصة MemoStore Affiliate للتسويق بالعمولة</h1>
        <p className="text-base text-[#55607A] leading-relaxed">
          MemoStore Affiliate هي منصة تجارة وتوزيع إلكترونية متعددة التجار والمسوقين موجهة للسوق المصري، تهدف إلى بناء بيئة بيع واضحة وعادلة تربط المصانع والشركات والتجار مباشرة بشبكة من المسوقين المعتمدين.
        </p>
      </div>

      <div className="ds-card p-6 sm:p-8 space-y-6 text-sm text-[#55607A] leading-relaxed">
        <div className="space-y-2">
          <h2 className="text-lg font-bold text-[#3346D3]">لماذا نعمل بدون روابط إحالة؟</h2>
          <p>
            معظم عمليات البيع في السوق المصري تتم عبر الرسائل المباشرة على فيسبوك وواتساب وإنستجرام وتيك توك. الاعتماد على روابط الإحالة يؤدي إلى فقدان جزء كبير من العمولات. لذلك نُسب كل طلب مباشرة إلى حساب المسوق الذي يقوم بإدخال بيانات العميل بنفسه داخل المنصة.
          </p>
        </div>
        <div className="pt-6 border-t border-[#E7EAF3] space-y-2">
          <h2 className="text-lg font-bold text-[#3346D3]">الشفافية المالية أولاً</h2>
          <p>
            يتم تسجيل كل حركة مالية في دفتر حركات مستقل (Ledger)، مع فصل كامل بين عمولة المسوق وحصة المنصة ومستحق التاجر، وحفظ نسخة ثابتة من السعر والعمولة داخل كل طلب فور إنشائه.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 pt-2">
        <button
          type="button"
          onClick={() => navigate('/join-merchant')}
          className="px-5 py-2.5 text-sm ds-btn-primary cursor-pointer"
        >
          انضم كتاجر
        </button>
        <button
          type="button"
          onClick={() => navigate('/join-affiliate')}
          className="px-5 py-2.5 text-sm ds-btn-violet cursor-pointer"
        >
          انضم كمسوق
        </button>
      </div>
    </div>
  );
}

export function HowItWorksPage() {
  const { navigate } = usePlatform();
  const sections = [
    {
      title: '1. انضمام واعتماد الحسابات',
      body: 'يسجل التاجر أو المسوق باستخدام حساب Google ويقدم بيانات النشاط التجاري أو قنوات التسويق. لا يتم تفعيل البيع أو تسجيل الطلبات إلا بعد مراجعة الإدارة واعتماد الحساب رسمياً.',
    },
    {
      title: '2. إضافة المنتجات ومراجعة العمولات',
      body: 'يضيف التاجر المعتمد المنتج شامل الصور والفيديو والمواصفات والمخزون وطريقة الشحن، ويقترح عمولة المسوق. تراجع الإدارة المنتج وتعتمد السعر النهائي وعمولة المسوق وحصة المنصة قبل إتاحته للمسوقين.',
    },
    {
      title: '3. التسويق وتسجيل الطلب بدون روابط تتبع',
      body: 'يتصفح المسوق المعتمد المنتجات، ويحمّل المواد التسويقية من المكتبة التسويقية، وعند الحصول على عميل يقوم بتسجيل الطلب وإدخال عنوان العميل الكامل من حسابه مباشرة. يتم ربط الطلب بمعرّف المسوق تلقائياً دون إمكانية تغييره.',
    },
    {
      title: '4. الشحن والتسليم',
      body: 'يدعم النظام طريقتين للشحن: شحن التاجر أو شحن المنصة. تتم متابعة كل شحنة برقم تتبع وشركة شحن وتحديث الحالات حتى التسليم الفعلي أو تسجيل المرتجع مع السبب.',
    },
    {
      title: '5. التسوية المالية وسحب الأرباح',
      body: 'لا تحتسب عمولة على الطلبات الملغاة أو المرتجعة، ولا يكفي الدفع الإلكتروني وحده لإتاحة العمولة قبل تأكيد التسليم والتسوية. بمجرد توفر الرصيد واستيفاء الحد الأدنى يمكن للمسوق طلب السحب في أي وقت مع قفل تلقائي لمنع تكرار السحب على نفس الرصيد.',
    },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
      <div className="space-y-3">
        <p className="text-xs font-bold text-[#7657E8]">دليل التشغيل</p>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#26324B]">كيف تعمل المنصة؟</h1>
        <p className="text-base text-[#55607A] leading-relaxed">
          شرح مبسط لرحلة التاجر والمسوق من تقديم الطلب وحتى استلام الأرباح والتسويات المالية.
        </p>
      </div>

      <div className="space-y-4">
        {sections.map((s) => (
          <div key={s.title} className="ds-card p-6 space-y-2">
            <h2 className="text-lg font-bold text-[#3346D3]">{s.title}</h2>
            <p className="text-sm text-[#55607A] leading-relaxed">{s.body}</p>
          </div>
        ))}
      </div>

      <div className="ds-card p-6 sm:p-8 bg-[#F7F8FF] space-y-3">
        <p className="text-xs font-bold text-[#7657E8]">بالمصري وببساطة</p>
        <h2 className="text-xl font-extrabold text-[#20254A]">نظام العمولات في كلمتين</h2>
        <p className="text-sm text-[#55607A] leading-[1.9]">
          مثلاً لو منتج سعره <strong className="text-[#20254A] tabular-nums">1,000 جنيه</strong>: عمولة المسوّق <strong className="text-[#16A36A] tabular-nums">100 جنيه</strong>، وحصة المنصة <strong className="text-[#7657E8] tabular-nums">50 جنيه</strong>، وصافي التاجر <strong className="text-[#3346D3] tabular-nums">850 جنيه</strong> قبل الشحن.
          أول ما تسجّل الأوردر من حسابك، النسب دي بتتثبّت عليه وما بتتغيرش حتى لو السعر اتعدّل بعد كده. وبعد ما العميل يستلم وتتحصّل الفلوس، تقدر تسحب عمولتك على محفظتك أو حسابك البنكي — ولو الطلب اتلغى أو رجع مفيش عمولة بتتحسب.
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => navigate('/products')}
          className="px-5 py-2.5 text-sm ds-btn-primary cursor-pointer"
        >
          تصفح المنتجات المعتمدة
        </button>
        <button
          type="button"
          onClick={() => navigate('/contact')}
          className="px-5 py-2.5 text-sm ds-btn-secondary cursor-pointer"
        >
          تواصل مع الدعم والمساعدة
        </button>
      </div>
    </div>
  );
}

export function ContactPage() {
  const { platformConfig, navigate } = usePlatform();
  const faqs = [
    {
      q: 'متى يتم تفعيل حساب التاجر أو المسوق بعد التسجيل؟',
      a: 'يتم مراجعة طلبات الانضمام من قبل إدارة المنصة عادةً خلال وقت قصير، وبمجرد الاعتماد تتاح لك كافة أدوات لوحة التحكم الخاصة بحسابك.',
    },
    {
      q: 'متى تصبح عمولة المسوق متاحة للسحب؟',
      a: 'تتحول العمولة إلى متاحة للسحب بعد تأكيد تسليم الطلب للعميل وإتمام التحصيل والتسوية المالية من الإدارة.',
    },
    {
      q: 'هل يمكن تغيير عمولة طلب بعد تسجيله؟',
      a: 'لا. يتم حفظ نسخة ثابتة من السعر والعمولة وحصة المنصة داخل كل طلب وقت إنشائه لحماية حقوق جميع الأطراف.',
    },
    {
      q: 'كيف يتم تسليم المستحقات المالية؟',
      a: 'يدعم النظام التحويل البنكي ومحافظ الهاتف المحمول داخل مصر وفق البيانات المسجلة في ملف التاجر أو المسوق.',
    },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
      <div className="space-y-3">
        <p className="text-xs font-bold text-[#7657E8]">التواصل والمساعدة</p>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#26324B]">مركز دعم MemoStore Affiliate</h1>
        <p className="text-base text-[#55607A] leading-relaxed">
          تواصل مع فريق المنصة للاستفسارات الخاصة بالحسابات والطلبات والمنتجات والتسويات المالية.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="ds-card p-6 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-[#EEF0FD] text-[#3346D3] flex items-center justify-center">
            <Mail className="w-5 h-5" />
          </div>
          <h2 className="text-base font-bold text-[#26324B]">البريد الرسمي للدعم</h2>
          <p className="text-sm text-[#3346D3] font-semibold tabular-nums" dir="ltr">
            {platformConfig.supportEmail}
          </p>
          <a
            href={`mailto:${platformConfig.supportEmail}`}
            className="inline-flex text-xs font-semibold text-[#7657E8] hover:underline"
          >
            إرسال رسالة عبر البريد
          </a>
        </div>

        <div className="ds-card p-6 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-[#F2EEFD] text-[#7657E8] flex items-center justify-center">
            <MessageSquare className="w-5 h-5" />
          </div>
          <h2 className="text-base font-bold text-[#26324B]">إدارة الحسابات والطلبات</h2>
          <p className="text-xs text-[#55607A] leading-relaxed">
            يمكن للتجار والمسوقين متابعة حالة الطلبات والتسويات والإشعارات مباشرة من لوحة التحكم الخاصة بكل حساب.
          </p>
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="text-xs font-bold text-[#3346D3] hover:underline cursor-pointer"
          >
            الدخول إلى حسابك
          </button>
        </div>

        <div className="ds-card p-6 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-[#E9FAFC] text-[#0E8FA3] flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <h2 className="text-base font-bold text-[#26324B]">السياسات والضمانات</h2>
          <p className="text-xs text-[#55607A] leading-relaxed">
            اطّلع على الشروط والأحكام وسياسة الخصوصية وسياسة الاستبدال والإرجاع المعتمدة في المنصة.
          </p>
          <button
            type="button"
            onClick={() => navigate('/terms')}
            className="text-xs font-bold text-[#3346D3] hover:underline cursor-pointer"
          >
            مراجعة السياسات
          </button>
        </div>
      </div>

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <HelpCircle className="w-5 h-5 text-[#7657E8]" />
          <h2 className="text-xl font-bold text-[#26324B]">الأسئلة الشائعة</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {faqs.map((f) => (
            <div key={f.q} className="ds-card p-5 space-y-2">
              <h3 className="text-sm font-bold text-[#3346D3]">{f.q}</h3>
              <p className="text-xs text-[#55607A] leading-relaxed">{f.a}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function LegalPage({ type }: { type: 'terms' | 'privacy' | 'return' }) {
  const content = {
    terms: {
      kicker: 'السياسات القانونية',
      title: 'الشروط والأحكام',
      items: [
        'يلتزم التاجر بتقديم بيانات صحيحة عن النشاط التجاري ومواصفات المنتجات والمخزون الفعلي.',
        'يلتزم المسوق بتسجيل طلبات حقيقية لعملاء فعليين وعدم إدخال طلبات وهمية أو مضللة.',
        'تحتفظ الإدارة بحق مراجعة واعتماد أو رفض أي منتج أو حساب تاجر أو مسوق لحماية جودة المنصة.',
        'الأسعار والعمولات وحصة المنصة المثبتة داخل الطلب نهائية ولا تتأثر بأي تعديلات مستقبلية على المنتج.',
        'لا تصبح العمولة متاحة للسحب إلا بعد تسليم الطلب والتحصيل واعتماد التسوية المالية.',
      ],
    },
    privacy: {
      kicker: 'حماية البيانات',
      title: 'سياسة الخصوصية',
      items: [
        'تُستخدم بيانات حساب التاجر والمسوق لإدارة الحسابات والتواصل والتحقق من الهوية وصرف المستحقات المالية.',
        'تُحفظ بيانات العملاء (الاسم، الهاتف، العنوان) بصلاحيات مقيدة بحيث يراها فقط المسوق صاحب الطلب والتاجر المسؤول عن المنتج وإدارة المنصة.',
        'تُطبق قواعد صلاحيات صارمة على مستوى قاعدة البيانات لمنع أي مستخدم من الاطلاع على بيانات مستخدمين أو طلبات لا تخصه.',
        'لا تتم مشاركة البيانات الشخصية مع أي جهة خارجية باستثناء شركات الشحن لتنفيذ توصيل الطلب.',
      ],
    },
    return: {
      kicker: 'الضمان والمرتجعات',
      title: 'سياسة الاستبدال والإرجاع',
      items: [
        'يحق للعميل طلب الاستبدال أو الإرجاع وفق السياسة المعتمدة والموضحة في صفحة كل منتج من قبل التاجر.',
        'في حالة المرتجع أو الإلغاء، يتم تسجيل السبب في سجل الطلب ويُعلّق صرف العمولة أو يُلغى بعد المراجعة.',
        'تتولى الإدارة أو التاجر فحص حالة المنتج المرتجع قبل إغلاق التسوية المالية للطلب.',
      ],
    },
  }[type];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
      <div className="space-y-2">
        <p className="text-xs font-bold text-[#7657E8]">{content.kicker}</p>
        <h1 className="text-3xl font-extrabold text-[#26324B]">{content.title}</h1>
      </div>
      <div className="ds-card p-6 sm:p-8 space-y-4">
        {content.items.map((item, idx) => (
          <p key={idx} className="text-sm text-[#55607A] leading-relaxed flex gap-3">
            <span className="font-mono-num text-[#3346D3] font-bold shrink-0">0{idx + 1}.</span>
            <span>{item}</span>
          </p>
        ))}
      </div>
    </div>
  );
}
