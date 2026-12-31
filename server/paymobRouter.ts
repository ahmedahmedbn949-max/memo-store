import { Router, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ROOT_ADMIN_EMAIL = 'ahmedahmedbn949@gmail.com';
const localConfigPath = path.resolve(__dirname, '..', 'firebase-applet-config.json');
const cwdConfigPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
const configPath = fs.existsSync(localConfigPath) ? localConfigPath : cwdConfigPath;
const firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
const PROJECT_ID = firebaseConfig.projectId;
const DATABASE_ID = firebaseConfig.firestoreDatabaseId || '(default)';
const FIRESTORE_REST_BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents`;

if (!getApps().length) {
  initializeApp({ projectId: PROJECT_ID });
}

type PaidPlanId = 'pro' | 'premium';
type PaymentMethod = 'card' | 'wallet';

const DEFAULT_PAID_PRICES: Record<PaidPlanId, { nameAr: string; priceEgp: number }> = {
  pro: { nameAr: 'الاحترافية (Pro)', priceEgp: 199 },
  premium: { nameAr: 'المتقدمة (Premium)', priceEgp: 499 },
};

interface PendingPaymobOrder {
  merchantOrderId: string;
  paymobOrderId?: number;
  userUid: string;
  userEmail: string;
  userName: string;
  planId: PaidPlanId;
  paymentMethod: PaymentMethod;
  expectedAmountCents: number;
  createdAt: string;
}

interface VerifiedPaymobPayment {
  txId: string;
  merchantOrderId: string;
  paymobOrderId: string;
  userUid: string;
  userEmail: string;
  userName: string;
  planId: PaidPlanId;
  amountEgp: number;
  currency: string;
  paymentMethodType: string;
  status: 'verified_pending_sync';
  verifiedAt: string;
}

// Server-side in-memory stores (idempotency + pending order cross-check; no card numbers ever stored)
const pendingOrders = new Map<string, PendingPaymobOrder>();
const processedTxIds = new Set<string>();
const verifiedPayments: VerifiedPaymobPayment[] = [];

function getPaymobConfigStatus() {
  const baseUrl = (process.env.PAYMOB_BASE_URL || 'https://accept.paymob.com').replace(/\/+$/, '');
  const apiKey = (process.env.PAYMOB_API_KEY || '').trim();
  const hmacSecret = (process.env.PAYMOB_HMAC_SECRET || '').trim();
  const cardIntegrationId = (process.env.PAYMOB_INTEGRATION_ID_CARD || '').trim();
  const walletIntegrationId = (process.env.PAYMOB_INTEGRATION_ID_WALLET || '').trim();
  const iframeId = (process.env.PAYMOB_IFRAME_ID || '').trim();

  const missingEnvVars: string[] = [];
  if (!apiKey) missingEnvVars.push('PAYMOB_API_KEY');
  if (!hmacSecret) missingEnvVars.push('PAYMOB_HMAC_SECRET');
  if (!cardIntegrationId && !walletIntegrationId) {
    missingEnvVars.push('PAYMOB_INTEGRATION_ID_CARD (أو PAYMOB_INTEGRATION_ID_WALLET)');
  }
  if (cardIntegrationId && !iframeId) missingEnvVars.push('PAYMOB_IFRAME_ID');

  const cardReady = Boolean(apiKey && hmacSecret && cardIntegrationId && iframeId);
  const walletReady = Boolean(apiKey && hmacSecret && walletIntegrationId);

  return {
    provider: 'paymob' as const,
    baseUrl,
    apiKey,
    hmacSecret,
    cardIntegrationId,
    walletIntegrationId,
    iframeId,
    cardReady,
    walletReady,
    configured: cardReady || walletReady,
    supportedMethods: [
      ...(cardReady ? ['card' as const] : []),
      ...(walletReady ? ['wallet' as const] : []),
    ],
    missingEnvVars,
  };
}

function fromFsValue(v: any): any {
  if (!v || typeof v !== 'object') return null;
  if ('stringValue' in v) return v.stringValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('mapValue' in v) {
    const out: Record<string, any> = {};
    for (const [k, fv] of Object.entries(v.mapValue?.fields || {})) {
      out[k] = fromFsValue(fv);
    }
    return out;
  }
  return null;
}

async function fetchAuthoritativePlan(planId: PaidPlanId, idToken: string): Promise<{ nameAr: string; priceEgp: number; isEnabled: boolean }> {
  try {
    const res = await fetch(`${FIRESTORE_REST_BASE}/memo_ai_config/main`, {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (res.ok) {
      const json = await res.json();
      const rawPlans = fromFsValue(json?.fields?.plans);
      const p = rawPlans?.[planId];
      if (p && typeof p === 'object') {
        return {
          nameAr: typeof p.nameAr === 'string' && p.nameAr.trim() ? p.nameAr.trim() : DEFAULT_PAID_PRICES[planId].nameAr,
          priceEgp: typeof p.priceEgp === 'number' && p.priceEgp > 0 ? p.priceEgp : DEFAULT_PAID_PRICES[planId].priceEgp,
          isEnabled: typeof p.isEnabled === 'boolean' ? p.isEnabled : true,
        };
      }
    }
  } catch {
    // Fall back to default pricing only if config doc cannot be read
  }
  return { ...DEFAULT_PAID_PRICES[planId], isEnabled: true };
}

async function verifyCaller(req: Request, res: Response) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'auth_required', message: 'يرجى تسجيل الدخول أولاً.' });
    return null;
  }
  const idToken = header.slice('Bearer '.length).trim();
  if (!idToken) {
    res.status(401).json({ error: 'auth_required', message: 'رمز التحقق غير موجود.' });
    return null;
  }
  try {
    const decoded = await getAuth().verifyIdToken(idToken);
    if (!decoded.email_verified) {
      res.status(403).json({ error: 'email_unverified', message: 'يرجى تأكيد البريد الإلكتروني أولاً.' });
      return null;
    }
    return {
      uid: decoded.uid,
      email: decoded.email || '',
      name: typeof decoded.name === 'string' ? decoded.name : 'عميل MemoStore',
      idToken,
    };
  } catch {
    res.status(401).json({ error: 'invalid_token', message: 'انتهت جلسة الدخول. يرجى تسجيل الدخول مجدداً.' });
    return null;
  }
}

// Compute Paymob official HMAC-SHA512 over the 20 canonical transaction fields
function verifyPaymobHmac(obj: Record<string, any>, receivedHmac: string, secret: string): boolean {
  if (!receivedHmac || !secret || typeof obj !== 'object') return false;
  const canonical = [
    obj.amount_cents,
    obj.created_at,
    obj.currency,
    obj.error_occured,
    obj.has_parent_transaction,
    obj.id,
    obj.integration_id,
    obj.is_3d_secure,
    obj.is_auth,
    obj.is_capture,
    obj.is_refunded,
    obj.is_standalone_payment,
    obj.is_voided,
    obj.order?.id ?? '',
    obj.owner,
    obj.pending,
    obj.source_data?.pan ?? '',
    obj.source_data?.sub_type ?? '',
    obj.source_data?.type ?? '',
    obj.success,
  ]
    .map((v) => (v === undefined || v === null ? '' : String(v)))
    .join('');

  const expectedHex = crypto.createHmac('sha512', secret).update(canonical).digest('hex');
  try {
    const a = Buffer.from(expectedHex, 'hex');
    const b = Buffer.from(receivedHmac.trim().toLowerCase(), 'hex');
    if (a.length !== b.length || a.length === 0) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

function validatePaymobBaseUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    const allowedHosts = ['accept.paymob.com', 'egypt.paymob.com'];
    if (parsed.protocol === 'https:' && allowedHosts.includes(parsed.hostname)) {
      return `${parsed.protocol}//${parsed.hostname}`;
    }
  } catch {
    // Fallback to official Paymob Egypt endpoint
  }
  return 'https://accept.paymob.com';
}

