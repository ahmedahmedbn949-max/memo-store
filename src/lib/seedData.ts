import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

export const HERO_IMAGE_PATH = '/src/assets/images/hero_memostore_showcase_1795953813153.jpg';

export const CATEGORY_IMAGES: Record<string, string> = {
  'ai-tools': '/src/assets/images/cat_ai_tools_1795953812585.jpg',
  'design-software': '/src/assets/images/cat_design_creative_1795953813768.jpg',
  'productivity-tools': '/src/assets/images/cat_productivity_1795953815061.jpg',
  'entertainment': '/src/assets/images/cat_entertainment_1795953815144.jpg',
  'educational-platforms': '/src/assets/images/cat_education_1795953814989.jpg',
  'digital-services': '/src/assets/images/hero_memostore_showcase_1795953813153.jpg',
};

export async function initializeStoreInFirestore() {
  const batch = writeBatch(db);
  const ts = serverTimestamp();

  const categories = [
    {
      id: 'ai-tools',
      nameAr: 'أدوات الذكاء الاصطناعي',
      nameEn: 'AI Tools Subscriptions',
      slug: 'ai-tools',
      descriptionAr: 'اشتراكات أدوات الذكاء الاصطناعي التوليدي والبرمجة والبحث الاحترافي.',
      imageUrl: CATEGORY_IMAGES['ai-tools'],
      sortOrder: 1,
      isActive: true,
    },
    {
      id: 'design-software',
      nameAr: 'برامج التصميم والمونتاج',
      nameEn: 'Design Software',
      slug: 'design-software',
      descriptionAr: 'حزم التصميم الجرافيكي، تعديل الصور والفيديو، والمنصات الإبداعية.',
      imageUrl: CATEGORY_IMAGES['design-software'],
      sortOrder: 2,
      isActive: true,
    },
    {
      id: 'productivity-tools',
      nameAr: 'أدوات الإنتاجية والأعمال',
      nameEn: 'Productivity Tools',
      slug: 'productivity-tools',
      descriptionAr: 'برامج الأوفيس، إدارة المشاريع، والتخزين السحابي للأفراد والشركات.',
      imageUrl: CATEGORY_IMAGES['productivity-tools'],
      sortOrder: 3,
      isActive: true,
    },
    {
      id: 'entertainment',
      nameAr: 'اشتراكات الترفيه والمشاهدة',
      nameEn: 'Entertainment Subscriptions',
      slug: 'entertainment',
      descriptionAr: 'منصات البث بدقة 4K والموسيقى بدون إعلانات بأعلى جودة.',
      imageUrl: CATEGORY_IMAGES['entertainment'],
      sortOrder: 4,
      isActive: true,
    },
    {
      id: 'educational-platforms',
      nameAr: 'المنصات التعليمية',
      nameEn: 'Educational Platforms',
      slug: 'educational-platforms',
      descriptionAr: 'اشتراكات الدورات التدريبية المعتمدة وتطوير المهارات المهنية.',
      imageUrl: CATEGORY_IMAGES['educational-platforms'],
      sortOrder: 5,
      isActive: true,
    },
    {
      id: 'digital-services',
      nameAr: 'الخدمات والتراخيص الرقمية',
      nameEn: 'Digital Services',
      slug: 'digital-services',
      descriptionAr: 'تراخيص أنظمة التشغيل الأصلية، خدمات الحماية، والبطاقات الرقمية.',
      imageUrl: CATEGORY_IMAGES['digital-services'],
      sortOrder: 6,
      isActive: true,
    },
  ];

  for (const cat of categories) {
    batch.set(doc(db, 'categories', cat.id), {
      ...cat,
      createdAt: ts,
      updatedAt: ts,
    });
  }

  const products = [
    {
      id: 'chatgpt-plus-1m',
      nameAr: 'اشتراك ChatGPT Plus الشخصي',
      nameEn: 'ChatGPT Plus Private',
      slug: 'chatgpt-plus-1m',
      shortDescAr: 'تفعيل رسمي لحسابك الشخصي مع وصول كامل لأحدث نماذج GPT وتحليل البيانات.',
      fullDescAr: 'احصل على ترقية رسمية ومضمونة لحسابك الشخصي في ChatGPT Plus لمدة شهر كامل، مع سرعة استجابة فائقة وأولوية الوصول للمميزات الجديدة وإنشاء الصور.',
      categoryId: 'ai-tools',
      durationLabel: 'شهر واحد',
      originalPrice: 1150,
      discountedPrice: 890,
      stockCount: 45,
      inStock: true,
      isFeatured: true,
      isBestSeller: true,
      imageUrl: CATEGORY_IMAGES['ai-tools'],
      logoKey: 'chatgpt',
      features: ['تفعيل على بريدك الشخصي', 'وصول كامل لأحدث النماذج', 'دعم إنشاء الصور والملفات', 'ضمان كامل طوال المدة'],
      deliveryNoteAr: 'يتم التفعيل خلال 15 إلى 60 دقيقة بعد تأكيد الدفع.',
      salesCount: 142,
    },
    {
      id: 'midjourney-pro-1m',
      nameAr: 'اشتراك Midjourney الاحترافي',
      nameEn: 'Midjourney Standard',
      slug: 'midjourney-pro-1m',
      shortDescAr: 'توليد صور احترافية بالذكاء الاصطناعي بأعلى دقة تجارية.',
      fullDescAr: 'اشتراك شهري في منصة Midjourney لتصميم الصور الإبداعية والملصقات الإعلانية بجودة استوديو احترافية.',
      categoryId: 'ai-tools',
      durationLabel: 'شهر واحد',
      originalPrice: 1650,
      discountedPrice: 1290,
      stockCount: 25,
      inStock: true,
      isFeatured: true,
      isBestSeller: false,
      imageUrl: CATEGORY_IMAGES['ai-tools'],
      logoKey: 'midjourney',
      features: ['ساعات توليد سريعة Fast GPU', 'جودة فائقة وتفاصيل دقيقة', 'استخدام تجاري مرخص', 'دعم فني مستمر'],
      deliveryNoteAr: 'يتم تسليم بيانات الوصول عبر تتبع الطلب فور مراجعة الدفع.',
      salesCount: 64,
    },
    {
      id: 'adobe-cc-all-apps-1m',
      nameAr: 'حزمة Adobe Creative Cloud الكاملة',
      nameEn: 'Adobe Creative Cloud',
      slug: 'adobe-cc-all-apps-1m',
      shortDescAr: 'أكثر من 20 برنامج أدوبي أصلي تشمل Photoshop وPremiere وIllustrator.',
      fullDescAr: 'تفعيل رسمي لحزمة Adobe Creative Cloud على بريدك الإلكتروني الشخصي مع مساحة تخزين سحابية 100 جيجابايت ومميزات الذكاء الاصطناعي Firefly.',
      categoryId: 'design-software',
      durationLabel: 'شهر واحد',
      originalPrice: 1950,
      discountedPrice: 750,
      stockCount: 38,
      inStock: true,
      isFeatured: true,
      isBestSeller: true,
      imageUrl: CATEGORY_IMAGES['design-software'],
      logoKey: 'adobe',
      features: ['تفعيل رسمي على إيميلك الشخصي', 'يشمل Photoshop وIllustrator وPremiere', 'يدعم جهازي كمبيوتر', 'مساحة سحابية 100GB'],
      deliveryNoteAr: 'تفعيل مباشر عبر دعوة رسمية على بريدك المسجل.',
      salesCount: 185,
    },
    {
      id: 'canva-pro-1y',
      nameAr: 'اشتراك Canva Pro السنوي',
      nameEn: 'Canva Pro Annual',
      slug: 'canva-pro-1y',
      shortDescAr: 'فتح جميع القوالب والخطوط الاحترافية وأدوات إزالة الخلفية لمدة سنة.',
      fullDescAr: 'ترقية رسمية لحسابك الحالي في Canva Pro لمدة عام كامل مع كامل الصلاحيات الإبداعية وتصميمات السوشيال ميديا.',
      categoryId: 'design-software',
      durationLabel: 'سنة كاملة',
      originalPrice: 1200,
      discountedPrice: 350,
      stockCount: 120,
      inStock: true,
      isFeatured: false,
      isBestSeller: true,
      imageUrl: CATEGORY_IMAGES['design-software'],
      logoKey: 'canva',
      features: ['تفعيل على حسابك الشخصي', 'إزالة الخلفيات بضغطة زر', 'ملايين القوالب والصور المدفوعة', 'ضمان 12 شهر'],
      deliveryNoteAr: 'تفعيل فوري بعد تأكيد تحويل فودافون كاش أو إنستاباي.',
      salesCount: 310,
    },
    {
      id: 'microsoft-365-1y',
      nameAr: 'اشتراك Microsoft 365 Family + 1TB',
      nameEn: 'Microsoft 365 Personal 1Y',
      slug: 'microsoft-365-1y',
      shortDescAr: 'برامج Word وExcel وPowerPoint الأصلية مع 1 تيرابايت OneDrive.',
      fullDescAr: 'ترخيص رسمي لمدة سنة كاملة لبرامج أوفيس المكتبية والسحابية مع حماية متقدمة ومساحة 1TB على حسابك الشخصي.',
      categoryId: 'productivity-tools',
      durationLabel: 'سنة كاملة',
      originalPrice: 1800,
      discountedPrice: 690,
      stockCount: 60,
      inStock: true,
      isFeatured: true,
      isBestSeller: false,
      imageUrl: CATEGORY_IMAGES['productivity-tools'],
      logoKey: 'microsoft',
      features: ['يعمل على Windows وMac والهاتف', 'تفعيل رسمي على بريدك', '1 تيرابايت تخزين سحابي OneDrive', 'تحديثات أمنية مستمرة'],
      deliveryNoteAr: 'تفعيل عبر دعوة رسمية مباشرة على حساب مايكروسوفت الخاص بك.',
      salesCount: 95,
    },
    {
      id: 'notion-plus-1y',
      nameAr: 'اشتراك Notion Plus السنوي',
      nameEn: 'Notion Plus Annual',
      slug: 'notion-plus-1y',
      shortDescAr: 'إدارة المشاريع والمهام والملفات بلا حدود للفرق والأفراد.',
      fullDescAr: 'تفعيل باقة Notion Plus لرفع ملفات غير محدودة وإنشاء قواعد بيانات متقدمة ومشاركة صفحات احترافية.',
      categoryId: 'productivity-tools',
      durationLabel: 'سنة كاملة',
      originalPrice: 2400,
      discountedPrice: 950,
      stockCount: 30,
      inStock: true,
      isFeatured: false,
      isBestSeller: false,
      imageUrl: CATEGORY_IMAGES['productivity-tools'],
      logoKey: 'notion',
      features: ['رفع ملفات بحجم غير محدود', 'سجل تعديلات حتى 30 يوماً', 'مشاركة غير محدودة للضيوف', 'ضمان طوال فترة الاشتراك'],
      deliveryNoteAr: 'تفعيل مباشر وآمن مع إرشادات التشغيل.',
      salesCount: 41,
    },
    {
      id: 'netflix-4k-1m',
      nameAr: 'اشتراك Netflix Ultra HD 4K',
      nameEn: 'Netflix 4K Private Profile',
      slug: 'netflix-4k-1m',
      shortDescAr: 'ملف خاص برقم سري بجودة 4K Ultra HD يعمل على الشاشات والهواتف.',
      fullDescAr: 'استمتع بمشاهدة مكتبة Netflix كاملة بأعلى دقة 4K HDR عبر ملف مستقل خاص بك ومغلق برمز PIN طوال الشهر.',
      categoryId: 'entertainment',
      durationLabel: 'شهر واحد',
      originalPrice: 380,
      discountedPrice: 240,
      stockCount: 85,
      inStock: true,
      isFeatured: true,
      isBestSeller: true,
      imageUrl: CATEGORY_IMAGES['entertainment'],
      logoKey: 'netflix',
      features: ['ملف خاص مستقل برمز PIN', 'جودة بث 4K Ultra HD', 'يعمل على التلفزيون الذكي والهاتف', 'ضمان عدم الانقطاع'],
      deliveryNoteAr: 'يتم تسليم بيانات الدخول ورقم الملف فور تأكيد الدفع.',
      salesCount: 274,
    },
    {
      id: 'coursera-plus-1y',
      nameAr: 'اشتراك Coursera Plus السنوي',
      nameEn: 'Coursera Plus 1 Year',
      slug: 'coursera-plus-1y',
      shortDescAr: 'وصول غير محدود لأكثر من 7000 دورة وشهادة مهنية معتمدة.',
      fullDescAr: 'احصل على اشتراك سنوي على بريدك الشخصي في Coursera Plus مع شهادات من كبرى الجامعات والشركات العالمية.',
      categoryId: 'educational-platforms',
      durationLabel: 'سنة كاملة',
      originalPrice: 4500,
      discountedPrice: 1850,
      stockCount: 22,
      inStock: true,
      isFeatured: true,
      isBestSeller: false,
      imageUrl: CATEGORY_IMAGES['educational-platforms'],
      logoKey: 'coursera',
      features: ['أكثر من 7000 كورس وشهادة معتمدة', 'شهادات باسمك الكامل', 'تفعيل رسمي على بريدك', 'دعم طوال العام'],
      deliveryNoteAr: 'يتم إرسال دعوة التفعيل الرسمية إلى بريدك الإلكتروني.',
      salesCount: 53,
    },
    {
      id: 'windows-11-pro-key',
      nameAr: 'مفتاح تفعيل Windows 11 Pro الأصلي',
      nameEn: 'Windows 11 Pro Retail Key',
      slug: 'windows-11-pro-key',
      shortDescAr: 'مفتاح تفعيل أصلي مدى الحياة للربط الدائم بجهازك.',
      fullDescAr: 'ترخيص رقمي أصلي 100% لنظام Windows 11 Pro يدعم التحديثات الرسمية والنسخ العربية والإنجليزية.',
      categoryId: 'digital-services',
      durationLabel: 'مدى الحياة',
      originalPrice: 750,
      discountedPrice: 390,
      stockCount: 95,
      inStock: true,
      isFeatured: false,
      isBestSeller: true,
      imageUrl: CATEGORY_IMAGES['digital-services'],
      logoKey: 'windows',
      features: ['مفتاح رقمي أصلي 25 حرفاً', 'يدعم التحديثات الرسمية من مايكروسوفت', 'تسليم نصي مباشر', 'ضمان التفعيل'],
      deliveryNoteAr: 'يُرسل المفتاح الرقمي مع خطوات التفعيل عبر صفحة تتبع الطلب.',
      salesCount: 162,
    },
  ];

  for (const prod of products) {
    batch.set(doc(db, 'products', prod.id), {
      ...prod,
      createdAt: ts,
      updatedAt: ts,
    });
  }

  batch.set(doc(db, 'coupons', 'MEMO10'), {
    code: 'MEMO10',
    discountType: 'percent',
    discountValue: 10,
    minOrderAmount: 200,
    maxUses: 500,
    usedCount: 0,
    isActive: true,
    expiresAt: '2027-12-31',
    createdAt: ts,
    updatedAt: ts,
  });

  batch.set(doc(db, 'banners', 'launch-offer'), {
    titleAr: 'خصم خاص 10% على أول طلب بكود MEMO10',
    subtitleAr: 'استمتع بأفضل أسعار الاشتراكات الرقمية في مصر مع دفع آمن عبر فودافون كاش وإنستاباي.',
    ctaTextAr: 'استكشف العروض',
    targetUrl: '/products?offers=true',
    imageUrl: HERO_IMAGE_PATH,
    isActive: true,
    sortOrder: 1,
    createdAt: ts,
    updatedAt: ts,
  });

  const faqs = [
    {
      id: 'faq-1',
      questionAr: 'كيف أستلم الاشتراك الرقمي بعد الدفع؟',
      answerAr: 'بعد إتمام التحويل وإرفاق رقم المرجع أو صورة الإيصال، يقوم فريقنا بمراجعة العملية يدوياً وتحديث حالة طلبك، ثم تظهر بيانات التفعيل أو الحساب مباشرة في صفحة تتبع الطلب ويصلك إشعار فوري.',
      sortOrder: 1,
      isActive: true,
    },
    {
      id: 'faq-2',
      questionAr: 'ما هي طرق الدفع المتاحة في مصر؟',
      answerAr: 'ندعم التحويل عبر فودافون كاش، إنستاباي (InstaPay)، والمحافظ الإلكترونية المصرية (اتصالات كاش، أورنج كاش، WE Pay) مع تأكيد يدوي موثوق لضمان حقك.',
      sortOrder: 2,
      isActive: true,
    },
    {
      id: 'faq-3',
      questionAr: 'هل الاشتراكات أصلية ومضمونة طوال المدة؟',
      answerAr: 'نعم، جميع اشتراكات MemoStore أصلية ومفحوصة بدقة، وتأتي بضمان كامل طوال مدة الاشتراك المعلنة مع دعم فني مباشر عبر واتساب.',
      sortOrder: 3,
      isActive: true,
    },
    {
      id: 'faq-4',
      questionAr: 'كم يستغرق تأكيد الدفع وتسليم الاشتراك؟',
      answerAr: 'تتم مراجعة المدفوعات اليدوية وتسليم بيانات الاشتراك عادةً خلال 10 إلى 45 دقيقة في ساعات العمل اليومية.',
      sortOrder: 4,
      isActive: true,
    },
  ];

  for (const faq of faqs) {
    batch.set(doc(db, 'faqs', faq.id), {
      ...faq,
      createdAt: ts,
      updatedAt: ts,
    });
  }

  batch.set(doc(db, 'settings', 'store'), {
    storeName: 'MemoStore',
    announcementAr: 'خصم 10% لفترة محدودة باستخدام كود MEMO10 على جميع الاشتراكات',
    showAnnouncement: true,
    vodafoneCashNumber: '01000000000',
    instaPayHandle: 'memostore@instapay',
    otherWalletsInfo: 'ندعم اتصالات كاش وأورنج كاش وWE Pay على نفس الرقم المخصص بعد التأكيد.',
    whatsappNumber: '201000000000',
    supportEmail: 'support@memostore.eg',
    facebookUrl: 'https://facebook.com',
    instagramUrl: 'https://instagram.com',
    tiktokUrl: 'https://tiktok.com',
    gaMeasurementId: '',
    metaPixelId: '',
    updatedAt: ts,
  });

  for (const gw of DEFAULT_PAYMENT_GATEWAYS) {
    batch.set(doc(db, 'paymentGateways', gw.id), {
      ...gw,
      createdAt: ts,
      updatedAt: ts,
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch-init-store');
  }
}

export const DEFAULT_PAYMENT_GATEWAYS = [
  {
    id: 'vodafone-cash',
    nameAr: 'فودافون كاش (Vodafone Cash)',
    providerType: 'vodafone_cash' as const,
    accountLabelAr: 'رقم محفظة فودافون كاش',
    accountValue: '01000000000',
    instructionsAr: 'قم بتحويل المبلغ إلى رقم المحفظة ثم أدخل رقم هاتفك المحول منه وأرفق صورة الإيصال أو رقم المرجع.',
    isActive: true,
    sortOrder: 1,
  },
  {
    id: 'instapay',
    nameAr: 'إنستاباي (InstaPay)',
    providerType: 'instapay' as const,
    accountLabelAr: 'عنوان الدفع InstaPay',
    accountValue: 'memostore@instapay',
    instructionsAr: 'حوّل عبر تطبيق InstaPay إلى العنوان أعلاه وأرفق لقطة شاشة لإتمام المراجعة اليدوية.',
    isActive: true,
    sortOrder: 2,
  },
  {
    id: 'e-wallets',
    nameAr: 'محافظ إلكترونية أخرى (اتصالات / أورنج / WE)',
    providerType: 'e_wallet' as const,
    accountLabelAr: 'رقم استلام المحافظ الإلكترونية',
    accountValue: '01000000000',
    instructionsAr: 'يدعم التحويل من أي محفظة إلكترونية داخل مصر مع إرفاق رقم المرجع.',
    isActive: true,
    sortOrder: 3,
  },
];

export async function seedDefaultPaymentGateways() {
  const batch = writeBatch(db);
  const ts = serverTimestamp();
  for (const gw of DEFAULT_PAYMENT_GATEWAYS) {
    batch.set(doc(db, 'paymentGateways', gw.id), {
      ...gw,
      createdAt: ts,
      updatedAt: ts,
    });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch-init-gateways');
  }
}

