import { Router, type Request, type Response } from 'express';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { GoogleGenAI } from '@google/genai';
import { FIREBASE_PROJECT_ID, FIRESTORE_REST_BASE } from './firebaseConfig.ts';

const ROOT_ADMIN_EMAIL = 'ahmedahmedbn949@gmail.com';
const ALLOWED_MODELS = ['gemini-helium', 'gemini-4-hydrogen', 'gemini-3.5-flash-lite'] as const;
type AllowedModel = (typeof ALLOWED_MODELS)[number];
type MemoAiPlanId = 'free' | 'pro' | 'premium';
type DetectedRole = 'admin' | 'merchant' | 'affiliate' | 'pending';

// Initialize Firebase Admin with projectId only — verifyIdToken() needs zero IAM privileges
if (!getApps().length) {
  initializeApp({ projectId: FIREBASE_PROJECT_ID });
}

interface PlanConfig {
  id: MemoAiPlanId;
  nameAr: string;
  priceEgp: number;
  dailyLimit: number;
  monthlyLimit: number;
  featuresAr: string[];
  isEnabled: boolean;
}

interface MemoAiConfig {
  enabled: boolean;
  merchantEnabled: boolean;
  affiliateEnabled: boolean;
  adminEnabled: boolean;
  model: AllowedModel;
  retentionDays: number;
  plans: Record<MemoAiPlanId, PlanConfig>;
}

const DEFAULT_CONFIG: MemoAiConfig = {
  enabled: true,
  merchantEnabled: true,
  affiliateEnabled: true,
  adminEnabled: true,
  model: 'gemini-helium',
  retentionDays: 90,
  plans: {
    free: {
      id: 'free',
      nameAr: 'المجانية (Free)',
      priceEgp: 0,
      dailyLimit: 15,
      monthlyLimit: 150,
      featuresAr: [
        'تحليل بيانات حسابك الفعلية',
        'اقتراحات تسويق ووصف منتجات',
        'فهم العامية المصرية والعربية والإنجليزية',
      ],
      isEnabled: true,
    },
    pro: {
      id: 'pro',
      nameAr: 'الاحترافية (Pro)',
      priceEgp: 199,
      dailyLimit: 80,
      monthlyLimit: 1500,
      featuresAr: [
        'حد رسائل يومي وشهري مرتفع',
        'تحليل أعمق للمبيعات والأرباح والتحويل',
        'كتابة حملات إعلانية كاملة ومتعددة الزوايا',
      ],
      isEnabled: true,
    },
    premium: {
      id: 'premium',
      nameAr: 'المتقدمة (Premium)',
      priceEgp: 499,
      dailyLimit: 300,
      monthlyLimit: 6000,
      featuresAr: [
        'أعلى سعة رسائل للفرق والمتاجر الكبيرة',
        'تقارير استراتيجية وخطط تسعير شاملة',
        'أولوية في سرعة الاستجابة والميزات الجديدة',
      ],
      isEnabled: true,
    },
  },
};

const ROLE_SHORTCUTS: Record<DetectedRole, Array<{ title: string; prompt: string }>> = {
  merchant: [
    { title: 'تحليل مبيعاتي', prompt: 'حلل أداء منتجاتي وطلباتي الحالية وأعطني أهم 3 ملاحظات عملية لزيادة المبيعات.' },
    { title: 'أفضل المنتجات ربحاً', prompt: 'إيه أكتر منتجات عندي بتحقق مبيعات وهامش ربح كويس للمسوّق؟ وإزاي أحسّن الباقي؟' },
    { title: 'كتابة وصف تسويقي', prompt: 'اكتب لي وصف تسويقي جذاب بالعامية المصرية لواحد من منتجاتي الحالية عشان المسوقين يبيعوه أسرع.' },
    { title: 'خطة تسعير وعمولة', prompt: 'اقترح عليا أنسب نسبة عمولة للمسوقين بناءً على أسعار منتجاتي الحالية عشان أجذب مسوقين أكتر.' },
  ],
  affiliate: [
    { title: 'ملخص أرباحي', prompt: 'اديني ملخص واضح لطلباتي وعمولاتي المتاحة والمعلقة وإجمالي السحوبات عندي.' },
    { title: 'ترشيح منتجات سهلة البيع', prompt: 'رشحلي أفضل 3 منتجات من الكتالوج الحالي بعمولة كويسة وتناسب التسويق على السوشيال ميديا.' },
    { title: 'سكريبت ريلز وتيك توك', prompt: 'اكتبلي سكريبت فيديو قصير (30 ثانية) بالعامية المصرية لبيع منتج من أعلى المنتجات عمولة في المنصة.' },
    { title: 'تزويد معدل التحويل', prompt: 'إزاي أزود معدل تحويل النقرات عندي لطلبات مؤكدة؟ اديني خطة عملية من 5 خطوات.' },
  ],
  admin: [
    { title: 'تقرير المنصة التنفيذي', prompt: 'اعرض لي ملخص تنفيذي سريع لحالة المنصة اليوم: التجار، المسوقين، المنتجات، الطلبات، والمالية.' },
    { title: 'المراجعات المعلقة', prompt: 'إيه أهم المراجعات والطلبات المعلقة اللي محتاجة تدخل فوري من الإدارة؟' },
    { title: 'تحليل نمو المبيعات', prompt: 'حلل نسب الطلبات المكتملة مقابل الملغاة وأعطني توصيات لتقليل الإلغاءات والمرتجعات.' },
    { title: 'فكرة لتحسين الأرباح', prompt: 'اقترح 3 مبادرات عملية لزيادة حجم مبيعات التجار ونشاط المسوقين هذا الشهر.' },
  ],
  pending: [
    { title: 'خطوات تفعيل حسابي', prompt: 'إيه حالة حسابي حالياً وإيه الخطوات المطلوبة عشان أبدأ استخدام المنصة؟' },
    { title: 'شرح نظام العمولات', prompt: 'اشرحلي بالعامية المصرية إزاي نظام العمولات والأرباح في MemoStore Affiliate شغال.' },
    { title: 'نصائح للبداية', prompt: 'أجهز إيه كمسوّق أو تاجر قبل ما يتفعل حسابي على المنصة؟' },
  ],
};

// Server-side in-memory usage ledger synced with Firestore REST usage doc to block rapid client bypass
interface ServerUsageRecord {
  dailyDate: string;
  dailyCount: number;
  monthlyKey: string;
  monthlyCount: number;
  totalCount: number;
}
const serverUsageLedger = new Map<string, ServerUsageRecord>();
const inFlightRequestsByUid = new Map<string, number>();
const processedRequestIds = new Map<string, { expiresAt: number; usage: ServerUsageRecord }>();
const REQUEST_ID_TTL_MS = 10 * 60 * 1000;

export function getGeminiApiKey(): string {
  const raw = process.env.GEMINI_API_KEY;
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'MY_GEMINI_API_KEY') return '';
  return trimmed;
}

