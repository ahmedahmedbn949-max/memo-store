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


