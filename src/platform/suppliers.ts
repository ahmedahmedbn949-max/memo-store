import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import * as XLSX from 'xlsx';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { calculatePricingBreakdown, roundMoney } from './ledger';
import type { FirestoreTimestampLike, MvOrder, MvProduct, ProductStatus } from './types';

export type SupplierType = 'taager' | 'rest_api' | 'custom_webhook' | 'manual_catalog' | 'other';
export type SupplierAdapterKey = 'taager' | 'generic_rest' | 'manual';
export type SupplierStatus = 'active' | 'inactive' | 'paused';
export type SupplierConnectionStatus = 'not_configured' | 'connected' | 'failed' | 'untested';
export type SupplierSyncMethod = 'manual' | 'api_pull' | 'webhook';
export type SupplierAuthType = 'none' | 'api_key_header' | 'bearer_token' | 'api_key_and_secret';
export type SupplierOrderDispatchMethod = 'manual' | 'whatsapp' | 'email' | 'api';
export type SupplierDispatchStatus = 'not_sent' | 'sent' | 'confirmed' | 'failed';
export type SyncLogAction =
  | 'connection_test'
  | 'import_preview'
  | 'product_import'
  | 'price_stock_sync'
  | 'status_change'
  | 'manual_entry';
export type SyncLogStatus = 'success' | 'partial' | 'failed' | 'unverified';

export interface SupplierRecord {
  id: string;
  name: string;
  description?: string;
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string;
  websiteUrl?: string;
  logoUrl?: string;
  productCategories?: string;
  deliveryAreas?: string;
  wholesalePricingNote?: string;
  defaultShippingCost?: number;
  returnPolicyAr?: string;
  orderDispatchMethod?: SupplierOrderDispatchMethod;
  supplierType: SupplierType;
  adapterKey: SupplierAdapterKey;
  status: SupplierStatus;
  connectionStatus: SupplierConnectionStatus;
  connectionMessage?: string;
  syncMethod: SupplierSyncMethod;
  defaultMarginPercent: number;
  apiBaseUrl?: string;
  productsCount: number;
  ordersCount: number;
  lastSyncedAt?: string;
  createdByUid: string;
  createdAt?: FirestoreTimestampLike;
  updatedAt?: FirestoreTimestampLike;
}

export interface SupplierIntegrationRecord {
  supplierId: string;
  adapterKey: SupplierAdapterKey;
  authType: SupplierAuthType;
  apiBaseUrl?: string;
  apiKeyHeaderName?: string;
  apiSecretHeaderName?: string;
  productsEndpoint?: string;
  secretEnvKeyName?: string;
  secretEnvSecretName?: string;
  syncMethod: SupplierSyncMethod;
  autoApproveProducts: boolean;
  webhookPath?: string;
  lastTestAt?: string;
  lastTestStatus: 'untested' | 'ok' | 'failed';
  lastTestLatencyMs?: number;
  lastTestHttpStatus?: number;
  lastTestMessage?: string;
  updatedByUid: string;
  updatedAt?: FirestoreTimestampLike;
}

export interface SyncLogRecord {
  id: string;
  supplierId: string;
  supplierName: string;
  adapterKey: SupplierAdapterKey;
  action: SyncLogAction;
  status: SyncLogStatus;
  itemsTotal: number;
  itemsCreated: number;
  itemsUpdated: number;
  itemsSkipped: number;
  httpStatus?: number;
  latencyMs?: number;
  message: string;
  actorUid: string;
  actorEmail: string;
  createdAt?: FirestoreTimestampLike;
}

export interface SupplierAdapterInfo {
  key: SupplierAdapterKey;
  labelAr: string;
  descriptionAr: string;
  defaultAuthType: SupplierAuthType;
  defaultApiKeyHeaderName: string;
  defaultApiSecretHeaderName: string;
  defaultProductsEndpoint: string;
  recommendedEnvKeyName: string;
  recommendedEnvSecretName: string;
  supportsLiveApi: boolean;
  envKeyConfigured: boolean;
  envSecretConfigured: boolean;
}

export interface ImportableSupplierProduct {
  externalProductId: string;
  nameAr: string;
  descriptionAr: string;
  category: string;
  basePrice: number;
  suggestedSalePrice?: number;
  suggestedCommission?: number;
  stock: number;
  imageUrl?: string;
  extraImageUrls?: string[];
  sku?: string;
}

export interface SupplierConnectionTestResponse {
  ok: boolean;
  status: SupplierConnectionStatus;
  adapterKey: SupplierAdapterKey;
  httpStatus?: number;
  latencyMs?: number;
  checkedAt: string;
  message: string;
  sampleCount?: number;
}

export interface SupplierProductsFetchResponse {
  ok: boolean;
  adapterKey: SupplierAdapterKey;
  httpStatus?: number;
  latencyMs?: number;
  checkedAt: string;
  message: string;
  products: ImportableSupplierProduct[];
}

export const SUPPLIER_TYPE_LABELS: Record<SupplierType, string> = {
  taager: 'منصة تاجر (Taager)',
  rest_api: 'REST API خارجي',
  custom_webhook: 'Webhook مخصص',
  manual_catalog: 'كتالوج يدوي / JSON',
  other: 'مورد آخر',
};

export const SUPPLIER_STATUS_LABELS: Record<SupplierStatus, string> = {
  active: 'نشط',
  paused: 'موقوف مؤقتاً',
  inactive: 'غير نشط',
};

export const CONNECTION_STATUS_LABELS: Record<SupplierConnectionStatus, string> = {
  connected: 'متصل فعلياً',
  failed: 'فشل الاتصال',
  not_configured: 'غير مُعد',
  untested: 'لم يُختبر',
};

export const SYNC_METHOD_LABELS: Record<SupplierSyncMethod, string> = {
  manual: 'يدوي',
  api_pull: 'سحب عبر API',
  webhook: 'إشعارات Webhook',
};

