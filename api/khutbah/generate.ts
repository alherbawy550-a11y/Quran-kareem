import { checkRateLimitByKey, generateKhutbahCore } from '../_lib/khutbahCore.ts';

interface VercelReq {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (payload: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

function getClientKey(req: VercelReq): string {
  const fwd = req.headers?.['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) return fwd.split(',')[0].trim();
  if (Array.isArray(fwd) && fwd[0]) return fwd[0].split(',')[0].trim();
  return req.socket?.remoteAddress || 'vercel';
}

export default async function handler(req: VercelReq, res: VercelRes) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'طريقة الطلب غير مدعومة.' });
    return;
  }
  if (!checkRateLimitByKey(`gen:${getClientKey(req)}`, 18)) {
    res.status(429).json({
      error: 'وصلت للحد المسموح من الطلبات في الدقيقة. يرجى الانتظار قليلاً ثم إعادة المحاولة.',
    });
    return;
  }

  let body: Record<string, unknown> = {};
  if (req.body && typeof req.body === 'object') {
    body = req.body as Record<string, unknown>;
  } else if (typeof req.body === 'string') {
    try {
      body = JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      res.status(400).json({ error: 'تنسيق الطلب غير صالح.' });
      return;
    }
  }

  const result = await generateKhutbahCore(body);
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.status(200).json(result.data);
}
