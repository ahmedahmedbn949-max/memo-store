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

export const PRODUCT_CATEGORIES = [
  'إلكترونيات وأجهزة ذكية',
  'إكسسوارات الموبايل',
  'السماعات والساعات الذكية',
  'الأجهزة المنزلية والمطبخ',
  'الملابس والأزياء',
  'العناية الشخصية والتجميل',
  'مستلزمات السيارات',
  'الأحذية والحقائب',
  'منتجات أخرى',
];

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