export const AUTH_TYPE_LABELS: Record<SupplierAuthType, string> = {
  none: 'بدون مصادقة',
  api_key_header: 'API Key في الترويسة (Header)',
  bearer_token: 'Bearer Token',
  api_key_and_secret: 'API Key + API Secret',
};

export const SYNC_ACTION_LABELS: Record<SyncLogAction, string> = {
  connection_test: 'اختبار اتصال',
  import_preview: 'معاينة استيراد',
  product_import: 'استيراد منتجات',
  price_stock_sync: 'تحديث سعر ومخزون',
  status_change: 'تغيير حالة المورد',
  manual_entry: 'إدخال يدوي',
};

export const SYNC_LOG_STATUS_LABELS: Record<SyncLogStatus, string> = {
  success: 'ناجح',
  partial: 'جزئي',
  failed: 'فشل',
  unverified: 'غير مُتحقق',
};

export const ORDER_DISPATCH_METHOD_LABELS: Record<SupplierOrderDispatchMethod, string> = {
  manual: 'يدوي من لوحة الإدارة',
  whatsapp: 'واتساب المورد (رسالة جاهزة)',
  email: 'بريد إلكتروني',
  api: 'ربط API مباشر (عند التوفر)',
};

export const SUPPLIER_DISPATCH_STATUS_LABELS: Record<SupplierDispatchStatus, string> = {
  not_sent: 'لم يُرسل بعد',
  sent: 'تم الإرسال للمورد',
  confirmed: 'مؤكد لدى المورد',
  failed: 'فشل الإرسال',
};

export const DEFAULT_ADAPTER_META: Record<SupplierAdapterKey, {
  labelAr: string;
  defaultAuthType: SupplierAuthType;
  defaultKeyHeader: string;
  defaultSecretHeader: string;
  defaultEndpoint: string;
  envKey: string;
  envSecret: string;
}> = {
  taager: {
    labelAr: 'مهايئ تاجر (Taager Adapter)',
    defaultAuthType: 'bearer_token',
    defaultKeyHeader: 'Authorization',
    defaultSecretHeader: 'X-API-Secret',
    defaultEndpoint: '/products',
    envKey: 'SUPPLIER_TAAGER_API_KEY',
    envSecret: 'SUPPLIER_TAAGER_API_SECRET',
  },
  generic_rest: {
    labelAr: 'REST API قياسي (HTTPS JSON)',
    defaultAuthType: 'api_key_header',
    defaultKeyHeader: 'X-API-Key',
    defaultSecretHeader: 'X-API-Secret',
    defaultEndpoint: '/products',
    envKey: 'SUPPLIER_CUSTOM_API_KEY',
    envSecret: 'SUPPLIER_CUSTOM_API_SECRET',
  },
  manual: {
    labelAr: 'كتالوج يدوي / ملف JSON',
    defaultAuthType: 'none',
    defaultKeyHeader: '',
    defaultSecretHeader: '',
    defaultEndpoint: '',
    envKey: '',
    envSecret: '',
  },
};

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const SAFE_ENV_REGEX = /^[A-Z][A-Z0-9_]{2,63}$/;

