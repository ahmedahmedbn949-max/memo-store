import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { memoAiRouter } from './server/memoAiRouter.ts';
import { paymobRouter } from './server/paymobRouter.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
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
    res.json({ ok: true });
  });

  app.use('/api/memo-ai/payments', paymobRouter);
  app.use('/api/memo-ai', memoAiRouter);

  // Prevent unknown /api/* requests from falling through to SPA index.html (200 text/html)
  app.use('/api', (req, res) => {
    res.status(404).json({
      error: 'api_not_found',
      message: `المسار ${req.path} غير موجود على الخادم.`,
    });
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        host: '0.0.0.0',
        port: 3000,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`MemoStore Affiliate server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
