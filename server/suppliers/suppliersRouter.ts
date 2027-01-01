import { Router, type Request, type Response } from 'express';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FIREBASE_PROJECT_ID } from '../firebaseConfig.ts';
import { getSupplierAdapter, listAvailableAdapters } from './registry.ts';
import { isAllowedSupplierEnvName, sanitizeSupplierError } from './security.ts';
import type { SupplierAdapterConfig, SupplierAdapterKey, SupplierAuthType } from './types.ts';

const ROOT_ADMIN_EMAIL = 'ahmedahmedbn949@gmail.com';
const ALLOWED_ADAPTER_KEYS: SupplierAdapterKey[] = ['taager', 'generic_rest', 'manual'];
const ALLOWED_AUTH_TYPES: SupplierAuthType[] = ['none', 'api_key_header', 'bearer_token', 'api_key_and_secret'];

if (!getApps().length) {
  initializeApp({ projectId: FIREBASE_PROJECT_ID });
}

async function requireRootAdmin(req: Request, res: Response): Promise<{ uid: string; email: string } | null> {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'auth_required', message: 'يرجى تسجيل الدخول بحساب المدير أولاً.' });
    return null;
  }
  const idToken = header.slice('Bearer '.length).trim();
  if (!idToken) {
    res.status(401).json({ error: 'auth_required', message: 'رمز التحقق مفقود.' });
    return null;
  }
  try {
    const decoded = await getAuth().verifyIdToken(idToken);
    if (!decoded.email_verified) {
      res.status(403).json({ error: 'email_unverified', message: 'يرجى تأكيد البريد الإلكتروني أولاً.' });
      return null;
    }
    const email = (decoded.email || '').toLowerCase();
    if (email !== ROOT_ADMIN_EMAIL.toLowerCase()) {
      res.status(403).json({
        error: 'admin_only',
        message: 'إدارة الموردين متاحة لحساب مدير المنصة فقط.',
      });
      return null;
    }
    return { uid: decoded.uid, email: decoded.email || '' };
  } catch {
    res.status(401).json({ error: 'invalid_token', message: 'انتهت جلسة الدخول أو الرمز غير صالح.' });
    return null;
  }
}

function parseAdapterConfig(body: any): SupplierAdapterConfig {
  const rawKey = typeof body?.adapterKey === 'string' ? body.adapterKey.trim() : 'manual';
  const adapterKey: SupplierAdapterKey = ALLOWED_ADAPTER_KEYS.includes(rawKey as SupplierAdapterKey)
    ? (rawKey as SupplierAdapterKey)
    : 'manual';

  const rawAuth = typeof body?.authType === 'string' ? body.authType.trim() : 'none';
  const authType: SupplierAuthType = ALLOWED_AUTH_TYPES.includes(rawAuth as SupplierAuthType)
    ? (rawAuth as SupplierAuthType)
    : 'none';

  return {
    adapterKey,
    authType,
    apiBaseUrl: typeof body?.apiBaseUrl === 'string' ? body.apiBaseUrl.trim().slice(0, 400) : '',
    productsEndpoint: typeof body?.productsEndpoint === 'string' ? body.productsEndpoint.trim().slice(0, 200) : '',
    apiKeyHeaderName: typeof body?.apiKeyHeaderName === 'string' ? body.apiKeyHeaderName.trim().slice(0, 80) : '',
    apiSecretHeaderName: typeof body?.apiSecretHeaderName === 'string' ? body.apiSecretHeaderName.trim().slice(0, 80) : '',
    secretEnvKeyName: isAllowedSupplierEnvName(body?.secretEnvKeyName) ? body.secretEnvKeyName.trim() : '',
    secretEnvSecretName: isAllowedSupplierEnvName(body?.secretEnvSecretName) ? body.secretEnvSecretName.trim() : '',
  };
}

