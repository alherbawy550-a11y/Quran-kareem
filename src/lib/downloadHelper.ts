import { LibraryFileItem, StudyNoteRecord } from '../types/app';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadLibraryFile(item: LibraryFileItem) {
  if (item.format === 'ملف نصي') {
    const lines = [
      item.title,
      `التصنيف: ${item.category}`,
      '='.repeat(40),
      '',
      item.summary,
      '',
      ...item.sections.flatMap((s) => [`• ${s.heading}`, s.body, '']),
      '— منصة مشكاة للقرآن الكريم',
    ];
    triggerDownload(`${item.id}.txt`, lines.join('\n'), 'text/plain;charset=utf-8');
    return;
  }

  const sectionsHtml = item.sections
    .map(
      (s) => `
      <section style="margin-bottom:24px;padding-bottom:18px;border-bottom:1px solid #e5dfd3;">
        <h2 style="font-size:19px;color:#144535;margin:0 0 8px 0;">${escapeHtml(s.heading)}</h2>
        <p style="font-size:15px;line-height:2;color:#2b302d;margin:0;white-space:pre-line;">${escapeHtml(s.body)}</p>
      </section>`
    )
    .join('');

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(item.title)}</title>
<style>
  body { font-family: Tahoma, Arial, sans-serif; background:#fbf9f4; color:#1b1e1c; padding:40px; max-width:780px; margin:0 auto; }
  .header { border-bottom:2px solid #144535; padding-bottom:18px; margin-bottom:28px; }
  .kicker { font-size:12px; color:#8a6a2f; margin-bottom:6px; }
  h1 { font-size:28px; margin:0 0 8px 0; color:#144535; }
  .summary { font-size:15px; line-height:1.9; color:#5c615b; margin:0; }
  .footer { margin-top:32px; font-size:12px; color:#6c726c; text-align:center; }
</style>
</head>
<body>
  <div class="header">
    <div class="kicker">مشكاة — ${escapeHtml(item.category)} · ${escapeHtml(item.pagesLabel)}</div>
    <h1>${escapeHtml(item.title)}</h1>
    <p class="summary">${escapeHtml(item.summary)}</p>
  </div>
  ${sectionsHtml}
  <div class="footer">تم التصدير من منصة مشكاة للقرآن الكريم — نسخة مهيأة للطباعة والحفظ</div>
</body>
</html>`;

  triggerDownload(`${item.id}.html`, html, 'text/html;charset=utf-8');
}

export function downloadStudyNote(note: StudyNoteRecord) {
  const text = [
    note.title,
    note.surahRef ? `المرجع: ${note.surahRef}` : '',
    '='.repeat(40),
    '',
    note.content,
    '',
    '— محفوظات حسابي في مشكاة',
  ]
    .filter(Boolean)
    .join('\n');

  triggerDownload(`note-${note.id}.txt`, text, 'text/plain;charset=utf-8');
}
