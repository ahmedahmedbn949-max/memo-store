import {
  buildAuthHeaders,
  buildSafeSupplierUrl,
  extractProductArray,
  normalizeGenericImageUrl,
  resolveSupplierCredentials,
  sanitizeSupplierError,
} from '../security.ts';
import type {
  NormalizedSupplierProduct,
  SupplierAdapter,
  SupplierAdapterConfig,
  SupplierConnectionResult,
  SupplierProductsFetchResult,
  SupplierTransientCredentials,
} from '../types.ts';

function toNum(v: unknown, fallback = 0): number {
  const n = typeof v === 'number' ? v : Number(String(v ?? '').replace(/[^\d.-]/g, ''));
  return Number.isFinite(n) ? n : fallback;
}

function normalizeGenericItem(raw: any): NormalizedSupplierProduct | null {
  if (!raw || typeof raw !== 'object') return null;
  const externalId = String(raw.id ?? raw.externalId ?? raw.sku ?? raw.code ?? '').trim();
  const title = String(raw.nameAr ?? raw.name ?? raw.title ?? raw.productName ?? '').trim();
  if (!externalId || title.length < 2) return null;

  const basePrice = Math.max(0, toNum(raw.basePrice ?? raw.costPrice ?? raw.wholesalePrice ?? raw.price, 0));
  const rawSale = toNum(raw.salePrice ?? raw.retailPrice ?? raw.price, 0);
  const rawCommission = toNum(raw.commission ?? raw.profit ?? raw.suggestedCommission, -1);
  const stock = Math.max(0, Math.floor(toNum(raw.stock ?? raw.quantity ?? raw.inventory, 0)));
  const imageCandidate =
    raw.imageUrl ?? raw.image ?? raw.thumbnail ?? (Array.isArray(raw.images) ? raw.images[0] : undefined);

  return {
    externalProductId: externalId.slice(0, 120),
    nameAr: title.slice(0, 140),
    descriptionAr: String(raw.descriptionAr ?? raw.description ?? title).trim().slice(0, 4000) || title,
    category: String(raw.category ?? raw.categoryName ?? 'منتجات أخرى').trim().slice(0, 80) || 'منتجات أخرى',
    basePrice,
    suggestedSalePrice: rawSale > 0 ? rawSale : undefined,
    suggestedCommission: rawCommission >= 0 ? rawCommission : undefined,
    stock,
    imageUrl: normalizeGenericImageUrl(imageCandidate),
    sku: typeof raw.sku === 'string' ? raw.sku.trim().slice(0, 80) : undefined,
  };
}

