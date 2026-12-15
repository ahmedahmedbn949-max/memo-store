import { collection, doc, getDocs, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { HomepageConfig, StoreSettings } from '../types';

export const HERO_IMAGE_PATH = '/src/assets/images/hero_dropship_showcase_1797344334369.jpg';

export const CATEGORY_IMAGES: Record<string, string> = {
  electronics: '/src/assets/images/cat_smart_electronics_1797344336012.jpg',
  'mobile-accessories': '/src/assets/images/cat_mobile_accessories_1797346353458.jpg',
  'audio-smartwatches': '/src/assets/images/cat_smart_electronics_1797344336012.jpg',
  'home-appliances': '/src/assets/images/cat_home_gadgets_1797344335727.jpg',
  clothing: '/src/assets/images/cat_clothing_fashion_1797346353253.jpg',
  ebooks: '/src/assets/images/cat_ebooks_library_1797346353338.jpg',
  offers: '/src/assets/images/cat_offers_showcase_1797346353487.jpg',
  'smart-electronics': '/src/assets/images/cat_smart_electronics_1797344336012.jpg',
  'home-gadgets': '/src/assets/images/cat_home_gadgets_1797344335727.jpg',
  'personal-care': '/src/assets/images/cat_personal_care_1797344335836.jpg',
  'fitness-gear': '/src/assets/images/cat_fitness_gear_1797344335174.jpg',
  'car-tech': '/src/assets/images/cat_car_tech_1797344335175.jpg',
};

export const DROPSHIPPING_HOMEPAGE_CONFIG: HomepageConfig = {
  heroEyebrowAr: 'MemoStore · الإلكترونيات والملابس والأجهزة المنزلية والكتب الإلكترونية',
  heroTitleAr: 'تسوّق أحدث المنتجات المادية والكتب الإلكترونية في مكان واحد',
  heroSubtitleAr:
    'اكتشف أقسام MemoStore المتكاملة: الإلكترونيات، إكسسوارات الموبايل، السماعات والساعات الذكية، الأجهزة المنزلية، الملابس العصرية، والكتب الإلكترونية — مع شحن للمحافظات والدفع عند الاستلام.',
  heroPrimaryCtaAr: 'تصفح جميع المنتجات',
  heroPrimaryCtaUrl: '/products',
  heroSecondaryCtaAr: 'الكتب الإلكترونية',
  heroSecondaryCtaUrl: '/ebooks',
  heroImageUrl: HERO_IMAGE_PATH,
  showHeroSection: true,
  showPromoBanners: true,
  showCategoriesSection: true,
  categoriesTitleAr: 'أقسام المتجر الرئيسية',
  categoriesSubtitleAr:
    'استكشف الإلكترونيات، إكسسوارات الموبايل، السماعات والساعات الذكية، الأجهزة المنزلية، الملابس، العروض، والكتب الإلكترونية',
  showProductsSection: true,
  productsTitleAr: 'أبرز المنتجات المختارة',
  productsSubtitleAr: 'منتجات أصلية وعملية جاهزة للطلب مع الدفع عند الاستلام وضمان الاستبدال لمدة 14 يوماً',
  showBestSellersSection: true,
  showNewestSection: true,
  showOffersSection: true,
  showEbooksSection: true,
  sectionOrder: ['categories', 'bestsellers', 'newest', 'offers', 'ebooks', 'whyUs', 'reviews', 'faqs'],
  showWhyUsSection: true,
  showReviewsSection: true,
  showFaqsSection: true,
  showContactCtaSection: true,
  contactCtaTitleAr: 'هل تحتاج مساعدة في اختيار المنتج أو الكتاب المناسب؟',
  contactCtaSubtitleAr:
    'تواصل مع فريق خدمة عملاء MemoStore عبر نموذج التواصل أو واتساب للمساعدة في الطلبات ومتابعة الشحن.',
};

export const STORE_MAIN_CATEGORIES = [
  {
    id: 'electronics',
    nameAr: 'الإلكترونيات',
    nameEn: 'Electronics',
    slug: 'electronics',
    descriptionAr: 'هواتف وأجهزة ذكية، شواحن وكابلات، وإكسسوارات تقنية للمكتب والمنزل.',
    imageUrl: CATEGORY_IMAGES['electronics'],
    subcategories: ['هواتف وأجهزة ذكية', 'شواحن وكابلات', 'إكسسوارات تقنية', 'أجهزة إلكترونية متنوعة'],
    sortOrder: 1,
    isActive: true,
  },
  {
    id: 'mobile-accessories',
    nameAr: 'إكسسوارات الموبايل',
    nameEn: 'Mobile Accessories',
    slug: 'mobile-accessories',
    descriptionAr: 'شواحن سريعة، كابلات متينة، حوامل MagSafe، وباور بانك لجميع الهواتف.',
    imageUrl: CATEGORY_IMAGES['mobile-accessories'],
    subcategories: ['شواحن وكابلات', 'باور بانك وحوامل', 'جرابات وحماية'],
    sortOrder: 2,
    isActive: true,
  },
  {
    id: 'audio-smartwatches',
    nameAr: 'السماعات والساعات الذكية',
    nameEn: 'Audio & Smartwatches',
    slug: 'audio-smartwatches',
    descriptionAr: 'ساعات ذكية بشاشات AMOLED وسماعات لاسلكية عازلة للضوضاء ANC.',
    imageUrl: CATEGORY_IMAGES['audio-smartwatches'],
    subcategories: ['سماعات لاسلكية', 'ساعات ذكية', 'مكبرات صوت'],
    sortOrder: 3,
    isActive: true,
  },
  {
    id: 'home-appliances',
    nameAr: 'الأجهزة المنزلية',
    nameEn: 'Home Appliances',
    slug: 'home-appliances',
    descriptionAr: 'أدوات المطبخ، أجهزة منزلية صغيرة، ومستلزمات عملية وحديثة للمنزل.',
    imageUrl: CATEGORY_IMAGES['home-appliances'],
    subcategories: ['أدوات المطبخ', 'أجهزة منزلية صغيرة', 'أدوات منزلية'],
    sortOrder: 4,
    isActive: true,
  },
  {
    id: 'clothing',
    nameAr: 'الملابس',
    nameEn: 'Clothing & Fashion',
    slug: 'clothing',
    descriptionAr: 'ملابس رجالي وحريمي وأطفال وأحذية وحقائب وإكسسوارات عصرية بخامات مختارة.',
    imageUrl: CATEGORY_IMAGES['clothing'],
    subcategories: ['ملابس رجالي', 'ملابس حريمي', 'ملابس أطفال', 'أحذية', 'حقائب وإكسسوارات'],
    sortOrder: 5,
    isActive: true,
  },
];

// Clearly marked sample/test catalog items for optional admin testing only (never forced or treated as real stock).
export const SAMPLE_TEST_PRODUCTS = [
  {
    id: 'sample-watch-amoled-pro',
    nameAr: '[عينة اختبار] ساعة ذكية MemoWatch Pro AMOLED',
    nameEn: 'Sample MemoWatch Pro AMOLED',
    slug: 'sample-watch-amoled-pro',
    shortDescAr: 'منتج تجريبي لاختبار العرض: شاشة AMOLED ساطعة، مكالمات بلوتوث، وبطارية تدوم 7 أيام.',
    fullDescAr:
      'بيانات منتج تجريبي لاختبار صفحة التفاصيل والمعرض والمواصفات الفنية في MemoStore. يمكنك تعديل السعر والمخزون والصور مباشرة من لوحة الإدارة أو حذف هذه العينة عند إضافة منتجاتك الحقيقية.',
    categoryId: 'audio-smartwatches',
    durationLabel: 'أسود × ذهبي · 46mm',
    originalPrice: 2200,
    discountedPrice: 1590,
    costPrice: 1100,
    stockCount: 15,
    inStock: true,
    isFeatured: true,
    isBestSeller: true,
    imageUrl: CATEGORY_IMAGES['audio-smartwatches'],
    images: [CATEGORY_IMAGES['audio-smartwatches'], HERO_IMAGE_PATH],
    logoKey: 'audio-smartwatches',
    features: [
      'شاشة AMOLED 1.43 بوصة بسطوع عالٍ',
      'دعم المكالمات والإشعارات باللغة العربية',
      'مقاومة للماء بمعيار IP68',
      'الدفع عند الاستلام متاح عند الطلب',
    ],
    specs: [
      { label: 'حجم الشاشة', value: '1.43 بوصة AMOLED' },
      { label: 'الاتصال', value: 'Bluetooth 5.3' },
      { label: 'مقاومة الماء', value: 'IP68' },
      { label: 'الشحن', value: 'شاحن مغناطيسي سريع' },
    ],
    variants: [
      { name: 'اللون', options: ['أسود × ذهبي', 'فضي × أسود'] },
      { name: 'المقاس', options: ['46mm', '42mm'] },
    ],
    deliveryNoteAr: 'منتج تجريبي — يتم احتساب الشحن وفقاً لأسعار المحافظات المحددة في لوحة الإدارة.',
    salesCount: 12,
  },
  {
    id: 'sample-anc-earbuds-pro',
    nameAr: '[عينة اختبار] سماعة SoundMax ANC اللاسلكية',
    nameEn: 'Sample SoundMax ANC Earbuds',
    slug: 'sample-anc-earbuds-pro',
    shortDescAr: 'منتج تجريبي: عزل ضوضاء نشط ANC مع ميكروفونات واضحة للمكالمات وبطارية تدوم طويلاً.',
    fullDescAr:
      'بيانات منتج تجريبي لاختبار تجربة السلة والخيارات المتعددة في قسم السماعات والساعات الذكية. عدّل البيانات أو استبدلها بمنتجاتك الفعلية من لوحة الإدارة.',
    categoryId: 'audio-smartwatches',
    durationLabel: 'أسود مطفي · ANC',
    originalPrice: 1250,
    discountedPrice: 850,
    costPrice: 550,
    stockCount: 20,
    inStock: true,
    isFeatured: true,
    isBestSeller: false,
    imageUrl: CATEGORY_IMAGES['audio-smartwatches'],
    images: [CATEGORY_IMAGES['audio-smartwatches']],
    logoKey: 'audio-smartwatches',
    features: [
      'عزل ضوضاء نشط ووضع الشفافية',
      'منفذ شحن Type-C سريع',
      'متوافقة مع جميع هواتف Android وiPhone',
    ],
    specs: [
      { label: 'إصدار البلوتوث', value: 'Bluetooth 5.3' },
      { label: 'منفذ الشحن', value: 'USB Type-C' },
      { label: 'الميكروفون', value: '4 ميكروفونات لعزل الضوضاء' },
    ],
    variants: [{ name: 'اللون', options: ['أسود مطفي', 'أبيض لؤلؤي'] }],
    deliveryNoteAr: 'منتج تجريبي — الدفع عند الاستلام متاح.',
    salesCount: 9,
  },
  {
    id: 'sample-magsafe-powerbank',
    nameAr: '[عينة اختبار] شاحن سيارة وحامل مغناطيسي MagMount 15W',
    nameEn: 'Sample MagMount 15W Mobile Accessory',
    slug: 'sample-magsafe-powerbank',
    shortDescAr: 'منتج تجريبي لإكسسوارات الموبايل: شحن لاسلكي سريع 15W وثبات مغناطيسي قوي.',
    fullDescAr:
      'منتج تجريبي ضمن قسم إكسسوارات الموبايل لعرض البطاقات والخصومات والمواصفات الفنية. يمكن تعديله أو حذفه من لوحة التحكم.',
    categoryId: 'mobile-accessories',
    durationLabel: 'شحن 15W · Type-C',
    originalPrice: 890,
    discountedPrice: 590,
    costPrice: 360,
    stockCount: 18,
    inStock: true,
    isFeatured: true,
    isBestSeller: false,
    imageUrl: CATEGORY_IMAGES['mobile-accessories'],
    images: [CATEGORY_IMAGES['mobile-accessories']],
    logoKey: 'mobile-accessories',
    features: [
      'شحن لاسلكي سريع حتى 15 واط',
      'تثبيت مغناطيسي قوي ومرفق حلقة معدنية',
      'دوران 360 درجة لسهولة الاستخدام',
    ],
    specs: [
      { label: 'القدرة القصوى', value: '15W Fast Wireless' },
      { label: 'المدخل', value: 'USB-C PD' },
      { label: 'الخامة', value: 'سبائك الألومنيوم' },
    ],
    variants: [{ name: 'الإصدار', options: ['أسود', 'تيتانيوم'] }],
    deliveryNoteAr: 'منتج تجريبي — يمكن تحديد سعر الشحن من إعدادات الشحن بالإدارة.',
    salesCount: 7,
  },
  {
    id: 'sample-desk-smart-gadget',
    nameAr: '[عينة اختبار] جهاز إضاءة وشحن مكتبي ذكي SmartHub',
    nameEn: 'Sample SmartHub Electronics',
    slug: 'sample-desk-smart-gadget',
    shortDescAr: 'منتج تجريبي لقسم الإلكترونيات: وحدة إضاءة مكتبية باللمس مع قاعدة شحن لاسلكي.',
    fullDescAr:
      'منتج تجريبي لاختبار قسم الإلكترونيات والبحث والتصفية في المتجر. عدّل أو احذف هذا العنصر في أي وقت من لوحة الإدارة.',
    categoryId: 'electronics',
    durationLabel: 'إضاءة LED · لمس',
    originalPrice: 1100,
    discountedPrice: 780,
    costPrice: 480,
    stockCount: 10,
    inStock: true,
    isFeatured: false,
    isBestSeller: true,
    imageUrl: CATEGORY_IMAGES['electronics'],
    images: [CATEGORY_IMAGES['electronics'], CATEGORY_IMAGES['home-appliances']],
    logoKey: 'electronics',
    features: [
      '3 درجات إضاءة باللمس',
      'تشغيل لاسلكي ببطارية مدمجة',
      'تصميم معدني أسود وذهبي أنيق',
    ],
    specs: [
      { label: 'الطاقة', value: 'USB-C 5V/2A' },
      { label: 'درجات الإضاءة', value: 'دافئ / محايد / أبيض' },
    ],
    variants: [{ name: 'اللون', options: ['أسود × ذهبي', 'برونزي'] }],
    deliveryNoteAr: 'منتج تجريبي للاختبار.',
    salesCount: 6,
  },
  {
    id: 'sample-portable-espresso',
    nameAr: '[عينة اختبار] ماكينة قهوة محمولة HomeBrew 3 في 1',
    nameEn: 'Sample HomeBrew Portable Appliance',
    slug: 'sample-portable-espresso',
    shortDescAr: 'منتج تجريبي للأجهزة المنزلية: تحضير إسبريسو بالضغط العالي مع تسخين ذاتي.',
    fullDescAr:
      'منتج تجريبي لاختبار قسم الأجهزة المنزلية. يدعم عرض الصور المتعددة والمواصفات واختيار الإصدار وإضافته إلى سلة المشتريات.',
    categoryId: 'home-appliances',
    durationLabel: 'ضغط 20 بار · USB-C',
    originalPrice: 2800,
    discountedPrice: 2100,
    costPrice: 1500,
    stockCount: 8,
    inStock: true,
    isFeatured: true,
    isBestSeller: true,
    imageUrl: CATEGORY_IMAGES['home-appliances'],
    images: [CATEGORY_IMAGES['home-appliances'], HERO_IMAGE_PATH],
    logoKey: 'home-appliances',
    features: [
      'ضغط 20 بار لاستخلاص القهوة',
      'تدعم الكبسولات والبن المطحون',
      'خزان ستانلس ستيل سهل التنظيف',
    ],
    specs: [
      { label: 'الضغط', value: '20 Bar' },
      { label: 'الشحن', value: 'Type-C سريع' },
      { label: 'الاستخدام', value: 'كبسولات + بن مطحون' },
    ],
    variants: [{ name: 'اللون', options: ['أسود مطفي', 'رمادي داكن'] }],
    deliveryNoteAr: 'منتج تجريبي — يرجى تأكيد المخزون الفعلي وتكلفة الشحن من لوحة الإدارة.',
    salesCount: 11,
  },
];

export const DROPSHIPPING_BANNERS = [
  {
    id: 'launch-offer',
    titleAr: 'تشكيلة الإلكترونيات والأجهزة المنزلية — الدفع عند الاستلام',
    subtitleAr:
      'اطلب الآن من MemoStore واستفد من العروض والخصومات الحالية مع توصيل للمحافظات وضمان استبدال 14 يوماً.',
    ctaTextAr: 'تصفح العروض والخصومات',
    targetUrl: '/products?offers=true',
    imageUrl: HERO_IMAGE_PATH,
    isActive: true,
    sortOrder: 1,
  },
];

export const DROPSHIPPING_FAQS = [
  {
    id: 'faq-1',
    questionAr: 'ما هي وسيلة الدفع المتاحة في MemoStore؟',
    answerAr:
      'الدفع عند الاستلام (كاش لمندوب الشحن) هو وسيلة الدفع الأساسية لجميع المنتجات المادية في MemoStore بعد فحص واستلام شحنتك.',
    sortOrder: 1,
    isActive: true,
  },
  {
    id: 'faq-2',
    questionAr: 'كيف يتم احتساب تكلفة الشحن لمحافظتي؟',
    answerAr:
      'تُحسب تكلفة الشحن تلقائياً عند إتمام الطلب بناءً على المحافظة والمنطقة المحددة في إعدادات الشحن بالمتجر، وتظهر لك بوضوح قبل تأكيد الطلب.',
    sortOrder: 2,
    isActive: true,
  },
  {
    id: 'faq-3',
    questionAr: 'كيف أتابع حالة طلبي بعد إرساله؟',
    answerAr:
      'يمكنك متابعة حالة طلبك لحظياً عبر صفحة "تتبع الطلب" باستخدام رقم الطلب، بدءاً من حالة جديد وقيد التأكيد وحتى الشحن والتسليم.',
    sortOrder: 3,
    isActive: true,
  },
  {
    id: 'faq-4',
    questionAr: 'ما هي سياسة الاستبدال والاسترجاع؟',
    answerAr:
      'نوفر ضمان فحص واستبدال لمدة 14 يوماً من تاريخ الاستلام ضد أي عيب صناعة أو اختلاف في المواصفات المعلنة.',
    sortOrder: 4,
    isActive: true,
  },
];

export const DEFAULT_PAYMENT_GATEWAYS = [
  {
    id: 'cash-on-delivery',
    nameAr: 'الدفع عند الاستلام (كاش للمندوب)',
    providerType: 'cash_on_delivery' as const,
    accountLabelAr: 'وسيلة السداد الأساسية',
    accountValue: 'الدفع نقداً عند استلام الشحنة',
    instructionsAr:
      'ادفع قيمة الطلب ومصاريف الشحن نقداً لمندوب شركة التوصيل عند استلام الشحنة والتأكد من سلامة المنتج.',
    isActive: true,
    sortOrder: 1,
  },
];

// Non-destructive seeding: ensures the 5 main electronics/appliances/clothing categories & COD gateway exist,
// and optionally creates clearly labeled sample test products without touching orders/users/existing products.
export async function seedSampleElectronicsCatalog(includeSampleProducts = true) {
  const [
    existingCatsSnap,
    existingProdsSnap,
    existingFaqsSnap,
    existingBannersSnap,
    existingGatewaysSnap,
  ] = await Promise.all([
    getDocs(collection(db, 'categories')),
    getDocs(collection(db, 'products')),
    getDocs(collection(db, 'faqs')),
    getDocs(collection(db, 'banners')),
    getDocs(collection(db, 'paymentGateways')),
  ]);

  const existingCatIds = new Set(existingCatsSnap.docs.map((d) => d.id));
  const existingProdIds = new Set(existingProdsSnap.docs.map((d) => d.id));
  const existingFaqIds = new Set(existingFaqsSnap.docs.map((d) => d.id));
  const existingBannerIds = new Set(existingBannersSnap.docs.map((d) => d.id));
  const existingGatewayIds = new Set(existingGatewaysSnap.docs.map((d) => d.id));

  const batch = writeBatch(db);
  const ts = serverTimestamp();
  let phase1Ops = 0;

  for (const cat of STORE_MAIN_CATEGORIES) {
    if (!existingCatIds.has(cat.id)) {
      batch.set(doc(db, 'categories', cat.id), {
        ...cat,
        createdAt: ts,
        updatedAt: ts,
      });
      phase1Ops++;
    }
  }

  for (const banner of DROPSHIPPING_BANNERS) {
    if (!existingBannerIds.has(banner.id)) {
      const { id: bannerId, ...bannerData } = banner;
      batch.set(doc(db, 'banners', bannerId), {
        ...bannerData,
        createdAt: ts,
        updatedAt: ts,
      });
      phase1Ops++;
    }
  }

  for (const faq of DROPSHIPPING_FAQS) {
    if (!existingFaqIds.has(faq.id)) {
      const { id: faqId, ...faqData } = faq;
      batch.set(doc(db, 'faqs', faqId), {
        ...faqData,
        createdAt: ts,
        updatedAt: ts,
      });
      phase1Ops++;
    }
  }

  if (!existingGatewayIds.has('cash-on-delivery')) {
    batch.set(doc(db, 'paymentGateways', 'cash-on-delivery'), {
      ...DEFAULT_PAYMENT_GATEWAYS[0],
      createdAt: ts,
      updatedAt: ts,
    });
    phase1Ops++;
  }

  try {
    if (phase1Ops > 0) {
      await batch.commit();
    }

    if (includeSampleProducts) {
      const productsBatch = writeBatch(db);
      let prodOps = 0;
      for (const prod of SAMPLE_TEST_PRODUCTS) {
        if (!existingProdIds.has(prod.id)) {
          const { id: prodId, ...prodData } = prod;
          productsBatch.set(doc(db, 'products', prodId), {
            ...prodData,
            createdAt: ts,
            updatedAt: ts,
          });
          prodOps++;
        }
      }
      if (prodOps > 0) {
        await productsBatch.commit();
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seed-sample-electronics-catalog');
  }
}

export async function initializeStoreInFirestore() {
  const [
    existingCatsSnap,
    existingProdsSnap,
    existingBannersSnap,
    existingFaqsSnap,
    existingGatewaysSnap,
  ] = await Promise.all([
    getDocs(collection(db, 'categories')),
    getDocs(collection(db, 'products')),
    getDocs(collection(db, 'banners')),
    getDocs(collection(db, 'faqs')),
    getDocs(collection(db, 'paymentGateways')),
  ]);

  const catCreatedAt = new Map(existingCatsSnap.docs.map((d) => [d.id, d.data().createdAt]));
  const prodCreatedAt = new Map(existingProdsSnap.docs.map((d) => [d.id, d.data().createdAt]));
  const bannerCreatedAt = new Map(existingBannersSnap.docs.map((d) => [d.id, d.data().createdAt]));
  const faqCreatedAt = new Map(existingFaqsSnap.docs.map((d) => [d.id, d.data().createdAt]));
  const gatewayCreatedAt = new Map(existingGatewaysSnap.docs.map((d) => [d.id, d.data().createdAt]));

  const batch = writeBatch(db);
  const ts = serverTimestamp();

  for (const cat of STORE_MAIN_CATEGORIES) {
    batch.set(doc(db, 'categories', cat.id), {
      ...cat,
      createdAt: catCreatedAt.get(cat.id) ?? ts,
      updatedAt: ts,
    });
  }

  for (const banner of DROPSHIPPING_BANNERS) {
    const { id: bannerId, ...bannerData } = banner;
    batch.set(doc(db, 'banners', bannerId), {
      ...bannerData,
      createdAt: bannerCreatedAt.get(bannerId) ?? ts,
      updatedAt: ts,
    });
  }

  for (const faq of DROPSHIPPING_FAQS) {
    const { id: faqId, ...faqData } = faq;
    batch.set(doc(db, 'faqs', faqId), {
      ...faqData,
      createdAt: faqCreatedAt.get(faqId) ?? ts,
      updatedAt: ts,
    });
  }

  batch.set(doc(db, 'settings', 'store'), {
    storeName: 'MemoStore',
    announcementAr: 'أهلاً بك في MemoStore — إلكترونيات وإكسسوارات وأجهزة منزلية مع الدفع عند الاستلام',
    showAnnouncement: true,
    vodafoneCashNumber: '01000000000',
    instaPayHandle: 'memostore@instapay',
    otherWalletsInfo: 'الدفع عند الاستلام هو وسيلة الدفع الأساسية لجميع الطلبات.',
    whatsappNumber: '201000000000',
    supportEmail: 'support@memostore.eg',
    facebookUrl: '',
    instagramUrl: '',
    tiktokUrl: '',
    gaMeasurementId: '',
    metaPixelId: '',
    updatedAt: ts,
  });

  batch.set(doc(db, 'homepageConfigs', 'main'), {
    ...DROPSHIPPING_HOMEPAGE_CONFIG,
    updatedAt: ts,
  });

  batch.set(doc(db, 'shippingConfigs', 'main'), {
    freeShippingEnabled: false,
    freeShippingThreshold: 0,
    defaultShippingCost: 0,
    notesAr: 'قم بتحديد تكلفة الشحن لكل محافظة من قسم إعدادات الشحن في لوحة الإدارة.',
    updatedAt: ts,
  });

  for (const gw of DEFAULT_PAYMENT_GATEWAYS) {
    batch.set(doc(db, 'paymentGateways', gw.id), {
      ...gw,
      createdAt: gatewayCreatedAt.get(gw.id) ?? ts,
      updatedAt: ts,
    });
  }

  try {
    await batch.commit();

    const productsBatch = writeBatch(db);
    for (const prod of SAMPLE_TEST_PRODUCTS) {
      const { id: prodId, ...prodData } = prod;
      productsBatch.set(doc(db, 'products', prodId), {
        ...prodData,
        createdAt: prodCreatedAt.get(prodId) ?? ts,
        updatedAt: ts,
      });
    }
    await productsBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch-init-store');
  }
}

// Non-destructive preset update: adds the 5 core categories & COD settings without wiping existing orders, users, ebooks, or custom products.
export async function applyDropshippingStorePreset(preserveSettings?: StoreSettings) {
  await seedSampleElectronicsCatalog(false);

  const batch = writeBatch(db);
  const ts = serverTimestamp();

  batch.set(doc(db, 'homepageConfigs', 'main'), {
    ...DROPSHIPPING_HOMEPAGE_CONFIG,
    updatedAt: ts,
  });

  const safeStr = (val: string | undefined, fallback: string, minLen: number, maxLen: number) => {
    const trimmed = (val || '').trim();
    if (trimmed.length >= minLen) return trimmed.slice(0, maxLen);
    return fallback;
  };

  batch.set(doc(db, 'settings', 'store'), {
    storeName: safeStr(preserveSettings?.storeName, 'MemoStore', 2, 60),
    announcementAr: 'أهلاً بك في MemoStore — إلكترونيات وإكسسوارات وأجهزة منزلية مع الدفع عند الاستلام',
    showAnnouncement: true,
    vodafoneCashNumber: safeStr(preserveSettings?.vodafoneCashNumber, '01000000000', 6, 25),
    instaPayHandle: safeStr(preserveSettings?.instaPayHandle, 'memostore@instapay', 2, 80),
    otherWalletsInfo: 'الدفع عند الاستلام هو وسيلة الدفع الأساسية لجميع الطلبات.',
    whatsappNumber: safeStr(preserveSettings?.whatsappNumber, '201000000000', 6, 25),
    supportEmail: safeStr(preserveSettings?.supportEmail, 'support@memostore.eg', 3, 160),
    facebookUrl: (preserveSettings?.facebookUrl || '').slice(0, 240),
    instagramUrl: (preserveSettings?.instagramUrl || '').slice(0, 240),
    tiktokUrl: (preserveSettings?.tiktokUrl || '').slice(0, 240),
    gaMeasurementId: (preserveSettings?.gaMeasurementId || '').slice(0, 40),
    metaPixelId: (preserveSettings?.metaPixelId || '').slice(0, 40),
    updatedAt: ts,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'apply-dropshipping-preset');
  }
}

export async function seedDefaultPaymentGateways() {
  const existingGatewaysSnap = await getDocs(collection(db, 'paymentGateways'));
  const gatewayCreatedAt = new Map(existingGatewaysSnap.docs.map((d) => [d.id, d.data().createdAt]));

  const batch = writeBatch(db);
  const ts = serverTimestamp();
  for (const gw of DEFAULT_PAYMENT_GATEWAYS) {
    batch.set(doc(db, 'paymentGateways', gw.id), {
      ...gw,
      createdAt: gatewayCreatedAt.get(gw.id) ?? ts,
      updatedAt: ts,
    });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch-init-gateways');
  }
}

export const DROPSHIPPING_CATEGORIES = STORE_MAIN_CATEGORIES;
export const DROPSHIPPING_PRODUCTS = SAMPLE_TEST_PRODUCTS;