function clamp(raw: string | undefined, max: number): string {
  return (raw || '').trim().slice(0, max);
}

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`.slice(0, 128);
}

function sanitizeEnvName(raw: string | undefined): string {
  const clean = (raw || '').trim().toUpperCase();
  if (!clean) return '';
  return SAFE_ENV_REGEX.test(clean) ? clean.slice(0, 80) : '';
}

function sanitizeHttpsUrl(raw: string | undefined, maxLen: number): string {
  const clean = (raw || '').trim();
  if (!clean) return '';
  if (/^https?:\/\//i.test(clean)) return clean.slice(0, maxLen);
  return '';
}

function buildIntegrationPayload(params: {
  supplierId: string;
  adapterKey: SupplierAdapterKey;
  authType: SupplierAuthType;
  apiBaseUrl?: string;
  apiKeyHeaderName?: string;
  apiSecretHeaderName?: string;
  productsEndpoint?: string;
  secretEnvKeyName?: string;
  secretEnvSecretName?: string;
  syncMethod: SupplierSyncMethod;
  autoApproveProducts: boolean;
  webhookPath?: string;
  lastTestAt?: string;
  lastTestStatus: 'untested' | 'ok' | 'failed';
  lastTestLatencyMs?: number;
  lastTestHttpStatus?: number;
  lastTestMessage?: string;
  updatedByUid: string;
}): Record<string, unknown> {
  // Explicitly excludes any raw API key or secret values! Only env var pointer names are stored.
  const payload: Record<string, unknown> = {
    supplierId: params.supplierId,
    adapterKey: params.adapterKey,
    authType: params.authType,
    apiBaseUrl: sanitizeHttpsUrl(params.apiBaseUrl, 400),
    apiKeyHeaderName: clamp(params.apiKeyHeaderName, 80),
    apiSecretHeaderName: clamp(params.apiSecretHeaderName, 80),
    productsEndpoint: clamp(params.productsEndpoint, 200),
    secretEnvKeyName: sanitizeEnvName(params.secretEnvKeyName),
    secretEnvSecretName: sanitizeEnvName(params.secretEnvSecretName),
    syncMethod: params.syncMethod,
    autoApproveProducts: Boolean(params.autoApproveProducts),
    webhookPath: clamp(params.webhookPath, 200),
    lastTestStatus: params.lastTestStatus,
    updatedByUid: params.updatedByUid,
    updatedAt: serverTimestamp(),
  };
  if (params.lastTestAt) payload.lastTestAt = clamp(params.lastTestAt, 40);
  if (typeof params.lastTestLatencyMs === 'number' && Number.isFinite(params.lastTestLatencyMs)) {
    payload.lastTestLatencyMs = Math.max(0, Math.min(300000, Math.round(params.lastTestLatencyMs)));
  }
  if (typeof params.lastTestHttpStatus === 'number' && Number.isFinite(params.lastTestHttpStatus)) {
    payload.lastTestHttpStatus = Math.max(0, Math.min(599, Math.round(params.lastTestHttpStatus)));
  }
  if (params.lastTestMessage !== undefined) {
    payload.lastTestMessage = clamp(params.lastTestMessage, 400);
  }
  return payload;
}

export async function loadSuppliersBundle(): Promise<{
  suppliers: SupplierRecord[];
  integrations: Record<string, SupplierIntegrationRecord>;
  syncLogs: SyncLogRecord[];
}> {
  const [supSnap, intSnap, logSnap] = await Promise.all([
    getDocs(query(collection(db, 'suppliers'), limit(200))),
    getDocs(query(collection(db, 'supplier_integrations'), limit(200))),
    getDocs(query(collection(db, 'sync_logs'), limit(250))),
  ]);

  const suppliers = supSnap.docs
    .map((d) => ({ ...(d.data() as Omit<SupplierRecord, 'id'>), id: d.id }))
    .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));

  const integrations: Record<string, SupplierIntegrationRecord> = {};
  for (const d of intSnap.docs) {
    integrations[d.id] = { ...(d.data() as SupplierIntegrationRecord), supplierId: d.id };
  }

  const syncLogs = logSnap.docs
    .map((d) => ({ ...(d.data() as Omit<SyncLogRecord, 'id'>), id: d.id }))
    .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));

  return { suppliers, integrations, syncLogs };
}

export interface SaveSupplierInput {
  supplierId?: string;
  name: string;
  description?: string;
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string;
  websiteUrl?: string;
  logoUrl?: string;
  productCategories?: string;
  deliveryAreas?: string;
  wholesalePricingNote?: string;
  defaultShippingCost?: number;
  returnPolicyAr?: string;
  orderDispatchMethod?: SupplierOrderDispatchMethod;
  supplierType: SupplierType;
  adapterKey: SupplierAdapterKey;
  status: SupplierStatus;
  syncMethod: SupplierSyncMethod;
  defaultMarginPercent: number;
  apiBaseUrl?: string;
  authType: SupplierAuthType;
  apiKeyHeaderName?: string;
  apiSecretHeaderName?: string;
  productsEndpoint?: string;
  secretEnvKeyName?: string;
  secretEnvSecretName?: string;
  autoApproveProducts?: boolean;
  adminUid: string;
  adminEmail: string;
  existingSupplier?: SupplierRecord | null;
  existingIntegration?: SupplierIntegrationRecord | null;
}

export async function saveSupplierWithIntegration(input: SaveSupplierInput): Promise<string> {
  const isEdit = Boolean(input.supplierId && SAFE_ID_REGEX.test(input.supplierId));
  const supplierId = isEdit ? input.supplierId! : makeSafeId('sup');
  const margin = Math.max(0, Math.min(200, roundMoney(Number(input.defaultMarginPercent) || 0)));

  const hasApiEndpoint = Boolean(input.adapterKey !== 'manual' && input.apiBaseUrl?.trim());
  const defaultConnStatus: SupplierConnectionStatus =
    input.existingSupplier?.connectionStatus ||
    (input.adapterKey === 'manual' ? 'untested' : hasApiEndpoint ? 'untested' : 'not_configured');

  const supplierPayload: Record<string, unknown> = {
    id: supplierId,
    name: clamp(input.name, 120),
    description: clamp(input.description, 1000),
    contactName: clamp(input.contactName, 100),
    contactPhone: clamp(input.contactPhone, 25),
    contactEmail: clamp(input.contactEmail, 160),
    websiteUrl: sanitizeHttpsUrl(input.websiteUrl, 400),
    logoUrl: sanitizeHttpsUrl(input.logoUrl, 500),
    supplierType: input.supplierType,
    adapterKey: input.adapterKey,
    status: input.status,
    connectionStatus: defaultConnStatus,
    connectionMessage: clamp(
      input.existingSupplier?.connectionMessage ||
        (input.adapterKey === 'manual'
          ? 'وضع الكتالوج اليدوي (JSON).'
          : hasApiEndpoint
          ? 'لم يتم اختبار الاتصال الفعلي بعد.'
          : 'يلزم إعداد رابط API ومتغيرات البيئة على الخادم.'),
      400
    ),
    syncMethod: input.syncMethod,
    defaultMarginPercent: margin,
    apiBaseUrl: sanitizeHttpsUrl(input.apiBaseUrl, 400),
    productsCount: input.existingSupplier?.productsCount ?? 0,
    ordersCount: input.existingSupplier?.ordersCount ?? 0,
    createdByUid: input.existingSupplier?.createdByUid || input.adminUid,
    createdAt: input.existingSupplier?.createdAt || serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (input.productCategories !== undefined) supplierPayload.productCategories = clamp(input.productCategories, 300);
  if (input.deliveryAreas !== undefined) supplierPayload.deliveryAreas = clamp(input.deliveryAreas, 400);
  if (input.wholesalePricingNote !== undefined) supplierPayload.wholesalePricingNote = clamp(input.wholesalePricingNote, 600);
  if (typeof input.defaultShippingCost === 'number' && Number.isFinite(input.defaultShippingCost)) {
    supplierPayload.defaultShippingCost = Math.max(0, Math.min(5000, roundMoney(input.defaultShippingCost)));
  }
  if (input.returnPolicyAr !== undefined) supplierPayload.returnPolicyAr = clamp(input.returnPolicyAr, 600);
  if (input.orderDispatchMethod) supplierPayload.orderDispatchMethod = input.orderDispatchMethod;
  if (input.existingSupplier?.lastSyncedAt) {
    supplierPayload.lastSyncedAt = clamp(input.existingSupplier.lastSyncedAt, 40);
  }

  const integrationPayload = buildIntegrationPayload({
    supplierId,
    adapterKey: input.adapterKey,
    authType: input.authType,
    apiBaseUrl: input.apiBaseUrl,
    apiKeyHeaderName: input.apiKeyHeaderName,
    apiSecretHeaderName: input.apiSecretHeaderName,
    productsEndpoint: input.productsEndpoint,
    secretEnvKeyName: input.secretEnvKeyName,
    secretEnvSecretName: input.secretEnvSecretName,
    syncMethod: input.syncMethod,
    autoApproveProducts: Boolean(input.autoApproveProducts),
    webhookPath: input.existingIntegration?.webhookPath || '',
    lastTestAt: input.existingIntegration?.lastTestAt,
    lastTestStatus: input.existingIntegration?.lastTestStatus || 'untested',
    lastTestLatencyMs: input.existingIntegration?.lastTestLatencyMs,
    lastTestHttpStatus: input.existingIntegration?.lastTestHttpStatus,
    lastTestMessage: input.existingIntegration?.lastTestMessage,
    updatedByUid: input.adminUid,
  });

  const batch = writeBatch(db);
  batch.set(doc(db, 'suppliers', supplierId), supplierPayload);
  batch.set(doc(db, 'supplier_integrations', supplierId), integrationPayload);

  const logId = makeSafeId('slog');
  batch.set(doc(db, 'sync_logs', logId), {
    id: logId,
    supplierId,
    supplierName: clamp(input.name, 120),
    adapterKey: input.adapterKey,
    action: isEdit ? 'status_change' : 'manual_entry',
    status: 'unverified',
    itemsTotal: 0,
    itemsCreated: 0,
    itemsUpdated: 0,
    itemsSkipped: 0,
    message: isEdit
      ? `تم تحديث بيانات المورد وإعدادات الربط (${input.adapterKey}) دون حفظ أي أسرار في المتصفح.`
      : `تم إضافة المورد "${clamp(input.name, 60)}" بحالة اتصال غير مختبرة بعد.`,
    actorUid: input.adminUid,
    actorEmail: clamp(input.adminEmail, 160),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return supplierId;
  } catch (err) {
    handleFirestoreError(err, isEdit ? OperationType.UPDATE : OperationType.CREATE, `suppliers/${supplierId}`);
    throw err;
  }
}

export async function updateSupplierStatus(params: {
  supplier: SupplierRecord;
  status: SupplierStatus;
  adminUid: string;
  adminEmail: string;
}) {
  const batch = writeBatch(db);
  batch.update(doc(db, 'suppliers', params.supplier.id), {
    status: params.status,
    updatedAt: serverTimestamp(),
  });
  const logId = makeSafeId('slog');
  batch.set(doc(db, 'sync_logs', logId), {
    id: logId,
    supplierId: params.supplier.id,
    supplierName: clamp(params.supplier.name, 120),
    adapterKey: params.supplier.adapterKey,
    action: 'status_change',
    status: 'success',
    itemsTotal: 0,
    itemsCreated: 0,
    itemsUpdated: 0,
    itemsSkipped: 0,
    message: `تم تغيير حالة المورد إلى: ${SUPPLIER_STATUS_LABELS[params.status]}`,
    actorUid: params.adminUid,
    actorEmail: clamp(params.adminEmail, 160),
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `suppliers/${params.supplier.id}`);
    throw err;
  }
}

export async function deleteSupplierRecord(supplierId: string) {
  if (!SAFE_ID_REGEX.test(supplierId)) throw new Error('معرّف المورد غير صالح.');
  try {
    await Promise.all([
      deleteDoc(doc(db, 'suppliers', supplierId)),
      deleteDoc(doc(db, 'supplier_integrations', supplierId)),
    ]);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `suppliers/${supplierId}`);
    throw err;
  }
}

export async function persistConnectionTestResult(params: {
  supplier: SupplierRecord;
  integration: SupplierIntegrationRecord;
  result: SupplierConnectionTestResponse;
  adminUid: string;
  adminEmail: string;
}) {
  const batch = writeBatch(db);
  batch.update(doc(db, 'suppliers', params.supplier.id), {
    connectionStatus: params.result.status,
    connectionMessage: clamp(params.result.message, 400),
    updatedAt: serverTimestamp(),
  });

  const intUpdate: Record<string, unknown> = {
    lastTestAt: clamp(params.result.checkedAt, 40),
    lastTestStatus: params.result.ok ? 'ok' : params.result.status === 'untested' ? 'untested' : 'failed',
    lastTestMessage: clamp(params.result.message, 400),
    updatedByUid: params.adminUid,
    updatedAt: serverTimestamp(),
  };
  if (typeof params.result.latencyMs === 'number') intUpdate.lastTestLatencyMs = Math.round(params.result.latencyMs);
  if (typeof params.result.httpStatus === 'number') intUpdate.lastTestHttpStatus = Math.round(params.result.httpStatus);
  batch.update(doc(db, 'supplier_integrations', params.supplier.id), intUpdate);

  const logId = makeSafeId('slog');
  const logPayload: Record<string, unknown> = {
    id: logId,
    supplierId: params.supplier.id,
    supplierName: clamp(params.supplier.name, 120),
    adapterKey: params.supplier.adapterKey,
    action: 'connection_test',
    status: params.result.ok ? 'success' : params.result.status === 'untested' ? 'unverified' : 'failed',
    itemsTotal: params.result.sampleCount ?? 0,
    itemsCreated: 0,
    itemsUpdated: 0,
    itemsSkipped: 0,
    message: clamp(params.result.message, 500),
    actorUid: params.adminUid,
    actorEmail: clamp(params.adminEmail, 160),
    createdAt: serverTimestamp(),
  };
  if (typeof params.result.httpStatus === 'number') logPayload.httpStatus = Math.round(params.result.httpStatus);
  if (typeof params.result.latencyMs === 'number') logPayload.latencyMs = Math.round(params.result.latencyMs);
  batch.set(doc(db, 'sync_logs', logId), logPayload);

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `suppliers/${params.supplier.id}`);
    throw err;
  }
}

export async function importSupplierProductsBatch(params: {
  supplier: SupplierRecord;
  items: ImportableSupplierProduct[];
  existingProducts: MvProduct[];
  platformFeePercent: number;
  defaultShippingCost: number;
  publishApproved: boolean;
  adminUid: string;
  adminEmail: string;
}): Promise<{ created: number; updated: number; skipped: number }> {
  const existingByExternal = new Map<string, MvProduct>();
  for (const p of params.existingProducts) {
    if (p.supplierId === params.supplier.id && p.externalProductId) {
      existingByExternal.set(p.externalProductId.trim(), p);
    }
  }

  const nowIso = new Date().toISOString();
  let created = 0;
  let updated = 0;
  let skipped = 0;

  const batch = writeBatch(db);
  const feePercent = Math.max(0, Math.min(50, params.platformFeePercent || 5));

  for (const item of params.items.slice(0, 80)) {
    const extId = clamp(item.externalProductId, 120);
    if (!extId || item.nameAr.trim().length < 2) {
      skipped += 1;
      continue;
    }

    const basePrice = Math.max(0, roundMoney(item.basePrice));
    const marginMultiplier = 1 + Math.max(0, params.supplier.defaultMarginPercent) / 100;
    const rawSalePrice =
      item.suggestedSalePrice && item.suggestedSalePrice > 0
        ? roundMoney(item.suggestedSalePrice)
        : roundMoney(Math.max(1, basePrice * marginMultiplier));

    const platformFee = roundMoney((rawSalePrice * feePercent) / 100);
    const rawCommission =
      typeof item.suggestedCommission === 'number' && item.suggestedCommission >= 0
        ? roundMoney(item.suggestedCommission)
        : roundMoney(Math.max(0, rawSalePrice - basePrice - platformFee));

    const safeCommission = Math.min(Math.max(0, rawSalePrice - platformFee), rawCommission);
    const pricing = calculatePricingBreakdown(rawSalePrice, safeCommission, platformFee);
    if (!pricing.isValid) {
      skipped += 1;
      continue;
    }

    const existing = existingByExternal.get(extId);
    const cleanExtras = (item.extraImageUrls || [])
      .map((u) => (u || '').trim())
      .filter((u) => /^https:\/\//i.test(u))
      .slice(0, 8);
    const cleanSku = clamp(item.sku || extId, 80);

    if (existing) {
      // Duplicate prevention: update price/stock/sync timestamp instead of creating a duplicate
      const updateFields: Record<string, unknown> = {
        basePrice,
        salePrice: pricing.salePrice,
        suggestedCommission: safeCommission,
        affiliateCommission: pricing.affiliateCommission,
        platformFee: pricing.platformFee,
        merchantNet: pricing.merchantNet,
        stock: Math.max(0, Math.floor(item.stock)),
        lastSyncedAt: nowIso,
        updatedAt: serverTimestamp(),
      };
      if (cleanSku) updateFields.sku = cleanSku;
      if (cleanExtras.length > 0) updateFields.extraImageUrls = cleanExtras;
      batch.update(doc(db, 'products', existing.id), updateFields);
      updated += 1;
    } else {
      const ref = doc(collection(db, 'products'));
      const status: ProductStatus = params.publishApproved ? 'approved' : 'pending_review';
      const shipping =
        typeof params.supplier.defaultShippingCost === 'number' && params.supplier.defaultShippingCost >= 0
          ? params.supplier.defaultShippingCost
          : params.defaultShippingCost || 65;
      const newDoc: Record<string, unknown> = {
        merchantId: params.supplier.id,
        merchantUid: params.adminUid,
        merchantName: clamp(params.supplier.name, 120),
        nameAr: clamp(item.nameAr, 140),
        descriptionAr: clamp(item.descriptionAr || item.nameAr, 4000),
        category: clamp(item.category || 'منتجات أخرى', 80),
        basePrice,
        salePrice: pricing.salePrice,
        suggestedCommission: safeCommission,
        affiliateCommission: pricing.affiliateCommission,
        platformFee: pricing.platformFee,
        merchantNet: pricing.merchantNet,
        stock: Math.max(0, Math.floor(item.stock)),
        shippingMode: 'platform',
        shippingCost: Math.max(0, Math.min(5000, roundMoney(shipping))),
        status,
        isActive: params.publishApproved,
        supplierId: params.supplier.id,
        supplierName: clamp(params.supplier.name, 120),
        externalProductId: extId,
        lastSyncedAt: nowIso,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (cleanSku) newDoc.sku = cleanSku;
      if (params.supplier.returnPolicyAr) newDoc.returnPolicyAr = clamp(params.supplier.returnPolicyAr, 600);
      if (item.imageUrl && /^https:\/\//i.test(item.imageUrl)) {
        newDoc.imageUrl = item.imageUrl.slice(0, 300000);
      }
      if (cleanExtras.length > 0) newDoc.extraImageUrls = cleanExtras;
      batch.set(ref, newDoc);
      created += 1;
    }
  }

  const totalAfter = params.existingProducts.filter((p) => p.supplierId === params.supplier.id).length + created;
  batch.update(doc(db, 'suppliers', params.supplier.id), {
    productsCount: totalAfter,
    lastSyncedAt: nowIso,
    updatedAt: serverTimestamp(),
  });

  const logId = makeSafeId('slog');
  batch.set(doc(db, 'sync_logs', logId), {
    id: logId,
    supplierId: params.supplier.id,
    supplierName: clamp(params.supplier.name, 120),
    adapterKey: params.supplier.adapterKey,
    action: created > 0 ? 'product_import' : 'price_stock_sync',
    status: skipped > 0 && created + updated > 0 ? 'partial' : created + updated > 0 ? 'success' : 'failed',
    itemsTotal: params.items.length,
    itemsCreated: created,
    itemsUpdated: updated,
    itemsSkipped: skipped,
    message: `تمت عملية الاستيراد: ${created} جديد، ${updated} محدّث (منع التكرار)، ${skipped} متجاوز.`,
    actorUid: params.adminUid,
    actorEmail: clamp(params.adminEmail, 160),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return { created, updated, skipped };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'products[supplier-import]');
    throw err;
  }
}

export async function adminSetSupplierProductApproval(productId: string, approved: boolean) {
  try {
    await updateDoc(doc(db, 'products', productId), {
      status: approved ? 'approved' : 'hidden',
      isActive: approved,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `products/${productId}`);
    throw err;
  }
}

export function parseManualProductsJson(rawJson: string): ImportableSupplierProduct[] {
  const parsed = JSON.parse(rawJson);
  const arr = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.products)
    ? parsed.products
    : Array.isArray(parsed?.data)
    ? parsed.data
    : Array.isArray(parsed?.items)
    ? parsed.items
    : null;

  if (!arr) {
    throw new Error('صيغة JSON غير صحيحة. يجب أن تكون مصفوفة منتجات [] أو كائن يحتوي على مفتاح products.');
  }

  const normalized: ImportableSupplierProduct[] = [];
  for (const item of arr) {
    if (!item || typeof item !== 'object') continue;
    const extId = String(item.externalProductId ?? item.productId ?? item.id ?? item.sku ?? '').trim();
    const title = String(item.nameAr ?? item.productName ?? item.name ?? item.title ?? '').trim();
    if (!extId || title.length < 2) continue;

    const basePrice = Math.max(0, Number(item.basePrice ?? item.costPrice ?? item.price ?? 0) || 0);
    const salePrice = Number(item.salePrice ?? item.suggestedSalePrice ?? 0) || 0;
    const comm = Number(item.suggestedCommission ?? item.commission ?? item.profit ?? -1);
    const stock = Math.max(0, Math.floor(Number(item.stock ?? item.quantity ?? 0) || 0));
    const img = typeof item.imageUrl === 'string'
      ? item.imageUrl
      : typeof item.image === 'string'
      ? item.image
      : '';

    normalized.push({
      externalProductId: extId.slice(0, 120),
      nameAr: title.slice(0, 140),
      descriptionAr: String(item.descriptionAr ?? item.description ?? title).trim().slice(0, 4000) || title,
      category: String(item.category ?? 'منتجات أخرى').trim().slice(0, 80) || 'منتجات أخرى',
      basePrice,
      suggestedSalePrice: salePrice > 0 ? salePrice : undefined,
      suggestedCommission: Number.isFinite(comm) && comm >= 0 ? comm : undefined,
      stock,
      imageUrl: /^https:\/\//i.test(img.trim()) ? img.trim().slice(0, 500) : undefined,
    });
  }

  if (normalized.length === 0) {
    throw new Error('لم يُعثر على منتجات صالحة داخل النص (يلزم توفر id و name على الأقل لكل منتج).');
  }

  return normalized.slice(0, 100);
}

export interface CreateManualSupplierProductInput {
  supplier: SupplierRecord;
  existingSupplierProductsCount: number;
  nameAr: string;
  descriptionAr: string;
  category: string;
  sku: string;
  basePrice: number;
  salePrice: number;
  affiliateCommission: number;
  platformFeePercent: number;
  stock: number;
  shippingCost: number;
  returnPolicyAr?: string;
  imageUrl?: string;
  extraImageUrls?: string[];
  approveImmediately: boolean;
  adminUid: string;
  adminEmail: string;
}

export async function createManualSupplierProduct(
  input: CreateManualSupplierProductInput
): Promise<string> {
  const nameAr = clamp(input.nameAr, 140);
  if (nameAr.length < 2) throw new Error('يرجى إدخال اسم المنتج (حرفان على الأقل).');

  const basePrice = Math.max(0, roundMoney(Number(input.basePrice) || 0));
  const salePrice = roundMoney(Number(input.salePrice) || 0);
  if (salePrice <= 0) throw new Error('سعر البيع يجب أن يكون أكبر من صفر.');
  if (salePrice < basePrice) {
    throw new Error('سعر البيع أقل من سعر الجملة لدى المورد.');
  }

  const feePercent = Math.max(0, Math.min(50, Number(input.platformFeePercent) || 5));
  const platformFee = roundMoney((salePrice * feePercent) / 100);
  const affiliateCommission = Math.max(0, roundMoney(Number(input.affiliateCommission) || 0));
  const pricing = calculatePricingBreakdown(salePrice, affiliateCommission, platformFee);
  if (!pricing.isValid) {
    throw new Error('إجمالي العمولة ورسوم المنصة يتجاوز سعر البيع.');
  }

  const cleanSku = clamp(input.sku, 80);
  const extId = cleanSku || makeSafeId('ext');
  const cleanPrimary = sanitizeHttpsUrl(input.imageUrl, 300000);
  const cleanExtras = (input.extraImageUrls || [])
    .map((u) => (u || '').trim())
    .filter((u) => /^https:\/\//i.test(u))
    .slice(0, 8);

  const nowIso = new Date().toISOString();
  const status: ProductStatus = input.approveImmediately ? 'approved' : 'pending_review';
  const ref = doc(collection(db, 'products'));
  const docData: Record<string, unknown> = {
    merchantId: input.supplier.id,
    merchantUid: input.adminUid,
    merchantName: clamp(input.supplier.name, 120),
    nameAr,
    descriptionAr: clamp(input.descriptionAr || nameAr, 4000),
    category: clamp(input.category || 'منتجات أخرى', 80),
    basePrice,
    salePrice: pricing.salePrice,
    suggestedCommission: affiliateCommission,
    affiliateCommission: pricing.affiliateCommission,
    platformFee: pricing.platformFee,
    merchantNet: pricing.merchantNet,
    stock: Math.max(0, Math.floor(Number(input.stock) || 0)),
    shippingMode: 'platform',
    shippingCost: Math.max(0, Math.min(5000, roundMoney(Number(input.shippingCost) || 0))),
    status,
    isActive: input.approveImmediately,
    supplierId: input.supplier.id,
    supplierName: clamp(input.supplier.name, 120),
    externalProductId: extId,
    lastSyncedAt: nowIso,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (cleanSku) docData.sku = cleanSku;
  if (input.returnPolicyAr?.trim() || input.supplier.returnPolicyAr) {
    docData.returnPolicyAr = clamp(input.returnPolicyAr || input.supplier.returnPolicyAr, 600);
  }
  if (cleanPrimary) docData.imageUrl = cleanPrimary;
  if (cleanExtras.length > 0) docData.extraImageUrls = cleanExtras;

  const batch = writeBatch(db);
  batch.set(ref, docData);
  batch.update(doc(db, 'suppliers', input.supplier.id), {
    productsCount: Math.max(0, input.existingSupplierProductsCount + 1),
    lastSyncedAt: nowIso,
    updatedAt: serverTimestamp(),
  });
  const logId = makeSafeId('slog');
  batch.set(doc(db, 'sync_logs', logId), {
    id: logId,
    supplierId: input.supplier.id,
    supplierName: clamp(input.supplier.name, 120),
    adapterKey: input.supplier.adapterKey,
    action: 'manual_entry',
    status: 'success',
    itemsTotal: 1,
    itemsCreated: 1,
    itemsUpdated: 0,
    itemsSkipped: 0,
    message: `إضافة منتج يدوي "${clamp(nameAr, 60)}" (${status === 'approved' ? 'معتمد' : 'بانتظار المراجعة'}).`,
    actorUid: input.adminUid,
    actorEmail: clamp(input.adminEmail, 160),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `products/${ref.id}`);
    throw err;
  }
}

function readRowField(row: Record<string, unknown>, aliases: string[]): string {
  const keys = Object.keys(row);
  const normalizedAliases = aliases.map((a) => a.toLowerCase().trim());
  for (const k of keys) {
    const cleanKey = k.toLowerCase().trim();
    if (normalizedAliases.includes(cleanKey)) {
      const val = row[k];
      if (val !== undefined && val !== null) return String(val).trim();
    }
  }
  return '';
}

export function parseSpreadsheetRows(rows: Array<Record<string, unknown>>): ImportableSupplierProduct[] {
  const normalized: ImportableSupplierProduct[] = [];
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    if (!row || typeof row !== 'object') continue;

    const sku = readRowField(row, ['sku', 'كود', 'رمز المنتج', 'product_code', 'code']);
    const extRaw = readRowField(row, [
      'externalproductid', 'external_id', 'id', 'productid', 'معرف', 'المعرف الأصلي', 'sku', 'كود', 'رمز المنتج',
    ]);
    const title = readRowField(row, [
      'namear', 'name', 'title', 'productname', 'اسم المنتج', 'المنتج', 'الاسم',
    ]);
    if (!title || title.length < 2) continue;

    const extId = (extRaw || sku || `ROW-${i + 1}`).slice(0, 120);
    const desc = readRowField(row, ['descriptionar', 'description', 'الوصف', 'التفاصيل']) || title;
    const category = readRowField(row, ['category', 'التصنيف', 'القسم']) || 'منتجات أخرى';

    const basePrice = Math.max(
      0,
      Number(
        readRowField(row, [
          'baseprice', 'wholesaleprice', 'wholesale_price', 'costprice', 'cost', 'price', 'سعر الجملة', 'التكلفة', 'سعر المورد',
        ]).replace(/[^\d.-]/g, '')
      ) || 0
    );
    const saleRaw = Number(
      readRowField(row, [
        'saleprice', 'sale_price', 'suggestedsaleprice', 'selling_price', 'سعر البيع', 'السعر',
      ]).replace(/[^\d.-]/g, '')
    );
    const commStr = readRowField(row, [
      'suggestedcommission', 'affiliatecommission', 'commission', 'profit', 'العمولة', 'عمولة المسوق',
    ]).replace(/[^\d.-]/g, '');
    const commRaw = commStr !== '' ? Number(commStr) : -1;
    const stock = Math.max(
      0,
      Math.floor(
        Number(readRowField(row, ['stock', 'quantity', 'qty', 'المخزون', 'الكمية']).replace(/[^\d.-]/g, '')) || 0
      )
    );

    const img = readRowField(row, ['imageurl', 'image_url', 'image', 'الصورة', 'رابط الصورة']);
    const extrasRaw = readRowField(row, ['extraimageurls', 'extra_images', 'extraimages', 'صور إضافية', 'روابط صور']);
    const extraImageUrls = extrasRaw
      ? extrasRaw
          .split(/[,\n;|]+/)
          .map((u) => u.trim())
          .filter((u) => /^https:\/\//i.test(u))
          .slice(0, 8)
      : undefined;

    normalized.push({
      externalProductId: extId,
      sku: (sku || extId).slice(0, 80),
      nameAr: title.slice(0, 140),
      descriptionAr: desc.slice(0, 4000),
      category: category.slice(0, 80),
      basePrice,
      suggestedSalePrice: Number.isFinite(saleRaw) && saleRaw > 0 ? saleRaw : undefined,
      suggestedCommission: Number.isFinite(commRaw) && commRaw >= 0 ? commRaw : undefined,
      stock,
      imageUrl: /^https:\/\//i.test(img) ? img.slice(0, 500) : undefined,
      extraImageUrls: extraImageUrls && extraImageUrls.length > 0 ? extraImageUrls : undefined,
    });
  }

  if (normalized.length === 0) {
    throw new Error('لم يُعثر على صفوف صالحة. تأكد من وجود عمود "اسم المنتج" أو "name" في الملف.');
  }
  return normalized.slice(0, 100);
}

export async function parseSpreadsheetProducts(file: File): Promise<ImportableSupplierProduct[]> {
  const maxBytes = 5 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error('حجم الملف يتجاوز الحد الأقصى المسموح (5 ميجابايت).');
  }
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = wb.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('الملف لا يحتوي على أي ورقة عمل صالحة.');
  }
  const sheet = wb.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  return parseSpreadsheetRows(rows);
}

export function downloadSupplierProductsTemplate(format: 'csv' | 'xlsx') {
  const sampleRows = [
    {
      sku: 'SUP-SKU-001',
      nameAr: 'مثال: سماعة بلوتوث لاسلكية',
      descriptionAr: 'وصف مختصر للمنتج والمواصفات',
      category: 'الإلكترونيات',
      basePrice: 250,
      salePrice: 400,
      commission: 60,
      stock: 50,
      imageUrl: 'https://example.com/product.jpg',
      extraImages: 'https://example.com/product-2.jpg,https://example.com/product-3.jpg',
    },
  ];
  const ws = XLSX.utils.json_to_sheet(sampleRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Products');
  if (format === 'csv') {
    const csv = `\uFEFF${XLSX.utils.sheet_to_csv(ws)}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'memostore-supplier-products-template.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  } else {
    XLSX.writeFile(wb, 'memostore-supplier-products-template.xlsx');
  }
}

