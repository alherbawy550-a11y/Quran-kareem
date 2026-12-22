import { KhutbahDocument, LibraryFileItem, StudyNoteRecord } from '../types/app';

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

export function formatKhutbahPlainText(doc: KhutbahDocument): string {
  const parts: string[] = [
    doc.title,
    `${doc.occasion} · ${doc.durationLabel}`,
    doc.subtitle,
    '='.repeat(45),
    '',
    '【الخطبة الأولى】',
    doc.openingPraise,
    '',
    ...doc.firstKhutbah.map((p) => `${p}\n`),
    '---',
    doc.sittingPauseNote || 'جلسة الاستراحة بين الخطبتين.',
    '---',
    '',
    '【الخطبة الثانية】',
    ...doc.secondKhutbah.map((p) => `${p}\n`),
    '【الدعاء الجامع】',
    doc.closingDua,
    '',
    '【المصادر والتخريج】',
    ...doc.sources.map((s) => `• ${s.citation} — [${s.reference}] (${s.grade})`),
  ];

  if (doc.weakReportWarnings.length > 0) {
    parts.push('', '【تنبيهات منهجية للخطيب】');
    parts.push(...doc.weakReportWarnings.map((w) => `• ${w}`));
  }

  if (doc.practicalActions.length > 0) {
    parts.push('', '【خطوات عملية للمصلين】');
    parts.push(...doc.practicalActions.map((a) => `• ${a}`));
  }

  parts.push('', '— أُعدّت عبر منبر مشكاة للقرآن الكريم');
  return parts.join('\n');
}

export function downloadKhutbahHtml(doc: KhutbahDocument) {
  const firstHtml = doc.firstKhutbah
    .map((p) => `<p style="font-size:17px;line-height:2.1;margin:0 0 16px 0;text-align:justify;">${escapeHtml(p)}</p>`)
    .join('');
  const secondHtml = doc.secondKhutbah
    .map((p) => `<p style="font-size:17px;line-height:2.1;margin:0 0 16px 0;text-align:justify;">${escapeHtml(p)}</p>`)
    .join('');
  const sourcesHtml = doc.sources
    .map(
      (s) => `
      <li style="margin-bottom:10px;line-height:1.8;">
        <strong>${escapeHtml(s.citation)}</strong>
        <span style="color:#8a6a2f;"> — ${escapeHtml(s.reference)}</span>
        <span style="color:#144535;"> (${escapeHtml(s.grade)})</span>
      </li>`
    )
    .join('');
  const warningsHtml =
    doc.weakReportWarnings.length > 0
      ? `<section style="margin-top:24px;padding:16px 18px;border:1px solid #d7c094;background:#fbf7ee;border-radius:10px;">
           <h3 style="margin:0 0 8px 0;color:#8a6a2f;font-size:16px;">تنبيهات منهجية للخطيب</h3>
           <ul style="margin:0;padding-right:20px;line-height:1.9;font-size:14px;">
             ${doc.weakReportWarnings.map((w) => `<li>${escapeHtml(w)}</li>`).join('')}
           </ul>
         </section>`
      : '';
  const actionsHtml =
    doc.practicalActions.length > 0
      ? `<section style="margin-top:20px;">
           <h3 style="margin:0 0 8px 0;color:#144535;font-size:16px;">توصيات عملية للمصلين</h3>
           <ul style="margin:0;padding-right:20px;line-height:1.9;font-size:14px;">
             ${doc.practicalActions.map((a) => `<li>${escapeHtml(a)}</li>`).join('')}
           </ul>
         </section>`
      : '';

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(doc.title)}</title>
<style>
  body { font-family: "Amiri", "Traditional Arabic", Tahoma, serif; background:#fbf9f4; color:#1b1e1c; padding:40px; max-width:800px; margin:0 auto; }
  .header { border-bottom:2px solid #144535; padding-bottom:16px; margin-bottom:28px; text-align:center; }
  .kicker { font-family: Tahoma, Arial, sans-serif; font-size:12px; color:#8a6a2f; margin-bottom:8px; }
  h1 { font-size:30px; margin:0 0 8px 0; color:#144535; }
  h2 { font-size:22px; color:#144535; border-right:4px solid #c9a45c; padding-right:10px; margin:28px 0 14px 0; }
  .pause { text-align:center; color:#8a6a2f; font-style:italic; padding:12px 0; margin:20px 0; border-top:1px dashed #d8d0c1; border-bottom:1px dashed #d8d0c1; font-size:15px; }
  .dua { background:#f3efe6; padding:18px 22px; border-radius:10px; border-right:3px solid #144535; font-size:17px; line-height:2.1; white-space:pre-line; }
  .footer { margin-top:36px; padding-top:14px; border-top:1px solid #e5dfd3; font-family: Tahoma, Arial, sans-serif; font-size:12px; color:#6c726c; text-align:center; }
</style>
</head>
<body>
  <div class="header">
    <div class="kicker">منبر مشكاة — ${escapeHtml(doc.occasion)} · ${escapeHtml(doc.durationLabel)}</div>
    <h1>${escapeHtml(doc.title)}</h1>
    <p style="margin:0;color:#5c615b;font-size:16px;">${escapeHtml(doc.subtitle)}</p>
  </div>
  <h2>الخطبة الأولى</h2>
  <p style="font-size:17px;line-height:2.1;margin:0 0 16px 0;color:#144535;font-weight:bold;">${escapeHtml(doc.openingPraise)}</p>
  ${firstHtml}
  <div class="pause">${escapeHtml(doc.sittingPauseNote || 'أقول قولي هذا وأستغفر الله لي ولكم، فاستغفروه إنه هو الغفور الرحيم (جلسة الاستراحة).')}</div>
  <h2>الخطبة الثانية</h2>
  ${secondHtml}
  <h2>الدعاء الجامع</h2>
  <div class="dua">${escapeHtml(doc.closingDua)}</div>
  <h2>المصادر والتخريج</h2>
  <ul style="padding-right:20px;font-size:14px;">${sourcesHtml}</ul>
  ${warningsHtml}
  ${actionsHtml}
  <div class="footer">تم الإعداد عبر منبر مشكاة للقرآن الكريم — يُنصح بمراجعة النص النهائي وتثبيت الآيات والأحاديث قبل الإلقاء.</div>
</body>
</html>`;

  triggerDownload(`khutbah-${doc.id}.html`, html, 'text/html;charset=utf-8');
}
