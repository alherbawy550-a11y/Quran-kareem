import { KhutbahAttachment } from '../types/app';

export async function postKhutbahApi<T>(
  url: string,
  body: unknown,
  options?: { signal?: AbortSignal; timeoutMs?: number }
): Promise<{ ok: boolean; data?: T; error?: string; aborted?: boolean }> {
  const controller = new AbortController();
  const timeoutMs = options?.timeoutMs ?? 45_000;
  let timedOut = false;

  const onExternalAbort = () => controller.abort();
  if (options?.signal) {
    if (options.signal.aborted) {
      return { ok: false, aborted: true, error: 'تم إلغاء الطلب.' };
    }
    options.signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        ok: false,
        error:
          'أدوات الذكاء الاصطناعي تحتاج خادماً خلفياً (مثل النسخة الرئيسية على Vercel). جميع أقسام المصحف والتلاوات والسيرة والقصص تعمل هنا بشكل كامل، وللخطب والمساعد الذكي افتح: quran-kareem-sigma.vercel.app',
      };
    }

    const parsed = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (!res.ok) {
      return {
        ok: false,
        error: parsed?.error || 'تعذّر إتمام الطلب حالياً. يرجى المحاولة مرة أخرى.',
      };
    }
    return { ok: true, data: parsed };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      if (timedOut) {
        return {
          ok: false,
          error: 'استغرق الرد وقتاً أطول من المعتاد. اضغط «إعادة المحاولة» أو أوقف البحث الحي للحصول على رد فوري.',
        };
      }
      return { ok: false, aborted: true, error: 'تم إلغاء الطلب.' };
    }
    return {
      ok: false,
      error: 'تعذّر الاتصال بالخادم حالياً. تحقق من الإنترنت ثم أعد المحاولة.',
    };
  } finally {
    window.clearTimeout(timer);
    if (options?.signal) {
      options.signal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export async function blobToBase64(blob: Blob): Promise<string> {
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error('تعذّر قراءة الملف.'));
    reader.readAsDataURL(blob);
  });
}

async function compressImageToJpegBase64(file: File): Promise<{ base64: string; previewUrl: string }> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('تعذّر قراءة الصورة.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('تعذّر تحميل الصورة للمعالجة.'));
    el.src = dataUrl;
  });

  const maxSide = 1400;
  let { width, height } = img;
  if (width > maxSide || height > maxSide) {
    const scale = Math.min(maxSide / width, maxSide / height);
    width = Math.max(1, Math.round(width * scale));
    height = Math.max(1, Math.round(height * scale));
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const idx = dataUrl.indexOf(',');
    return { base64: idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl, previewUrl: dataUrl };
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  const compressed = canvas.toDataURL('image/jpeg', 0.78);
  const idx = compressed.indexOf(',');
  return {
    base64: idx >= 0 ? compressed.slice(idx + 1) : compressed,
    previewUrl: compressed,
  };
}

export async function prepareAttachmentFiles(
  fileList: FileList | null,
  existingCount: number
): Promise<{ items: KhutbahAttachment[]; error?: string }> {
  if (!fileList || fileList.length === 0) return { items: [] };

  const remaining = Math.max(0, 3 - existingCount);
  if (remaining === 0) {
    return { items: [], error: 'يمكن إرفاق 3 ملفات أو صور كحد أقصى في المرة الواحدة.' };
  }

  const selected = Array.from(fileList).slice(0, remaining);
  const items: KhutbahAttachment[] = [];

  for (const file of selected) {
    const lowerName = file.name.toLowerCase();
    const mime = (file.type || '').toLowerCase();

    if (mime.startsWith('image/')) {
      try {
        const { base64, previewUrl } = await compressImageToJpegBase64(file);
        if (base64.length > 2_800_000) {
          return { items, error: `الصورة «${file.name}» كبيرة جداً حتى بعد الضغط.` };
        }
        items.push({
          id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          name: file.name,
          kind: 'image',
          mimeType: 'image/jpeg',
          dataBase64: base64,
          previewUrl,
        });
      } catch {
        return { items, error: `تعذّر تجهيز الصورة «${file.name}».` };
      }
    } else if (mime === 'application/pdf' || lowerName.endsWith('.pdf')) {
      if (file.size > 2_600_000) {
        return { items, error: `ملف PDF «${file.name}» يتجاوز الحجم المسموح (2.5 ميجابايت).` };
      }
      const base64 = await blobToBase64(file);
      items.push({
        id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name: file.name,
        kind: 'pdf',
        mimeType: 'application/pdf',
        dataBase64: base64,
      });
    } else if (
      mime.startsWith('text/') ||
      lowerName.endsWith('.txt') ||
      lowerName.endsWith('.md')
    ) {
      const textContent = (await file.text()).slice(0, 12000);
      if (!textContent.trim()) {
        return { items, error: `الملف «${file.name}» فارغ.` };
      }
      items.push({
        id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name: file.name,
        kind: 'text',
        mimeType: 'text/plain',
        textContent,
      });
    } else {
      return {
        items,
        error: `نوع الملف «${file.name}» غير مدعوم. يمكنك رفع صور (JPG/PNG/WebP) أو ملفات PDF أو TXT.`,
      };
    }
  }

  return { items };
}