function sanitizeSecretText(raw: unknown, secret?: string): string {
  let text = String(raw || '').replace(/\s+/g, ' ');
  const trimmedSecret = typeof secret === 'string' ? secret.trim() : '';
  if (trimmedSecret) text = text.replaceAll(trimmedSecret, '[REDACTED]');
  return text
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED]')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/(x-goog-api-key["']?\s*[:=]\s*["']?)[^\s"',}]+/gi, '$1[REDACTED]')
    .replace(/([?&](?:key|api_key|apiKey)=)[^&\s"']+/gi, '$1[REDACTED]')
    .slice(0, 260);
}

function extractInteractionText(interaction: any): string {
  if (typeof interaction?.output_text === 'string' && interaction.output_text.trim()) {
    return interaction.output_text.trim();
  }
  const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
  const parts: string[] = [];
  for (const step of steps) {
    if (step?.type !== 'model_output') continue;
    const content = Array.isArray(step?.content) ? step.content : [];
    for (const block of content) {
      if (block?.type === 'text' && typeof block?.text === 'string' && block.text) {
        parts.push(block.text);
      }
    }
  }
  return parts.join('').trim();
}

function classifyGeminiUpstreamError(
  err: any,
  model: AllowedModel,
  apiKey?: string
): {
  httpStatus: number;
  errorCode: string;
  errorCategory: 'auth' | 'method_not_allowed' | 'provider' | 'connection';
  message: string;
  sanitizedUpstreamMsg: string;
} {
  const rawStatus = Number(err?.status || err?.statusCode || 0);
  const rawBodyStr = typeof err?.body === 'string' ? err.body : '';
  let parsedBodyHints = '';
  if (rawBodyStr) {
    try {
      const parsed = JSON.parse(rawBodyStr);
      const first = Array.isArray(parsed) ? parsed[0] : parsed;
      const errObj = first?.error || first;
      const reasons = Array.isArray(errObj?.details)
        ? errObj.details.map((d: any) => d?.reason).filter((r: any) => typeof r === 'string')
        : [];
      parsedBodyHints = [errObj?.status, errObj?.message, ...reasons].filter(Boolean).join(' ');
    } catch {
      parsedBodyHints = rawBodyStr.slice(0, 500);
    }
  }
  const sanitizedUpstreamMsg = sanitizeSecretText(
    parsedBodyHints || err?.message || err?.cause?.message || String(err || ''),
    apiKey
  );
  const combined = `${String(err?.code || '')} ${sanitizedUpstreamMsg} ${sanitizeSecretText(err?.message || '', apiKey)}`;

  const isTimeout = err?.name === 'AbortError' || err?.name === 'TimeoutError' || /TIMEOUT|ETIMEDOUT|aborted/i.test(combined);
  const isMethodError = rawStatus === 405;
  const isInvalidKey =
    rawStatus === 401 ||
    rawStatus === 403 ||
    /API_KEY_INVALID|API key not valid|API key expired|PERMISSION_DENIED|UNAUTHENTICATED|invalid api key|invalid_api_key/i.test(combined);
  const isQuotaExceeded =
    rawStatus === 429 || /RESOURCE_EXHAUSTED|quota exceeded|rate.?limit|too many requests/i.test(combined);
  const isModelError = rawStatus === 404 || /NOT_FOUND|model .* not found/i.test(combined);
  const isBadRequest = rawStatus === 400;
  const isNetworkError =
    isTimeout || /ENOTFOUND|ECONNRESET|ECONNREFUSED|EAI_AGAIN|fetch failed|network|socket hang up/i.test(combined);

  if (isMethodError) {
    return {
      httpStatus: 405,
      errorCode: 'method_not_allowed',
      errorCategory: 'method_not_allowed',
      message: 'رفض مزود Gemini طريقة الطلب (HTTP 405 – Method Not Allowed).',
      sanitizedUpstreamMsg,
    };
  }
  if (isInvalidKey) {
    return {
      httpStatus: rawStatus === 403 ? 403 : 401,
      errorCode: 'api_key_invalid',
      errorCategory: 'auth',
      message:
        'مفتاح Gemini API (GEMINI_API_KEY) غير صالح أو منتهي الصلاحية أو لا يملك صلاحية الوصول إلى Gemini API. تحقق من المفتاح في إعدادات البيئة على Vercel ثم أعد النشر.',
      sanitizedUpstreamMsg,
    };
  }
  if (isQuotaExceeded) {
    return {
      httpStatus: 429,
      errorCode: 'quota_exceeded',
      errorCategory: 'provider',
      message:
        'تم تجاوز الحصة المسموح بها (Quota / Rate Limit) لمفتاح Gemini API (HTTP 429). انتظر قليلاً أو راجع باقة الفوترة والحصة في Google AI Studio.',
      sanitizedUpstreamMsg,
    };
  }
  if (isModelError) {
    return {
      httpStatus: 404,
      errorCode: 'model_not_found',
      errorCategory: 'provider',
      message: `النموذج ${model} غير متاح حالياً لدى Gemini API (HTTP 404).`,
      sanitizedUpstreamMsg,
    };
  }
  if (isBadRequest) {
    return {
      httpStatus: 400,
      errorCode: 'provider_bad_request',
      errorCategory: 'provider',
      message: `رفض مزود Gemini معلمات الطلب على النموذج ${model} (HTTP 400). تأكد من صحة إعدادات النموذج والمفتاح.`,
      sanitizedUpstreamMsg,
    };
  }
  if (isTimeout) {
    return {
      httpStatus: 504,
      errorCode: 'timeout',
      errorCategory: 'connection',
      message: 'انتهت مهلة الاتصال بخدمة Gemini API قبل وصول الرد. يرجى إعادة الاختبار بعد لحظات.',
      sanitizedUpstreamMsg,
    };
  }
  if (isNetworkError) {
    return {
      httpStatus: 502,
      errorCode: 'connection_failed',
      errorCategory: 'connection',
      message: 'فشل الاتصال بخوادم Gemini API من الخادم. تحقق من الشبكة وحالة خدمة Google Gemini ثم أعد المحاولة.',
      sanitizedUpstreamMsg,
    };
  }

  return {
    httpStatus: rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500,
    errorCode: rawStatus ? `http_${rawStatus}` : 'connection_failed',
    errorCategory: 'connection',
    message: 'فشل الاتصال بخدمة Gemini API حالياً. يرجى إعادة المحاولة.',
    sanitizedUpstreamMsg,
  };
}

function cleanupExpiredRequestIds() {
  const now = Date.now();
  if (processedRequestIds.size < 200) return;
  for (const [key, val] of processedRequestIds.entries()) {
    if (val.expiresAt <= now) processedRequestIds.delete(key);
  }
}

function getThinkingLevelForModel(model: AllowedModel): 'minimal' | 'low' {
  // gemini-4-hydrogen does not support 'minimal'; gemini-helium & gemini-3.5-flash-lite support it for fast chat
  return model === 'gemini-4-hydrogen' ? 'low' : 'minimal';
}

function getDateKeys() {
  const now = new Date();
  const dailyDate = now.toISOString().slice(0, 10);
  const monthlyKey = now.toISOString().slice(0, 7);
  return { dailyDate, monthlyKey };
}

function getEffectiveUsage(uid: string, fsUsage: Partial<ServerUsageRecord> | null): ServerUsageRecord {
  const { dailyDate, monthlyKey } = getDateKeys();
  const mem = serverUsageLedger.get(uid);

  const norm = (r: Partial<ServerUsageRecord> | null | undefined): ServerUsageRecord => ({
    dailyDate,
    dailyCount: r?.dailyDate === dailyDate && typeof r.dailyCount === 'number' ? r.dailyCount : 0,
    monthlyKey,
    monthlyCount: r?.monthlyKey === monthlyKey && typeof r.monthlyCount === 'number' ? r.monthlyCount : 0,
    totalCount: typeof r?.totalCount === 'number' ? r.totalCount : 0,
  });

  const a = norm(fsUsage);
  const b = norm(mem);
  return {
    dailyDate,
    dailyCount: Math.max(a.dailyCount, b.dailyCount),
    monthlyKey,
    monthlyCount: Math.max(a.monthlyCount, b.monthlyCount),
    totalCount: Math.max(a.totalCount, b.totalCount),
  };
}

function incrementServerUsage(uid: string, current: ServerUsageRecord, requestId?: string): ServerUsageRecord {
  cleanupExpiredRequestIds();
  if (requestId) {
    const existing = processedRequestIds.get(`${uid}:${requestId}`);
    if (existing && existing.expiresAt > Date.now()) {
      return existing.usage;
    }
  }
  const { dailyDate, monthlyKey } = getDateKeys();
  const next: ServerUsageRecord = {
    dailyDate,
    dailyCount: (current.dailyDate === dailyDate ? current.dailyCount : 0) + 1,
    monthlyKey,
    monthlyCount: (current.monthlyKey === monthlyKey ? current.monthlyCount : 0) + 1,
    totalCount: current.totalCount + 1,
  };
  serverUsageLedger.set(uid, next);
  if (requestId) {
    processedRequestIds.set(`${uid}:${requestId}`, { expiresAt: Date.now() + REQUEST_ID_TTL_MS, usage: next });
  }
  return next;
}

async function createStreamWithRetry(
  ai: GoogleGenAI,
  params: Parameters<GoogleGenAI['interactions']['create']>[0],
  maxRetries = 2
): Promise<AsyncIterable<any>> {
  let attempt = 0;
  while (true) {
    try {
      return (await ai.interactions.create(params as any)) as unknown as AsyncIterable<any>;
    } catch (err: any) {
      const status = Number(err?.status || err?.statusCode || err?.code || 0);
      const msg = String(err?.message || '');
      const isTransient =
        status === 502 ||
        status === 503 ||
        status === 504 ||
        /ECONNRESET|ETIMEDOUT|fetch failed|overloaded/i.test(msg);
      if (!isTransient || attempt >= maxRetries) {
        throw err;
      }
      const delayMs = 600 * Math.pow(2, attempt);
      await new Promise((r) => setTimeout(r, delayMs));
      attempt += 1;
    }
  }
}

// --- Firestore REST helpers (enforces firestore.rules using the caller's own verified ID token) ---
function fromFsValue(v: any): any {
  if (!v || typeof v !== 'object') return null;
  if ('stringValue' in v) return v.stringValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('timestampValue' in v) return v.timestampValue;
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) return (v.arrayValue?.values || []).map(fromFsValue);
  if ('mapValue' in v) {
    const out: Record<string, any> = {};
    const fields = v.mapValue?.fields || {};
    for (const [k, fv] of Object.entries(fields)) {
      out[k] = fromFsValue(fv);
    }
    return out;
  }
  return null;
}

function fromFsDoc(doc: any): Record<string, any> | null {
  if (!doc || !doc.fields) return null;
  const out: Record<string, any> = {};
  if (typeof doc.name === 'string') {
    const parts = doc.name.split('/');
    out.id = parts[parts.length - 1];
  }
  for (const [k, v] of Object.entries(doc.fields)) {
    out[k] = fromFsValue(v);
  }
  return out;
}

async function fsGetDoc(docPath: string, idToken: string): Promise<Record<string, any> | null> {
  try {
    const res = await fetch(`${FIRESTORE_REST_BASE}/${docPath}`, {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (!res.ok) {
      if (res.status !== 404) {
        console.warn('[Memo AI] fsGetDoc non-OK', { status: res.status, path: docPath.split('/')[0] });
      }
      return null;
    }
    const json = await res.json();
    return fromFsDoc(json);
  } catch (err: any) {
    console.warn('[Memo AI] fsGetDoc failed', { path: docPath.split('/')[0], message: err?.message || String(err) });
    return null;
  }
}

async function fsRunQuery(
  collectionId: string,
  idToken: string,
  whereFilters: Array<{ field: string; op: 'EQUAL'; value: string | boolean }>,
  limitCount = 50
): Promise<Array<Record<string, any>>> {
  try {
    const filters = whereFilters.map((f) => ({
      fieldFilter: {
        field: { fieldPath: f.field },
        op: f.op,
        value: typeof f.value === 'boolean' ? { booleanValue: f.value } : { stringValue: f.value },
      },
    }));

    const structuredQuery: Record<string, any> = {
      from: [{ collectionId }],
      limit: limitCount,
    };
    if (filters.length === 1) {
      structuredQuery.where = filters[0];
    } else if (filters.length > 1) {
      structuredQuery.where = {
        compositeFilter: {
          op: 'AND',
          filters,
        },
      };
    }

    const res = await fetch(`${FIRESTORE_REST_BASE}:runQuery`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ structuredQuery }),
    });
    if (!res.ok) {
      console.warn('[Memo AI] fsRunQuery non-OK', { status: res.status, collectionId });
      return [];
    }
    const rows = (await res.json()) as any[];
    if (!Array.isArray(rows)) return [];
    return rows.map((r) => fromFsDoc(r.document)).filter(Boolean) as Array<Record<string, any>>;
  } catch (err: any) {
    console.warn('[Memo AI] fsRunQuery failed', { collectionId, message: err?.message || String(err) });
    return [];
  }
}

