import type {
  ApprovalStatus,
  CommissionStatus,
  OrderStatus,
  PaymentMethod,
  PaymentRecordStatus,
  PaymentStatus,
  PayoutMethod,
  ProductStatus,
  ShipmentStatus,
  ShippingMode,
  WithdrawalStatus,
} from './types';

import heroImg from '../assets/images/hero_affiliate_blue_1798457149215.jpg';
import merchantStudioImg from '../assets/images/merchant_studio_blue_1798457149912.jpg';
import affiliateWorkspaceImg from '../assets/images/affiliate_workspace_blue_1798457150525.jpg';
import electronicsImg from '../assets/images/cat_smart_electronics_1797344336012.jpg';
import mobileAccessoriesImg from '../assets/images/cat_mobile_accessories_1797346353458.jpg';
import homeGadgetsImg from '../assets/images/cat_home_gadgets_1797344335727.jpg';
import clothingImg from '../assets/images/cat_clothing_fashion_1797346353253.jpg';
import personalCareImg from '../assets/images/cat_personal_care_1797344335836.jpg';

export const BRAND_IMAGES = {
  hero: heroImg,
  merchantStudio: merchantStudioImg,
  affiliateWorkspace: affiliateWorkspaceImg,
  electronics: electronicsImg,
  mobileAccessories: mobileAccessoriesImg,
  homeGadgets: homeGadgetsImg,
  clothing: clothingImg,
  personalCare: personalCareImg,
};

export const EGYPT_GOVERNORATES = [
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
  'الوادي الجديد',
  'مطروح',
  'شمال سيناء',
  'جنوب سيناء',
];

export interface PlatformSection {
  slug: string;
  labelAr: string;
  descriptionAr: string;
  matchCategories: string[];
  accentBg: string;
  accentText: string;
}

export const PLATFORM_SECTIONS: PlatformSection[] = [
  {
    slug: 'electronics',
    labelAr: 'الإلكترونيات',
    descriptionAr: 'أجهزة ذكية، مستلزمات تقنية، وملحقات المكتب والمنزل.',
    matchCategories: ['الإلكترونيات', 'إلكترونيات وأجهزة ذكية'],
    accentBg: 'bg-[#EEF0FD]',
    accentText: 'text-[#3346D3]',
  },
  {
    slug: 'mobile-accessories',
    labelAr: 'إكسسوارات الموبايل',
    descriptionAr: 'شواحن سريعة، كابلات متينة، حوامل، وباور بانك للهواتف.',
    matchCategories: ['إكسسوارات الموبايل'],
    accentBg: 'bg-[#E9FAFC]',
    accentText: 'text-[#0E8FA3]',
  },
  {
    slug: 'audio-smartwatches',
    labelAr: 'السماعات والساعات الذكية',
    descriptionAr: 'ساعات ذكية، سماعات لاسلكية عازلة للضوضاء، ومكبرات صوت.',
    matchCategories: ['السماعات والساعات الذكية'],
    accentBg: 'bg-[#F2EEFD]',
    accentText: 'text-[#7657E8]',
  },
  {
    slug: 'home-appliances',
    labelAr: 'الأجهزة المنزلية',
    descriptionAr: 'أجهزة منزلية صغيرة، أدوات المطبخ، ومستلزمات عملية للمنزل.',
    matchCategories: ['الأجهزة المنزلية', 'الأجهزة المنزلية والمطبخ'],
    accentBg: 'bg-[#EFF6FF]',
    accentText: 'text-[#2563EB]',
  },
  {
    slug: 'clothing',
    labelAr: 'الملابس',
    descriptionAr: 'ملابس رجالي وحريمي وأطفال وأحذية وحقائب وإكسسوارات عصرية.',
    matchCategories: ['الملابس', 'الملابس والأزياء', 'الأحذية والحقائب'],
    accentBg: 'bg-[#EEF0FD]',
    accentText: 'text-[#3346D3]',
  },
  {
    slug: 'ebooks',
    labelAr: 'الكتب الإلكترونية',
    descriptionAr: 'كتب رقمية وأدلة تعليمية ومحتوى معرفي قابل للتحميل المباشر.',
    matchCategories: ['الكتب الإلكترونية'],
    accentBg: 'bg-[#F2EEFD]',
    accentText: 'text-[#7657E8]',
  },
  {
    slug: 'offers',
    labelAr: 'العروض والخصومات',
    descriptionAr: 'باقات وعروض ترويجية وخصومات مميزة جاهزة للتسويق السريع.',
    matchCategories: ['العروض والخصومات'],
    accentBg: 'bg-[#E8F7F0]',
    accentText: 'text-[#16A36A]',
  },
];

export const PRODUCT_CATEGORIES = [
  'الإلكترونيات',
  'إكسسوارات الموبايل',
  'السماعات والساعات الذكية',
  'الأجهزة المنزلية',
  'الملابس',
  'الكتب الإلكترونية',
  'العروض والخصومات',
  'العناية الشخصية والتجميل',
  'مستلزمات السيارات',
  'الأحذية والحقائب',
  'منتجات أخرى',
];

export function getSectionBySlugOrCategory(value: string | undefined | null): PlatformSection | undefined {
  const clean = (value || '').trim();
  if (!clean || clean === 'all') return undefined;
  return PLATFORM_SECTIONS.find(
    (s) => s.slug === clean || s.labelAr === clean || s.matchCategories.includes(clean)
  );
}

export function productMatchesSection(
  productCategory: string | undefined | null,
  sectionSlugOrCategory: string | undefined | null
): boolean {
  const filter = (sectionSlugOrCategory || '').trim();
  if (!filter || filter === 'all') return true;
  const prodCat = (productCategory || '').trim();
  const section = getSectionBySlugOrCategory(filter);
  if (section) {
    return section.matchCategories.includes(prodCat);
  }
  return prodCat === filter;
}