export function getBestAudioMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return 'audio/webm';
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return '';
}

export function getMicErrorMessage(err: unknown): string {
  if (!err || typeof err !== 'object') {
    return 'تعذّر الوصول للميكروفون. يمكنك رفع ملف صوتي أو الكتابة مباشرة.';
  }
  const name = 'name' in err ? String((err as { name?: unknown }).name || '') : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'تم حظر الميكروفون من المتصفح أو إعدادات الجهاز. اضغط على أيقونة القفل/الإعدادات بجانب رابط الموقع واسمح بالميكروفون ثم أعد المحاولة (أو ارفع ملفاً صوتياً جاهزاً).';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'لم يتم العثور على ميكروفون متصل بهذا الجهاز. يمكنك رفع تسجيل صوتي من جهازك أو الكتابة مباشرة.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'الميكروفون مستخدم حالياً في تطبيق آخر. أغلقه ثم حاول مرة أخرى، أو ارفع تسجيلاً صوتياً.';
  }
  if (name === 'SecurityError') {
    return 'المتصفح يمنع الميكروفون في هذا الوضع. تأكد من فتح الموقع عبر رابط HTTPS آمن.';
  }
  return 'تعذّر تشغيل الميكروفون حالياً. يمكنك رفع ملف صوتي (MP3 / M4A / WAV) أو الكتابة مباشرة.';
}

const AUDIO_EXT_TO_MIME: Record<string, string> = {
  mp3: 'audio/mp3',
  m4a: 'audio/mp4',
  mp4: 'audio/mp4',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  opus: 'audio/ogg',
  webm: 'audio/webm',
  aac: 'audio/aac',
  flac: 'audio/flac',
};

const AUDIO_MIME_NORMALIZE: Record<string, string> = {
  'audio/x-m4a': 'audio/mp4',
  'audio/m4a': 'audio/mp4',
  'audio/x-wav': 'audio/wav',
  'audio/wave': 'audio/wav',
  'audio/mpeg': 'audio/mp3',
  'audio/opus': 'audio/ogg',
};

export async function prepareAudioUpload(
  file: File
): Promise<{ ok: true; dataBase64: string; mimeType: string; name: string } | { ok: false; error: string }> {
  const lower = file.name.toLowerCase();
  const ext = lower.includes('.') ? lower.split('.').pop() || '' : '';
  const detectedMime = (file.type || '').toLowerCase().split(';')[0];
  const normalizedDetected = AUDIO_MIME_NORMALIZE[detectedMime] || detectedMime;
  const mimeType = normalizedDetected.startsWith('audio/')
    ? normalizedDetected
    : AUDIO_EXT_TO_MIME[ext] || '';

  if (!mimeType) {
    return {
      ok: false,
      error: `صيغة الملف «${file.name}» غير مدعومة كصوت. استخدم MP3 أو M4A أو WAV أو OGG أو WebM.`,
    };
  }
  if (file.size > 2_800_000) {
    return {
      ok: false,
      error: `حجم الملف الصوتي «${file.name}» كبير جداً (الحد الأقصى 2.8 ميجابايت، نحو دقيقة ونصف).`,
    };
  }
  if (file.size < 400) {
    return { ok: false, error: 'الملف الصوتي فارغ أو قصير جداً.' };
  }

  try {
    const dataBase64 = await blobToBase64(file);
    return { ok: true, dataBase64, mimeType, name: file.name };
  } catch {
    return { ok: false, error: 'تعذّر قراءة الملف الصوتي.' };
  }
}

export function base64AudioToBlobUrl(base64: string, mimeType = 'audio/wav'): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType });
  return URL.createObjectURL(blob);
}

