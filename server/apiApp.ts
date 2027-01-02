import express from 'express';
import { getApps } from 'firebase-admin/app';
import { FIREBASE_PROJECT_ID } from './firebaseConfig.ts';
import { getGeminiApiKey, memoAiRouter } from './memoAiRouter.ts';
import { paymobRouter } from './paymobRouter.ts';
import { suppliersRouter } from './suppliers/suppliersRouter.ts';

export function createApiApp() {
  const app = express();
  app.set('trust proxy', 1);

  // Allow larger JSON payloads strictly on chat route for optional compressed image attachments
  app.use('/api/memo-ai', express.json({ limit: '4mb' }));
  app.use(express.json({ limit: '1mb' }));

  // Basic security headers & safe CORS preflight handling for API responses
  const envAllowedOrigins = new Set(
    (process.env.ALLOWED_ORIGINS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  );
  const defaultAllowedOrigins = new Set([
    'https://ais-dev-7euxuhtl3j3hfbbvflwmtk-7044732673.europe-west2.run.app',
    'https://ais-pre-7euxuhtl3j3hfbbvflwmtk-7044732673.europe-west2.run.app',
    'https://www.memostore26.com',
    'https://memostore26.com',
  ]);

  const isAllowedOrigin = (origin: string, hostHeader?: string): boolean => {
    try {
      const parsed = new URL(origin);
      if (hostHeader && parsed.host === hostHeader) return true;
      if (defaultAllowedOrigins.has(parsed.origin)) return true;
      if (envAllowedOrigins.has(parsed.origin)) return true;
      if (
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') &&
        (parsed.protocol === 'http:' || parsed.protocol === 'https:')
      ) {
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  app.use('/api', (req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');

    const origin = req.headers.origin;
    if (typeof origin === 'string' && isAllowedOrigin(origin, req.headers.host)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, Accept');
      res.setHeader('Access-Control-Max-Age', '86400');
    }

    if (req.method === 'OPTIONS') {
      res.setHeader('Allow', 'GET, POST, OPTIONS');
      res.status(204).end();
      return;
    }

    next();
  });

  // Always return clean JSON (never HTML stack traces) on malformed JSON request bodies
  app.use('/api', (err: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err && (err.type === 'entity.parse.failed' || (err instanceof SyntaxError && 'body' in err))) {
      res.status(400).json({
        error: 'invalid_json',
        message: 'بيانات الطلب المرسلة غير صالحة (تنسيق JSON غير صحيح).',
      });
      return;
    }
    next(err);
  });

  app.get('/api/health', (_req, res) => {
    const firebaseAdminInitialized = getApps().length > 0;
    res.status(firebaseAdminInitialized ? 200 : 500).json({
      ok: firebaseAdminInitialized,
      runtime: process.version,
      firebaseAdminInitialized,
      firebaseProjectId: FIREBASE_PROJECT_ID,
      geminiConfigured: Boolean(getGeminiApiKey()),
    });
  });

  app.use('/api/memo-ai/payments', paymobRouter);
  app.use('/api/memo-ai', memoAiRouter);
  app.use('/api/suppliers', suppliersRouter);

  // Prevent unknown /api/* requests from falling through to SPA index.html (200 text/html)
  app.use('/api', (req, res) => {
    res.status(404).json({
      error: 'api_not_found',
      message: `المسار ${req.path} غير موجود على الخادم.`,
    });
  });

  // Ensure any unexpected runtime error under /api returns structured JSON (never HTML)
  app.use('/api', (err: any, req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const rawMsg = String(err?.message || err);
    const activeGeminiKey = getGeminiApiKey();
    const safeMsg = (activeGeminiKey ? rawMsg.replaceAll(activeGeminiKey, '[REDACTED]') : rawMsg)
      .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED]')
      .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
      .replace(/([?&](?:key|api_key|apiKey)=)[^&\s"']+/gi, '$1[REDACTED]')
      .slice(0, 200);
    console.error('[API] unhandled error:', {
      method: req.method,
      path: req.path,
      name: err?.name || 'Error',
      message: safeMsg,
    });
    if (res.headersSent) return;
    res.status(500).json({
      error: 'internal_server_error',
      message: 'حدث خطأ داخلي في خادم Memo AI (HTTP 500). يرجى المحاولة مرة أخرى.',
    });
  });

  return app;
}

export const apiApp = createApiApp();
export default apiApp;