export const paymobRouter = Router();

// GET /api/memo-ai/payments/status
paymobRouter.get('/status', async (req: Request, res: Response) => {
  const caller = await verifyCaller(req, res);
  if (!caller) return;

  const cfg = getPaymobConfigStatus();
  res.json({
    provider: 'paymob',
    providerLabelAr: 'Paymob (مصر — بطاقات بنكية / ميزة / محافظ إلكترونية)',
    configured: cfg.configured,
    cardReady: cfg.cardReady,
    walletReady: cfg.walletReady,
    supportedMethods: cfg.supportedMethods,
    missingEnvVars: cfg.missingEnvVars,
    autoFirestoreActivationReady: false,
    noteAr: cfg.configured
      ? 'بوابة Paymob متصلة. بعد تأكيد الدفع والتحقق من توقيع Webhook، يتطلب التفعيل التلقائي المباشر في Firestore صلاحية Firebase Admin SDK على مشروع مملوك لك؛ وحتى ذلك الحين تظهر المعاملة المؤكدة للإدارة للتفعيل الفوري.'
      : 'بوابة الدفع الإلكتروني جاهزة برمجياً (Paymob Accept API + تحقق HMAC-SHA512 + منع التكرار)، وتنتظر إضافة مفاتيح Paymob الحقيقية في Settings > Secrets. لا يتم استخدام أي مفاتيح تجريبية أو عمليات دفع وهمية.',
  });
});