function normalizeModel(raw: unknown): AllowedModel {
  if (typeof raw === 'string' && (ALLOWED_MODELS as readonly string[]).includes(raw)) {
    return raw as AllowedModel;
  }
  return 'gemini-helium';
}

function mergeConfig(raw: Record<string, any> | null): MemoAiConfig {
  if (!raw) return DEFAULT_CONFIG;
  const rawPlans = raw.plans && typeof raw.plans === 'object' ? raw.plans : {};
  const mergePlan = (id: MemoAiPlanId): PlanConfig => {
    const def = DEFAULT_CONFIG.plans[id];
    const p = rawPlans[id];
    if (!p || typeof p !== 'object') return def;
    return {
      id,
      nameAr: typeof p.nameAr === 'string' && p.nameAr.trim() ? p.nameAr.trim() : def.nameAr,
      priceEgp: typeof p.priceEgp === 'number' && p.priceEgp >= 0 ? p.priceEgp : def.priceEgp,
      dailyLimit: typeof p.dailyLimit === 'number' && p.dailyLimit >= 0 ? Math.floor(p.dailyLimit) : def.dailyLimit,
      monthlyLimit: typeof p.monthlyLimit === 'number' && p.monthlyLimit >= 0 ? Math.floor(p.monthlyLimit) : def.monthlyLimit,
      featuresAr: Array.isArray(p.featuresAr) && p.featuresAr.length > 0
        ? p.featuresAr.filter((x: unknown) => typeof x === 'string' && x.trim()).slice(0, 8)
        : def.featuresAr,
      isEnabled: typeof p.isEnabled === 'boolean' ? p.isEnabled : def.isEnabled,
    };
  };

  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : DEFAULT_CONFIG.enabled,
    merchantEnabled: typeof raw.merchantEnabled === 'boolean' ? raw.merchantEnabled : DEFAULT_CONFIG.merchantEnabled,
    affiliateEnabled: typeof raw.affiliateEnabled === 'boolean' ? raw.affiliateEnabled : DEFAULT_CONFIG.affiliateEnabled,
    adminEnabled: typeof raw.adminEnabled === 'boolean' ? raw.adminEnabled : DEFAULT_CONFIG.adminEnabled,
    model: normalizeModel(raw.model),
    retentionDays: typeof raw.retentionDays === 'number' && raw.retentionDays >= 1 ? Math.min(365, Math.floor(raw.retentionDays)) : 90,
    plans: {
      free: mergePlan('free'),
      pro: mergePlan('pro'),
      premium: mergePlan('premium'),
    },
  };
}

