import { COUPON_REGEX, EGYPT_PHONE_REGEX, SCHEMA_LIMITS, SLUG_REGEX } from '../types';

export function clampStr(val: string, max: number): string {
  return val.trim().slice(0, max);
}

export function isValidSlugStr(val: string): boolean {
  return val.length >= 2 && val.length <= SCHEMA_LIMITS.SLUG_MAX && SLUG_REGEX.test(val);
}

export function isValidCouponStr(val: string): boolean {
  return val.length >= 2 && val.length <= SCHEMA_LIMITS.COUPON_MAX && COUPON_REGEX.test(val);
}

export function isValidEgyptPhone(phone: string): boolean {
  const cleaned = phone.replace(/[\s-]/g, '');
  return cleaned.length >= 8 && cleaned.length <= 20 && EGYPT_PHONE_REGEX.test(cleaned);
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && email.trim().length <= SCHEMA_LIMITS.EMAIL_MAX;
}

export function sanitizeHref(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '#';
  if (trimmed.startsWith('/') || trimmed.startsWith('#')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return trimmed;
    }
  } catch {
    return '#';
  }
  return '#';
}

export function sanitizeImageSrc(src: string): string {
  const trimmed = src.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/')) return trimmed;
  if (trimmed.startsWith('data:image/jpeg;base64,') || trimmed.startsWith('data:image/png;base64,') || trimmed.startsWith('data:image/webp;base64,')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return trimmed;
    }
  } catch {
    return '';
  }
  return '';
}

export function formatEGP(amount: number): string {
  const rounded = Math.round(amount);
  return `${rounded.toLocaleString('ar-EG')} ج.م`;
}

export function formatTimestampAr(ts: unknown): string {
  if (!ts) return '—';
  try {
    const date =
      typeof (ts as { toDate?: () => Date }).toDate === 'function'
        ? (ts as { toDate: () => Date }).toDate()
        : new Date(ts as string | number);
    if (Number.isNaN(date.getTime())) return '—';
    return new Intl.DateTimeFormat('ar-EG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return '—';
  }
}

export function generateOrderNumber(): string {
  const year = new Date().getFullYear();
  const rand = Math.floor(100000 + Math.random() * 900000);
  return `MS-${year}-${rand}`;
}

export function toSlug(input: string): string {
  const ascii = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return ascii || `item-${Date.now().toString(36)}`;
}

export function normalizeEgyptWhatsApp(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0020')) {
    return digits.slice(2);
  }
  if (digits.startsWith('01') && digits.length === 11) {
    return `2${digits}`;
  }
  return digits;
}

