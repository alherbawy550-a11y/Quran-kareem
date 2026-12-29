import { ActiveTab } from '../types/app';

export interface MishkatShareTarget {
  kind: 'video' | 'book' | 'file' | 'verse' | 'surah' | 'site';
  tab: ActiveTab;
  title: string;
  subtitle?: string;
  description?: string;
  badge?: string;
  params?: Record<string, string | number | undefined>;
}

const VALID_TABS: Set<ActiveTab> = new Set([
  'home',
  'mushaf',
  'recitations',
  'seerah',
  'seasons',
  'khutbah',
  'lessons',
  'videos',
  'library',
  'wellness',
  'tasbeeh',
  'prayers',
  'community',
  'account',
  'admin',
]);

export function buildMishkatShareUrl(
  tab: ActiveTab,
  params?: Record<string, string | number | undefined>
): string {
  if (typeof window === 'undefined') return 'https://quran-kareem-sigma.vercel.app/';
  const base = `${window.location.origin}${window.location.pathname}`;
  const sp = new URLSearchParams();
  if (tab && tab !== 'home') {
    sp.set('tab', tab);
  }
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        sp.set(k, String(v));
      }
    });
  }
  const qs = sp.toString();
  return qs ? `${base}?${qs}` : base;
}

export interface ParsedDeepLink {
  tab?: ActiveTab;
  videoId?: string;
  bookId?: string;
  fileId?: string;
  surahNumber?: number;
  ayahNumber?: number;
}

export function parseInitialDeepLink(): ParsedDeepLink {
  if (typeof window === 'undefined') return {};
  try {
    const sp = new URLSearchParams(window.location.search);
    const rawTab = sp.get('tab') as ActiveTab | null;
    const tab = rawTab && VALID_TABS.has(rawTab) ? rawTab : undefined;
    const videoId = sp.get('video')?.trim().slice(0, 120) || undefined;
    const bookId = sp.get('book')?.trim().slice(0, 120) || undefined;
    const fileId = sp.get('file')?.trim().slice(0, 120) || undefined;
    const surahRaw = Number(sp.get('surah'));
    const surahNumber =
      Number.isFinite(surahRaw) && surahRaw >= 1 && surahRaw <= 114
        ? Math.floor(surahRaw)
        : undefined;
    const ayahRaw = Number(sp.get('ayah'));
    const ayahNumber =
      Number.isFinite(ayahRaw) && ayahRaw >= 1 && ayahRaw <= 286
        ? Math.floor(ayahRaw)
        : undefined;

    if (videoId && !tab) return { tab: 'videos', videoId };
    if ((bookId || fileId) && !tab) return { tab: 'library', bookId, fileId };
    if (surahNumber && !tab) return { tab: 'mushaf', surahNumber, ayahNumber };

    return { tab, videoId, bookId, fileId, surahNumber, ayahNumber };
  } catch {
    return {};
  }
}

export function updateBrowserDeepLink(
  tab: ActiveTab,
  params?: Record<string, string | number | undefined>
) {
  if (typeof window === 'undefined') return;
  try {
    const nextUrl = buildMishkatShareUrl(tab, params);
    window.history.replaceState(null, '', nextUrl);
  } catch {
    // ignore restricted history environments
  }
}

export function buildShareMessage(target: MishkatShareTarget): { url: string; caption: string } {
  const url = buildMishkatShareUrl(target.tab, target.params);
  const lines: string[] = [];

  if (target.kind === 'video') {
    lines.push(`🎬 شاهد داخل منصة مشكاة: ${target.title}`);
    if (target.subtitle) lines.push(`🎙️ ${target.subtitle}`);
    lines.push('مشاهدة هادئة وآمنة مباشرة من موقع مشكاة:');
  } else if (target.kind === 'book') {
    lines.push(`📚 كتاب من مكتبة مشكاة: ${target.title}`);
    if (target.subtitle) lines.push(`✍️ ${target.subtitle}`);
    lines.push('تصفّح وحمّل الكتاب مباشرة من منصة مشكاة:');
  } else if (target.kind === 'file') {
    lines.push(`📄 كُتيّب جاهز للتحميل المباشر من مشكاة: ${target.title}`);
    if (target.subtitle) lines.push(target.subtitle);
  } else if (target.kind === 'verse') {
    lines.push(`﴿ ${target.title} ﴾`);
    if (target.subtitle) lines.push(`— ${target.subtitle}`);
    if (target.description) lines.push(target.description);
  } else if (target.kind === 'surah') {
    lines.push(`📖 اقرأ وتدبّر ${target.title} عبر منصة مشكاة`);
  } else {
    lines.push(`✨ منصة مشكاة للقرآن الكريم`);
    if (target.description) lines.push(target.description);
  }

  return { url, caption: lines.join('\n') };
}

