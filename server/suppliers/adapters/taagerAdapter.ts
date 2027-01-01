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

function normalizeTaagerProduct(raw: any): NormalizedSupplierProduct | null {
  if (!raw || typeof raw !== 'object') return null;
  const externalId = String(
    raw.productId ?? raw.prodID ?? raw.id ?? raw.sku ?? raw.productCode ?? ''
  ).trim();
  const title = String(
    raw.productName ?? raw.nameAr ?? raw.name ?? raw.title ?? ''
  ).trim();
  if (!externalId || title.length < 2) return null;

  const basePrice = Math.max(0, toNum(raw.productPrice ?? raw.basePrice ?? raw.wholesalePrice ?? raw.price, 0));
  const profit = toNum(raw.productProfit ?? raw.profit ?? raw.affiliateCommission, -1);
  const salePrice = toNum(raw.salePrice ?? raw.suggestedPrice ?? raw.retailPrice, 0);
  const computedSale = salePrice > 0 ? salePrice : profit > 0 ? basePrice + profit : undefined;
  const stock = Math.max(0, Math.floor(toNum(raw.productQuantity ?? raw.stock ?? raw.quantity, 0)));
  const imageCandidate =
    raw.productPicture ?? raw.imageUrl ?? raw.image ?? (Array.isArray(raw.images) ? raw.images[0] : undefined);

  return {
    externalProductId: externalId.slice(0, 120),
    nameAr: title.slice(0, 140),
    descriptionAr:
      String(raw.productDescription ?? raw.descriptionAr ?? raw.description ?? title).trim().slice(0, 4000) || title,
    category: String(raw.categoryName ?? raw.category ?? 'منتجات أخرى').trim().slice(0, 80) || 'منتجات أخرى',
    basePrice,
    suggestedSalePrice: computedSale,
    suggestedCommission: profit >= 0 ? profit : undefined,
    stock,
    imageUrl: normalizeGenericImageUrl(imageCandidate),
    sku: typeof raw.sku === 'string' ? raw.sku.trim().slice(0, 80) : undefined,
  };
}

async function fetchTaager(
  config: SupplierAdapterConfig,
  transient?: SupplierTransientCredentials
): Promise<{
  ok: boolean;
  httpStatus?: number;
  latencyMs: number;
  data?: unknown;
  errorMessage?: string;
  notConfigured?: boolean;
}> {
  const effectiveConfig: SupplierAdapterConfig = {
    ...config,
    secretEnvKeyName: config.secretEnvKeyName?.trim() || 'SUPPLIER_TAAGER_API_KEY',
    secretEnvSecretName: config.secretEnvSecretName?.trim() || 'SUPPLIER_TAAGER_API_SECRET',
  };

  if (!effectiveConfig.apiBaseUrl?.trim()) {
    return {
      ok: false,
      latencyMs: 0,
      notConfigured: true,
      errorMessage:
        'مهايئ Taager جاهز معمارياً، ولكن يلزم ضبط رابط API الرسمي (API Base URL) ومتغيري البيئة SUPPLIER_TAAGER_API_KEY و SUPPLIER_TAAGER_API_SECRET على الخادم.',
    };
  }

  let targetUrl: URL;
  try {
    targetUrl = buildSafeSupplierUrl(effectiveConfig.apiBaseUrl, effectiveConfig.productsEndpoint || '/products');
  } catch (err: any) {
    return { ok: false, latencyMs: 0, notConfigured: true, errorMessage: err?.message };
  }

  const creds = resolveSupplierCredentials(effectiveConfig, transient);
  const { headers, missingAuthError } = buildAuthHeaders(effectiveConfig, creds);
  if (missingAuthError) {
    return {
      ok: false,
      latencyMs: 0,
      notConfigured: true,
      errorMessage: `بيانات ربط Taager غير مكتملة على الخادم (${effectiveConfig.secretEnvKeyName}). لا يتم إرجاع أي بيانات وهمية.`,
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
      return {
        ok: false,
        httpStatus: res.status,
        latencyMs,
        errorMessage:
          res.status === 401 || res.status === 403
            ? `فشلت المصادقة مع Taager (HTTP ${res.status}). تحقق من صلاحية مفاتيح API.`
            : `رفض خادم Taager الطلب (HTTP ${res.status}).`,
      };
    }

    try {
      return { ok: true, httpStatus: res.status, latencyMs, data: JSON.parse(rawText) };
    } catch {
      return {
        ok: false,
        httpStatus: res.status,
        latencyMs,
        errorMessage: 'استجابة خادم Taager ليست بصيغة JSON صالحة.',
      };
    }
  } catch (err: any) {
    return {
      ok: false,
      latencyMs: Date.now() - startedAt,
      errorMessage:
        err?.name === 'AbortError'
          ? 'انتهت مهلة الاتصال بخادم Taager (15 ثانية).'
          : sanitizeSupplierError(err?.message || 'تعذر الاتصال بخادم Taager.', [creds.apiKey, creds.apiSecret]),
    };
  } finally {
    clearTimeout(timer);
  }
}