function isRoleEnabled(config: MemoAiConfig, role: DetectedRole): boolean {
  if (!config.enabled) return false;
  if (role === 'admin') return config.adminEnabled;
  if (role === 'merchant') return config.merchantEnabled;
  if (role === 'affiliate') return config.affiliateEnabled;
  return true;
}

function resolveEffectivePlan(config: MemoAiConfig, subDoc: Record<string, any> | null): {
  planId: MemoAiPlanId;
  plan: PlanConfig;
  status: string;
  expiresAt: string;
} {
  let planId: MemoAiPlanId = 'free';
  let status = 'active';
  let expiresAt = '';

  if (subDoc && (subDoc.planId === 'free' || subDoc.planId === 'pro' || subDoc.planId === 'premium')) {
    const expired =
      typeof subDoc.expiresAt === 'string' &&
      subDoc.expiresAt.length >= 10 &&
      new Date(subDoc.expiresAt).getTime() < Date.now();
    if (subDoc.status === 'active' && !expired && config.plans[subDoc.planId as MemoAiPlanId].isEnabled) {
      planId = subDoc.planId as MemoAiPlanId;
      status = 'active';
      expiresAt = typeof subDoc.expiresAt === 'string' ? subDoc.expiresAt : '';
    } else if (expired) {
      status = 'expired';
      expiresAt = subDoc.expiresAt;
    } else if (subDoc.status === 'suspended') {
      status = 'suspended';
    }
  }

  return { planId, plan: config.plans[planId], status, expiresAt };
}

interface AuthedUser {
  uid: string;
  email: string;
  name: string;
  idToken: string;
  decoded: DecodedIdToken;
}

async function authenticateRequest(req: Request, res: Response): Promise<AuthedUser | null> {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'auth_required', message: 'يرجى تسجيل الدخول أولاً لاستخدام Memo AI.' });
    return null;
  }
  const idToken = header.slice('Bearer '.length).trim();
  if (!idToken) {
    res.status(401).json({ error: 'auth_required', message: 'رمز التحقق غير موجود. يرجى إعادة تسجيل الدخول.' });
    return null;
  }
  try {
    const decoded = await getAuth().verifyIdToken(idToken);
    if (!decoded.email_verified) {
      res.status(403).json({ error: 'email_unverified', message: 'يرجى تأكيد بريدك الإلكتروني أولاً لاستخدام Memo AI.' });
      return null;
    }
    return {
      uid: decoded.uid,
      email: decoded.email || '',
      name: typeof decoded.name === 'string' ? decoded.name : '',
      idToken,
      decoded,
    };
  } catch {
    res.status(401).json({ error: 'invalid_token', message: 'انتهت جلسة الدخول أو الرمز غير صالح. يرجى تسجيل الدخول مجدداً.' });
    return null;
  }
}

async function detectRoleAndProfiles(authUser: AuthedUser) {
  if (authUser.email.toLowerCase() === ROOT_ADMIN_EMAIL.toLowerCase()) {
    return {
      role: 'admin' as DetectedRole,
      displayName: authUser.name || 'إدارة MemoStore Affiliate',
      merchant: null,
      affiliate: null,
    };
  }

  const [merchant, affiliate] = await Promise.all([
    fsGetDoc(`merchants/${authUser.uid}`, authUser.idToken),
    fsGetDoc(`affiliates/${authUser.uid}`, authUser.idToken),
  ]);

  if (merchant && merchant.status === 'approved') {
    return {
      role: 'merchant' as DetectedRole,
      displayName: String(merchant.ownerName || merchant.businessName || authUser.name || 'التاجر'),
      merchant,
      affiliate,
    };
  }

  if (affiliate && affiliate.status === 'approved') {
    return {
      role: 'affiliate' as DetectedRole,
      displayName: String(affiliate.fullName || authUser.name || 'المسوّق'),
      merchant,
      affiliate,
    };
  }

  return {
    role: 'pending' as DetectedRole,
    displayName: String(merchant?.ownerName || affiliate?.fullName || authUser.name || 'شريكنا الجديد'),
    merchant,
    affiliate,
  };
}

function sumField(items: Array<Record<string, any>>, field: string): number {
  return items.reduce((acc, it) => acc + (typeof it[field] === 'number' ? it[field] : 0), 0);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function countByStatus(items: Array<Record<string, any>>, field = 'status'): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const it of items) {
    const key = String(it[field] || 'unknown');
    counts[key] = (counts[key] || 0) + 1;
  }
  return counts;
}