function wrapCanvasText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export async function downloadShareCardPng(target: MishkatShareTarget): Promise<void> {
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // ignore font wait issues
    }
  }

  const width = 1080;
  const height = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, '#0D2F23');
  grad.addColorStop(0.55, '#144535');
  grad.addColorStop(1, '#091F18');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle geometric double gold border
  ctx.strokeStyle = 'rgba(201, 164, 92, 0.5)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(46, 46, width - 92, height - 92);
  ctx.strokeStyle = 'rgba(201, 164, 92, 0.2)';
  ctx.lineWidth = 1;
  ctx.strokeRect(64, 64, width - 128, height - 128);

  // Badge label
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const badgeText =
    target.badge ||
    (target.kind === 'video'
      ? 'درس مرئي داخل منصة مشكاة'
      : target.kind === 'book'
      ? 'مكتبة مشكاة المعتمدة'
      : target.kind === 'file'
      ? 'كُتيّب جاهز للتحميل المباشر'
      : 'منصة مشكاة للقرآن الكريم');

  ctx.fillStyle = '#E4C98B';
  ctx.font = '600 26px "IBM Plex Sans Arabic", Tahoma, sans-serif';
  ctx.fillText(badgeText, width / 2, 175);

  // Decorative divider
  ctx.fillStyle = '#C9A45C';
  ctx.fillRect(width / 2 - 70, 215, 140, 2);

  // Title
  ctx.fillStyle = '#FBF9F4';
  ctx.font =
    target.kind === 'verse'
      ? '500 54px "Amiri Quran", "Amiri", serif'
      : '700 52px "Amiri", "IBM Plex Sans Arabic", serif';
  const mainTitle = target.kind === 'verse' ? `﴿ ${target.title} ﴾` : target.title;
  const titleLines = wrapCanvasText(ctx, mainTitle, width - 200).slice(0, 4);
  const titleLineHeight = 86;
  const titleStartY = 470 - ((titleLines.length - 1) * titleLineHeight) / 2;
  titleLines.forEach((line, i) => {
    ctx.fillText(line, width / 2, titleStartY + i * titleLineHeight);
  });

  // Subtitle
  let nextY = titleStartY + titleLines.length * titleLineHeight + 28;
  if (target.subtitle) {
    ctx.fillStyle = '#C9A45C';
    ctx.font = '600 30px "IBM Plex Sans Arabic", Tahoma, sans-serif';
    const subLines = wrapCanvasText(ctx, target.subtitle, width - 220).slice(0, 2);
    subLines.forEach((line, i) => {
      ctx.fillText(line, width / 2, nextY + i * 44);
    });
    nextY += subLines.length * 44 + 26;
  }

  // Description
  if (target.description) {
    ctx.fillStyle = 'rgba(242, 239, 233, 0.82)';
    ctx.font = '400 24px "IBM Plex Sans Arabic", Tahoma, sans-serif';
    const descLines = wrapCanvasText(ctx, target.description, width - 240).slice(0, 3);
    descLines.forEach((line, i) => {
      ctx.fillText(line, width / 2, Math.min(height - 230, nextY + i * 38));
    });
  }

  // Wordmark + site domain
  ctx.fillStyle = '#E4C98B';
  ctx.font = '700 34px "Amiri", serif';
  ctx.fillText('مشكاة', width / 2, height - 135);

  const hostLabel =
    typeof window !== 'undefined' ? window.location.host : 'quran-kareem-sigma.vercel.app';
  ctx.fillStyle = 'rgba(242, 239, 233, 0.6)';
  ctx.font = '400 20px Tahoma, sans-serif';
  ctx.fillText(hostLabel, width / 2, height - 92);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return;
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = `mishkat-${target.kind}-${Date.now()}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
}
