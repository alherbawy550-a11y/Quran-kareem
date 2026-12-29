import { KhutbahDocument, LibraryFileItem, StudyNoteRecord } from '../types/app';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeFilename(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9._\u0600-\u06FF-]/g, '-').replace(/-+/g, '-');
  return cleaned.slice(0, 120) || 'mishkat-export.txt';
}

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = sanitizeFilename(filename);
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadLibraryFile(item: LibraryFileItem, formatOverride?: 'html' | 'txt') {
  const outputFormat = formatOverride || (item.format === 'ملف نصي' ? 'txt' : 'html');
  if (outputFormat === 'txt') {
    const lines = [
      item.title,
      item.author ? `المؤلف / الإعداد: ${item.author}` : '',
      `التصنيف: ${item.category} · ${item.pagesLabel}`,
      '='.repeat(44),
      '',
      item.summary,
      '',
      ...item.sections.flatMap((s) => [`• ${s.heading}`, s.body, '']),
      '— منصة مشكاة للقرآن الكريم (نسخة جاهزة للقراءة والحفظ)',
    ].filter(Boolean);
    triggerDownload(`${item.id}.txt`, lines.join('\n'), 'text/plain;charset=utf-8');
    return;
  }

  const sectionsHtml = item.sections
    .map(
      (s, idx) => `
      <section style="margin-bottom:26px;padding-bottom:20px;border-bottom:1px solid #e5dfd3;break-inside:avoid;">
        <h2 style="font-size:19px;color:#144535;margin:0 0 10px 0;">${idx + 1}. ${escapeHtml(s.heading)}</h2>
        <p style="font-size:15.5px;line-height:2.05;color:#2b302d;margin:0;white-space:pre-line;">${escapeHtml(s.body)}</p>
      </section>`
    )
    .join('');

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(item.title)} — مشكاة</title>
<style>
  body { font-family: "Amiri", "Traditional Arabic", Tahoma, Arial, sans-serif; background:#fbf9f4; color:#1b1e1c; padding:42px; max-width:800px; margin:0 auto; }
  .header { border-bottom:3px solid #144535; padding-bottom:20px; margin-bottom:28px; }
  .kicker { font-family: Tahoma, Arial, sans-serif; font-size:12px; color:#8a6a2f; margin-bottom:8px; }
  h1 { font-size:30px; margin:0 0 8px 0; color:#144535; line-height:1.4; }
  .author { font-family: Tahoma, Arial, sans-serif; font-size:13px; color:#144535; font-weight:bold; margin:0 0 10px 0; }
  .summary { font-size:15.5px; line-height:1.95; color:#5c615b; margin:0; }
  .footer { margin-top:34px; padding-top:14px; border-top:1px solid #e5dfd3; font-family: Tahoma, Arial, sans-serif; font-size:12px; color:#6c726c; text-align:center; }
  .watermark { position:fixed; top:50%; left:50%; transform:translate(-50%,-50%) rotate(-24deg); font-size:74px; color:rgba(15,56,43,0.045); font-weight:bold; pointer-events:none; user-select:none; white-space:nowrap; z-index:0; }
  .doc-wrap { position:relative; z-index:1; }
  @media print { body { background:#ffffff; padding:18px; } .watermark { color:rgba(15,56,43,0.055); } }
</style>
</head>
<body>
  <div class="watermark" aria-hidden="true">منصة مشكاة</div>
  <div class="doc-wrap">
  <div class="header">
    <div class="kicker">مكتبة مشكاة للقرآن الكريم — ${escapeHtml(item.category)} · ${escapeHtml(item.pagesLabel)}</div>
    <h1>${escapeHtml(item.title)}</h1>
    ${item.author ? `<p class="author">${escapeHtml(item.author)}</p>` : ''}
    <p class="summary">${escapeHtml(item.summary)}</p>
  </div>
  ${sectionsHtml}
  <div class="footer">تم التحميل مباشرة من منصة مشكاة للقرآن الكريم — يمكنك استخدام الطباعة (Ctrl+P) لحفظ الملف بصيغة PDF.</div>
  </div>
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
    `${doc.occasion} · ${doc.durationLabel}${doc.readingMinutes ? ` · قراءة ≈ ${doc.readingMinutes} دقائق` : ''}`,
    doc.subtitle,
    '='.repeat(45),
    '',
  ];

  if (doc.openingAyah?.text) {
    parts.push(`﴿ ${doc.openingAyah.text} ﴾ — ${doc.openingAyah.reference}`, '');
  }

  if (doc.outline && doc.outline.length > 0) {
    parts.push('【محاور الخطبة】');
    parts.push(...doc.outline.map((item, idx) => `${idx + 1}. ${item}`), '');
  }

  parts.push(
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
    ''
  );

  if (doc.companionDua) {
    parts.push('【دعاء قصير للمصلين】', doc.companionDua, '');
  }

  parts.push(
    '【المصادر والتخريج】',
    ...doc.sources.map((s) => `• ${s.citation} — [${s.reference}] (${s.grade})`)
  );

  if (doc.weakReportWarnings.length > 0) {
    parts.push('', '【تنبيهات منهجية للخطيب】');
    parts.push(...doc.weakReportWarnings.map((w) => `• ${w}`));
  }

  if (doc.practicalActions.length > 0) {
    parts.push('', '【خطوات عملية للمصلين】');
    parts.push(...doc.practicalActions.map((a) => `• ${a}`));
  }

  if (doc.deliveryTips && doc.deliveryTips.length > 0) {
    parts.push('', '【نصائح الإلقاء للخطيب】');
    parts.push(...doc.deliveryTips.map((t) => `• ${t}`));
  }

  parts.push('', '— أُعدّت عبر منبر مشكاة للقرآن الكريم');
  return parts.join('\n');
}

export function downloadKhutbahHtml(doc: KhutbahDocument) {
  const ayahHtml = doc.openingAyah?.text
    ? `<div style="margin:18px 0 24px 0;padding:16px 20px;border-radius:12px;background:#144535;color:#fbf9f4;text-align:center;">
         <p style="font-size:21px;line-height:2;margin:0 0 6px 0;">﴿ ${escapeHtml(doc.openingAyah.text)} ﴾</p>
         <p style="font-family:Tahoma,Arial,sans-serif;font-size:12px;color:#e4c98b;margin:0;">${escapeHtml(doc.openingAyah.reference)}</p>
       </div>`
    : '';
  const outlineHtml =
    doc.outline && doc.outline.length > 0
      ? `<section style="margin:0 0 24px 0;padding:14px 18px;background:#f7f3ea;border:1px solid #e5dfd3;border-radius:10px;">
           <h3 style="margin:0 0 8px 0;color:#8a6a2f;font-family:Tahoma,Arial,sans-serif;font-size:13px;">محاور الخطبة السريعة</h3>
           <ol style="margin:0;padding-right:20px;line-height:1.9;font-size:15px;">
             ${doc.outline.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
           </ol>
         </section>`
      : '';
  const firstHtml = doc.firstKhutbah
    .map((p) => `<p style="font-size:17px;line-height:2.1;margin:0 0 16px 0;text-align:justify;">${escapeHtml(p)}</p>`)
    .join('');
  const secondHtml = doc.secondKhutbah
    .map((p) => `<p style="font-size:17px;line-height:2.1;margin:0 0 16px 0;text-align:justify;">${escapeHtml(p)}</p>`)
    .join('');
  const companionHtml = doc.companionDua
    ? `<div style="margin-top:14px;padding:12px 16px;border:1px dashed #c9a45c;border-radius:10px;background:#fbf7ee;font-size:15px;line-height:1.9;">
         <strong style="color:#8a6a2f;">دعاء قصير للمصلين:</strong> ${escapeHtml(doc.companionDua)}
       </div>`
    : '';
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
  const tipsHtml =
    doc.deliveryTips && doc.deliveryTips.length > 0
      ? `<section style="margin-top:20px;padding:14px 18px;background:#f3efe6;border-radius:10px;">
           <h3 style="margin:0 0 8px 0;color:#144535;font-size:15px;">نصائح الإلقاء للخطيب</h3>
           <ul style="margin:0;padding-right:20px;line-height:1.9;font-size:14px;">
             ${doc.deliveryTips.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}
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
  .header { border-bottom:2px solid #144535; padding-bottom:16px; margin-bottom:24px; text-align:center; }
  .kicker { font-family: Tahoma, Arial, sans-serif; font-size:12px; color:#8a6a2f; margin-bottom:8px; }
  h1 { font-size:30px; margin:0 0 8px 0; color:#144535; }
  h2 { font-size:22px; color:#144535; border-right:4px solid #c9a45c; padding-right:10px; margin:28px 0 14px 0; }
  .pause { text-align:center; color:#8a6a2f; font-style:italic; padding:12px 0; margin:20px 0; border-top:1px dashed #d8d0c1; border-bottom:1px dashed #d8d0c1; font-size:15px; }
  .dua { background:#f3efe6; padding:18px 22px; border-radius:10px; border-right:3px solid #144535; font-size:17px; line-height:2.1; white-space:pre-line; }
  .footer { margin-top:36px; padding-top:14px; border-top:1px solid #e5dfd3; font-family: Tahoma, Arial, sans-serif; font-size:12px; color:#6c726c; text-align:center; }
  .watermark { position:fixed; top:50%; left:50%; transform:translate(-50%,-50%) rotate(-24deg); font-size:74px; color:rgba(15,56,43,0.045); font-weight:bold; pointer-events:none; user-select:none; white-space:nowrap; z-index:0; }
  .doc-wrap { position:relative; z-index:1; }
  @media print { body { background:#ffffff; padding:18px; } .watermark { color:rgba(15,56,43,0.055); } }
</style>
</head>
<body>
  <div class="watermark" aria-hidden="true">منبر مشكاة</div>
  <div class="doc-wrap">
  <div class="header">
    <div class="kicker">منبر مشكاة — ${escapeHtml(doc.occasion)} · ${escapeHtml(doc.durationLabel)}${doc.estimatedWords ? ` · نحو ${doc.estimatedWords} كلمة` : ''}</div>
    <h1>${escapeHtml(doc.title)}</h1>
    <p style="margin:0;color:#5c615b;font-size:16px;">${escapeHtml(doc.subtitle)}</p>
  </div>
  ${ayahHtml}
  ${outlineHtml}
  <h2>الخطبة الأولى</h2>
  <p style="font-size:17px;line-height:2.1;margin:0 0 16px 0;color:#144535;font-weight:bold;">${escapeHtml(doc.openingPraise)}</p>
  ${firstHtml}
  <div class="pause">${escapeHtml(doc.sittingPauseNote || 'أقول قولي هذا وأستغفر الله لي ولكم، فاستغفروه إنه هو الغفور الرحيم (جلسة الاستراحة).')}</div>
  <h2>الخطبة الثانية</h2>
  ${secondHtml}
  <h2>الدعاء الجامع</h2>
  <div class="dua">${escapeHtml(doc.closingDua)}</div>
  ${companionHtml}
  <h2>المصادر والتخريج</h2>
  <ul style="padding-right:20px;font-size:14px;">${sourcesHtml}</ul>
  ${warningsHtml}
  ${actionsHtml}
  ${tipsHtml}
  <div class="footer">تم الإعداد عبر منبر مشكاة للقرآن الكريم — يُنصح بمراجعة النص النهائي وتثبيت الآيات والأحاديث قبل الإلقاء.</div>
  </div>
</body>
</html>`;

  triggerDownload(`khutbah-${doc.id}.html`, html, 'text/html;charset=utf-8');
}
