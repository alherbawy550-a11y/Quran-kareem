import { VideoLessonItem } from '../types/app';
import { safeJsonParse } from './security';

export const VIDEO_POS_STORAGE_KEY = 'mishkat_video_pos_v1';
export const VIDEO_DUR_STORAGE_KEY = 'mishkat_video_dur_v1';
export const VIDEO_FAVS_STORAGE_KEY = 'mishkat_video_favs_v1';
export const VIDEO_HISTORY_STORAGE_KEY = 'mishkat_video_history_v1';
export const VIDEO_META_EVENT = 'mishkat-video-meta-updated';

export function normalizeArabicSearch(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '') // strip tashkeel
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatVideoSeconds(sec: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(sec) ? sec : 0));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function emitMetaUpdate() {
  try {
    window.dispatchEvent(new Event(VIDEO_META_EVENT));
  } catch {
    // ignore
  }
}

export function readVideoPositions(): Record<string, number> {
  try {
    const parsed = safeJsonParse<unknown>(localStorage.getItem(VIDEO_POS_STORAGE_KEY), {});
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, number>;
    }
  } catch {
    // ignore
  }
  return {};
}

export function readVideoDurations(): Record<string, number> {
  try {
    const parsed = safeJsonParse<unknown>(localStorage.getItem(VIDEO_DUR_STORAGE_KEY), {});
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, number>;
    }
  } catch {
    // ignore
  }
  return {};
}

export function saveVideoPosition(videoId: string, timeSec: number, durationSec?: number): void {
  try {
    const map = readVideoPositions();
    if (timeSec < 5) {
      delete map[videoId];
    } else {
      map[videoId] = Math.floor(timeSec);
    }
    localStorage.setItem(VIDEO_POS_STORAGE_KEY, JSON.stringify(map));

    if (typeof durationSec === 'number' && durationSec > 10) {
      const dMap = readVideoDurations();
      dMap[videoId] = Math.floor(durationSec);
      localStorage.setItem(VIDEO_DUR_STORAGE_KEY, JSON.stringify(dMap));
    }
    emitMetaUpdate();
  } catch {
    // ignore
  }
}

export function readFavoriteVideoIds(): string[] {
  try {
    const parsed = safeJsonParse<unknown>(localStorage.getItem(VIDEO_FAVS_STORAGE_KEY), []);
    if (Array.isArray(parsed)) {
      return parsed.filter((x): x is string => typeof x === 'string' && x.length > 0);
    }
  } catch {
    // ignore
  }
  return [];
}

export function toggleFavoriteVideo(videoId: string): string[] {
  const current = readFavoriteVideoIds();
  const next = current.includes(videoId)
    ? current.filter((id) => id !== videoId)
    : [videoId, ...current].slice(0, 80);
  try {
    localStorage.setItem(VIDEO_FAVS_STORAGE_KEY, JSON.stringify(next));
    emitMetaUpdate();
  } catch {
    // ignore
  }
  return next;
}

export function readVideoHistory(): { id: string; watchedAt: number }[] {
  try {
    const parsed = safeJsonParse<unknown>(localStorage.getItem(VIDEO_HISTORY_STORAGE_KEY), []);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (x): x is { id: string; watchedAt: number } =>
          Boolean(x) &&
          typeof x === 'object' &&
          typeof (x as { id?: unknown }).id === 'string' &&
          typeof (x as { watchedAt?: unknown }).watchedAt === 'number'
      );
    }
  } catch {
    // ignore
  }
  return [];
}

export function recordVideoHistory(videoId: string): void {
  try {
    const current = readVideoHistory().filter((entry) => entry.id !== videoId);
    const next = [{ id: videoId, watchedAt: Date.now() }, ...current].slice(0, 30);
    localStorage.setItem(VIDEO_HISTORY_STORAGE_KEY, JSON.stringify(next));
    emitMetaUpdate();
  } catch {
    // ignore
  }
}

export interface VideoCollection {
  id: string;
  title: string;
  subtitle: string;
  match: (v: VideoLessonItem) => boolean;
}

export const VIDEO_COLLECTIONS: VideoCollection[] = [
  {
    id: 'sleep-serenity',
    title: 'سكينة قبل النوم',
    subtitle: 'سورة الملك وآية الكرسي وأذكار النوم الهادئة',
    match: (v) => v.category === 'sleep',
  },
  {
    id: 'egypt-masters',
    title: 'عمالقة التلاوة المصرية',
    subtitle: 'المنشاوي والحصري وعبد الباسط ورفعت ومصطفى إسماعيل',
    match: (v) =>
      v.category === 'egypt_recitations' &&
      /(المنشاوي|الحصري|عبد الباسط|رفعت|مصطفي اسماعيل|مصطفى إسماعيل|البنا|الطبلاوي|الصياد|نعينع)/.test(
        normalizeArabicSearch(v.instructor)
      ),
  },
  {
    id: 'essential-surahs',
    title: 'السور المنجية والكبرى',
    subtitle: 'البقرة والكهف والملك ويس والرحمن ومريم ويوسف',
    match: (v) =>
      /(البقره|الكهف|الملك|يس|الرحمن|مريم|يوسف)/.test(normalizeArabicSearch(v.title)) &&
      (v.category === 'egypt_recitations' || v.category === 'sleep'),
  },
  {
    id: 'sharawi-journey',
    title: 'خواطر الإمام الشعراوي',
    subtitle: 'تأملات وتفسير ميسّر لآيات الكتاب الكريم',
    match: (v) => normalizeArabicSearch(v.instructor).includes('الشعراوي'),
  },
  {
    id: 'tajweed-path',
    title: 'إتقان التجويد من الصفر',
    subtitle: 'المخارج والصفات وأحكام النون والميم والمدود',
    match: (v) => v.category === 'tajweed',
  },
  {
    id: 'prophets-seerah',
    title: 'السيرة وقصص الأنبياء',
    subtitle: 'دروس الثبات والعبر من قصص القرآن والسيرة',
    match: (v) => v.category === 'seerah' || v.category === 'stories',
  },
];
