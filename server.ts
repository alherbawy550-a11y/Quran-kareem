import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  assistAiCore,
  chatKhutbahCore,
  checkRateLimitByKey,
  generateKhutbahCore,
  isGeminiConfigured,
  refineKhutbahCore,
  smartAssistantCore,
  speakTextCore,
  transcribeAudioCore,
  verifyHadithCore,
} from './api/_lib/khutbahCore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function getClientIp(req: Request): string {
  const raw =
    (typeof req.headers['x-forwarded-for'] === 'string'
      ? req.headers['x-forwarded-for'].split(',')[0].trim()
      : '') ||
    req.socket.remoteAddress ||
    'unknown';
  return raw.replace(/[^a-zA-Z0-9.:_-]/g, '').slice(0, 64) || 'unknown';
}

function isAllowedApiOrigin(req: Request): boolean {
  const origin = req.headers.origin;
  if (!origin || typeof origin !== 'string') return true;
  let originHost = '';
  try {
    originHost = new URL(origin).host.toLowerCase();
  } catch {
    return false;
  }
  const forwardedHost =
    typeof req.headers['x-forwarded-host'] === 'string'
      ? req.headers['x-forwarded-host'].split(',')[0].trim().toLowerCase()
      : '';
  const host = typeof req.headers.host === 'string' ? req.headers.host.trim().toLowerCase() : '';
  if (originHost === host || (forwardedHost && originHost === forwardedHost)) return true;
  if (originHost.startsWith('localhost:') || originHost.startsWith('127.0.0.1:')) return true;
  if (originHost.endsWith('.vercel.app') || originHost.endsWith('.run.app')) return true;
  return false;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(self), camera=(), microphone=(self)');
    res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
    if (isProduction) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  app.use('/api', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'POST' && !isAllowedApiOrigin(req)) {
      res.status(403).json({ error: 'مصدر الطلب غير مصرح به.' });
      return;
    }
    next();
  });

  app.use(express.json({ limit: '6mb' }));

  app.get('/api/khutbah/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      configured: isGeminiConfigured(),
      runtime: 'express',
    });
  });

  app.post('/api/khutbah/generate', async (req: Request, res: Response) => {
    if (!checkRateLimitByKey(`gen:${getClientIp(req)}`, 18)) {
      res.status(429).json({
        error: 'وصلت للحد المسموح من الطلبات في الدقيقة. يرجى الانتظار قليلاً ثم إعادة المحاولة.',
      });
      return;
    }
    const result = await generateKhutbahCore((req.body || {}) as Record<string, unknown>);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result.data);
  });

  app.post('/api/khutbah/refine', async (req: Request, res: Response) => {
    if (!checkRateLimitByKey(`ref:${getClientIp(req)}`, 18)) {
      res.status(429).json({
        error: 'وصلت للحد المسموح من الطلبات في الدقيقة. يرجى الانتظار قليلاً ثم إعادة المحاولة.',
      });
      return;
    }
    const result = await refineKhutbahCore((req.body || {}) as Record<string, unknown>);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result.data);
  });

  app.post('/api/khutbah/verify', async (req: Request, res: Response) => {
    if (!checkRateLimitByKey(`ver:${getClientIp(req)}`, 24)) {
      res.status(429).json({
        error: 'وصلت للحد المسموح من الطلبات في الدقيقة. يرجى الانتظار قليلاً ثم إعادة المحاولة.',
      });
      return;
    }
    const result = await verifyHadithCore((req.body || {}) as Record<string, unknown>);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result.data);
  });

  app.post('/api/khutbah/chat', async (req: Request, res: Response) => {
    if (!checkRateLimitByKey(`chat:${getClientIp(req)}`, 24)) {
      res.status(429).json({
        error: 'وصلت للحد المسموح من الرسائل في الدقيقة. يرجى الانتظار قليلاً ثم إعادة المحاولة.',
      });
      return;
    }
    const result = await chatKhutbahCore((req.body || {}) as Record<string, unknown>);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result.data);
  });

  app.post('/api/khutbah/transcribe', async (req: Request, res: Response) => {
    if (!checkRateLimitByKey(`tr:${getClientIp(req)}`, 20)) {
      res.status(429).json({
        error: 'وصلت للحد المسموح من التسجيلات الصوتية في الدقيقة. يرجى الانتظار قليلاً.',
      });
      return;
    }
    const result = await transcribeAudioCore((req.body || {}) as Record<string, unknown>);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result.data);
  });

  app.post('/api/khutbah/speak', async (req: Request, res: Response) => {
    if (!checkRateLimitByKey(`tts:${getClientIp(req)}`, 36)) {
      res.status(429).json({
        error: 'وصلت للحد المسموح من طلبات القراءة الصوتية في الدقيقة. يرجى الانتظار قليلاً.',
      });
      return;
    }
    const result = await speakTextCore((req.body || {}) as Record<string, unknown>);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result.data);
  });

  app.post('/api/khutbah/assist', async (req: Request, res: Response) => {
    if (!checkRateLimitByKey(`ast:${getClientIp(req)}`, 24)) {
      res.status(429).json({
        error: 'وصلت للحد المسموح من طلبات المساعد الذكي في الدقيقة. يرجى الانتظار قليلاً.',
      });
      return;
    }
    const result = await assistAiCore((req.body || {}) as Record<string, unknown>);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result.data);
  });

  app.post('/api/khutbah/assistant', async (req: Request, res: Response) => {
    if (!checkRateLimitByKey(`smart:${getClientIp(req)}`, 24)) {
      res.status(429).json({
        error: 'وصلت للحد المسموح من طلبات المساعد الذكي في الدقيقة. يرجى الانتظار قليلاً.',
      });
      return;
    }
    const result = await smartAssistantCore((req.body || {}) as Record<string, unknown>);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result.data);
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.use((_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Mishkat server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