// POST /api/memo-ai/payments/checkout
paymobRouter.post('/checkout', async (req: Request, res: Response) => {
  const caller = await verifyCaller(req, res);
  if (!caller) return;

  const body = req.body || {};
  const planId = body.planId;
  const paymentMethod = body.paymentMethod as PaymentMethod;
  const walletPhone = typeof body.walletPhone === 'string' ? body.walletPhone.replace(/\s+/g, '') : '';

  if (planId !== 'pro' && planId !== 'premium') {
    res.status(400).json({ error: 'invalid_plan', message: 'يرجى اختيار باقة مدفوعة صالحة (Pro أو Premium).' });
    return;
  }
  if (paymentMethod !== 'card' && paymentMethod !== 'wallet') {
    res.status(400).json({ error: 'invalid_method', message: 'طريقة الدفع غير مدعومة. اختر بطاقة بنكية أو محفظة إلكترونية.' });
    return;
  }
  if (paymentMethod === 'wallet' && !/^01[0125]\d{8}$/.test(walletPhone)) {
    res.status(400).json({
      error: 'invalid_wallet_phone',
      message: 'يرجى إدخال رقم محفظة مصرية صحيح مكون من 11 رقماً (يبدأ بـ 010 أو 011 أو 012 أو 015).',
    });
    return;
  }

  const cfg = getPaymobConfigStatus();
  if (!cfg.configured) {
    res.status(503).json({
      error: 'payment_gateway_not_configured',
      message: 'الدفع الإلكتروني غير مفعّل بعد لأن بيانات Paymob الحقيقية غير مضافة في Settings > Secrets. يمكنك التواصل مع الإدارة للترقية اليدوية حالياً.',
      missingEnvVars: cfg.missingEnvVars,
    });
    return;
  }
  if (paymentMethod === 'card' && !cfg.cardReady) {
    res.status(503).json({
      error: 'card_method_not_configured',
      message: 'الدفع بالبطاقة البنكية غير مكتمل الإعداد في الخادم (تحقق من PAYMOB_INTEGRATION_ID_CARD وPAYMOB_IFRAME_ID).',
    });
    return;
  }
  if (paymentMethod === 'wallet' && !cfg.walletReady) {
    res.status(503).json({
      error: 'wallet_method_not_configured',
      message: 'الدفع بالمحفظة الإلكترونية غير مكتمل الإعداد في الخادم (تحقق من PAYMOB_INTEGRATION_ID_WALLET).',
    });
    return;
  }

  // Always read authoritative plan pricing from server config — NEVER trust client amounts
  const plan = await fetchAuthoritativePlan(planId, caller.idToken);
  if (!plan.isEnabled || plan.priceEgp <= 0) {
    res.status(400).json({ error: 'plan_unavailable', message: 'هذه الباقة غير متاحة للاشتراك حالياً.' });
    return;
  }

  const amountCents = Math.round(plan.priceEgp * 100);
  const randSuffix = crypto.randomBytes(4).toString('hex');
  const merchantOrderId = `memai_${planId}_${caller.uid.slice(0, 8)}_${Date.now()}_${randSuffix}`;
  const baseUrl = validatePaymobBaseUrl(cfg.baseUrl);

  try {
    // 1) Paymob Auth Token
    const authRes = await fetch(`${baseUrl}/api/auth/tokens`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ api_key: cfg.apiKey }),
    });
    const authData = await authRes.json().catch(() => ({}));
    if (!authRes.ok || typeof authData?.token !== 'string') {
      console.error('[Paymob] auth failed:', authRes.status);
      res.status(502).json({ error: 'paymob_auth_failed', message: 'تعذر الاتصال ببوابة الدفع Paymob. راجع صلاحية PAYMOB_API_KEY.' });
      return;
    }

    // 2) Paymob Order Registration
    const orderRes = await fetch(`${baseUrl}/api/ecommerce/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        auth_token: authData.token,
        delivery_needed: false,
        amount_cents: amountCents,
        currency: 'EGP',
        merchant_order_id: merchantOrderId,
        items: [
          {
            name: `Memo AI - ${plan.nameAr}`,
            amount_cents: amountCents,
            description: `اشتراك شهري في ${plan.nameAr} داخل MemoStore Affiliate`,
            quantity: 1,
          },
        ],
      }),
    });
    const orderData = await orderRes.json().catch(() => ({}));
    if (!orderRes.ok || typeof orderData?.id !== 'number') {
      console.error('[Paymob] order registration failed:', orderRes.status);
      res.status(502).json({ error: 'paymob_order_failed', message: 'تعذر إنشاء طلب الدفع لدى Paymob. حاول مرة أخرى.' });
      return;
    }

    // 3) Paymob Payment Key (no card data touches our server)
    const integrationId = Number(paymentMethod === 'card' ? cfg.cardIntegrationId : cfg.walletIntegrationId);
    const nameParts = caller.name.trim().split(/\s+/);
    const firstName = nameParts[0] || 'MemoStore';
    const lastName = nameParts.slice(1).join(' ') || 'Partner';

    const pkRes = await fetch(`${baseUrl}/api/acceptance/payment_keys`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        auth_token: authData.token,
        amount_cents: amountCents,
        expiration: 1800,
        order_id: orderData.id,
        currency: 'EGP',
        integration_id: integrationId,
        billing_data: {
          first_name: firstName,
          last_name: lastName,
          email: caller.email || 'partner@memostore.local',
          phone_number: walletPhone || 'NA',
          apartment: 'NA',
          floor: 'NA',
          street: 'NA',
          building: 'NA',
          shipping_method: 'NA',
          postal_code: 'NA',
          city: 'Cairo',
          country: 'EG',
          state: 'Cairo',
        },
      }),
    });
    const pkData = await pkRes.json().catch(() => ({}));
    if (!pkRes.ok || typeof pkData?.token !== 'string') {
      console.error('[Paymob] payment key failed:', pkRes.status);
      res.status(502).json({ error: 'paymob_payment_key_failed', message: 'تعذر تجهيز رابط الدفع لدى Paymob.' });
      return;
    }

    // Store pending order server-side for webhook verification
    pendingOrders.set(merchantOrderId, {
      merchantOrderId,
      paymobOrderId: orderData.id,
      userUid: caller.uid,
      userEmail: caller.email,
      userName: caller.name,
      planId,
      paymentMethod,
      expectedAmountCents: amountCents,
      createdAt: new Date().toISOString(),
    });

    if (paymentMethod === 'wallet') {
      const payRes = await fetch(`${baseUrl}/api/acceptance/payments/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: { identifier: walletPhone, subtype: 'WALLET' },
          payment_token: pkData.token,
        }),
      });
      const payData = await payRes.json().catch(() => ({}));
      if (!payRes.ok) {
        console.error('[Paymob] wallet pay failed:', payRes.status);
        res.status(502).json({ error: 'paymob_wallet_failed', message: 'تعذر إرسال طلب الدفع للمحفظة الإلكترونية. تأكد من الرقم وحاول مجدداً.' });
        return;
      }
      res.json({
        merchantOrderId,
        planId,
        amountEgp: plan.priceEgp,
        paymentMethod: 'wallet',
        redirectUrl: payData.redirect_url || payData.iframe_redirection_url || null,
        message: 'تم إرسال طلب الدفع للمحفظة الإلكترونية. أكّد العملية من هاتفك، وسيتم التحقق من الإشعار تلقائياً.',
      });
      return;
    }

    const checkoutUrl = `${baseUrl}/api/acceptance/iframes/${encodeURIComponent(cfg.iframeId)}?payment_token=${encodeURIComponent(pkData.token)}`;
    res.json({
      merchantOrderId,
      planId,
      amountEgp: plan.priceEgp,
      paymentMethod: 'card',
      checkoutUrl,
      message: 'تم تجهيز صفحة الدفع الآمنة عبر Paymob.',
    });
  } catch (err) {
    console.error('[Paymob] checkout error:', err);
    res.status(500).json({ error: 'payment_error', message: 'حدث خطأ أثناء تجهيز عملية الدفع.' });
  }
});