export function buildWhatsAppUrl(rawNumber: string, message: string): string {
  const normalized = normalizeEgyptWhatsApp(rawNumber);
  if (!normalized) return '#';
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export function getActiveWhatsAppContacts(
  primaryNumber: string,
  extraNumbers: { id: string; labelAr: string; phoneNumber: string; departmentAr: string; isActive: boolean }[]
): { id: string; labelAr: string; phoneNumber: string; departmentAr: string }[] {
  const seen = new Set<string>();
  const result: { id: string; labelAr: string; phoneNumber: string; departmentAr: string }[] = [];

  for (const item of extraNumbers) {
    if (!item.isActive) continue;
    const norm = normalizeEgyptWhatsApp(item.phoneNumber);
    if (norm.length >= 8 && !seen.has(norm)) {
      seen.add(norm);
      result.push({
        id: item.id,
        labelAr: item.labelAr,
        phoneNumber: norm,
        departmentAr: item.departmentAr,
      });
    }
  }

  const primaryNorm = normalizeEgyptWhatsApp(primaryNumber);
  if (primaryNorm.length >= 8 && !seen.has(primaryNorm)) {
    result.unshift({
      id: 'primary',
      labelAr: 'الدعم الرئيسي',
      phoneNumber: primaryNorm,
      departmentAr: 'خدمة العملاء والطلبات',
    });
  }

  return result;
}

export const EGYPT_GOVERNORATE_NAMES: string[] = [
  'القاهرة',
  'الجيزة',
  'الإسكندرية',
  'القليوبية',
  'الشرقية',
  'الدقهلية',
  'الغربية',
  'المنوفية',
  'البحيرة',
  'كفر الشيخ',
  'دمياط',
  'بورسعيد',
  'الإسماعيلية',
  'السويس',
  'الفيوم',
  'بني سويف',
  'المنيا',
  'أسيوط',
  'سوهاج',
  'قنا',
  'الأقصر',
  'أسوان',
  'البحر الأحمر',
  'مطروح',
  'الوادي الجديد',
  'جنوب سيناء',
  'شمال سيناء',
];

export const EGYPT_GOVERNORATES = EGYPT_GOVERNORATE_NAMES.map((name) => ({ name }));

export interface ShippingCalculationResult {
  fee: number;
  etaDays: string;
  isFree: boolean;
  isConfigured: boolean;
  zoneName: string;
}

export function calcShippingFromZones(
  governorate: string,
  subtotal: number,
  hasPhysicalItems: boolean,
  shippingZones: {
    nameAr: string;
    shippingCost: number;
    etaDays: string;
    isActive: boolean;
  }[],
  shippingConfig?: {
    freeShippingEnabled: boolean;
    freeShippingThreshold: number;
    defaultShippingCost: number;
  } | null
): ShippingCalculationResult {
  if (!hasPhysicalItems) {
    return {
      fee: 0,
      etaDays: 'تسليم رقمي فوري',
      isFree: true,
      isConfigured: true,
      zoneName: '',
    };
  }

  const activeZones = shippingZones.filter((z) => z.isActive);
  const normalizedGov = governorate.trim();
  const matchedZone = activeZones.find((z) => z.nameAr.trim() === normalizedGov);

  const hasConfigDefault =
    typeof shippingConfig?.defaultShippingCost === 'number' &&
    shippingConfig.defaultShippingCost > 0;
  const isConfigured = Boolean(matchedZone) || hasConfigDefault;

  const rawFee = matchedZone
    ? Math.max(0, Math.round(matchedZone.shippingCost))
    : Math.max(0, Math.round(shippingConfig?.defaultShippingCost || 0));

  const etaDays =
    matchedZone?.etaDays?.trim() ||
    (isConfigured ? 'وفقاً لسياسة التوصيل' : 'تُحدد تكلفة الشحن من لوحة الإدارة');

  if (
    shippingConfig?.freeShippingEnabled &&
    shippingConfig.freeShippingThreshold > 0 &&
    subtotal >= shippingConfig.freeShippingThreshold
  ) {
    return {
      fee: 0,
      etaDays,
      isFree: true,
      isConfigured: true,
      zoneName: matchedZone?.nameAr || normalizedGov,
    };
  }

  return {
    fee: rawFee,
    etaDays,
    isFree: isConfigured && rawFee === 0,
    isConfigured,
    zoneName: matchedZone?.nameAr || normalizedGov,
  };
}

export const STORE_SUBCATEGORIES: Record<string, string[]> = {
  clothing: ['ملابس رجالي', 'ملابس حريمي', 'ملابس أطفال', 'أحذية', 'حقائب وإكسسوارات'],
  electronics: ['هواتف وأجهزة ذكية', 'شواحن وكابلات', 'إكسسوارات تقنية', 'أجهزة إلكترونية متنوعة'],
  'home-appliances': ['أدوات المطبخ', 'أجهزة منزلية صغيرة', 'أدوات منزلية'],
  'mobile-accessories': ['شواحن وكابلات', 'باور بانك وحوامل', 'جرابات وحماية'],
  'audio-smartwatches': ['سماعات لاسلكية', 'ساعات ذكية', 'مكبرات صوت'],
};

export const EBOOK_CATEGORIES_LIST: string[] = [
  'التسويق الإلكتروني',
  'الذكاء الاصطناعي',
  'التجارة الإلكترونية',
  'تطوير الذات',
  'العمل الحر',
];

export const DEFAULT_HOMEPAGE_SECTION_ORDER = [
  'categories',
  'bestsellers',
  'newest',
  'offers',
  'ebooks',
  'whyUs',
  'reviews',
  'faqs',
] as const;

export const HOMEPAGE_SECTION_META: {
  key: (typeof DEFAULT_HOMEPAGE_SECTION_ORDER)[number];
  labelAr: string;
}[] = [
  { key: 'categories', labelAr: 'أقسام المتجر الثمانية' },
  { key: 'bestsellers', labelAr: 'المنتجات الأكثر مبيعًا' },
  { key: 'newest', labelAr: 'أحدث المنتجات' },
  { key: 'offers', labelAr: 'العروض والخصومات' },
  { key: 'ebooks', labelAr: 'الكتب الإلكترونية المميزة' },
  { key: 'whyUs', labelAr: 'مميزات المتجر (لماذا MemoStore)' },
  { key: 'reviews', labelAr: 'آراء وتقييمات العملاء' },
  { key: 'faqs', labelAr: 'الأسئلة الشائعة' },
];

const LEGACY_SUBSCRIPTION_SLUGS = new Set([
  'ai-tools',
  'design',
  'design-editing',
  'design-montage',
  'design-software',
  'productivity',
  'productivity-tools',
  'business-software',
  'entertainment',
  'streaming',
  'educational-platforms',
  'digital-subscriptions',
  'subscriptions',
  'chatgpt',
  'chatgpt-plus',
  'canva',
  'canva-pro',
  'netflix',
  'spotify',
  'youtube-premium',
  'shahid-vip',
  'microsoft-365',
  'google-one',
  'adobe',
  'notion',
  'coursera',
]);

const LEGACY_SUBSCRIPTION_REGEX =
  /\b(chatgpt|canva\s*pro|netflix|spotify|youtube\s*premium|shahid\s*vip|microsoft\s*365|google\s*one|adobe\s*creative|notion\s*plus|coursera\s*plus)\b|اشتراكات\s*رقمية|اشتراك\s*(شاهد|نتفليكس|سبوتيفاي|كانفا|يوتيوب|مايكروسوفت|جوجل|شات\s*جي)/i;

export function isLegacySubscriptionCategory(cat: {
  id?: string;
  slug?: string;
  nameAr?: string;
  nameEn?: string;
}): boolean {
  const id = (cat.id || '').trim().toLowerCase();
  const slug = (cat.slug || '').trim().toLowerCase();
  if (LEGACY_SUBSCRIPTION_SLUGS.has(id) || LEGACY_SUBSCRIPTION_SLUGS.has(slug)) return true;
  const combined = `${cat.nameAr || ''} ${cat.nameEn || ''}`;
  return /اشتراكات|حسابات\s*رقمية|برامج\s*التصميم|أدوات\s*الذكاء\s*الاصطناعي|التصميم\s*والمونتاج|الترفيه\s*والمشاهدة|برامج\s*الإنتاجية|الإنتاجية\s*والأعمال/i.test(
    combined
  );
}

export function isLegacySubscriptionProduct(prod: {
  id?: string;
  slug?: string;
  categoryId?: string;
  logoKey?: string;
  nameAr?: string;
  nameEn?: string;
}): boolean {
  const id = (prod.id || '').trim().toLowerCase();
  const slug = (prod.slug || '').trim().toLowerCase();
  const catId = (prod.categoryId || '').trim().toLowerCase();
  const logoKey = (prod.logoKey || '').trim().toLowerCase();
  if (
    LEGACY_SUBSCRIPTION_SLUGS.has(id) ||
    LEGACY_SUBSCRIPTION_SLUGS.has(slug) ||
    LEGACY_SUBSCRIPTION_SLUGS.has(catId) ||
    LEGACY_SUBSCRIPTION_SLUGS.has(logoKey)
  ) {
    return true;
  }
  const combined = `${prod.nameAr || ''} ${prod.nameEn || ''}`;
  return LEGACY_SUBSCRIPTION_REGEX.test(combined);
}

