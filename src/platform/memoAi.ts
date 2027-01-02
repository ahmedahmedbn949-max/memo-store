import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from '../firebase';

export type MemoAiModel = 'gemini-helium' | 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite';
export type MemoAiPlanId = 'free' | 'pro' | 'premium';
export type MemoAiRole = 'admin' | 'merchant' | 'affiliate' | 'pending';
export type MemoAiSubscriptionStatus = 'active' | 'suspended' | 'expired';

export interface MemoAiPlanConfig {
  id: MemoAiPlanId;
  nameAr: string;
  priceEgp: number;
  dailyLimit: number;
  monthlyLimit: number;
  featuresAr: string[];
  isEnabled: boolean;
}

export interface MemoAiConfig {
  enabled: boolean;
  merchantEnabled: boolean;
  affiliateEnabled: boolean;
  adminEnabled: boolean;
  model: MemoAiModel;
  retentionDays: number;
  plans: Record<MemoAiPlanId, MemoAiPlanConfig>;
  updatedAt?: Timestamp | string | null;
}

export interface MemoAiSubscription {
  userUid: string;
  userEmail: string;
  userName: string;
  planId: MemoAiPlanId;
  status: MemoAiSubscriptionStatus;
  expiresAt: string;
  note: string;
  updatedByUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface MemoAiUsage {
  userUid: string;
  userRole: MemoAiRole;
  planId: MemoAiPlanId;
  dailyDate: string;
  dailyCount: number;
  monthlyKey: string;
  monthlyCount: number;
  totalCount: number;
  updatedAt?: Timestamp | null;
}

export interface MemoAiConversation {
  id: string;
  userUid: string;
  userRole: MemoAiRole;
  title: string;
  messageCount: number;
  lastMessagePreview: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface MemoAiMessage {
  id: string;
  conversationId: string;
  userUid: string;
  sender: 'user' | 'assistant';
  content: string;
  model: string;
  isError: boolean;
  createdAt?: Timestamp | null;
}

export interface MemoAiShortcut {
  title: string;
  prompt: string;
}

export interface MemoAiUsageSnapshot {
  dailyDate: string;
  dailyUsed: number;
  dailyRemaining: number;
  monthlyKey: string;
  monthlyUsed: number;
  monthlyRemaining: number;
  totalUsed: number;
}

export interface MemoAiContextResponse {
  user: {
    uid: string;
    name: string;
    role: MemoAiRole;
  };
  enabled: boolean;
  enabledForRole: boolean;
  model: MemoAiModel;
  retentionDays: number;
  serviceConfigured: boolean;
  quotaMode?: string;
  plan: MemoAiPlanConfig & {
    subscriptionStatus: string;
    expiresAt: string;
  };
  usage: MemoAiUsageSnapshot;
  plans: MemoAiPlanConfig[];
  shortcuts: MemoAiShortcut[];
}

export const MEMO_AI_MODELS: Array<{ id: MemoAiModel; label: string; note: string }> = [
  { id: 'gemini-helium', label: 'Gemini Helium (موصى به)', note: 'متوازن وسريع وممتاز للعامية المصرية وتحليل البيانات' },
  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', note: 'استجابة فائقة السرعة ومهام التسويق اليومية' },
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite', note: 'اقتصادي وخفيف للاستخدام الكثيف والأسئلة السريعة' },
];

export const DEFAULT_MEMO_AI_CONFIG: MemoAiConfig = {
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

export const ROLE_LABELS_AR: Record<MemoAiRole, string> = {
  admin: 'إدارة المنصة',
  merchant: 'تاجر معتمد',
  affiliate: 'مسوّق معتمد',
  pending: 'حساب قيد المراجعة',
};

export const PLAN_LABELS_AR: Record<MemoAiPlanId, string> = {
  free: 'المجانية',
  pro: 'الاحترافية',
  premium: 'المتقدمة',
};

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function getMissingContextFields(value: unknown): string[] {
  if (!value || typeof value !== 'object') return ['root'];
  const v = value as Record<string, any>;
  const missing: string[] = [];
  if (!v.user || typeof v.user.uid !== 'string') missing.push('user.uid');
  if (!v.user || !['admin', 'merchant', 'affiliate', 'pending'].includes(v.user.role)) missing.push('user.role');
  if (!v.plan || typeof v.plan.id !== 'string' || typeof v.plan.nameAr !== 'string') missing.push('plan');
  if (!v.plan || typeof v.plan.dailyLimit !== 'number' || typeof v.plan.monthlyLimit !== 'number') missing.push('plan.limits');
  if (!v.usage || typeof v.usage.dailyRemaining !== 'number' || typeof v.usage.monthlyRemaining !== 'number') missing.push('usage');
  if (!Array.isArray(v.shortcuts)) missing.push('shortcuts');
  if (!Array.isArray(v.plans)) missing.push('plans');
  return missing;
}

function getArabicHttpErrorMessage(status: number, serverMessage?: string): string {
  if (serverMessage && serverMessage.trim()) return serverMessage.trim();
  if (status === 400) return 'بيانات الطلب غير صالحة (HTTP 400). يرجى المحاولة مرة أخرى.';
  if (status === 401) return 'انتهت جلسة الدخول أو الرمز غير صالح (HTTP 401). يرجى إعادة تسجيل الدخول والمحاولة مرة أخرى.';
  if (status === 403) return 'لا تملك صلاحية تنفيذ هذه العملية أو لم يتم تأكيد البريد الإلكتروني (HTTP 403).';
  if (status === 404) return 'مسار خادم Memo AI غير موجود (HTTP 404). تأكد من تشغيل الخادم الخلفي (server.ts).';
  if (status === 405) {
    return 'الخادم رفض طريقة الطلب POST (HTTP 405 – Method Not Allowed). غالباً يتم تقديم الموقع كملفات ثابتة (مثل استضافة SPA / vercel.json) دون تشغيل خادم Express الخلفي (server.ts) على مسارات /api/*.';
  }
  if (status === 429) return 'تم تجاوز حد الطلبات مؤقتاً (HTTP 429). انتظر قليلاً ثم أعد المحاولة.';
  if (status === 502 || status === 503 || status === 504) {
    return 'خادم Memo AI أو مزود الذكاء الاصطناعي غير متاح مؤقتاً. حاول مرة أخرى بعد لحظات.';
  }
  if (status >= 500) return 'حدث خطأ داخلي في خادم Memo AI (HTTP 500). يرجى المحاولة مرة أخرى.';
  return `تعذر إتمام الطلب (HTTP ${status}). يرجى المحاولة مرة أخرى.`;
}

type ParsedResponseKind = 'json' | 'html' | 'empty' | 'invalid_json';

async function inspectResponseBody(res: Response): Promise<{
  kind: ParsedResponseKind;
  data: any;
  contentType: string;
  bodyLength: number;
  preview: string;
}> {
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  const rawText = await res.text().catch(() => '');
  const trimmed = rawText.trim();
  const preview = trimmed.replace(/\s+/g, ' ').slice(0, 120);

  if (!trimmed) {
    return { kind: 'empty', data: null, contentType, bodyLength: 0, preview: '' };
  }

  const looksHtml =
    contentType.includes('text/html') ||
    /^<!doctype\s+html/i.test(trimmed) ||
    /^<html[\s>]/i.test(trimmed) ||
    /^<head[\s>]/i.test(trimmed);

  // Attempt JSON parse whenever declared JSON OR body looks like JSON object/array (proxy stripped content-type)
  const looksJson = contentType.includes('application/json') || trimmed.startsWith('{') || trimmed.startsWith('[');
  if (looksJson && !looksHtml) {
    try {
      return { kind: 'json', data: JSON.parse(trimmed), contentType, bodyLength: rawText.length, preview };
    } catch {
      return { kind: 'invalid_json', data: null, contentType, bodyLength: rawText.length, preview };
    }
  }

  if (looksHtml) {
    return { kind: 'html', data: null, contentType, bodyLength: rawText.length, preview };
  }

  return { kind: 'invalid_json', data: null, contentType, bodyLength: rawText.length, preview };
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  externalSignal?: AbortSignal
): Promise<Response> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = globalThis.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      globalThis.clearTimeout(timer);
      const err = new Error('aborted');
      err.name = 'AbortError';
      throw err;
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    return await fetch(url, {
      ...init,
      credentials: 'same-origin',
      cache: 'no-store',
      signal: controller.signal,
    });
  } catch (err: any) {
    if (timedOut) {
      const timeoutErr = new Error('انتهت مهلة الاتصال بخادم Memo AI. تحقق من الإنترنت وأعد المحاولة.');
      timeoutErr.name = 'TimeoutError';
      throw timeoutErr;
    }
    if (err?.name === 'AbortError') {
      throw err;
    }
    console.error('[Memo AI] Network fetch failed:', { url, message: err?.message || String(err) });
    throw new Error('تعذر الاتصال بخادم Memo AI. تحقق من اتصالك بالإنترنت ثم أعد المحاولة.');
  } finally {
    globalThis.clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export async function fetchMemoAiContext(user: User): Promise<MemoAiContextResponse> {
  const runRequest = async (forceRefreshToken: boolean) => {
    const token = await user.getIdToken(forceRefreshToken);
    return fetchWithTimeout(
      '/api/memo-ai/context',
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
      },
      20000
    );
  };

  let res = await runRequest(false);
  if (res.status === 401) {
    console.warn('[Memo AI] /context returned 401; retrying once with refreshed ID token');
    res = await runRequest(true);
  }

  const inspected = await inspectResponseBody(res);

  if (!res.ok) {
    const serverMessage =
      inspected.kind === 'json' && typeof inspected.data?.message === 'string' ? inspected.data.message : undefined;
    console.error('[Memo AI] /context HTTP error:', {
      status: res.status,
      contentType: inspected.contentType,
      kind: inspected.kind,
      code: inspected.kind === 'json' ? inspected.data?.error : undefined,
      preview: inspected.kind === 'html' ? 'HTML_BODY' : inspected.preview.slice(0, 80),
    });
    throw new Error(getArabicHttpErrorMessage(res.status, serverMessage));
  }

  if (inspected.kind === 'html') {
    console.error('[Memo AI] /context returned HTML instead of JSON:', {
      status: res.status,
      contentType: inspected.contentType,
      redirected: res.redirected,
    });
    throw new Error('تعذر الوصول إلى خادم Memo AI (وصلت صفحة ويب بدلاً من بيانات الخادم). تأكد من تشغيل خادم المنصة أو أعد تحميل الصفحة.');
  }

  if (inspected.kind === 'empty') {
    console.error('[Memo AI] /context returned empty body:', {
      status: res.status,
      contentType: inspected.contentType,
    });
    throw new Error('وصلت استجابة فارغة من خادم Memo AI. يرجى المحاولة مرة أخرى.');
  }

  if (inspected.kind !== 'json') {
    console.error('[Memo AI] /context returned non-JSON body:', {
      status: res.status,
      contentType: inspected.contentType,
      bodyLength: inspected.bodyLength,
    });
    throw new Error('تعذر قراءة استجابة خادم Memo AI (تنسيق غير صالح). يرجى المحاولة مرة أخرى.');
  }

  const missing = getMissingContextFields(inspected.data);
  if (missing.length > 0) {
    console.error('[Memo AI] /context JSON schema mismatch:', {
      status: res.status,
      contentType: inspected.contentType,
      missingFields: missing,
    });
    throw new Error('بيانات جلسة Memo AI الواردة من الخادم غير مكتملة. يرجى المحاولة مرة أخرى.');
  }

  return inspected.data as MemoAiContextResponse;
}

export interface StreamChatParams {
  user: User;
  message: string;
  history: Array<{ sender: 'user' | 'assistant'; content: string }>;
  attachment?: { data: string; mimeType: string } | null;
  signal?: AbortSignal;
  onMeta?: (meta: { model: string; role: string; planId: string }) => void;
  onDelta: (text: string) => void;
}

export async function streamMemoAiChat(params: StreamChatParams): Promise<{
  fullText: string;
  model: string;
  usage: MemoAiUsageSnapshot;
}> {
  const requestId = makeSafeId('req');
  const bodyPayload = JSON.stringify({
    requestId,
    message: params.message,
    history: params.history,
    attachment: params.attachment || null,
  });

  const runRequest = async (forceRefreshToken: boolean) => {
    const token = await params.user.getIdToken(forceRefreshToken);
    return fetchWithTimeout(
      '/api/memo-ai/chat',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          Accept: 'text/event-stream, application/json',
        },
        body: bodyPayload,
      },
      90000,
      params.signal
    );
  };