export function getProductCategoryOptions(currentCategory?: string | null): string[] {
  const clean = (currentCategory || '').trim();
  if (clean && !PRODUCT_CATEGORIES.includes(clean)) {
    return [clean, ...PRODUCT_CATEGORIES];
  }
  return PRODUCT_CATEGORIES;
}

export function getExtraProductCategories(categories: Array<string | undefined | null>): string[] {
  const extras = new Set<string>();
  for (const raw of categories) {
    const clean = (raw || '').trim();
    if (!clean) continue;
    if (!getSectionBySlugOrCategory(clean)) {
      extras.add(clean);
    }
  }
  return Array.from(extras);
}

export const ALL_ORDER_STATUSES: OrderStatus[] = [
  'New',
  'Pending Confirmation',
  'Confirmed',
  'Processing',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
  'Returned',
];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  New: 'جديد',
  'Pending Confirmation': 'في انتظار التأكيد',
  Confirmed: 'مؤكد',
  Processing: 'قيد التجهيز',
  Shipped: 'تم الشحن',
  'Out for Delivery': 'خرج للتوصيل',
  Delivered: 'تم التسليم',
  Cancelled: 'ملغي',
  Returned: 'مرتجع',
};

export const ORDER_TO_SHIPMENT_STATUS: Record<OrderStatus, ShipmentStatus> = {
  New: 'pending',
  'Pending Confirmation': 'pending',
  Confirmed: 'preparing',
  Processing: 'preparing',
  Shipped: 'shipped',
  'Out for Delivery': 'out_for_delivery',
  Delivered: 'delivered',
  Cancelled: 'cancelled',
  Returned: 'returned',
};

export const SHIPMENT_STATUS_LABELS: Record<ShipmentStatus, string> = {
  pending: 'بانتظار التجهيز',
  preparing: 'قيد التجهيز',
  shipped: 'تم الشحن',
  out_for_delivery: 'خرج للتوصيل',
  delivered: 'تم التسليم',
  returned: 'مرتجع',
  cancelled: 'ملغي',
};

export const APPROVAL_STATUS_LABELS: Record<ApprovalStatus, string> = {
  pending: 'قيد المراجعة',
  approved: 'معتمد',
  rejected: 'مرفوض',
  suspended: 'موقوف',
};

export const PRODUCT_STATUS_LABELS: Record<ProductStatus, string> = {
  pending_review: 'في انتظار المراجعة',
  approved: 'معتمد للعرض',
  rejected: 'مرفوض',
  hidden: 'مخفي',
};

export const COMMISSION_STATUS_LABELS: Record<CommissionStatus, string> = {
  pending: 'معلقة',
  under_review: 'قيد المراجعة',
  available: 'متاحة للسحب',
  withdrawn: 'تم سحبها',
  rejected: 'مرفوضة / مسترجعة',
};

export const WITHDRAWAL_STATUS_LABELS: Record<WithdrawalStatus, string> = {
  new: 'جديد',
  under_review: 'قيد المراجعة',
  approved: 'تمت الموافقة',
  transferring: 'قيد التحويل',
  completed: 'مكتمل',
  rejected: 'مرفوض',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cod: 'الدفع عند الاستلام (COD)',
  electronic: 'الدفع الإلكتروني',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  unpaid: 'غير مدفوع',
  pending: 'قيد الانتظار',
  paid: 'تم التحصيل',
  refunded: 'مسترد',
};

export const PAYMENT_RECORD_STATUS_LABELS: Record<PaymentRecordStatus, string> = {
  pending: 'قيد الانتظار',
  collected: 'تم التحصيل',
  verified: 'تم التحقق',
  refunded: 'مسترد',
};

export const PAYOUT_METHOD_LABELS: Record<PayoutMethod, string> = {
  mobile_wallet: 'محفظة الهاتف المحمول',
  bank_transfer: 'تحويل بنكي',
  other: 'وسيلة أخرى',
};

export const SHIPPING_MODE_LABELS: Record<ShippingMode, string> = {
  merchant: 'شحن التاجر',
  platform: 'شحن المنصة',
};

export function formatEGP(amount: number | undefined | null): string {
  const safe = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  return `${safe.toLocaleString('ar-EG', { maximumFractionDigits: 2 })} ج.م`;
}

export function formatDateAr(input: unknown): string {
  if (!input) return '—';
  let date: Date | null = null;
  if (typeof input === 'string') {
    const d = new Date(input);
    if (!Number.isNaN(d.getTime())) date = d;
  } else if (typeof input === 'object' && input !== null) {
    const maybe = input as { toDate?: () => Date; seconds?: number };
    if (typeof maybe.toDate === 'function') {
      date = maybe.toDate();
    } else if (typeof maybe.seconds === 'number') {
      date = new Date(maybe.seconds * 1000);
    }
  }
  if (!date) return '—';
  return date.toLocaleDateString('ar-EG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTimeAr(input: unknown): string {
  if (!input) return '—';
  let date: Date | null = null;
  if (typeof input === 'string') {
    const d = new Date(input);
    if (!Number.isNaN(d.getTime())) date = d;
  } else if (typeof input === 'object' && input !== null) {
    const maybe = input as { toDate?: () => Date; seconds?: number };
    if (typeof maybe.toDate === 'function') {
      date = maybe.toDate();
    } else if (typeof maybe.seconds === 'number') {
      date = new Date(maybe.seconds * 1000);
    }
  }
  if (!date) return '—';
  return date.toLocaleString('ar-EG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function downloadCsvReport(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '').replace(/"/g, '""');
    return `"${str}"`;
  };
  const csv = '\uFEFF' + [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