function parseTransientCredentials(body: any) {
  const apiKey = typeof body?.transientApiKey === 'string' && body.transientApiKey.trim()
    ? body.transientApiKey.trim().slice(0, 512)
    : undefined;
  const apiSecret = typeof body?.transientApiSecret === 'string' && body.transientApiSecret.trim()
    ? body.transientApiSecret.trim().slice(0, 512)
    : undefined;
  return { apiKey, apiSecret };
}

export const suppliersRouter = Router();

// GET /api/suppliers/adapters (Admin-only list of pluggable supplier adapters)
suppliersRouter.get('/adapters', async (req: Request, res: Response) => {
  const admin = await requireRootAdmin(req, res);
  if (!admin) return;
  res.json({
    ok: true,
    adapters: listAvailableAdapters(),
  });
});

// POST /api/suppliers/env-status (Admin-only boolean check for SUPPLIER_* env vars only; never returns values)
suppliersRouter.post('/env-status', async (req: Request, res: Response) => {
  const admin = await requireRootAdmin(req, res);
  if (!admin) return;
  const names = Array.isArray(req.body?.names) ? req.body.names.slice(0, 20) : [];
  const statuses: Record<string, { allowed: boolean; configured: boolean }> = {};
  for (const raw of names) {
    if (typeof raw !== 'string') continue;
    const clean = raw.trim();
    if (!clean) continue;
    const allowed = isAllowedSupplierEnvName(clean);
    statuses[clean] = {
      allowed,
      configured: allowed ? Boolean(process.env[clean] && process.env[clean]!.trim().length > 0) : false,
    };
  }
  res.json({ ok: true, statuses });
});

// POST /api/suppliers/test-connection (Admin-only real HTTPS connection test; zero fake success)
suppliersRouter.post('/test-connection', async (req: Request, res: Response) => {
  const admin = await requireRootAdmin(req, res);
  if (!admin) return;

  const config = parseAdapterConfig(req.body);
  const transient = parseTransientCredentials(req.body);
  const adapter = getSupplierAdapter(config.adapterKey);

  try {
    const result = await adapter.testConnection(config, transient);
    console.info('[Suppliers] connection test', {
      adapterKey: config.adapterKey,
      status: result.status,
      ok: result.ok,
      httpStatus: result.httpStatus ?? null,
      latencyMs: result.latencyMs ?? null,
    });
    res.status(result.ok ? 200 : result.status === 'not_configured' ? 503 : 502).json(result);
  } catch (err: any) {
    const safeMsg = sanitizeSupplierError(err?.message || 'حدث خطأ أثناء اختبار اتصال المورد.', [
      transient.apiKey,
      transient.apiSecret,
    ]);
    console.error('[Suppliers] test-connection exception:', { adapterKey: config.adapterKey, message: safeMsg });
    res.status(500).json({
      ok: false,
      status: 'failed',
      adapterKey: config.adapterKey,
      checkedAt: new Date().toISOString(),
      message: safeMsg,
    });
  }
});

// POST /api/suppliers/fetch-products (Admin-only real catalog fetch for import preview; zero fake products)
suppliersRouter.post('/fetch-products', async (req: Request, res: Response) => {
  const admin = await requireRootAdmin(req, res);
  if (!admin) return;

  const config = parseAdapterConfig(req.body);
  const transient = parseTransientCredentials(req.body);
  const adapter = getSupplierAdapter(config.adapterKey);

  try {
    const result = await adapter.fetchProducts(config, transient);
    console.info('[Suppliers] fetch-products', {
      adapterKey: config.adapterKey,
      ok: result.ok,
      count: result.products.length,
      httpStatus: result.httpStatus ?? null,
    });
    res.status(result.ok ? 200 : 502).json(result);
  } catch (err: any) {
    const safeMsg = sanitizeSupplierError(err?.message || 'تعذر جلب المنتجات من واجهة المورد.', [
      transient.apiKey,
      transient.apiSecret,
    ]);
    console.error('[Suppliers] fetch-products exception:', { adapterKey: config.adapterKey, message: safeMsg });
    res.status(500).json({
      ok: false,
      adapterKey: config.adapterKey,
      checkedAt: new Date().toISOString(),
      message: safeMsg,
      products: [],
    });
  }
});