  let res = await runRequest(false);
  if (res.status === 401) {
    console.warn('[Memo AI] /chat returned 401; retrying once with refreshed ID token');
    res = await runRequest(true);
  }

  if (!res.ok) {
    const inspected = await inspectResponseBody(res);
    const serverMessage =
      inspected.kind === 'json' && typeof inspected.data?.message === 'string' ? inspected.data.message : undefined;
    console.error('[Memo AI] /chat HTTP error:', {
      status: res.status,
      contentType: inspected.contentType,
      kind: inspected.kind,
      code: inspected.kind === 'json' ? inspected.data?.error : undefined,
    });
    throw new Error(`${getArabicHttpErrorMessage(res.status, serverMessage)} (لم يتم خصم أي رسالة من رصيدك).`);
  }

  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('text/event-stream')) {
    const inspected = await inspectResponseBody(res);
    console.error('[Memo AI] /chat unexpected content-type:', {
      status: res.status,
      contentType,
      kind: inspected.kind,
    });
    if (inspected.kind === 'html') {
      throw new Error('تعذر الوصول إلى خادم المحادثة (وصلت صفحة ويب بدلاً من البث المباشر). لم يتم خصم أي رسالة من رصيدك.');
    }
    if (inspected.kind === 'json' && typeof inspected.data?.message === 'string') {
      throw new Error(`${inspected.data.message} (لم يتم خصم أي رسالة من رصيدك).`);
    }
    throw new Error('تعذر الاتصال بخادم المحادثة (استجابة غير صالحة). لم يتم خصم أي رسالة من رصيدك.');
  }

  const reader = res.body?.getReader();
  if (!reader) {
    throw new Error('المتصفح لا يدعم استقبال البث المباشر للردود. لم يتم خصم أي رسالة من رصيدك.');
  }

  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let fullText = '';
  let model = 'gemini-helium';
  let usage: MemoAiUsageSnapshot | null = null;

  const processEventBlock = (block: string) => {
    const lines = block.split('\n');
    let eventName = 'message';
    const dataLines: string[] = [];
    for (const rawLine of lines) {
      if (rawLine.startsWith('event:')) {
        eventName = rawLine.slice(6).trim();
      } else if (rawLine.startsWith('data:')) {
        dataLines.push(rawLine.slice(5).trimStart());
      }
    }
    const dataText = dataLines.join('\n').trim();
    if (!dataText) return;

    let payload: any;
    try {
      payload = JSON.parse(dataText);
    } catch {
      console.warn('[Memo AI] Skipped malformed SSE JSON chunk', { eventName });
      return;
    }

    if (eventName === 'meta') {
      if (typeof payload.model === 'string') model = payload.model;
      params.onMeta?.({ model, role: payload.role, planId: payload.planId });
    } else if (eventName === 'delta') {
      if (typeof payload.text === 'string' && payload.text) {
        fullText += payload.text;
        params.onDelta(payload.text);
      }
    } else if (eventName === 'error') {
      throw new Error(payload?.message || 'حدث خطأ أثناء توليد الرد. لم يتم خصم أي رسالة من رصيدك.');
    } else if (eventName === 'done') {
      if (typeof payload.fullText === 'string') fullText = payload.fullText;
      if (typeof payload.model === 'string') model = payload.model;
      if (payload.usage) usage = payload.usage as MemoAiUsageSnapshot;
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');

    const blocks = buffer.split('\n\n');
    buffer = blocks.pop() || '';
    for (const block of blocks) {
      if (block.trim()) processEventBlock(block);
    }
  }

  // Flush final decoder bytes and any trailing SSE block without closing blank line
  buffer += decoder.decode().replace(/\r\n/g, '\n');
  if (buffer.trim()) {
    processEventBlock(buffer);
  }

  if (!fullText.trim()) {
    throw new Error('لم يصل رد مكتمل من Memo AI. لم يتم خصم أي رسالة من رصيدك.');
  }

  return {
    fullText,
    model,
    usage: usage || {
      dailyDate: new Date().toISOString().slice(0, 10),
      dailyUsed: 0,
      dailyRemaining: 0,
      monthlyKey: new Date().toISOString().slice(0, 7),
      monthlyUsed: 0,
      monthlyRemaining: 0,
      totalUsed: 0,
    },
  };
}