async function performFetch(
  config: SupplierAdapterConfig,
  transient?: SupplierTransientCredentials
): Promise<{
  ok: boolean;
  httpStatus?: number;
  latencyMs: number;
  data?: unknown;
  errorMessage?: string;
  missingConfig?: boolean;
}> {
  let targetUrl: URL;
  try {
    targetUrl = buildSafeSupplierUrl(config.apiBaseUrl, config.productsEndpoint || '/products');
  } catch (err: any) {
    return {
      ok: false,
      latencyMs: 0,
      missingConfig: true,
      errorMessage: err?.message || 'رابط API المورد غير صالح.',
    };
  }

  const creds = resolveSupplierCredentials(config, transient);
  const { headers, missingAuthError } = buildAuthHeaders(config, creds);
  if (missingAuthError) {
    return {
      ok: false,
      latencyMs: 0,
      missingConfig: true,
      errorMessage: missingAuthError,
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  const startedAt = Date.now();

  try {
    const res = await fetch(targetUrl.toString(), {
      method: 'GET',
      headers,
      signal: controller.signal,
    });
    const latencyMs = Date.now() - startedAt;
    const rawText = await res.text().catch(() => '');

    if (!res.ok) {
      let msg = `رفض خادم المورد الطلب (HTTP ${res.status}).`;
      if (res.status === 401 || res.status === 403) {
        msg = `فشلت المصادقة لدى المورد (HTTP ${res.status}). تحقق من API Key / Secret على الخادم.`;
      } else if (res.status === 404) {
        msg = `مسار المنتجات غير موجود لدى المورد (HTTP 404). راجع Endpoint.`;
      } else if (res.status === 429) {
        msg = 'تم تجاوز حد الطلبات لدى المورد (HTTP 429). حاول بعد قليل.';
      }
      return { ok: false, httpStatus: res.status, latencyMs, errorMessage: msg };
    }

    try {
      const json = JSON.parse(rawText);
      return { ok: true, httpStatus: res.status, latencyMs, data: json };
    } catch {
      return {
        ok: false,
        httpStatus: res.status,
        latencyMs,
        errorMessage: 'أعاد خادم المورد استجابة غير بصيغة JSON صالحة.',
      };
    }
  } catch (err: any) {
    const latencyMs = Date.now() - startedAt;
    const isAbort = err?.name === 'AbortError';
    return {
      ok: false,
      latencyMs,
      errorMessage: isAbort
        ? 'انتهت مهلة الاتصال بخادم المورد (15 ثانية).'
        : sanitizeSupplierError(err?.message || 'تعذر الوصول إلى خادم المورد.', [creds.apiKey, creds.apiSecret]),
    };
  } finally {
    clearTimeout(timer);
  }
}

export const genericRestAdapter: SupplierAdapter = {
  key: 'generic_rest',
  labelAr: 'REST API قياسي (HTTPS JSON)',
  descriptionAr: 'مهايئ عام لربط أي مورد يوفّر واجهة HTTPS REST تُرجع المنتجات بصيغة JSON.',
  defaultAuthType: 'api_key_header',
  defaultApiKeyHeaderName: 'X-API-Key',
  defaultApiSecretHeaderName: 'X-API-Secret',
  defaultProductsEndpoint: '/products',
  recommendedEnvKeyName: 'SUPPLIER_CUSTOM_API_KEY',
  recommendedEnvSecretName: 'SUPPLIER_CUSTOM_API_SECRET',
  supportsLiveApi: true,

  async testConnection(config, transient): Promise<SupplierConnectionResult> {
    const res = await performFetch(config, transient);
    const checkedAt = new Date().toISOString();
    if (!res.ok) {
      return {
        ok: false,
        status: res.missingConfig ? 'not_configured' : 'failed',
        adapterKey: 'generic_rest',
        httpStatus: res.httpStatus,
        latencyMs: res.latencyMs,
        checkedAt,
        message: res.errorMessage || 'فشل الاتصال بواجهة المورد.',
      };
    }
    const items = extractProductArray(res.data);
    return {
      ok: true,
      status: 'connected',
      adapterKey: 'generic_rest',
      httpStatus: res.httpStatus,
      latencyMs: res.latencyMs,
      checkedAt,
      sampleCount: items.length,
      message: `تم الاتصال بنجاح بخادم المورد (HTTP ${res.httpStatus}) خلال ${res.latencyMs}ms — تم رصد ${items.length} منتج.`,
    };
  },

  async fetchProducts(config, transient): Promise<SupplierProductsFetchResult> {
    const res = await performFetch(config, transient);
    const checkedAt = new Date().toISOString();
    if (!res.ok) {
      return {
        ok: false,
        adapterKey: 'generic_rest',
        httpStatus: res.httpStatus,
        latencyMs: res.latencyMs,
        checkedAt,
        message: res.errorMessage || 'تعذر جلب منتجات المورد.',
        products: [],
      };
    }
    const rawItems = extractProductArray(res.data);
    const normalized = rawItems
      .map(normalizeGenericItem)
      .filter((p): p is NormalizedSupplierProduct => Boolean(p))
      .slice(0, 200);

    return {
      ok: true,
      adapterKey: 'generic_rest',
      httpStatus: res.httpStatus,
      latencyMs: res.latencyMs,
      checkedAt,
      message:
        normalized.length > 0
          ? `تم جلب ${normalized.length} منتج حقيقي من واجهة المورد جاهز للمعاينة.`
          : 'نجح الاتصال ولكن لم يُعثر على منتجات مطابقة في استجابة JSON.',
      products: normalized,
    };
  },
};