export const taagerAdapter: SupplierAdapter = {
  key: 'taager',
  labelAr: 'مهايئ تاجر (Taager Adapter)',
  descriptionAr: 'مهايئ مستقل جاهز لربط منصة Taager عند توفر رابط API ومفاتيح SUPPLIER_TAAGER_* في الخادم.',
  defaultAuthType: 'bearer_token',
  defaultApiKeyHeaderName: 'Authorization',
  defaultApiSecretHeaderName: 'X-API-Secret',
  defaultProductsEndpoint: '/products',
  recommendedEnvKeyName: 'SUPPLIER_TAAGER_API_KEY',
  recommendedEnvSecretName: 'SUPPLIER_TAAGER_API_SECRET',
  supportsLiveApi: true,

  async testConnection(config, transient): Promise<SupplierConnectionResult> {
    const res = await fetchTaager(config, transient);
    const checkedAt = new Date().toISOString();
    if (!res.ok) {
      return {
        ok: false,
        status: res.notConfigured ? 'not_configured' : 'failed',
        adapterKey: 'taager',
        httpStatus: res.httpStatus,
        latencyMs: res.latencyMs,
        checkedAt,
        message: res.errorMessage || 'تعذر الاتصال بمورد Taager.',
      };
    }
    const items = extractProductArray(res.data);
    return {
      ok: true,
      status: 'connected',
      adapterKey: 'taager',
      httpStatus: res.httpStatus,
      latencyMs: res.latencyMs,
      checkedAt,
      sampleCount: items.length,
      message: `تم التحقق من اتصال Taager فعلياً (HTTP ${res.httpStatus}) خلال ${res.latencyMs}ms — عدد المنتجات المرصودة: ${items.length}.`,
    };
  },

  async fetchProducts(config, transient): Promise<SupplierProductsFetchResult> {
    const res = await fetchTaager(config, transient);
    const checkedAt = new Date().toISOString();
    if (!res.ok) {
      return {
        ok: false,
        adapterKey: 'taager',
        httpStatus: res.httpStatus,
        latencyMs: res.latencyMs,
        checkedAt,
        message: res.errorMessage || 'تعذر جلب منتجات Taager.',
        products: [],
      };
    }
    const items = extractProductArray(res.data)
      .map(normalizeTaagerProduct)
      .filter((p): p is NormalizedSupplierProduct => Boolean(p))
      .slice(0, 200);

    return {
      ok: true,
      adapterKey: 'taager',
      httpStatus: res.httpStatus,
      latencyMs: res.latencyMs,
      checkedAt,
      message:
        items.length > 0
          ? `تم جلب ${items.length} منتج من Taager جاهزة للمعاينة والاعتماد.`
          : 'تم الاتصال بنجاح ولكن لم يُعثر على منتجات مطابقة.',
      products: items,
    };
  },
};