// --- Firestore Conversation & Message Persistence (Strictly Owner-Scoped) ---
export async function listUserConversations(userUid: string): Promise<MemoAiConversation[]> {
  if (!userUid) return [];
  const q = query(
    collection(db, 'memo_ai_conversations'),
    where('userUid', '==', userUid),
    limit(40)
  );
  const snap = await getDocs(q);
  const list = snap.docs.map((d) => {
    const raw = d.data() as Partial<MemoAiConversation>;
    return {
      id: d.id,
      userUid: raw.userUid || userUid,
      userRole: raw.userRole || 'pending',
      title: typeof raw.title === 'string' && raw.title.trim() ? raw.title : 'محادثة',
      messageCount: typeof raw.messageCount === 'number' ? raw.messageCount : 0,
      lastMessagePreview: typeof raw.lastMessagePreview === 'string' ? raw.lastMessagePreview : '',
      createdAt: raw.createdAt ?? null,
      updatedAt: raw.updatedAt ?? null,
    } as MemoAiConversation;
  });
  list.sort((a, b) => {
    const ta = a.updatedAt && typeof a.updatedAt.toMillis === 'function' ? a.updatedAt.toMillis() : 0;
    const tb = b.updatedAt && typeof b.updatedAt.toMillis === 'function' ? b.updatedAt.toMillis() : 0;
    return tb - ta;
  });
  return list;
}

export async function listConversationMessages(
  conversationId: string,
  userUid: string
): Promise<MemoAiMessage[]> {
  if (!conversationId || !userUid) return [];
  const q = query(
    collection(db, 'memo_ai_conversations', conversationId, 'messages'),
    where('userUid', '==', userUid),
    limit(120)
  );
  const snap = await getDocs(q);
  const items = snap.docs.map((d) => {
    const raw = d.data() as Partial<MemoAiMessage>;
    return {
      id: d.id,
      conversationId: typeof raw.conversationId === 'string' ? raw.conversationId : conversationId,
      userUid: typeof raw.userUid === 'string' ? raw.userUid : userUid,
      sender: raw.sender === 'user' ? 'user' : 'assistant',
      content: typeof raw.content === 'string' ? raw.content : '',
      model: typeof raw.model === 'string' ? raw.model : '',
      isError: Boolean(raw.isError),
      createdAt: raw.createdAt ?? null,
    } as MemoAiMessage;
  });
  items.sort((a, b) => {
    const ta = a.createdAt && typeof a.createdAt.toMillis === 'function' ? a.createdAt.toMillis() : 0;
    const tb = b.createdAt && typeof b.createdAt.toMillis === 'function' ? b.createdAt.toMillis() : 0;
    return ta - tb;
  });
  return items;
}