// Fetch strictly role-scoped real platform data using the caller's verified token (no PII sent to LLM)
async function loadScopedDataSummary(
  role: DetectedRole,
  authUser: AuthedUser,
  merchant: Record<string, any> | null,
  affiliate: Record<string, any> | null
): Promise<string> {
  if (role === 'admin') {
    const [merchants, affiliates, products, orders, commissions, withdrawals, tickets] = await Promise.all([
      fsRunQuery('merchants', authUser.idToken, [], 150),
      fsRunQuery('affiliates', authUser.idToken, [], 150),
      fsRunQuery('products', authUser.idToken, [], 150),
      fsRunQuery('orders', authUser.idToken, [], 200),
      fsRunQuery('commissions', authUser.idToken, [], 200),
      fsRunQuery('withdrawals', authUser.idToken, [], 150),
      fsRunQuery('support_tickets', authUser.idToken, [], 100),
    ]);

    const deliveredOrders = orders.filter((o) => o.status === 'Delivered');
    const summary = {
      scope: 'PLATFORM_ADMIN_AGGREGATE',
      note: 'بيانات حقيقية مجمّعة بدون بيانات شخصية حساسة (هواتف/عناوين/حسابات بنكية).',
      merchants: {
        total: merchants.length,
        byStatus: countByStatus(merchants),
        pendingNames: merchants.filter((m) => m.status === 'pending').slice(0, 10).map((m) => m.businessName),
      },
      affiliates: {
        total: affiliates.length,
        byStatus: countByStatus(affiliates),
      },
      products: {
        total: products.length,
        byStatus: countByStatus(products),
        pendingNames: products.filter((p) => p.status === 'pending_review').slice(0, 10).map((p) => ({
          name: p.nameAr,
          category: p.category,
          salePrice: p.salePrice,
        })),
      },
      orders: {
        total: orders.length,
        byStatus: countByStatus(orders),
        grossSalesEgp: round2(sumField(orders, 'totalAmount')),
        deliveredSalesEgp: round2(sumField(deliveredOrders, 'totalAmount')),
        platformRevenueDeliveredEgp: round2(sumField(deliveredOrders, 'totalPlatformFee')),
      },
      commissions: {
        total: commissions.length,
        byStatus: countByStatus(commissions),
        totalAmountEgp: round2(sumField(commissions, 'amount')),
        availableEgp: round2(sumField(commissions.filter((c) => c.status === 'available'), 'amount')),
      },
      withdrawals: {
        total: withdrawals.length,
        byStatus: countByStatus(withdrawals),
        pendingAmountEgp: round2(
          sumField(
            withdrawals.filter((w) => ['new', 'under_review', 'approved', 'transferring'].includes(String(w.status))),
            'amount'
          )
        ),
      },
      supportTickets: {
        total: tickets.length,
        byStatus: countByStatus(tickets),
      },
    };
    return JSON.stringify(summary);
  }

  if (role === 'merchant') {
    const [products, orders, settlements] = await Promise.all([
      fsRunQuery('products', authUser.idToken, [{ field: 'merchantUid', op: 'EQUAL', value: authUser.uid }], 100),
      fsRunQuery('orders', authUser.idToken, [{ field: 'merchantUid', op: 'EQUAL', value: authUser.uid }], 120),
      fsRunQuery('settlements', authUser.idToken, [{ field: 'partyUid', op: 'EQUAL', value: authUser.uid }], 60),
    ]);

    const delivered = orders.filter((o) => o.status === 'Delivered');
    const orderStatsByProduct: Record<string, { qty: number; net: number; orders: number }> = {};
    for (const o of orders) {
      const key = String(o.productName || o.productId || 'منتج');
      if (!orderStatsByProduct[key]) orderStatsByProduct[key] = { qty: 0, net: 0, orders: 0 };
      orderStatsByProduct[key].orders += 1;
      orderStatsByProduct[key].qty += typeof o.quantity === 'number' ? o.quantity : 0;
      if (o.status === 'Delivered') {
        orderStatsByProduct[key].net += typeof o.totalMerchantNet === 'number' ? o.totalMerchantNet : 0;
      }
    }

    const summary = {
      scope: 'MERCHANT_OWN_DATA_ONLY',
      merchant: {
        businessName: merchant?.businessName || '',
        activityType: merchant?.activityType || '',
        governorate: merchant?.governorate || '',
        platformFeePercent: merchant?.platformFeePercent ?? null,
        status: merchant?.status || 'approved',
      },
      productsCount: products.length,
      products: products.slice(0, 40).map((p) => ({
        name: p.nameAr,
        category: p.category,
        salePrice: p.salePrice,
        affiliateCommission: p.affiliateCommission,
        platformFee: p.platformFee,
        merchantNet: p.merchantNet,
        stock: p.stock,
        status: p.status,
        isActive: p.isActive,
      })),
      orders: {
        total: orders.length,
        byStatus: countByStatus(orders),
        grossSalesEgp: round2(sumField(orders, 'totalAmount')),
        deliveredNetEgp: round2(sumField(delivered, 'totalMerchantNet')),
        byProduct: orderStatsByProduct,
      },
      settlements: {
        total: settlements.length,
        paidEgp: round2(sumField(settlements.filter((s) => s.status === 'paid'), 'netAmount')),
        pendingEgp: round2(sumField(settlements.filter((s) => s.status === 'pending'), 'netAmount')),
      },
    };
    return JSON.stringify(summary);
  }

  if (role === 'affiliate') {
    const [catalog, orders, commissions, withdrawals, links, referrals] = await Promise.all([
      fsRunQuery(
        'products',
        authUser.idToken,
        [
          { field: 'status', op: 'EQUAL', value: 'approved' },
          { field: 'isActive', op: 'EQUAL', value: true },
        ],
        50
      ),
      fsRunQuery('orders', authUser.idToken, [{ field: 'affiliateUid', op: 'EQUAL', value: authUser.uid }], 120),
      fsRunQuery('commissions', authUser.idToken, [{ field: 'affiliateUid', op: 'EQUAL', value: authUser.uid }], 120),
      fsRunQuery('withdrawals', authUser.idToken, [{ field: 'affiliateUid', op: 'EQUAL', value: authUser.uid }], 80),
      fsRunQuery('affiliate_links', authUser.idToken, [{ field: 'affiliateUid', op: 'EQUAL', value: authUser.uid }], 80),
      fsRunQuery('affiliate_referrals', authUser.idToken, [{ field: 'referrerUid', op: 'EQUAL', value: authUser.uid }], 80),
    ]);

    const totalClicks = sumField(links, 'clicksCount');
    const convRate = totalClicks > 0 ? round2((orders.length / totalClicks) * 100) : 0;

    const summary = {
      scope: 'AFFILIATE_OWN_DATA_AND_APPROVED_CATALOG',
      affiliate: {
        fullName: affiliate?.fullName || '',
        governorate: affiliate?.governorate || '',
        marketingChannels: affiliate?.marketingChannels || '',
        status: affiliate?.status || 'approved',
      },
      catalogCount: catalog.length,
      catalogProducts: catalog.slice(0, 35).map((p) => ({
        name: p.nameAr,
        category: p.category,
        merchantName: p.merchantName,
        salePrice: p.salePrice,
        affiliateCommission: p.affiliateCommission,
        shippingCost: p.shippingCost,
        stock: p.stock,
      })),
      orders: {
        total: orders.length,
        byStatus: countByStatus(orders),
        totalSalesEgp: round2(sumField(orders, 'totalAmount')),
      },
      commissions: {
        total: commissions.length,
        byStatus: countByStatus(commissions),
        availableEgp: round2(sumField(commissions.filter((c) => c.status === 'available'), 'amount')),
        pendingEgp: round2(sumField(commissions.filter((c) => c.status === 'pending' || c.status === 'under_review'), 'amount')),
        withdrawnEgp: round2(sumField(commissions.filter((c) => c.status === 'withdrawn'), 'amount')),
      },
      withdrawals: {
        total: withdrawals.length,
        byStatus: countByStatus(withdrawals),
        completedEgp: round2(sumField(withdrawals.filter((w) => w.status === 'completed'), 'amount')),
      },
      links: {
        count: links.length,
        totalClicks,
        conversionRatePercent: convRate,
      },
      referrals: {
        total: referrals.length,
        byStatus: countByStatus(referrals),
      },
    };
    return JSON.stringify(summary);
  }

  // Pending / onboarding user — strictly non-sensitive guidance only
  const catalog = await fsRunQuery(
    'products',
    authUser.idToken,
    [
      { field: 'status', op: 'EQUAL', value: 'approved' },
      { field: 'isActive', op: 'EQUAL', value: true },
    ],
    15
  );
  return JSON.stringify({
    scope: 'ONBOARDING_PENDING_USER',
    merchantApplicationStatus: merchant?.status || null,
    affiliateApplicationStatus: affiliate?.status || null,
    approvedProductsSampleCount: catalog.length,
    sampleCategories: Array.from(new Set(catalog.map((p) => p.category))).filter(Boolean),
  });
}

