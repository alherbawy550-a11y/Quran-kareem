import { DailyVerseItem } from '../types/app';

function wrapArabicText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(' ');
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

export async function downloadVerseCardPng(verse: DailyVerseItem): Promise<void> {
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // proceed with fallback fonts
    }
  }

  const width = 1080;
  const height = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Deep forest emerald gradient backdrop
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, '#0F3629');
  grad.addColorStop(0.55, '#144535');
  grad.addColorStop(1, '#0B271E');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle gold double frame
  ctx.strokeStyle = 'rgba(201, 164, 92, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 48, width - 96, height - 96);
  ctx.strokeStyle = 'rgba(201, 164, 92, 0.18)';
  ctx.lineWidth = 1;
  ctx.strokeRect(64, 64, width - 128, height - 128);

  // Decorative top diamond mark
  ctx.fillStyle = '#C9A45C';
  ctx.beginPath();
  ctx.moveTo(width / 2, 132);
  ctx.lineTo(width / 2 + 10, 142);
  ctx.lineTo(width / 2, 152);
  ctx.lineTo(width / 2 - 10, 142);
  ctx.closePath();
  ctx.fill();

  // Ayah text
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#F7F4EC';
  ctx.font = '500 54px "Amiri Quran", "Amiri", serif';

  const ayahText = `﴿ ${verse.text} ﴾`;
  const lines = wrapArabicText(ctx, ayahText, width - 220);
  const lineHeight = 104;
  const blockStartY = height / 2 - ((lines.length - 1) * lineHeight) / 2 - 40;

  lines.forEach((line, idx) => {
    ctx.fillText(line, width / 2, blockStartY + idx * lineHeight);
  });

  // Surah reference
  const refY = Math.min(height - 250, blockStartY + lines.length * lineHeight + 36);
  ctx.fillStyle = '#C9A45C';
  ctx.font = '500 28px "IBM Plex Sans Arabic", Tahoma, sans-serif';
  ctx.fillText(`سورة ${verse.surahName} · الآية ${verse.ayahNumber}`, width / 2, refY);

  // Brief reflection line
  ctx.fillStyle = 'rgba(242, 239, 233, 0.78)';
  ctx.font = '400 24px "IBM Plex Sans Arabic", Tahoma, sans-serif';
  const refLines = wrapArabicText(ctx, verse.reflection, width - 260).slice(0, 2);
  refLines.forEach((rl, idx) => {
    ctx.fillText(rl, width / 2, refY + 56 + idx * 38);
  });

  // Quiet wordmark footer
  ctx.fillStyle = 'rgba(201, 164, 92, 0.75)';
  ctx.font = '700 26px "Amiri", serif';
  ctx.fillText('مشكاة', width / 2, height - 108);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `mishkat-${verse.surahNumber}-${verse.ayahNumber}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