export async function createConversation(
  userUid: string,
  userRole: MemoAiRole,
  firstMessageText: string
): Promise<MemoAiConversation> {
  const id = makeSafeId('conv');
  const title = firstMessageText.trim().slice(0, 65) || 'محادثة جديدة';
  const ref = doc(db, 'memo_ai_conversations', id);
  await setDoc(ref, {
    id,
    userUid,
    userRole,
    title,
    messageCount: 0,
    lastMessagePreview: title.slice(0, 120),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return {
    id,
    userUid,
    userRole,
    title,
    messageCount: 0,
    lastMessagePreview: title.slice(0, 120),
  };
}

export async function appendConversationMessage(params: {
  conversationId: string;
  userUid: string;
  sender: 'user' | 'assistant';
  content: string;
  model: string;
  isError?: boolean;
  nextCount: number;
}): Promise<MemoAiMessage> {
  const id = makeSafeId('msg');
  const safeContent = params.content.slice(0, 11800);
  const ref = doc(db, 'memo_ai_conversations', params.conversationId, 'messages', id);
  await setDoc(ref, {
    id,
    conversationId: params.conversationId,
    userUid: params.userUid,
    sender: params.sender,
    content: safeContent,
    model: params.model.slice(0, 60),
    isError: Boolean(params.isError),
    createdAt: serverTimestamp(),
  });

  const convRef = doc(db, 'memo_ai_conversations', params.conversationId);
  await updateDoc(convRef, {
    messageCount: Math.min(5000, params.nextCount),
    lastMessagePreview: safeContent.replace(/\s+/g, ' ').slice(0, 140),
    updatedAt: serverTimestamp(),
  }).catch(() => {});

  return {
    id,
    conversationId: params.conversationId,
    userUid: params.userUid,
    sender: params.sender,
    content: safeContent,
    model: params.model,
    isError: Boolean(params.isError),
  };
}

export async function deleteConversationWithMessages(
  conversationId: string,
  userUid: string
): Promise<void> {
  const msgs = await listConversationMessages(conversationId, userUid).catch(() => []);
  await Promise.all(
    msgs.map((m) =>
      deleteDoc(doc(db, 'memo_ai_conversations', conversationId, 'messages', m.id)).catch(() => {})
    )
  );
  await deleteDoc(doc(db, 'memo_ai_conversations', conversationId));
}

// Monotonic usage increment enforced by firestore.rules (cannot decrement or tamper downward)
export async function recordMonotonicUsage(
  userUid: string,
  userRole: MemoAiRole,
  planId: MemoAiPlanId
): Promise<void> {
  const ref = doc(db, 'memo_ai_usage', userUid);
  const dailyDate = new Date().toISOString().slice(0, 10);
  const monthlyKey = new Date().toISOString().slice(0, 7);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, {
      userUid,
      userRole,
      planId,
      dailyDate,
      dailyCount: 1,
      monthlyKey,
      monthlyCount: 1,
      totalCount: 1,
      updatedAt: serverTimestamp(),
    });
    return;
  }
  const ex = snap.data() as MemoAiUsage;
  await updateDoc(ref, {
    userRole,
    planId,
    dailyDate,
    dailyCount: ex.dailyDate === dailyDate ? (ex.dailyCount || 0) + 1 : 1,
    monthlyKey,
    monthlyCount: ex.monthlyKey === monthlyKey ? (ex.monthlyCount || 0) + 1 : 1,
    totalCount: (ex.totalCount || 0) + 1,
    updatedAt: serverTimestamp(),
  });
}

// --- Admin Management Helpers ---
const ALLOWED_MEMO_AI_MODELS: MemoAiModel[] = ['gemini-helium', 'gemini-4-hydrogen', 'gemini-3.5-flash-lite'];
const ALLOWED_PLAN_IDS: MemoAiPlanId[] = ['free', 'pro', 'premium'];
const ALLOWED_ROLES: MemoAiRole[] = ['admin', 'merchant', 'affiliate', 'pending'];
const ALLOWED_SUB_STATUSES: MemoAiSubscriptionStatus[] = ['active', 'suspended', 'expired'];
const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

function normalizeModel(value: unknown): MemoAiModel {
  return typeof value === 'string' && ALLOWED_MEMO_AI_MODELS.includes(value as MemoAiModel)
    ? (value as MemoAiModel)
    : DEFAULT_MEMO_AI_CONFIG.model;
}

function normalizeNonNegativeInt(value: unknown, fallback: number, max = 1000000): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(max, Math.floor(n)));
}

function normalizePlanConfig(planId: MemoAiPlanId, raw: unknown): MemoAiPlanConfig {
  const fallback = DEFAULT_MEMO_AI_CONFIG.plans[planId];
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  let featuresAr: string[];
  if (Array.isArray(src.featuresAr)) {
    featuresAr = src.featuresAr
      .filter((item): item is string => typeof item === 'string')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 20);
  } else if (typeof src.featuresAr === 'string' && src.featuresAr.trim()) {
    featuresAr = src.featuresAr
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 20);
  } else {
    featuresAr = [...fallback.featuresAr];
  }

  return {
    id: planId,
    nameAr: typeof src.nameAr === 'string' && src.nameAr.trim() ? src.nameAr.trim().slice(0, 80) : fallback.nameAr,
    priceEgp: normalizeNonNegativeInt(src.priceEgp, fallback.priceEgp, 1000000),
    dailyLimit: normalizeNonNegativeInt(src.dailyLimit, fallback.dailyLimit, 100000),
    monthlyLimit: normalizeNonNegativeInt(src.monthlyLimit, fallback.monthlyLimit, 1000000),
    featuresAr,
    isEnabled: typeof src.isEnabled === 'boolean' ? src.isEnabled : fallback.isEnabled,
  };
}