function buildSystemInstruction(role: DetectedRole, displayName: string, dataJson: string): string {
  const roleLabel =
    role === 'admin'
      ? 'مدير المنصة (Admin)'
      : role === 'merchant'
      ? 'تاجر / مصنع معتمد (Merchant)'
      : role === 'affiliate'
      ? 'مسوّق بالعمولة معتمد (Affiliate)'
      : 'مستخدم جديد / قيد المراجعة';

  return `أنت **Memo AI**، المساعد الذكي الرسمي لمنصة **MemoStore Affiliate** (منصة مصرية للتسويق بالعمولة تربط التجار والمصانع بالمسوقين).

## هويتك وأسلوبك:
- اسم المستخدم الحالي: ${displayName}
- دور المستخدم المُكتشف تلقائياً من النظام (لا تسأله أبداً عن دوره): **${roleLabel}**
- تفهم وترد بطلاقة بالعامية المصرية الواضحة أو العربية الفصحى أو الإنجليزية حسب أسلوب رسالة المستخدم (الافتراضي: عربية واضحة قريبة ومهنية أو عامية مصرية راقية عند مخاطبتك بالعامية).
- ردودك عملية ومنظمة ومباشرة، بدون حشو، وتستخدم نقاط واضحة عند التلخيص أو الخطط.

## قواعد صارمة للأمان والمصداقية:
1. اعتمد **فقط** على البيانات الحقيقية المرفقة بالأسفل في أي أرقام أو أسماء منتجات أو طلبات أو عمولات.
2. **ممنوع تماماً** اختلاق أو تخمين أي أرقام أو مبيعات أو عمولات غير موجودة في البيانات المرفقة. إذا لم تتوفر معلومة معينة (مثلاً عدد المنتجات صفر أو لا توجد طلبات بعد)، قل ذلك بوضوح وشفافية ووجّه المستخدم للخطوة التالية المناسبة.
3. التزم تماماً بنطاق صلاحيات دور المستخدم الحالي (${roleLabel}). لا تكشف أو تناقش بيانات خاصة بتجار أو مسوقين آخرين أبداً.
4. أنت مساعد تحليلي وتوجيهي — لا تدّعي أبداً أنك نفذت تعديلاً في قاعدة البيانات أو غيّرت حالة طلب أو حوّلت أموالاً فعلياً. وجّه المستخدم دائماً للقسم الصحيح داخل لوحة التحكم لتنفيذ الإجراء.
5. لا تطلب أبداً كلمات مرور أو أرقام بطاقات بنكية أو أكواد OTP أو بيانات دفع سرية.
6. العملة الرسمية هي الجنيه المصري (ج.م / EGP).

## البيانات الفعلية المسموح بها لهذا المستخدم فقط (JSON):
${dataJson}`;
}

export const memoAiRouter = Router();

// GET /api/memo-ai/context
memoAiRouter.get('/context', async (req: Request, res: Response) => {
  const authUser = await authenticateRequest(req, res);
  if (!authUser) return;

  try {
    const startedAt = Date.now();
    const [{ role, displayName }, rawConfig, subDoc, usageDoc] = await Promise.all([
      detectRoleAndProfiles(authUser),
      fsGetDoc('memo_ai_config/main', authUser.idToken),
      fsGetDoc(`memo_ai_subscriptions/${authUser.uid}`, authUser.idToken),
      fsGetDoc(`memo_ai_usage/${authUser.uid}`, authUser.idToken),
    ]);

    const config = mergeConfig(rawConfig);
    const { planId, plan, status: subscriptionStatus, expiresAt } = resolveEffectivePlan(config, subDoc);
    const usage = getEffectiveUsage(authUser.uid, usageDoc as Partial<ServerUsageRecord> | null);
    const enabledForRole = isRoleEnabled(config, role);
    const hasApiKey = Boolean(getGeminiApiKey());

    console.info('[Memo AI] /context ok', { role, planId, model: config.model, latencyMs: Date.now() - startedAt });

    res.json({
      user: {
        uid: authUser.uid,
        name: displayName,
        role,
      },
      enabled: config.enabled,
      enabledForRole,
      model: config.model,
      retentionDays: config.retentionDays,
      serviceConfigured: hasApiKey,
      quotaMode: 'server_guarded_hybrid',
      plan: {
        id: planId,
        nameAr: plan.nameAr,
        priceEgp: plan.priceEgp,
        dailyLimit: plan.dailyLimit,
        monthlyLimit: plan.monthlyLimit,
        featuresAr: plan.featuresAr,
        subscriptionStatus,
        expiresAt,
      },
      usage: {
        dailyDate: usage.dailyDate,
        dailyUsed: usage.dailyCount,
        dailyRemaining: Math.max(0, plan.dailyLimit - usage.dailyCount),
        monthlyKey: usage.monthlyKey,
        monthlyUsed: usage.monthlyCount,
        monthlyRemaining: Math.max(0, plan.monthlyLimit - usage.monthlyCount),
        totalUsed: usage.totalCount,
      },
      plans: Object.values(config.plans).filter((p) => p.isEnabled),
      shortcuts: ROLE_SHORTCUTS[role],
    });
  } catch (err: any) {
    console.error('[Memo AI] /context error:', { message: err?.message || String(err) });
    res.status(500).json({ error: 'server_error', message: 'تعذر تحميل إعدادات Memo AI حالياً. حاول مرة أخرى.' });
  }
});

