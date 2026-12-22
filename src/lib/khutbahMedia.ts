import { KhutbahAttachment } from '../types/app';

export async function postKhutbahApi<T>(
  url: string,
  body: unknown
): Promise<{ ok: boolean; data?: T; error?: string }> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return {
      ok: false,
      error:
        'مسار الذكاء الاصطناعي غير مفعّل بعد على هذا النطاق. تأكد من رفع آخر نسخة إلى Vercel وإضافة المتغير GEMINI_API_KEY في إعدادات المشروع ثم إعادة النشر.',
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