export function normalizeMemoAiConfig(raw: unknown): MemoAiConfig {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rawPlans = src.plans && typeof src.plans === 'object' ? (src.plans as Record<string, unknown>) : {};
  const retentionRaw = Number(src.retentionDays);
  const retentionDays = Number.isFinite(retentionRaw)
    ? Math.max(1, Math.min(365, Math.floor(retentionRaw)))
    : DEFAULT_MEMO_AI_CONFIG.retentionDays;

  return {
    enabled: typeof src.enabled === 'boolean' ? src.enabled : DEFAULT_MEMO_AI_CONFIG.enabled,
    merchantEnabled:
      typeof src.merchantEnabled === 'boolean' ? src.merchantEnabled : DEFAULT_MEMO_AI_CONFIG.merchantEnabled,
    affiliateEnabled:
      typeof src.affiliateEnabled === 'boolean' ? src.affiliateEnabled : DEFAULT_MEMO_AI_CONFIG.affiliateEnabled,
    adminEnabled: typeof src.adminEnabled === 'boolean' ? src.adminEnabled : DEFAULT_MEMO_AI_CONFIG.adminEnabled,
    model: normalizeModel(src.model),
    retentionDays,
    plans: {
      free: normalizePlanConfig('free', rawPlans.free),
      pro: normalizePlanConfig('pro', rawPlans.pro),
      premium: normalizePlanConfig('premium', rawPlans.premium),
    },
    updatedAt: (src.updatedAt as Timestamp | string | null) ?? null,
  };
}

function normalizeSubscriptionRecord(docId: string, raw: unknown): MemoAiSubscription {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const planId =
    typeof src.planId === 'string' && ALLOWED_PLAN_IDS.includes(src.planId as MemoAiPlanId)
      ? (src.planId as MemoAiPlanId)
      : 'free';
  const status =
    typeof src.status === 'string' && ALLOWED_SUB_STATUSES.includes(src.status as MemoAiSubscriptionStatus)
      ? (src.status as MemoAiSubscriptionStatus)
      : 'expired';

  return {
    userUid: typeof src.userUid === 'string' && src.userUid.trim() ? src.userUid : docId,
    userEmail: typeof src.userEmail === 'string' ? src.userEmail : '',
    userName: typeof src.userName === 'string' ? src.userName : '',
    planId,
    status,
    expiresAt: typeof src.expiresAt === 'string' ? src.expiresAt : '',
    note: typeof src.note === 'string' ? src.note : '',
    updatedByUid: typeof src.updatedByUid === 'string' ? src.updatedByUid : '',
    createdAt: (src.createdAt as Timestamp | null) ?? null,
    updatedAt: (src.updatedAt as Timestamp | null) ?? null,
  };
}

function normalizeUsageRecord(docId: string, raw: unknown): MemoAiUsage {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const userRole =
    typeof src.userRole === 'string' && ALLOWED_ROLES.includes(src.userRole as MemoAiRole)
      ? (src.userRole as MemoAiRole)
      : 'pending';
  const planId =
    typeof src.planId === 'string' && ALLOWED_PLAN_IDS.includes(src.planId as MemoAiPlanId)
      ? (src.planId as MemoAiPlanId)
      : 'free';

  return {
    userUid: typeof src.userUid === 'string' && src.userUid.trim() ? src.userUid : docId,
    userRole,
    planId,
    dailyDate: typeof src.dailyDate === 'string' ? src.dailyDate : '',
    dailyCount: normalizeNonNegativeInt(src.dailyCount, 0, 100000),
    monthlyKey: typeof src.monthlyKey === 'string' ? src.monthlyKey : '',
    monthlyCount: normalizeNonNegativeInt(src.monthlyCount, 0, 1000000),
    totalCount: normalizeNonNegativeInt(src.totalCount, 0, 10000000),
    updatedAt: (src.updatedAt as Timestamp | null) ?? null,
  };
}

export async function adminLoadMemoAiConfig(): Promise<MemoAiConfig> {
  const snap = await getDoc(doc(db, 'memo_ai_config', 'main'));
  if (!snap.exists()) return normalizeMemoAiConfig(DEFAULT_MEMO_AI_CONFIG);
  return normalizeMemoAiConfig(snap.data());
}

export async function adminLoadMemoAiConfigWithMeta(): Promise<{ config: MemoAiConfig; exists: boolean }> {
  const snap = await getDoc(doc(db, 'memo_ai_config', 'main'));
  if (!snap.exists()) {
    return { config: normalizeMemoAiConfig(DEFAULT_MEMO_AI_CONFIG), exists: false };
  }
  return { config: normalizeMemoAiConfig(snap.data()), exists: true };
}

export function buildMemoAiConfigWritePayload(config: MemoAiConfig): Omit<MemoAiConfig, 'updatedAt'> {
  const normalized = normalizeMemoAiConfig(config);
  return {
    enabled: Boolean(normalized.enabled),
    merchantEnabled: Boolean(normalized.merchantEnabled),
    affiliateEnabled: Boolean(normalized.affiliateEnabled),
    adminEnabled: Boolean(normalized.adminEnabled),
    model: normalized.model,
    retentionDays: normalized.retentionDays,
    plans: {
      free: normalized.plans.free,
      pro: normalized.plans.pro,
      premium: normalized.plans.premium,
    },
  };
}

export async function adminSaveMemoAiConfig(config: MemoAiConfig): Promise<void> {
  const payload = buildMemoAiConfigWritePayload(config);
  await setDoc(doc(db, 'memo_ai_config', 'main'), {
    ...payload,
    updatedAt: serverTimestamp(),
  });
}

export async function adminLoadMemoAiOverview(): Promise<{
  subscriptions: MemoAiSubscription[];
  usages: MemoAiUsage[];
  conversationCount: number;
  messageCount: number;
}> {
  const [subSnap, usageSnap, convSnap] = await Promise.all([
    getDocs(collection(db, 'memo_ai_subscriptions')),
    getDocs(collection(db, 'memo_ai_usage')),
    getDocs(query(collection(db, 'memo_ai_conversations'), limit(500))),
  ]);

  const subscriptions = subSnap.docs.map((d) => normalizeSubscriptionRecord(d.id, d.data()));
  const usages = usageSnap.docs.map((d) => normalizeUsageRecord(d.id, d.data()));
  let messageCount = 0;
  for (const d of convSnap.docs) {
    const mc = (d.data() as Partial<MemoAiConversation> | undefined)?.messageCount;
    if (typeof mc === 'number' && Number.isFinite(mc) && mc > 0) {
      messageCount += Math.floor(mc);
    }
  }

  return {
    subscriptions,
    usages,
    conversationCount: convSnap.size,
    messageCount,
  };
}