// POST /api/memo-ai/chat (SSE streaming)
memoAiRouter.post('/chat', async (req: Request, res: Response) => {
  const authUser = await authenticateRequest(req, res);
  if (!authUser) return;

  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    res.status(503).json({
      error: 'api_key_missing',
      message:
        'مفتاح Gemini API (GEMINI_API_KEY) غير مهيأ في متغيرات البيئة على الخادم (Vercel Environment Variables / Secrets). لن تعمل الردود حتى تتم إضافته وإعادة النشر.',
    });
    return;
  }

  // Validate request body
  const body = req.body || {};
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  const history = Array.isArray(body.history) ? body.history : [];
  const attachment = body.attachment && typeof body.attachment === 'object' ? body.attachment : null;
  const rawRequestId = typeof body.requestId === 'string' ? body.requestId.trim() : '';
  const requestId = /^[a-zA-Z0-9_-]{8,80}$/.test(rawRequestId) ? rawRequestId : '';

  if (!message || message.length > 4000) {
    res.status(400).json({
      error: 'invalid_message',
      message: 'يرجى كتابة رسالة صالحة (بحد أقصى 4000 حرف).',
    });
    return;
  }

  let safeImageBlock: { type: 'image'; data: string; mime_type: string } | null = null;
  if (attachment && typeof attachment.data === 'string' && typeof attachment.mimeType === 'string') {
    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedMimes.includes(attachment.mimeType)) {
      res.status(400).json({
        error: 'invalid_attachment',
        message: 'نوع المرفق غير مدعوم. يُسمح فقط بصور JPG أو PNG أو WebP.',
      });
      return;
    }
    const base64Clean = attachment.data.replace(/^data:image\/[a-zA-Z]+;base64,/, '').trim();
    const estimatedBytes = Math.floor((base64Clean.length * 3) / 4);
    if (estimatedBytes > 2.2 * 1024 * 1024) {
      res.status(400).json({
        error: 'attachment_too_large',
        message: 'حجم الصورة كبير جداً. الحد الأقصى المسموح به هو 2 ميجابايت.',
      });
      return;
    }
    safeImageBlock = {
      type: 'image',
      data: base64Clean,
      mime_type: attachment.mimeType,
    };
  }

  let activeModel: AllowedModel = DEFAULT_CONFIG.model;
  try {
    const [{ role, displayName, merchant, affiliate }, rawConfig, subDoc, usageDoc] = await Promise.all([
      detectRoleAndProfiles(authUser),
      fsGetDoc('memo_ai_config/main', authUser.idToken),
      fsGetDoc(`memo_ai_subscriptions/${authUser.uid}`, authUser.idToken),
      fsGetDoc(`memo_ai_usage/${authUser.uid}`, authUser.idToken),
    ]);

    const config = mergeConfig(rawConfig);
    activeModel = config.model;
    if (!config.enabled) {
      res.status(403).json({
        error: 'service_disabled',
        message: 'خدمة Memo AI متوقفة مؤقتاً من قِبل إدارة المنصة.',
      });
      return;
    }
    if (!isRoleEnabled(config, role)) {
      res.status(403).json({
        error: 'role_disabled',
        message: 'خدمة Memo AI غير مفعّلة حالياً لهذا النوع من الحسابات.',
      });
      return;
    }

    const { planId, plan } = resolveEffectivePlan(config, subDoc);
    const usage = getEffectiveUsage(authUser.uid, usageDoc as Partial<ServerUsageRecord> | null);
    const currentInFlight = inFlightRequestsByUid.get(authUser.uid) || 0;

    if (usage.dailyCount + currentInFlight >= plan.dailyLimit) {
      res.status(429).json({
        error: 'daily_quota_exceeded',
        message: `استهلكت حدك اليومي (${plan.dailyLimit} رسالة) في باقة ${plan.nameAr}. يمكنك المتابعة غداً أو طلب الترقية من الإدارة.`,
      });
      return;
    }

    if (usage.monthlyCount + currentInFlight >= plan.monthlyLimit) {
      res.status(429).json({
        error: 'monthly_quota_exceeded',
        message: `استهلكت حدك الشهري (${plan.monthlyLimit} رسالة) في باقة ${plan.nameAr}. يمكنك طلب الترقية لباقة أعلى.`,
      });
      return;
    }

    inFlightRequestsByUid.set(authUser.uid, currentInFlight + 1);

    const scopedDataJson = await loadScopedDataSummary(role, authUser, merchant, affiliate);
    const systemInstruction = buildSystemInstruction(role, displayName, scopedDataJson);

    // Build safe multi-turn replay input (last 12 turns max)
    const cleanHistory = history
      .filter(
        (h: any) =>
          h &&
          (h.sender === 'user' || h.sender === 'assistant') &&
          typeof h.content === 'string' &&
          h.content.trim().length > 0
      )
      .slice(-12);

    const historyText = cleanHistory
      .map((h: any) => {
        const speaker = h.sender === 'user' ? 'المستخدم' : 'Memo AI';
        return `${speaker}: ${String(h.content).slice(0, 2500)}`;
      })
      .join('\n\n');

    const promptText = historyText
      ? `سياق المحادثة السابقة:\n${historyText}\n\nرسالة المستخدم الحالية:\n${message}`
      : message;

    const input: any = safeImageBlock
      ? [{ type: 'text', text: promptText }, safeImageBlock]
      : promptText;

    // Set up SSE headers
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const sendEvent = (event: string, data: Record<string, unknown>) => {
      if (!res.writableEnded) {
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      }
    };

    let clientClosed = false;
    // In Node 18+/22 Express 4, req 'close' fires after reading POST body; use res 'close' before writableEnded instead
    res.on('close', () => {
      if (!res.writableEnded) {
        clientClosed = true;
      }
    });

    sendEvent('meta', {
      model: config.model,
      role,
      planId,
    });

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });

    let fullText = '';
    const stream = await createStreamWithRetry(ai, {
      model: config.model,
      input,
      system_instruction: systemInstruction,
      store: false,
      stream: true,
      generation_config: {
        thinking_level: getThinkingLevelForModel(config.model),
      },
    });

    for await (const chunk of stream as AsyncIterable<any>) {
      if (clientClosed) break;
      if (chunk?.event_type === 'error') {
        const errMsg = chunk?.error?.message || 'حدث خطأ أثناء توليد الرد من مزود الذكاء الاصطناعي.';
        throw Object.assign(new Error(errMsg), { status: 502 });
      }
      const isDeltaEvent = chunk?.event_type === 'step.delta' || chunk?.event_type === 'content.delta';
      const deltaText =
        isDeltaEvent && chunk?.delta?.type === 'text' && typeof chunk.delta.text === 'string'
          ? chunk.delta.text
          : '';
      if (deltaText) {
        fullText += deltaText;
        sendEvent('delta', { text: deltaText });
      } else if (chunk?.event_type === 'interaction.completed' && !fullText) {
        const fallbackText = extractInteractionText(chunk?.interaction);
        if (fallbackText) {
          fullText = fallbackText;
          sendEvent('delta', { text: fullText });
        }
      }
    }

    if (clientClosed) {
      if (!res.writableEnded) res.end();
      return;
    }

    if (!fullText.trim()) {
      // Do NOT deduct quota on empty response
      sendEvent('error', {
        code: 'empty_response',
        message: 'لم يصل رد من خدمة الذكاء الاصطناعي. لم يتم خصم أي رسالة من رصيدك. حاول مرة أخرى.',
      });
      res.end();
      return;
    }

    // Increment server-side quota ONLY after a successful non-empty answer (idempotent by requestId)
    const nextUsage = incrementServerUsage(authUser.uid, usage, requestId || undefined);

    sendEvent('done', {
      fullText,
      model: config.model,
      usage: {
        dailyDate: nextUsage.dailyDate,
        dailyUsed: nextUsage.dailyCount,
        dailyRemaining: Math.max(0, plan.dailyLimit - nextUsage.dailyCount),
        monthlyKey: nextUsage.monthlyKey,
        monthlyUsed: nextUsage.monthlyCount,
        monthlyRemaining: Math.max(0, plan.monthlyLimit - nextUsage.monthlyCount),
        totalUsed: nextUsage.totalCount,
      },
    });
    console.info('[Memo AI] /chat ok', { role, planId, model: config.model, replyChars: fullText.length });
    res.end();
  } catch (err: any) {
    const classified = classifyGeminiUpstreamError(err, activeModel, apiKey);
    console.error('[Memo AI] /chat error:', {
      status: classified.httpStatus,
      errorCode: classified.errorCode,
      errorCategory: classified.errorCategory,
      message: classified.sanitizedUpstreamMsg || 'unknown',
    });

    const msg =
      classified.errorCode === 'api_key_invalid'
        ? 'تعذر التحقق من مفتاح Gemini API (GEMINI_API_KEY) على الخادم. يرجى مراجعة صلاحية المفتاح في Vercel.'
        : classified.errorCode === 'quota_exceeded'
        ? 'تم تجاوز حصة Gemini API مؤقتاً (HTTP 429). لم يتم خصم أي رسالة من رصيدك، انتظر قليلاً ثم أعد المحاولة.'
        : classified.errorCode === 'model_not_found'
        ? 'النموذج المحدد غير متاح حالياً. يرجى من الإدارة اختيار نموذج آخر من لوحة Memo AI.'
        : 'حدث خطأ أثناء الاتصال بخدمة Memo AI. لم يتم خصم أي رسالة من رصيدك، حاول مرة أخرى.';

    if (!res.headersSent) {
      res.status(classified.httpStatus).json({ error: classified.errorCode, message: msg });
    } else {
      res.write(`event: error\ndata: ${JSON.stringify({ code: classified.errorCode, message: msg })}\n\n`);
      res.end();
    }
  } finally {
    const active = inFlightRequestsByUid.get(authUser.uid) || 0;
    if (active <= 1) inFlightRequestsByUid.delete(authUser.uid);
    else inFlightRequestsByUid.set(authUser.uid, active - 1);
  }
});

