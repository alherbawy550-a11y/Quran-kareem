import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Simple per-IP rate limiter (max 12 requests per minute)
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(req: Request): boolean {
  const ip =
    (typeof req.headers['x-forwarded-for'] === 'string'
      ? req.headers['x-forwarded-for'].split(',')[0].trim()
      : '') ||
    req.socket.remoteAddress ||
    'unknown';
  const now = Date.now();
  const entry = rateLimitMap.get(ip);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 12) return false;
  entry.count += 1;
  return true;
}

const OCCASIONS: Record<string, string> = {
  friday: 'خطبة جمعة (خطبتان)',
  lesson: 'درس مسجد علمي وتربوي',
  ramadan: 'كلمة إيمانية رمضانية',
  short: 'خاطرة دعوية قصيرة بعد الصلاة',
  eid: 'خطبة عيد',
};

const TONES: Record<string, string> = {
  classic: 'أسلوب خطابي رصين متزن فصيح',
  scholarly: 'أسلوب علمي تأصيلي مع ذكر الدليل والتخريج',
  spiritual: 'أسلوب وعظي رقيق مؤثر يلامس القلوب',
  youth: 'أسلوب تربوي معاصر قريب من الشباب والواقع',
};

const DURATIONS: Record<string, string> = {
  short: 'قصيرة (5–8 دقائق)',
  medium: 'متوسطة (12–15 دقيقة)',
  long: 'موسّعة (20–25 دقيقة)',
};

const MONTHS: Record<string, string> = {
  general: 'عام',
  rajab: 'شهر رجب الحرام',
  shaban: 'شهر شعبان المبارك',
  ramadan: 'شهر رمضان المعظم',
};

const KHUTBAH_JSON_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'عنوان خطبة بليغ وموجز' },
    subtitle: { type: 'string', description: 'خلاصة قصيرة للفكرة المحورية للخطبة' },
    openingPraise: {
      type: 'string',
      description: 'مقدمة الخطبة الشرعية (خطبة الحاجة أو حمد الله والثناء عليه والشهادتين والصلاة على النبي والوصية بالتقوى)',
    },
    firstKhutbah: {
      type: 'array',
      items: { type: 'string' },
      description: 'فقرات الخطبة الأولى مترابطة وفصيحة ومضبوطة الآيات والأحاديث',
    },
    sittingPauseNote: {
      type: 'string',
      description: 'عبارة ختام الخطبة الأولى والتذكير بجلسة الاستراحة بين الخطبتين',
    },
    secondKhutbah: {
      type: 'array',
      items: { type: 'string' },
      description: 'فقرات الخطبة الثانية (حمد وصلاة وخلاصة عملية وتطبيقية)',
    },
    closingDua: {
      type: 'string',
      description: 'دعاء جامع مأثور رصين خالٍ من السجع المتكلف',
    },
    sources: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: ['quran', 'hadith', 'scholar'] },
          citation: { type: 'string', description: 'نص الآية أو طرف الحديث أو قول العالم' },
          reference: { type: 'string', description: 'اسم السورة ورقم الآية أو الكتاب والباب والرقم والراوي' },
          grade: { type: 'string', description: 'درجة الدليل (مثل: قرآن كريم، متفق عليه، صحيح مسلم، حسن صحيح)' },
        },
        required: ['type', 'citation', 'reference', 'grade'],
      },
      description: 'قائمة المصادر الصحيحة الموثقة المستخدمة في الخطبة فقط',
    },
    weakReportWarnings: {
      type: 'array',
      items: { type: 'string' },
      description: 'تنبيهات منهجية للخطيب عن روايات ضعيفة أو موضوعة أو غير ثابتة شائعة في هذا الباب ينبغي تجنبها',
    },
    practicalActions: {
      type: 'array',
      items: { type: 'string' },
      description: '3 إلى 5 خطوات عملية واقعية يخرج بها المصلون من الخطبة',
    },
  },
  required: [
    'title',
    'subtitle',
    'openingPraise',
    'firstKhutbah',
    'sittingPauseNote',
    'secondKhutbah',
    'closingDua',
    'sources',
    'weakReportWarnings',
    'practicalActions',
  ],
};

