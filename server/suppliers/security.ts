import type { SupplierAdapterConfig, SupplierTransientCredentials } from './types.ts';

const ALLOWED_SUPPLIER_ENV_REGEX = /^SUPPLIER_[A-Z0-9_]{2,55}$/;

export function isAllowedSupplierEnvName(name: unknown): name is string {
  return typeof name === 'string' && ALLOWED_SUPPLIER_ENV_REGEX.test(name.trim());
}

export function isPrivateOrBlockedHost(hostname: string): boolean {
  const h = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!h) return true;
  if (h === 'localhost' || h === 'localhost.localdomain' || h === '::1' || h === '0.0.0.0') return true;
  if (h.endsWith('.local') || h.endsWith('.internal')) return true;

  // Block IPv4 loopback, private, link-local, and metadata ranges
  const ipv4Match = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a >= 224) return true;
  }

  // Block private/link-local IPv6
  if (h.includes(':')) {
    if (h.startsWith('fc') || h.startsWith('fd') || h.startsWith('fe80') || h.startsWith('::ffff:')) {
      return true;
    }
  }

  return false;
}

export function buildSafeSupplierUrl(baseUrlRaw: string | undefined, endpointRaw: string | undefined): URL {
  const baseStr = (baseUrlRaw || '').trim();
  if (!baseStr) {
    throw new Error('لم يتم تحديد رابط API الأساسي (API Base URL) للمورد.');
  }

  let baseUrl: URL;
  try {
    baseUrl = new URL(baseStr);
  } catch {
    throw new Error('رابط API الأساسي غير صالح. يجب أن يبدأ بـ https://');
  }

  if (baseUrl.protocol !== 'https:') {
    throw new Error('لأسباب أمنية، يُسمح فقط بروابط HTTPS للاتصال بخوادم الموردين.');
  }

  if (isPrivateOrBlockedHost(baseUrl.hostname)) {
    throw new Error('النطاق المحدد غير مسموح به لأسباب أمنية (شبكة داخلية أو عنوان محلي).');
  }

  const endpointStr = (endpointRaw || '').trim();
  if (!endpointStr) return baseUrl;

  if (/^https?:\/\//i.test(endpointStr)) {
    throw new Error('مسار المنتجات (Endpoint) يجب أن يكون مساراً نسبياً مثل /products وليس رابطاً كاملاً.');
  }

  const normalizedBase = baseUrl.toString().replace(/\/+$/, '');
  const normalizedPath = endpointStr.startsWith('/') ? endpointStr : `/${endpointStr}`;
  const fullUrl = new URL(`${normalizedBase}${normalizedPath}`);

  if (fullUrl.hostname !== baseUrl.hostname || fullUrl.protocol !== 'https:') {
    throw new Error('مسار المنتجات يحاول الخروج عن النطاق الأساسي للمورد.');
  }

  return fullUrl;
}

export function sanitizeSupplierError(raw: unknown, secrets: Array<string | undefined>): string {
  let msg = String(raw || '').replace(/\s+/g, ' ');
  for (const s of secrets) {
    if (s && s.length >= 4) {
      msg = msg.replaceAll(s, '[REDACTED]');
    }
  }
  return msg
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED]')
    .slice(0, 260);
}

export function sanitizeHeaderName(raw: string | undefined, fallback: string): string {
  const clean = (raw || '').trim();
  if (/^[A-Za-z0-9-]{2,64}$/.test(clean)) return clean;
  return fallback;
}

export function resolveSupplierCredentials(
  config: SupplierAdapterConfig,
  transient?: SupplierTransientCredentials
): { apiKey?: string; apiSecret?: string; source: 'env' | 'transient' | 'none' } {
  // Always prefer server-side SUPPLIER_* environment variables over transient one-time test credentials
  const envKeyName = config.secretEnvKeyName?.trim() || '';
  const envSecretName = config.secretEnvSecretName?.trim() || '';

  const envApiKey = isAllowedSupplierEnvName(envKeyName) ? (process.env[envKeyName] || '').trim() : '';
  const envApiSecret = isAllowedSupplierEnvName(envSecretName) ? (process.env[envSecretName] || '').trim() : '';

  if (envApiKey || envApiSecret) {
    return {
      apiKey: envApiKey || undefined,
      apiSecret: envApiSecret || undefined,
      source: 'env',
    };
  }

  const transKey = typeof transient?.apiKey === 'string' ? transient.apiKey.trim() : '';
  const transSecret = typeof transient?.apiSecret === 'string' ? transient.apiSecret.trim() : '';

  if (transKey || transSecret) {
    return {
      apiKey: transKey || undefined,
      apiSecret: transSecret || undefined,
      source: 'transient',
    };
  }

  return { source: 'none' };
}

export function buildAuthHeaders(
  config: SupplierAdapterConfig,
  creds: { apiKey?: string; apiSecret?: string }
): { headers: Record<string, string>; missingAuthError?: string } {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'User-Agent': 'MemoStore-Affiliate-SupplierAdapter/1.0',
  };

  if (config.authType === 'none') {
    return { headers };
  }

  if (config.authType === 'bearer_token') {
    if (!creds.apiKey) {
      return {
        headers,
        missingAuthError: 'مفتاح الوصول (Bearer Token) غير مضبوط في متغيرات البيئة على الخادم.',
      };
    }
    headers.Authorization = `Bearer ${creds.apiKey}`;
    return { headers };
  }

  if (config.authType === 'api_key_header') {
    if (!creds.apiKey) {
      return {
        headers,
        missingAuthError: 'مفتاح API Key غير مضبوط في متغيرات البيئة على الخادم.',
      };
    }
    const keyHeader = sanitizeHeaderName(config.apiKeyHeaderName, 'X-API-Key');
    headers[keyHeader] = creds.apiKey;
    return { headers };
  }

  if (config.authType === 'api_key_and_secret') {
    if (!creds.apiKey || !creds.apiSecret) {
      return {
        headers,
        missingAuthError: 'يلزم توفر كل من API Key و API Secret في متغيرات البيئة على الخادم.',
      };
    }
    const keyHeader = sanitizeHeaderName(config.apiKeyHeaderName, 'X-API-Key');
    const secretHeader = sanitizeHeaderName(config.apiSecretHeaderName, 'X-API-Secret');
    headers[keyHeader] = creds.apiKey;
    headers[secretHeader] = creds.apiSecret;
    return { headers };
  }

  return { headers };
}

export function extractProductArray(payload: unknown): any[] {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== 'object') return [];
  const obj = payload as Record<string, unknown>;
  const candidates = [
    obj.products,
    obj.data,
    obj.items,
    obj.results,
    (obj.data as Record<string, unknown> | undefined)?.products,
    (obj.data as Record<string, unknown> | undefined)?.items,
  ];
  for (const c of candidates) {
    if (Array.isArray(c)) return c;
  }
  return [];
}

export function normalizeGenericImageUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const clean = raw.trim();
  if (/^https:\/\//i.test(clean) && clean.length <= 500) {
    return clean;
  }
  return undefined;
}