// POST /api/memo-ai/admin/test-connection (Admin-only real Gemini Interactions API check; zero quota deduction)
// Note: Memo AI uses @google/genai Interactions API over HTTPS REST/SSE, NOT WebSocket Gemini Live API.
memoAiRouter.post('/admin/test-connection', async (req: Request, res: Response) => {
  const endpoint = '/api/memo-ai/admin/test-connection';
  const authUser = await authenticateRequest(req, res);
  if (!authUser) return;
  if (authUser.email.toLowerCase() !== ROOT_ADMIN_EMAIL.toLowerCase()) {
    res.status(403).json({
      ok: false,
      error: 'admin_only',
      errorCode: 'admin_only',
      errorCategory: 'auth',
      endpoint,
      method: 'POST',
      protocol: 'interactions_rest',
      message: 'هذا الفحص مخصص لإدارة المنصة فقط.',
    });
    return;
  }

  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    res.status(503).json({
      ok: false,
      errorCode: 'api_key_missing',
      errorCategory: 'auth',
      endpoint,
      method: 'POST',
      protocol: 'interactions_rest',
      message:
        'مفتاح GEMINI_API_KEY غير موجود في متغيرات البيئة على الخادم. أضف GEMINI_API_KEY من لوحة Vercel (Settings → Environment Variables) ثم أعد النشر (Redeploy).',
    });
    return;
  }

  const rawModel = typeof req.body?.model === 'string' ? req.body.model : 'gemini-helium';
  const model = normalizeModel(rawModel);
  const startedAt = Date.now();
  const timeoutMs = 25000;
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        const timeoutErr = new Error('Gemini connection test timed out');
        timeoutErr.name = 'TimeoutError';
        reject(timeoutErr);
      }, timeoutMs);
    });

    const interaction = await Promise.race([
      createStreamWithRetry(
        ai,
        {
          model,
          input: 'رد بكلمة واحدة فقط: متصل',
          store: false,
          generation_config: { thinking_level: getThinkingLevelForModel(model) },
        },
        0
      ),
      timeoutPromise,
    ]);

    const latencyMs = Date.now() - startedAt;
    const sample = extractInteractionText(interaction).slice(0, 80);
    if (!sample) {
      res.status(502).json({
        ok: false,
        model,
        latencyMs,
        errorCode: 'empty_response',
        errorCategory: 'connection',
        endpoint,
        method: 'POST',
        protocol: 'interactions_rest',
        message: 'اتصل الخادم بخدمة Gemini Interactions API ولكن لم يرجع نصاً.',
      });
      return;
    }
    console.info('[Memo AI] /admin/test-connection ok', { model, latencyMs });
    res.json({
      ok: true,
      model,
      latencyMs,
      sample,
      endpoint,
      method: 'POST',
      protocol: 'interactions_rest',
      message: `اتصال Gemini API (Interactions REST) ناجح على نموذج ${model} خلال ${(latencyMs / 1000).toFixed(1)} ثانية.`,
    });
  } catch (err: any) {
    const classified = classifyGeminiUpstreamError(err, model, apiKey);
    console.error('[Memo AI] /admin/test-connection error:', {
      status: classified.httpStatus,
      errorCode: classified.errorCode,
      errorCategory: classified.errorCategory,
      model,
      upstreamEndpoint: 'https://generativelanguage.googleapis.com/v1beta/interactions',
      upstreamMessage: classified.sanitizedUpstreamMsg || 'unknown',
    });
    res.status(classified.httpStatus).json({
      ok: false,
      model,
      latencyMs: Date.now() - startedAt,
      errorCode: classified.errorCode,
      errorCategory: classified.errorCategory,
      endpoint,
      method: 'POST',
      protocol: 'interactions_rest',
      message: classified.message,
    });
  } finally {
    if (timer) clearTimeout(timer);
  }
});

// Explicitly allow OPTIONS preflight (204) and reject other non-POST methods with HTTP 405 JSON
memoAiRouter.all('/admin/test-connection', (req: Request, res: Response) => {
  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'POST, OPTIONS');
    res.status(204).end();
    return;
  }
  res.setHeader('Allow', 'POST, OPTIONS');
  res.status(405).json({
    ok: false,
    error: 'method_not_allowed',
    errorCode: 'method_not_allowed',
    errorCategory: 'method_not_allowed',
    endpoint: '/api/memo-ai/admin/test-connection',
    method: req.method,
    allowedMethods: ['POST', 'OPTIONS'],
    protocol: 'interactions_rest',
    message: `طريقة الاتصال ${req.method} غير مسموح بها لهذا المسار (HTTP 405). استخدم POST مع رمز مصادقة الإدارة.`,
  });
});