const SYSTEM_INSTRUCTION = `أنت عالم باحث ومُعدّ خطب شرعية من الطراز الرفيع تعمل ضمن منصة «مشكاة» للقرآن الكريم.
مهمتك إعداد خطب ودروس عربية فصيحة بليغة، رصينة وجاهزة للإلقاء على المنبر، مع الالتزام الصارم بقواعد التوثيق الشرعي:

1. **القرآن الكريم**: اكتب الآيات القرآنية صحيحة حرفاً وتشكيلًا بين قوسين مزهرين ﴿ ... ﴾ واذكر اسم السورة ورقم الآية بدقة في قائمة المصادر.
2. **الأحاديث النبوية**: التزم بالأحاديث الصحيحة والثابتة فقط (صحيح البخاري، صحيح مسلم، ما صح من السنن والمسانيد). لا تختلق حديثاً ولا تغيّر لفظاً ولا تنسب رواية مشكوكاً فيها إلى الصحيحين. إن كان في الباب حديث حسن أو مختلف فيه فبيّن ذلك بأمانة علمية.
3. **التحذير من الروايات غير الثابتة**: اذكر في حقل weakReportWarnings الروايات الضعيفة أو الموضوعة المشهورة في الموضوع نفسه ليحذرها الخطيب (مثل: حديث «اللهم بارك لنا في رجب وشعبان وبلغنا رمضان» فإسناده ضعيف، وحديث صلاة الرغائب في أول جمعة من رجب، أو حديث «رجب شهر الله وشعبان شهري ورمضان شهر أمتي» فإنه لا يصح، أو «إن أول شهر رمضان رحمة وأوسطه مغفرة وآخره عتق من النار» فإسناده ضعيف، وإنما الفضل أوسع مما فيه بفضل الله الثابت في الصحيحين).
4. **اللغة والمنهج**: لغة عربية فصيحة سهلة الوصول، حكمة واعتدال ووسطية، دون تكفير أو تجريح أو طائفية أو إثارة فتن أو سجع متكلف.
5. **الإيجاز والإحكام**: اجعل الخطبة الأولى متماسكة العناصر (تمهيد، تأصيل قرآني ونبوي، معالجة واقعية)، والثانية مركّزة على التطبيق والدعاء الجامع المأثور.
6. **الالتزام الصارم بالمخرج**: أرجع JSON صالحاً يطابق المخطط المطلوب فقط دون أي شرح خارجه.`;

function safeParseJsonObject(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = JSON.parse(trimmed);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced?.[1]) {
      try {
        const parsed = JSON.parse(fenced[1].trim());
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
          ? (parsed as Record<string, unknown>)
          : null;
      } catch {
        // continue
      }
    }
    const firstBrace = trimmed.indexOf('{');
    const lastBrace = trimmed.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      try {
        const parsed = JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
          ? (parsed as Record<string, unknown>)
          : null;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function extractWebCitations(interaction: unknown): Array<{ title: string; url: string }> {
  const seen = new Set<string>();
  const results: Array<{ title: string; url: string }> = [];
  const steps = (interaction as { steps?: Array<Record<string, unknown>> })?.steps;
  if (!Array.isArray(steps)) return results;

  for (const step of steps) {
    if (step?.type !== 'model_output') continue;
    const content = step.content;
    if (!Array.isArray(content)) continue;
    for (const block of content) {
      if (block?.type !== 'text' || !Array.isArray(block.annotations)) continue;
      for (const ann of block.annotations) {
        if (ann?.type === 'url_citation' && typeof ann.url === 'string') {
          try {
            const parsed = new URL(ann.url);
            if (parsed.protocol === 'https:' && !seen.has(parsed.toString())) {
              seen.add(parsed.toString());
              results.push({
                title: typeof ann.title === 'string' && ann.title.trim() ? ann.title.trim() : parsed.hostname,
                url: parsed.toString(),
              });
            }
          } catch {
            // skip invalid URLs
          }
        }
      }
    }
  }
  return results.slice(0, 8);
}

function normalizeKhutbahPayload(
  obj: Record<string, unknown>,
  meta: { occasionLabel: string; durationLabel: string; monthFocus: string }
) {
  const str = (v: unknown, fallback = '') => (typeof v === 'string' ? v.trim() : fallback);
  const strArr = (v: unknown) =>
    Array.isArray(v)
      ? v.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).map((x) => x.trim())
      : [];

  const sourcesRaw = Array.isArray(obj.sources) ? obj.sources : [];
  const sources = sourcesRaw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item) => {
      const t = str(item.type);
      return {
        type: t === 'quran' || t === 'hadith' || t === 'scholar' ? t : 'hadith',
        citation: str(item.citation),
        reference: str(item.reference),
        grade: str(item.grade, 'موثّق'),
      };
    })
    .filter((s) => s.citation && s.reference);

  return {
    id: `kh_${Date.now()}`,
    title: str(obj.title, 'خطبة منبرية موثّقة'),
    subtitle: str(obj.subtitle),
    occasion: meta.occasionLabel,
    durationLabel: meta.durationLabel,
    openingPraise: str(
      obj.openingPraise,
      'إِنَّ الْحَمْدَ لِلَّهِ، نَحْمَدُهُ وَنَسْتَعِينُهُ وَنَسْتَغْفِرُهُ، وَنَعُوذُ بِاللَّهِ مِنْ شُرُورِ أَنْفُسِنَا وَمِنْ سَيِّئَاتِ أَعْمَالِنَا، وَأَشْهَدُ أَنْ لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ، أَمَّا بَعْدُ:'
    ),
    firstKhutbah: strArr(obj.firstKhutbah),
    sittingPauseNote: str(
      obj.sittingPauseNote,
      'أقول قولي هذا وأستغفر الله لي ولكم ولجميع المسلمين، فاستغفروه إنه هو الغفور الرحيم.'
    ),
    secondKhutbah: strArr(obj.secondKhutbah),
    closingDua: str(obj.closingDua),
    sources,
    weakReportWarnings: strArr(obj.weakReportWarnings),
    practicalActions: strArr(obj.practicalActions),
    monthFocus: meta.monthFocus,
    createdAtMs: Date.now(),
  };
}

function mapGeminiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  if (lower.includes('api_key') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 503,
      message:
        'تعذّر التحقق من مفتاح خدمة الذكاء الاصطناعي حالياً. يرجى التأكد من تفعيل المفتاح في إعدادات الخادم (Settings > Secrets).',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message: 'تم تجاوز حد الطلبات المؤقت لخدمة الذكاء الاصطناعي. يرجى الانتظار قليلاً ثم إعادة المحاولة.',
    };
  }
  return {
    status: 500,
    message: 'تعذّر إعداد الخطبة في هذه اللحظة. يرجى المحاولة مرة أخرى.',
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '250kb' }));

  app.post('/api/khutbah/generate', async (req: Request, res: Response) => {
    if (!checkRateLimit(req)) {
      res.status(429).json({
        error: 'وصلت للحد المسموح من الطلبات في الدقيقة. يرجى الانتظار قليلاً ثم إعادة المحاولة.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'خدمة إعداد الخطب بالذكاء الاصطناعي غير مفعّلة بعد على الخادم. يرجى إضافة GEMINI_API_KEY في لوحة Settings > Secrets.',
      });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const topic = typeof body.topic === 'string' ? body.topic.trim().slice(0, 220) : '';
    const occasionKey = typeof body.occasion === 'string' && body.occasion in OCCASIONS ? body.occasion : 'friday';
    const toneKey = typeof body.tone === 'string' && body.tone in TONES ? body.tone : 'classic';
    const durationKey = typeof body.duration === 'string' && body.duration in DURATIONS ? body.duration : 'medium';
    const monthFocus = typeof body.monthFocus === 'string' && body.monthFocus in MONTHS ? body.monthFocus : 'general';
    const extraNotes = typeof body.extraNotes === 'string' ? body.extraNotes.trim().slice(0, 600) : '';
    const useSearchGrounding = Boolean(body.useSearchGrounding);

    if (topic.length < 3) {
      res.status(400).json({ error: 'يرجى كتابة موضوع أو عنوان واضح للخطبة (3 أحرف على الأقل).' });
      return;
    }

    const occasionLabel = OCCASIONS[occasionKey];
    const toneLabel = TONES[toneKey];
    const durationLabel = DURATIONS[durationKey];
    const monthLabel = MONTHS[monthFocus];

    const prompt = [
      `أعدّ خطبة شرعية متكاملة وموثقة بالمصادر الصحيحة وفق المعطيات التالية:`,
      `- الموضوع: ${topic}`,
      `- المناسبة: ${occasionLabel}`,
      `- الأسلوب المطلوب: ${toneLabel}`,
      `- المدة التقريبية: ${durationLabel}`,
      `- الموسم / الشهر: ${monthLabel}`,
      extraNotes ? `- محاور أو توجيهات إضافية من الخطيب: ${extraNotes}` : '',
      useSearchGrounding
        ? `- تحقّق عبر البحث من صحة الأحاديث وتخريجها بدقة قبل إدراجها.`
        : '',
      `- أجب بصيغة JSON مطابقة للمخطط فقط.`,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: SYSTEM_INSTRUCTION,
        input: prompt,
        store: false,
        ...(useSearchGrounding ? { tools: [{ type: 'google_search' }] } : {}),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: KHUTBAH_JSON_SCHEMA,
        },
      });

      const rawText = interaction.output_text?.trim() || '';
      const parsed = safeParseJsonObject(rawText);
      if (!parsed) {
        res.status(502).json({
          error: 'عاد رد غير مكتمل من الخدمة. يرجى إعادة المحاولة.',
        });
        return;
      }

      const khutbah = normalizeKhutbahPayload(parsed, {
        occasionLabel,
        durationLabel,
        monthFocus,
      });
      const webSources = useSearchGrounding ? extractWebCitations(interaction) : [];

      res.json({ khutbah: { ...khutbah, webSources } });
    } catch (err) {
      console.error('Khutbah generate error:', err);
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/khutbah/refine', async (req: Request, res: Response) => {
    if (!checkRateLimit(req)) {
      res.status(429).json({
        error: 'وصلت للحد المسموح من الطلبات في الدقيقة. يرجى الانتظار قليلاً ثم إعادة المحاولة.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'خدمة إعداد الخطب بالذكاء الاصطناعي غير مفعّلة بعد على الخادم. يرجى إضافة GEMINI_API_KEY في لوحة Settings > Secrets.',
      });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const currentKhutbah = body.khutbah;
    const action = typeof body.action === 'string' ? body.action.trim() : '';
    const customInstruction =
      typeof body.customInstruction === 'string' ? body.customInstruction.trim().slice(0, 400) : '';

    if (!currentKhutbah || typeof currentKhutbah !== 'object') {
      res.status(400).json({ error: 'لا توجد خطبة حالية لتعديلها.' });
      return;
    }

    const actionPrompts: Record<string, string> = {
      shorten: 'اختصر الخطبة لتصبح مركزة وأقصر (5 إلى 7 دقائق) مع الحفاظ على أقوى الأدلة الصحيحة والتخريج.',
      more_evidence: 'عزّز الخطبة بآيات قرآنية وأحاديث صحيحة إضافية مع بيان المصدر الدقيق والدرجة في حقل sources.',
      add_story: 'أضف موقفاً ثابتاً أو قصة صحيحة من السيرة النبوية أو سلف الأمة الموثوقين تخدم الفكرة المحورية.',
      youth_tone: 'أعد صياغة الخطبة بأسلوب تربوي دافئ ومؤثر وقريب من لغة الشباب المعاصر وتحدياتهم دون إخلال بالرصانة.',
      diacritics: 'أضف تشكيلاً عربياً مضبوطاً للآيات والأحاديث والمواضع المهمة ليسهل قراءتها وإلقاؤها على المنبر بدقة.',
      custom: customInstruction || 'حسّن صياغة الخطبة وأدلتها مع الحفاظ على الأمانة العلمية.',
    };

    const instruction = actionPrompts[action] || actionPrompts.custom;
    const metaSource = currentKhutbah as Record<string, unknown>;

    const prompt = [
      `هذه خطبة سابقة بصيغة JSON:`,
      JSON.stringify(currentKhutbah).slice(0, 18000),
      '',
      `المطلوب تعديله بدقة مع الالتزام التام بالأحاديث الصحيحة والمصادر الموثقة:`,
      instruction,
      '',
      `أعد إخراج الخطبة الكاملة بصيغة JSON مطابقة للمخطط فقط.`,
    ].join('\n');

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: SYSTEM_INSTRUCTION,
        input: prompt,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: KHUTBAH_JSON_SCHEMA,
        },
      });

      const rawText = interaction.output_text?.trim() || '';
      const parsed = safeParseJsonObject(rawText);
      if (!parsed) {
        res.status(502).json({
          error: 'تعذّر تنسيق التعديل في هذه اللحظة. يرجى إعادة المحاولة.',
        });
        return;
      }

      const updated = normalizeKhutbahPayload(parsed, {
        occasionLabel: typeof metaSource.occasion === 'string' ? metaSource.occasion : OCCASIONS.friday,
        durationLabel: typeof metaSource.durationLabel === 'string' ? metaSource.durationLabel : DURATIONS.medium,
        monthFocus: typeof metaSource.monthFocus === 'string' ? metaSource.monthFocus : 'general',
      });

      res.json({ khutbah: updated });
    } catch (err) {
      console.error('Khutbah refine error:', err);
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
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