// POST /api/memo-ai/payments/webhook (Paymob Transaction Processed Callback)
paymobRouter.post('/webhook', (req: Request, res: Response) => {
  const cfg = getPaymobConfigStatus();
  if (!cfg.hmacSecret) {
    res.status(503).json({ error: 'hmac_not_configured', message: 'PAYMOB_HMAC_SECRET is not configured.' });
    return;
  }

  const receivedHmac = typeof req.query.hmac === 'string' ? req.query.hmac : '';
  const obj = req.body?.obj;
  if (!obj || typeof obj !== 'object') {
    res.status(400).json({ error: 'invalid_payload', message: 'Missing transaction payload.' });
    return;
  }

  if (!verifyPaymobHmac(obj, receivedHmac, cfg.hmacSecret)) {
    console.warn('[Paymob] Rejected webhook with invalid HMAC signature');
    res.status(401).json({ error: 'invalid_hmac', message: 'Invalid webhook signature.' });
    return;
  }

  const txId = String(obj.id || '');
  if (!txId) {
    res.status(400).json({ error: 'missing_tx_id', message: 'Missing transaction ID.' });
    return;
  }

  // Idempotency: ignore duplicate deliveries cleanly with 200
  if (processedTxIds.has(txId)) {
    res.status(200).json({ ok: true, duplicate: true });
    return;
  }

  const isPaid =
    obj.success === true &&
    obj.pending === false &&
    obj.error_occured === false &&
    String(obj.currency || '').toUpperCase() === 'EGP';

  if (!isPaid) {
    processedTxIds.add(txId);
    res.status(200).json({ ok: true, processed: false, reason: 'not_paid' });
    return;
  }

  const merchantOrderId = String(obj.order?.merchant_order_id || '');
  const pending = pendingOrders.get(merchantOrderId);
  if (!pending) {
    // Unknown order reference (never activate without verified server-side order mapping)
    processedTxIds.add(txId);
    console.warn('[Paymob] Verified HMAC for unknown merchantOrderId:', merchantOrderId);
    res.status(200).json({ ok: true, processed: false, reason: 'unknown_order' });
    return;
  }

  const paidAmountCents = Number(obj.amount_cents || 0);
  if (paidAmountCents !== pending.expectedAmountCents) {
    console.warn('[Paymob] Amount mismatch:', { paidAmountCents, expected: pending.expectedAmountCents });
    res.status(400).json({ error: 'amount_mismatch', message: 'Paid amount does not match expected plan amount.' });
    return;
  }

  // Mark processed (idempotent) and record strictly non-sensitive transaction metadata (NO card PAN!)
  processedTxIds.add(txId);
  pendingOrders.delete(merchantOrderId);
  verifiedPayments.unshift({
    txId,
    merchantOrderId,
    paymobOrderId: String(obj.order?.id || ''),
    userUid: pending.userUid,
    userEmail: pending.userEmail,
    userName: pending.userName,
    planId: pending.planId,
    amountEgp: Math.round(paidAmountCents) / 100,
    currency: 'EGP',
    paymentMethodType: String(obj.source_data?.type || pending.paymentMethod),
    status: 'verified_pending_sync',
    verifiedAt: new Date().toISOString(),
  });

  // Note: Direct Firestore write from unauthenticated webhook requires Firebase Admin SDK with IAM roles/datastore.user
  // on a user-owned project. Do NOT loosen firestore.rules to work around it.
  res.status(200).json({
    ok: true,
    verified: true,
    txId,
    merchantOrderId,
    planId: pending.planId,
    autoFirestoreActivated: false,
  });
});

// GET /api/memo-ai/payments/admin/transactions (Admin-only)
paymobRouter.get('/admin/transactions', async (req: Request, res: Response) => {
  const caller = await verifyCaller(req, res);
  if (!caller) return;
  if (caller.email.toLowerCase() !== ROOT_ADMIN_EMAIL.toLowerCase()) {
    res.status(403).json({ error: 'admin_only', message: 'هذا القسم مخصص لإدارة المنصة فقط.' });
    return;
  }
  const cfg = getPaymobConfigStatus();
  res.json({
    configured: cfg.configured,
    cardReady: cfg.cardReady,
    walletReady: cfg.walletReady,
    missingEnvVars: cfg.missingEnvVars,
    pendingOrdersCount: pendingOrders.size,
    verifiedPayments: verifiedPayments.slice(0, 50),
  });
});