export async function adminSetUserSubscription(params: {
  userUid: string;
  userEmail: string;
  userName: string;
  planId: MemoAiPlanId;
  status: MemoAiSubscriptionStatus;
  expiresAt: string;
  note: string;
  adminUid: string;
}): Promise<void> {
  const cleanUid = params.userUid.trim();
  if (!SAFE_ID_REGEX.test(cleanUid)) {
    throw new Error('معرّف المستخدم (UID) غير صالح. يجب أن يحتوي على حروف إنجليزية وأرقام أو _ أو - فقط.');
  }
  const cleanAdminUid = params.adminUid.trim();
  if (!SAFE_ID_REGEX.test(cleanAdminUid)) {
    throw new Error('تعذر التحقق من معرّف حساب الإدارة.');
  }
  const ref = doc(db, 'memo_ai_subscriptions', cleanUid);
  const existing = await getDoc(ref);
  if (existing.exists()) {
    await updateDoc(ref, {
      userEmail: params.userEmail.slice(0, 160),
      userName: params.userName.slice(0, 120),
      planId: ALLOWED_PLAN_IDS.includes(params.planId) ? params.planId : 'free',
      status: ALLOWED_SUB_STATUSES.includes(params.status) ? params.status : 'active',
      expiresAt: params.expiresAt.slice(0, 40),
      note: params.note.slice(0, 300),
      updatedByUid: cleanAdminUid,
      updatedAt: serverTimestamp(),
    });
  } else {
    await setDoc(ref, {
      userUid: cleanUid,
      userEmail: params.userEmail.slice(0, 160),
      userName: params.userName.slice(0, 120),
      planId: ALLOWED_PLAN_IDS.includes(params.planId) ? params.planId : 'free',
      status: ALLOWED_SUB_STATUSES.includes(params.status) ? params.status : 'active',
      expiresAt: params.expiresAt.slice(0, 40),
      note: params.note.slice(0, 300),
      updatedByUid: cleanAdminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
}

export async function adminResetUserUsage(userUid: string, userRole: MemoAiRole, planId: MemoAiPlanId): Promise<void> {
  const cleanUid = userUid.trim();
  if (!SAFE_ID_REGEX.test(cleanUid)) {
    throw new Error('معرّف المستخدم غير صالح.');
  }
  const safeRole: MemoAiRole = ALLOWED_ROLES.includes(userRole) ? userRole : 'pending';
  const safePlan: MemoAiPlanId = ALLOWED_PLAN_IDS.includes(planId) ? planId : 'free';
  const ref = doc(db, 'memo_ai_usage', cleanUid);
  await setDoc(ref, {
    userUid: cleanUid,
    userRole: safeRole,
    planId: safePlan,
    dailyDate: new Date().toISOString().slice(0, 10),
    dailyCount: 0,
    monthlyKey: new Date().toISOString().slice(0, 7),
    monthlyCount: 0,
    totalCount: 0,
    updatedAt: serverTimestamp(),
  });
}

// --- Shared JSON API Request Helper (timeout + single 401 refresh + HTML/empty/invalid JSON guard) ---
async function fetchValidatedJson(
  user: User,
  url: string,
  options: { method?: 'GET' | 'POST'; body?: unknown; timeoutMs?: number; label: string }
): Promise<{
  ok: boolean;
  status: number;
  data: any;
  errorMessage?: string;
  errorCode?: string;
  contentType?: string;
  allowHeader?: string;
  requestOrigin?: string;
}> {
  const runRequest = async (forceRefreshToken: boolean) => {
    const token = await user.getIdToken(forceRefreshToken);
    const headers: Record<string, string> = {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    };
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    return fetchWithTimeout(
      url,
      {
        method: options.method || 'GET',
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      },
      options.timeoutMs ?? 20000
    );
  };

  let res = await runRequest(false);
  if (res.status === 401) {
    console.warn(`[Memo AI] ${options.label} returned 401; retrying once with refreshed ID token`);
    res = await runRequest(true);
  }

  const inspected = await inspectResponseBody(res);

  if (!res.ok) {
    const serverMessage =
      inspected.kind === 'json' && typeof inspected.data?.message === 'string' ? inspected.data.message : undefined;
    const errorCode =
      inspected.kind === 'json' && typeof inspected.data?.errorCode === 'string'
        ? inspected.data.errorCode
        : inspected.kind === 'json' && typeof inspected.data?.error === 'string'
        ? inspected.data.error
        : `http_${res.status}`;
    const allowHeader = res.headers.get('allow') || undefined;
    const requestOrigin = typeof window !== 'undefined' ? window.location.origin : undefined;
    console.error(`[Memo AI] ${options.label} HTTP error:`, {
      status: res.status,
      contentType: inspected.contentType,
      allowHeader,
      requestOrigin,
      kind: inspected.kind,
      code: errorCode,
      preview: inspected.kind === 'html' ? 'HTML_BODY' : inspected.preview.slice(0, 80),
    });
    return {
      ok: false,
      status: res.status,
      data: inspected.kind === 'json' ? inspected.data : null,
      errorCode,
      errorMessage: getArabicHttpErrorMessage(res.status, serverMessage),
      contentType: inspected.contentType || undefined,
      allowHeader,
      requestOrigin,
    };
  }

  if (inspected.kind === 'html') {
    console.error(`[Memo AI] ${options.label} returned HTML instead of JSON:`, {
      status: res.status,
      contentType: inspected.contentType,
      redirected: res.redirected,
    });
    return {
      ok: false,
      status: res.status,
      data: null,
      errorCode: 'html_response',
      errorMessage: 'وصلت صفحة ويب (HTML) بدلاً من استجابة الخادم (JSON). تأكد من تشغيل خادم المنصة الخلفي.',
    };
  }

  if (inspected.kind === 'empty') {
    console.error(`[Memo AI] ${options.label} returned empty body:`, {
      status: res.status,
      contentType: inspected.contentType,
    });
    return {
      ok: false,
      status: res.status,
      data: null,
      errorCode: 'empty_response',
      errorMessage: 'وصلت استجابة فارغة من الخادم. يرجى المحاولة مرة أخرى.',
    };
  }

  if (inspected.kind !== 'json' || !inspected.data || typeof inspected.data !== 'object') {
    console.error(`[Memo AI] ${options.label} returned invalid JSON:`, {
      status: res.status,
      contentType: inspected.contentType,
      bodyLength: inspected.bodyLength,
    });
    return {
      ok: false,
      status: res.status,
      data: null,
      errorCode: 'invalid_json',
      errorMessage: 'تعذر قراءة استجابة الخادم (تنسيق JSON غير صالح).',
    };
  }

  return { ok: true, status: res.status, data: inspected.data };
}

// --- Admin Gemini API Diagnostic & Egypt Paymob Payment Helpers ---
export type GeminiDiagnosticCategory = 'auth' | 'method_not_allowed' | 'connection' | 'provider' | 'unknown';

export interface GeminiDiagnosticResult {
  ok: boolean;
  model?: string;
  latencyMs?: number;
  sample?: string;
  errorCode?: string;
  errorCategory?: GeminiDiagnosticCategory;
  httpStatus?: number;
  endpoint?: string;
  method?: string;
  protocol?: 'interactions_rest';
  contentType?: string;
  allowHeader?: string;
  requestOrigin?: string;
  message: string;
}

export interface GeminiServerHealthStatus {
  ok: boolean;
  geminiConfigured: boolean;
  firebaseAdminInitialized?: boolean;
  runtime?: string;
  errorMessage?: string;
}

export async function fetchGeminiServerHealth(): Promise<GeminiServerHealthStatus> {
  try {
    const res = await fetch('/api/health', {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    const text = await res.text();
    let json: any = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      return {
        ok: false,
        geminiConfigured: false,
        errorMessage: 'تعذر قراءة حالة الخادم (/api/health).',
      };
    }
    if (!res.ok || !json || typeof json !== 'object') {
      return {
        ok: false,
        geminiConfigured: false,
        errorMessage: `تعذر التحقق من حالة الخادم (HTTP ${res.status}).`,
      };
    }
    return {
      ok: Boolean(json.ok),
      geminiConfigured: Boolean(json.geminiConfigured),
      firebaseAdminInitialized: typeof json.firebaseAdminInitialized === 'boolean' ? json.firebaseAdminInitialized : undefined,
      runtime: typeof json.runtime === 'string' ? json.runtime : undefined,
    };
  } catch {
    return {
      ok: false,
      geminiConfigured: false,
      errorMessage: 'تعذر الاتصال بالخادم لفحص حالة GEMINI_API_KEY.',
    };
  }
}

function classifyGeminiDiagnosticError(status: number, errorCode?: string, serverCategory?: unknown): GeminiDiagnosticCategory {
  if (
    serverCategory === 'auth' ||
    serverCategory === 'method_not_allowed' ||
    serverCategory === 'connection' ||
    serverCategory === 'provider'
  ) {
    return serverCategory;
  }
  if (status === 405 || errorCode === 'method_not_allowed') return 'method_not_allowed';
  if (
    status === 401 ||
    status === 403 ||
    errorCode === 'api_key_missing' ||
    errorCode === 'api_key_invalid' ||
    errorCode === 'provider_auth_error' ||
    errorCode === 'admin_only' ||
    errorCode === 'auth_required' ||
    errorCode === 'invalid_token' ||
    errorCode === 'email_unverified'
  ) {
    return 'auth';
  }
  if (
    errorCode === 'html_response' ||
    errorCode === 'empty_response' ||
    errorCode === 'invalid_json' ||
    errorCode === 'network_error' ||
    errorCode === 'connection_failed' ||
    errorCode === 'timeout' ||
    status === 404 ||
    status === 502 ||
    status === 503 ||
    status === 504
  ) {
    return 'connection';
  }
  if (
    status === 429 ||
    errorCode === 'quota_exceeded' ||
    errorCode === 'model_not_found' ||
    errorCode === 'provider_rate_limit' ||
    errorCode === 'provider_bad_request' ||
    errorCode === 'http_429'
  ) {
    return 'provider';
  }
  return 'unknown';
}

export async function adminTestGeminiConnection(
  user: User,
  model: MemoAiModel
): Promise<GeminiDiagnosticResult> {
  const safeModel = normalizeModel(model);
  const endpoint = '/api/memo-ai/admin/test-connection';
  const method = 'POST';

  let result: Awaited<ReturnType<typeof fetchValidatedJson>>;
  try {
    result = await fetchValidatedJson(user, endpoint, {
      method,
      body: { model: safeModel },
      timeoutMs: 60000,
      label: '/admin/test-connection',
    });
  } catch (err: any) {
    const isTimeout = err?.name === 'TimeoutError';
    return {
      ok: false,
      model: safeModel,
      errorCode: isTimeout ? 'timeout' : 'network_error',
      errorCategory: 'connection',
      endpoint,
      method,
      protocol: 'interactions_rest',
      message: err instanceof Error ? err.message : 'تعذر الاتصال بخادم Memo AI لإجراء الاختبار.',
    };
  }

  if (!result.ok || !result.data) {
    const errorCode = result.errorCode || `http_${result.status}`;
    const serverCategory = result.data?.errorCategory;
    return {
      ok: false,
      model: safeModel,
      errorCode,
      errorCategory: classifyGeminiDiagnosticError(result.status, errorCode, serverCategory),
      httpStatus: result.status,
      endpoint,
      method,
      protocol: 'interactions_rest',
      contentType: result.contentType,
      allowHeader: result.allowHeader,
      requestOrigin: result.requestOrigin,
      message: result.errorMessage || 'تعذر اختبار اتصال Gemini.',
    };
  }

  const data = result.data;
  const ok = Boolean(result.status === 200 && data.ok === true && typeof data.sample === 'string' && data.sample.trim());
  return {
    ok,
    model: typeof data.model === 'string' ? data.model : safeModel,
    latencyMs: typeof data.latencyMs === 'number' && Number.isFinite(data.latencyMs) ? data.latencyMs : undefined,
    sample: typeof data.sample === 'string' ? data.sample : undefined,
    errorCode: ok ? undefined : typeof data.errorCode === 'string' ? data.errorCode : 'invalid_test_response',
    errorCategory: ok ? undefined : classifyGeminiDiagnosticError(result.status, data.errorCode, data.errorCategory),
    httpStatus: result.status,
    endpoint: typeof data.endpoint === 'string' ? data.endpoint : endpoint,
    method: typeof data.method === 'string' ? data.method : method,
    protocol: 'interactions_rest',
    message:
      typeof data.message === 'string' && data.message.trim()
        ? data.message
        : ok
        ? 'تم الاتصال بخدمة Gemini API بنجاح.'
        : 'لم يرجع الخادم تأكيد اتصال صالح من Gemini API.',
  };
}

export interface PaymobStatusResponse {
  provider: 'paymob';
  providerLabelAr: string;
  configured: boolean;
  cardReady: boolean;
  walletReady: boolean;
  supportedMethods: Array<'card' | 'wallet'>;
  missingEnvVars: string[];
  autoFirestoreActivationReady: boolean;
  noteAr: string;
}

export async function fetchPaymentStatus(user: User): Promise<PaymobStatusResponse> {
  const result = await fetchValidatedJson(user, '/api/memo-ai/payments/status', {
    method: 'GET',
    timeoutMs: 20000,
    label: '/payments/status',
  });
  if (!result.ok || !result.data) {
    throw new Error(result.errorMessage || 'تعذر قراءة حالة بوابة الدفع.');
  }
  const d = result.data;
  if (typeof d.configured !== 'boolean') {
    throw new Error('استجابة حالة بوابة الدفع غير مكتملة.');
  }
  return {
    provider: 'paymob',
    providerLabelAr: typeof d.providerLabelAr === 'string' ? d.providerLabelAr : 'Paymob (مصر)',
    configured: d.configured,
    cardReady: Boolean(d.cardReady),
    walletReady: Boolean(d.walletReady),
    supportedMethods: Array.isArray(d.supportedMethods)
      ? d.supportedMethods.filter((m: unknown): m is 'card' | 'wallet' => m === 'card' || m === 'wallet')
      : [],
    missingEnvVars: Array.isArray(d.missingEnvVars)
      ? d.missingEnvVars.filter((item: unknown): item is string => typeof item === 'string')
      : [],
    autoFirestoreActivationReady: Boolean(d.autoFirestoreActivationReady),
    noteAr: typeof d.noteAr === 'string' ? d.noteAr : '',
  };
}

export interface PaymobCheckoutResponse {
  merchantOrderId: string;
  planId: 'pro' | 'premium';
  amountEgp: number;
  paymentMethod: 'card' | 'wallet';
  checkoutUrl?: string | null;
  redirectUrl?: string | null;
  message: string;
}

export async function startPaymobCheckout(params: {
  user: User;
  planId: 'pro' | 'premium';
  paymentMethod: 'card' | 'wallet';
  walletPhone?: string;
}): Promise<PaymobCheckoutResponse> {
  const result = await fetchValidatedJson(params.user, '/api/memo-ai/payments/checkout', {
    method: 'POST',
    body: {
      planId: params.planId,
      paymentMethod: params.paymentMethod,
      walletPhone: params.walletPhone || undefined,
    },
    timeoutMs: 30000,
    label: '/payments/checkout',
  });
  if (!result.ok || !result.data) {
    throw new Error(result.errorMessage || 'تعذر بدء عملية الدفع.');
  }
  const d = result.data;
  if (typeof d.merchantOrderId !== 'string' || (d.planId !== 'pro' && d.planId !== 'premium')) {
    throw new Error('استجابة بوابة الدفع غير مكتملة.');
  }
  return d as PaymobCheckoutResponse;
}

export interface VerifiedPaymobTx {
  txId: string;
  merchantOrderId: string;
  paymobOrderId: string;
  userUid: string;
  userEmail: string;
  userName: string;
  planId: 'pro' | 'premium';
  amountEgp: number;
  currency: string;
  paymentMethodType: string;
  status: string;
  verifiedAt: string;
}

export interface PaymobAdminOverview {
  configured: boolean;
  cardReady: boolean;
  walletReady: boolean;
  missingEnvVars: string[];
  pendingOrdersCount: number;
  verifiedPayments: VerifiedPaymobTx[];
}

export function normalizePaymobAdminOverview(raw: unknown): PaymobAdminOverview | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Record<string, unknown>;
  if (typeof d.configured !== 'boolean') return null;

  const missingEnvVars = Array.isArray(d.missingEnvVars)
    ? d.missingEnvVars.filter((item): item is string => typeof item === 'string')
    : [];

  const verifiedPayments: VerifiedPaymobTx[] = Array.isArray(d.verifiedPayments)
    ? d.verifiedPayments
        .filter((tx): tx is Record<string, unknown> => Boolean(tx && typeof tx === 'object'))
        .map((tx) => ({
          txId: typeof tx.txId === 'string' ? tx.txId : String(tx.txId ?? ''),
          merchantOrderId: typeof tx.merchantOrderId === 'string' ? tx.merchantOrderId : '',
          paymobOrderId: typeof tx.paymobOrderId === 'string' ? tx.paymobOrderId : '',
          userUid: typeof tx.userUid === 'string' ? tx.userUid : '',
          userEmail: typeof tx.userEmail === 'string' ? tx.userEmail : '',
          userName: typeof tx.userName === 'string' ? tx.userName : '',
          planId: (tx.planId === 'premium' ? 'premium' : 'pro') as 'pro' | 'premium',
          amountEgp: typeof tx.amountEgp === 'number' && Number.isFinite(tx.amountEgp) ? tx.amountEgp : 0,
          currency: typeof tx.currency === 'string' ? tx.currency : 'EGP',
          paymentMethodType: typeof tx.paymentMethodType === 'string' ? tx.paymentMethodType : '',
          status: typeof tx.status === 'string' ? tx.status : '',
          verifiedAt: typeof tx.verifiedAt === 'string' ? tx.verifiedAt : '',
        }))
        .filter((tx) => Boolean(tx.txId))
    : [];

  return {
    configured: d.configured,
    cardReady: Boolean(d.cardReady),
    walletReady: Boolean(d.walletReady),
    missingEnvVars,
    pendingOrdersCount: normalizeNonNegativeInt(d.pendingOrdersCount, 0, 1000000),
    verifiedPayments,
  };
}

export async function adminFetchPaymobOverview(user: User): Promise<PaymobAdminOverview> {
  const result = await fetchValidatedJson(user, '/api/memo-ai/payments/admin/transactions', {
    method: 'GET',
    timeoutMs: 20000,
    label: '/payments/admin/transactions',
  });
  if (!result.ok || !result.data) {
    throw new Error(result.errorMessage || 'تعذر تحميل حالة معاملات Paymob.');
  }
  const normalized = normalizePaymobAdminOverview(result.data);
  if (!normalized) {
    console.error('[Memo AI] /payments/admin/transactions JSON schema mismatch');
    throw new Error('بيانات بوابة الدفع الواردة من الخادم غير مكتملة.');
  }
  return normalized;
}