export function buildSupplierDispatchMessage(order: MvOrder, supplier: SupplierRecord): string {
  return [
    `طلب توريد جديد من MemoStore — #${order.orderNumber}`,
    `المورد: ${supplier.name}`,
    `المنتج: ${order.productName}`,
    `الكمية: ${order.quantity}`,
    `العميل: ${order.customerName}`,
    `الهاتف: ${order.customerPhone}${order.customerAltPhone ? ` / ${order.customerAltPhone}` : ''}`,
    `العنوان: ${order.governorate} - ${order.city} - ${order.address}`,
    `الإجمالي للتحصيل: ${order.totalAmount} ج.م (${order.paymentMethod === 'cod' ? 'الدفع عند الاستلام' : 'مدفوع إلكترونياً'})`,
    order.notes ? `ملاحظات: ${order.notes}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

// --- Backend API clients (Admin-only, single 401 token refresh retry) ---
async function supplierApiFetch<T>(
  user: User,
  path: string,
  init: RequestInit
): Promise<{ status: number; ok: boolean; data: T }> {
  const run = async (forceRefresh: boolean) => {
    const token = await user.getIdToken(forceRefresh);
    return fetch(path, {
      ...init,
      credentials: 'same-origin',
      cache: 'no-store',
      headers: {
        ...(init.headers || {}),
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
    });
  };

  let res = await run(false);
  if (res.status === 401) {
    res = await run(true);
  }
  const text = await res.text().catch(() => '');
  let parsed: any = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    throw new Error(`استجابة غير صالحة من خادم الموردين (HTTP ${res.status}).`);
  }
  return { status: res.status, ok: res.ok, data: parsed as T };
}

export async function fetchSupplierAdapters(user: User): Promise<SupplierAdapterInfo[]> {
  const res = await supplierApiFetch<{ ok: boolean; adapters?: SupplierAdapterInfo[] }>(
    user,
    '/api/suppliers/adapters',
    { method: 'GET' }
  );
  if (!res.ok || !Array.isArray(res.data?.adapters)) {
    throw new Error('تعذر تحميل قائمة مهايئات الموردين من الخادم.');
  }
  return res.data.adapters;
}

export async function checkSupplierEnvStatus(
  user: User,
  names: string[]
): Promise<Record<string, { allowed: boolean; configured: boolean }>> {
  const clean = names.map((n) => n.trim()).filter(Boolean);
  if (clean.length === 0) return {};
  const res = await supplierApiFetch<{
    ok: boolean;
    statuses?: Record<string, { allowed: boolean; configured: boolean }>;
  }>(user, '/api/suppliers/env-status', {
    method: 'POST',
    body: JSON.stringify({ names: clean }),
  });
  if (!res.ok || !res.data?.statuses) return {};
  return res.data.statuses;
}

export async function runSupplierConnectionTest(
  user: User,
  payload: {
    adapterKey: SupplierAdapterKey;
    authType: SupplierAuthType;
    apiBaseUrl?: string;
    productsEndpoint?: string;
    apiKeyHeaderName?: string;
    apiSecretHeaderName?: string;
    secretEnvKeyName?: string;
    secretEnvSecretName?: string;
    transientApiKey?: string;
    transientApiSecret?: string;
  }
): Promise<SupplierConnectionTestResponse> {
  const res = await supplierApiFetch<SupplierConnectionTestResponse>(user, '/api/suppliers/test-connection', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  if (!res.data || typeof res.data.message !== 'string') {
    throw new Error(`فشل اختبار اتصال المورد (HTTP ${res.status}).`);
  }
  return res.data;
}

export async function fetchSupplierProductsPreview(
  user: User,
  payload: {
    adapterKey: SupplierAdapterKey;
    authType: SupplierAuthType;
    apiBaseUrl?: string;
    productsEndpoint?: string;
    apiKeyHeaderName?: string;
    apiSecretHeaderName?: string;
    secretEnvKeyName?: string;
    secretEnvSecretName?: string;
    transientApiKey?: string;
    transientApiSecret?: string;
  }
): Promise<SupplierProductsFetchResponse> {
  const res = await supplierApiFetch<SupplierProductsFetchResponse>(user, '/api/suppliers/fetch-products', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  if (!res.data || !Array.isArray(res.data.products)) {
    throw new Error(`تعذر جلب منتجات المورد (HTTP ${res.status}).`);
  }
  return res.data;
}
