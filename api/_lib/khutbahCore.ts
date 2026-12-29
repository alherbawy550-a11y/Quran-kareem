import { GoogleGenAI } from '@google/genai';

export interface KhutbahSourcePayload {
  type: 'quran' | 'hadith' | 'scholar';
  citation: string;
  reference: string;
  grade: string;
}

export interface KhutbahWebSourcePayload {
  title: string;
  url: string;
}

export type KhutbahQualityMode = 'fast' | 'scholarly' | 'verified';

export interface KhutbahPayload {
  id: string;
  title: string;
  subtitle: string;
  occasion: string;
  durationLabel: string;
  openingAyah?: { text: string; reference: string };
  outline: string[];
  openingPraise: string;
  firstKhutbah: string[];
  sittingPauseNote: string;
  secondKhutbah: string[];
  closingDua: string;
  companionDua?: string;
  sources: KhutbahSourcePayload[];
  weakReportWarnings: string[];
  practicalActions: string[];
  deliveryTips: string[];
  webSources?: KhutbahWebSourcePayload[];
  estimatedWords: number;
  readingMinutes: number;
  qualityMode: KhutbahQualityMode;
  searchFallbackUsed?: boolean;
  createdAtMs: number;
  monthFocus: string;
}

export interface HadithVerificationPayload {
  inputText: string;
  verdict: 'صحيح' | 'حسن' | 'ضعيف' | 'موضوع / باطل' | 'قول مأثور / حكمة' | 'يحتاج مراجعة متخصصة';
  verdictLevel: 'authentic' | 'acceptable' | 'weak' | 'fabricated' | 'unknown';
  summary: string;
  reference: string;
  scholarsNotes: string;
  minbarAdvice: string;
  authenticAlternative?: string;
  webSources?: KhutbahWebSourcePayload[];
  searchFallbackUsed?: boolean;
}

export interface CoreResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
}

export const OCCASIONS: Record<string, string> = {
  friday: 'خطبة جمعة (خطبتان)',
  lesson: 'درس مسجد علمي وتربوي',
  ramadan: 'كلمة إيمانية رمضانية',
  short: 'خاطرة دعوية قصيرة بعد الصلاة',
  eid: 'خطبة عيد',
};

export const TONES: Record<string, string> = {
  classic: 'أسلوب خطابي رصين متزن فصيح',
  scholarly: 'أسلوب علمي تأصيلي مع ذكر الدليل والتخريج',
  spiritual: 'أسلوب وعظي رقيق مؤثر يلامس القلوب',
  youth: 'أسلوب تربوي معاصر قريب من الشباب والواقع',
};

export const DURATIONS: Record<string, string> = {
  short: 'قصيرة (5–8 دقائق)',
  medium: 'متوسطة (12–15 دقيقة)',
  long: 'موسّعة (20–25 دقيقة)',
};

export const MONTHS: Record<string, string> = {
  general: 'عام',
  rajab: 'شهر رجب الحرام',
  shaban: 'شهر شعبان المبارك',
  ramadan: 'شهر رمضان المعظم',
};

export const KHUTBAH_JSON_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'عنوان خطبة بليغ وموجز' },
    subtitle: { type: 'string', description: 'خلاصة الفكرة المحورية للخطبة في سطر واحد' },
    openingAyah: {
      type: 'object',
      properties: {
        text: { type: 'string', description: 'آية قرآنية افتتاحية مضبوطة بالحركات دون أقواس' },
        reference: { type: 'string', description: 'اسم السورة ورقم الآية' },
      },
      required: ['text', 'reference'],
      description: 'آية قرآنية محورية تلخّص روح الخطبة',
    },
    outline: {
      type: 'array',
      items: { type: 'string' },
      description: '3 إلى 5 محاور رئيسية موجزة للخطبة يطالعها الخطيب سريعاً قبل الصعود',
    },
    openingPraise: {
      type: 'string',
      description: 'مقدمة الخطبة الشرعية (الحمد لله والثناء عليه والشهادتين والصلاة على النبي والوصية بالتقوى)',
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
    companionDua: {
      type: 'string',
      description: 'دعاء قصير مؤثر مأثور يحفظه المصلون ويرددونه في يومهم',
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
    deliveryTips: {
      type: 'array',
      items: { type: 'string' },
      description: '2 إلى 3 نصائح إلقاء موجزة للخطيب (نبرة الصوت، مواضع الوقفة، التفاعل)',
    },
  },
  required: [
    'title',
    'subtitle',
    'openingAyah',
    'outline',
    'openingPraise',
    'firstKhutbah',
    'sittingPauseNote',
    'secondKhutbah',
    'closingDua',
    'companionDua',
    'sources',
    'weakReportWarnings',
    'practicalActions',
    'deliveryTips',
  ],
};

const VERIFY_HADITH_SCHEMA = {
  type: 'object',
  properties: {
    verdict: {
      type: 'string',
      enum: ['صحيح', 'حسن', 'ضعيف', 'موضوع / باطل', 'قول مأثور / حكمة', 'يحتاج مراجعة متخصصة'],
    },
    verdictLevel: {
      type: 'string',
      enum: ['authentic', 'acceptable', 'weak', 'fabricated', 'unknown'],
    },
    summary: { type: 'string', description: 'حكم موجز ودقيق في سطرين بأمانة علمية' },
    reference: { type: 'string', description: 'التخريج الدقيق (اسم الكتاب والراوي والحكم الحديثي المعروف)' },
    scholarsNotes: { type: 'string', description: 'خلاصة كلام أهل العلم في الإسناد والمتن إن كان فيه اختلاف أو علة' },
    minbarAdvice: { type: 'string', description: 'هل يصلح الاستشهاد به على المنبر وكيف يُذكر بأمانة؟' },
    authenticAlternative: { type: 'string', description: 'حديث صحيح أو آية بديلة تؤدي المعنى نفسه إن كان النص ضعيفاً أو موضوعاً' },
  },
  required: ['verdict', 'verdictLevel', 'summary', 'reference', 'scholarsNotes', 'minbarAdvice'],
};

const KHUTBAH_SYSTEM_INSTRUCTION = `أنت عالم باحث ومُعدّ خطب شرعية من الطراز الرفيع تعمل ضمن منصة «مشكاة» للقرآن الكريم.
مهمتك إعداد خطب ودروس عربية فصيحة بليغة، رصينة وجاهزة للإلقاء على المنبر، مع الالتزام الصارم بقواعد التوثيق الشرعي:

1. **القرآن الكريم**: اكتب الآيات القرآنية صحيحة حرفاً وضبطاً بين قوسين مزهرين ﴿ ... ﴾ واذكر اسم السورة ورقم الآية بدقة في قائمة المصادر.
2. **الأحاديث النبوية**: التزم بالأحاديث الصحيحة والثابتة فقط (صحيح البخاري، صحيح مسلم، ما صح من السنن والمسانيد). لا تختلق حديثاً ولا تغيّر لفظاً ولا تنسب رواية مشكوكاً فيها إلى الصحيحين. إن كان في الباب حديث حسن أو مختلف فيه فبيّن ذلك بأمانة علمية.
3. **التحذير من الروايات غير الثابتة**: اذكر في weakReportWarnings الروايات الضعيفة أو الموضوعة المشهورة في الموضوع نفسه ليحذرها الخطيب (مثل: «اللهم بارك لنا في رجب وشعبان وبلغنا رمضان» فإسناده ضعيف، وصلاة الرغائب في أول جمعة من رجب، و«رجب شهر الله وشعبان شهري ورمضان شهر أمتي» فلا يصح، و«إن أول شهر رمضان رحمة وأوسطه مغفرة وآخره عتق من النار» فإسناده ضعيف، و«صوموا تصحوا» فضعيف).
4. **اللغة والمنهج**: لغة عربية فصيحة سهلة الوصول، حكمة واعتدال ووسطية، بلا تكفير ولا تجريح ولا طائفية ولا سجع متكلف.
5. **الإحكام والتنويع**: احرص على خطبة أولى متماسكة (تمهيد، تأصيل قرآني ونبوي، معالجة واقعية)، وخطبة ثانية مركزة على التطبيق والدعاء الجامع المأثور، مع ضبط الطول ليناسب المدة المطلوبة.
6. **الالتزام الصارم بالمخرج**: أرجع JSON صالحاً يطابق المخطط فقط دون أي نص خارجه.`;

const VERIFY_SYSTEM_INSTRUCTION = `أنت محقق حديثي متثبت تعمل ضمن منصة «مشكاة» للقرآن الكريم.
مهمتك فحص النصوص والأحاديث والروايات الشائعة بأمانة علمية صارمة وتواضع علمي:
- لا تجزم بصحة حديث ما لم يكن معروفاً ثابتاً عند أئمة الحديث (البخاري، مسلم، أصحاب السنن، أحمد، الألباني، ابن حجر، الذهبي).
- إن لم تتأكد تماماً من تخريج أو حكم حديث، فاختر «يحتاج مراجعة متخصصة» وبيّن ذلك بصراحة ووجّه السائل لمراجعة الدرر السنية أو إسلام ويب.
- نبّه بوضوح إلى ما كان من الإسرائيليات أو أقوال السلف أو الحكم الشائعة التي تُنسب خطأً إلى النبي ﷺ.
- عند ضعف الرواية أو وضعها، قدّم بديلاً قرآنياً أو حديثياً صحيحاً يحمل المعنى الصحيح ليستخدمه الخطيب على المنبر.
- أرجع JSON صالحاً يطابق المخطط فقط.`;

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
}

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

// Dedicated v1beta client for gemini-3.5-transcribe (audio transcription)
let cachedAudioAiKey = '';
let cachedAudioAi: GoogleGenAI | null = null;

function getAudioGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (cachedAudioAi && cachedAudioAiKey === apiKey) return cachedAudioAi;
  cachedAudioAiKey = apiKey;
  cachedAudioAi = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  return cachedAudioAi;
}

const INTRO_PRESET_GUIDES: Record<string, string> = {
  auto: 'اختر مقدمة شرعية بليغة تناسب الموضوع والمناسبة.',
  hajah:
    'اعتمد خطبة الحاجة النبوية الثابتة كاملةً مضبوطةً بالشكل (إِنَّ الْحَمْدَ لِلَّهِ، نَحْمَدُهُ وَنَسْتَعِينُهُ وَنَسْتَغْفِرُهُ...) ثم الآيات الثلاث (آل عمران: 102، النساء: 1، الأحزاب: 70–71) ثم أما بعد:',
  seasons:
    'ابدأ بمقدمة بليغة عن فضل الأزمنة المباركة وتقليب الليل والنهار وتهيئة القلوب لمواسم الطاعات، مع الشهادتين والصلاة على النبي ﷺ.',
  quranic:
    'ابدأ بمقدمة قرآنية موجزة ومهيبة تفتتح بآية جامعة تناسب صميم الموضوع ثم حمد الله والصلاة على النبي ﷺ والوصية بالتقوى.',
  spiritual:
    'ابدأ بمقدمة وعظية رقيقة تمسّ القلوب وتستحضر رحمة الله وصدق الإقبال عليه، ثم حمد الله والشهادتين والصلاة على النبي ﷺ.',
};

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const AUDIO_MIME_ALIASES: Record<string, string> = {
  'audio/webm': 'audio/webm',
  'audio/opus': 'audio/ogg',
  'audio/ogg': 'audio/ogg',
  'audio/mp4': 'audio/mp4',
  'audio/m4a': 'audio/mp4',
  'audio/x-m4a': 'audio/mp4',
  'audio/aac': 'audio/aac',
  'audio/mp3': 'audio/mp3',
  'audio/mpeg': 'audio/mp3',
  'audio/wav': 'audio/wav',
  'audio/wave': 'audio/wav',
  'audio/x-wav': 'audio/wav',
  'audio/flac': 'audio/flac',
};

function normalizeAudioMimeType(rawMime: string): string {
  const clean = rawMime.trim().toLowerCase().split(';')[0];
  return AUDIO_MIME_ALIASES[clean] || 'audio/webm';
}

function normalizeArabicTranscript(text: string): string {
  return text
    .replace(/\u06C1|\u06BE|\u06C3/g, 'ه') // Urdu Heh -> Arabic Ha
    .replace(/\u06CC|\u06D2/g, 'ي') // Urdu Yeh -> Arabic Ya
    .replace(/\u06A9/g, 'ك') // Urdu Kaf -> Arabic Kaf
    .replace(/\u06AF/g, 'ك')
    .replace(/\u067E/g, 'ب')
    .replace(/\s+/g, ' ')
    .trim();
}

type ContentBlock =
  | { type: 'text'; text: string }
  | { type: 'image'; mime_type: string; data: string }
  | { type: 'document'; mime_type: string; data: string };

function buildAttachmentBlocks(rawAttachments: unknown): {
  blocks: ContentBlock[];
  textNotes: string[];
  error?: string;
} {
  if (!Array.isArray(rawAttachments) || rawAttachments.length === 0) {
    return { blocks: [], textNotes: [] };
  }
  const limited = rawAttachments.slice(0, 3);
  const blocks: ContentBlock[] = [];
  const textNotes: string[] = [];
  let totalBase64Len = 0;

  for (const item of limited) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const name = typeof obj.name === 'string' ? obj.name.trim().slice(0, 80) : 'مرفق';
    const kind = obj.kind;
    const mimeType = typeof obj.mimeType === 'string' ? obj.mimeType.trim().toLowerCase().split(';')[0] : '';

    if (kind === 'text' && typeof obj.textContent === 'string' && obj.textContent.trim()) {
      textNotes.push(`--- محتوى الملف النصي المرفق (${name}) ---\n${obj.textContent.trim().slice(0, 12000)}`);
      continue;
    }

    const dataBase64 = typeof obj.dataBase64 === 'string' ? obj.dataBase64.trim() : '';
    if (!dataBase64) continue;
    totalBase64Len += dataBase64.length;
    if (totalBase64Len > 4_000_000) {
      return {
        blocks: [],
        textNotes: [],
        error: 'حجم الملفات المرفقة كبير جداً. يرجى اختيار صور أو ملفات أصغر (حتى 3 ميجابايت إجمالاً).',
      };
    }

    if (kind === 'image' && ALLOWED_IMAGE_MIMES.has(mimeType)) {
      blocks.push({ type: 'image', mime_type: mimeType, data: dataBase64 });
      textNotes.push(`(مرفق صورة للخطبة أو ملاحظات الخطيب: ${name})`);
    } else if (kind === 'pdf' && mimeType === 'application/pdf') {
      blocks.push({ type: 'document', mime_type: 'application/pdf', data: dataBase64 });
      textNotes.push(`(مرفق ملف PDF للخطبة أو المراجع: ${name})`);
    }
  }

  return { blocks, textNotes };
}

const CHAT_KHUTBAH_SCHEMA = {
  type: 'object',
  properties: {
    reply: {
      type: 'string',
      description: 'رد عربي موجز ودود وواضح يشرح للخطيب ما تم تعديله أو يجيب عن سؤاله مباشرة.',
    },
    shouldUpdateKhutbah: {
      type: 'boolean',
      description: 'true إذا طلب المستخدم تعديل الخطبة أو تركيب مقدمة أو توليدها من ملف/صورة أو إنهاءها واعتمادها، وfalse إذا كان مجرد سؤال استشاري لا يتطلب تغيير النص.',
    },
    khutbah: KHUTBAH_JSON_SCHEMA,
  },
  required: ['reply', 'shouldUpdateKhutbah'],
};

// Bounded per-IP rate limiter for long-running server environments
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const MAX_RATE_LIMIT_KEYS = 2000;

export function checkRateLimitByKey(ipKey: string, maxPerMinute = 18): boolean {
  const now = Date.now();
  const safeKey = ipKey.slice(0, 120);

  if (rateLimitMap.size >= MAX_RATE_LIMIT_KEYS) {
    for (const [k, v] of rateLimitMap) {
      if (now > v.resetAt) rateLimitMap.delete(k);
    }
    if (rateLimitMap.size >= MAX_RATE_LIMIT_KEYS) {
      const oldestKey = rateLimitMap.keys().next().value;
      if (oldestKey) rateLimitMap.delete(oldestKey);
    }
  }

  const entry = rateLimitMap.get(safeKey);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(safeKey, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= maxPerMinute) return false;
  entry.count += 1;
  return true;
}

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

function extractWebCitations(interaction: unknown): KhutbahWebSourcePayload[] {
  const seen = new Set<string>();
  const results: KhutbahWebSourcePayload[] = [];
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
                title:
                  typeof ann.title === 'string' && ann.title.trim()
                    ? ann.title.trim()
                    : parsed.hostname,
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

function countWords(parts: string[]): number {
  const joined = parts.join(' ').trim();
  if (!joined) return 0;
  return joined.split(/\s+/).filter(Boolean).length;
}

function normalizeKhutbahPayload(
  obj: Record<string, unknown>,
  meta: {
    occasionLabel: string;
    durationLabel: string;
    monthFocus: string;
    qualityMode: KhutbahQualityMode;
    searchFallbackUsed?: boolean;
  }
): KhutbahPayload {
  const str = (v: unknown, fallback = '') => (typeof v === 'string' ? v.trim() : fallback);
  const strArr = (v: unknown) =>
    Array.isArray(v)
      ? v.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).map((x) => x.trim())
      : [];

  const openingPraise = str(
    obj.openingPraise,
    'إِنَّ الْحَمْدَ لِلَّهِ، نَحْمَدُهُ وَنَسْتَعِينُهُ وَنَسْتَغْفِرُهُ، وَنَعُوذُ بِاللَّهِ مِنْ شُرُورِ أَنْفُسِنَا وَمِنْ سَيِّئَاتِ أَعْمَالِنَا، وَأَشْهَدُ أَنْ لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ، أَمَّا بَعْدُ:'
  );
  const firstKhutbah = strArr(obj.firstKhutbah);
  const sittingPauseNote = str(
    obj.sittingPauseNote,
    'أقول قولي هذا وأستغفر الله لي ولكم ولجميع المسلمين، فاستغفروه إنه هو الغفور الرحيم.'
  );
  const secondKhutbah = strArr(obj.secondKhutbah);
  const closingDua = str(obj.closingDua);

  const sourcesRaw = Array.isArray(obj.sources) ? obj.sources : [];
  const sources: KhutbahSourcePayload[] = sourcesRaw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item) => {
      const t = str(item.type);
      return {
        type: (t === 'quran' || t === 'hadith' || t === 'scholar' ? t : 'hadith') as KhutbahSourcePayload['type'],
        citation: str(item.citation),
        reference: str(item.reference),
        grade: str(item.grade, 'موثّق'),
      };
    })
    .filter((s) => s.citation && s.reference);

  const rawAyah = obj.openingAyah as Record<string, unknown> | undefined;
  const openingAyah =
    rawAyah && typeof rawAyah === 'object' && str(rawAyah.text) && str(rawAyah.reference)
      ? { text: str(rawAyah.text), reference: str(rawAyah.reference) }
      : undefined;

  const estimatedWords = countWords([
    openingPraise,
    ...firstKhutbah,
    sittingPauseNote,
    ...secondKhutbah,
    closingDua,
  ]);
  const readingMinutes = Math.max(2, Math.round(estimatedWords / 115));

  return {
    id: `kh_${Date.now()}`,
    title: str(obj.title, 'خطبة منبرية موثّقة'),
    subtitle: str(obj.subtitle),
    occasion: meta.occasionLabel,
    durationLabel: meta.durationLabel,
    openingAyah,
    outline: strArr(obj.outline).slice(0, 6),
    openingPraise,
    firstKhutbah,
    sittingPauseNote,
    secondKhutbah,
    closingDua,
    companionDua: str(obj.companionDua) || undefined,
    sources,
    weakReportWarnings: strArr(obj.weakReportWarnings),
    practicalActions: strArr(obj.practicalActions),
    deliveryTips: strArr(obj.deliveryTips).slice(0, 4),
    estimatedWords,
    readingMinutes,
    qualityMode: meta.qualityMode,
    searchFallbackUsed: meta.searchFallbackUsed || false,
    monthFocus: meta.monthFocus,
    createdAtMs: Date.now(),
  };
}

function isQuotaOrRateError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return msg.includes('resource_exhausted') || msg.includes('429') || msg.includes('quota') || msg.includes('rate');
}

function isTransientError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return msg.includes('503') || msg.includes('500') || msg.includes('unavailable') || msg.includes('overloaded') || msg.includes('timeout') || msg.includes('econnreset');
}

export function mapGeminiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  if (lower.includes('api_key') || lower.includes('api key') || lower.includes('permission_denied') || lower.includes('403') || lower.includes('unauthenticated') || lower.includes('401')) {
    return {
      status: 503,
      message:
        'مفتاح خدمة الذكاء الاصطناعي (GEMINI_API_KEY) غير صالح أو غير مفعّل على الخادم. يرجى التحقق منه في إعدادات البيئة في Vercel (Environment Variables) أو لوحة الأسرار ثم إعادة النشر.',
    };
  }
  if (isQuotaOrRateError(err)) {
    return {
      status: 429,
      message: 'تم تجاوز حد الطلبات المؤقت لخدمة الذكاء الاصطناعي. يرجى الانتظار دقيقة واحدة أو إيقاف البحث الحي ثم إعادة المحاولة.',
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 502,
      message: 'تعذّر الوصول إلى نموذج الذكاء الاصطناعي المحدد حالياً. يرجى إعادة المحاولة.',
    };
  }
  return {
    status: 500,
    message: 'تعذّر إتمام الطلب في هذه اللحظة. يرجى المحاولة مرة أخرى.',
  };
}

async function sleep(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

// Circuit breaker: when google_search hits 429 quota limits, skip it briefly so users get fast ~2-4s answers
let searchGroundingCooldownUntil = 0;

function isSearchGroundingAvailable(): boolean {
  return Date.now() >= searchGroundingCooldownUntil;
}

function markSearchGroundingCooldown(err: unknown) {
  if (isQuotaOrRateError(err)) {
    searchGroundingCooldownUntil = Date.now() + 5 * 60_000;
  }
}

const FAST_KHUTBAH_MODEL = 'gemini-3.5-flash-lite';

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return await Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timeout`)), ms)
    ),
  ]);
}

async function runInteractionWithRetry(
  ai: GoogleGenAI,
  params: Parameters<GoogleGenAI['interactions']['create']>[0]
) {
  try {
    return await ai.interactions.create(params);
  } catch (err) {
    if (isTransientError(err)) {
      await sleep(700);
      return await ai.interactions.create(params);
    }
    throw err;
  }
}

export async function generateKhutbahCore(
  rawBody: Record<string, unknown>
): Promise<CoreResult<{ khutbah: KhutbahPayload }>> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      ok: false,
      status: 503,
      error:
        'خدمة إعداد الخطب غير مفعّلة بعد على الخادم. يرجى إضافة المتغير GEMINI_API_KEY في إعدادات Vercel (Settings → Environment Variables) أو لوحة Settings > Secrets ثم إعادة النشر.',
    };
  }

  const topic = typeof rawBody.topic === 'string' ? rawBody.topic.trim().slice(0, 260) : '';
  const occasionKey =
    typeof rawBody.occasion === 'string' && rawBody.occasion in OCCASIONS ? rawBody.occasion : 'friday';
  const toneKey = typeof rawBody.tone === 'string' && rawBody.tone in TONES ? rawBody.tone : 'classic';
  const durationKey =
    typeof rawBody.duration === 'string' && rawBody.duration in DURATIONS ? rawBody.duration : 'medium';
  const monthFocus =
    typeof rawBody.monthFocus === 'string' && rawBody.monthFocus in MONTHS ? rawBody.monthFocus : 'general';
  const extraNotes = typeof rawBody.extraNotes === 'string' ? rawBody.extraNotes.trim().slice(0, 900) : '';
  const introPresetId =
    typeof rawBody.introPresetId === 'string' &&
    ['auto', 'hajah', 'seasons', 'quranic', 'spiritual', 'custom'].includes(rawBody.introPresetId)
      ? rawBody.introPresetId
      : 'auto';
  const customIntro = typeof rawBody.customIntro === 'string' ? rawBody.customIntro.trim().slice(0, 2200) : '';

  const parsedAttachments = buildAttachmentBlocks(rawBody.attachments);
  if (parsedAttachments.error) {
    return { ok: false, status: 400, error: parsedAttachments.error };
  }
  const hasAttachments = parsedAttachments.blocks.length > 0 || parsedAttachments.textNotes.length > 0;

  const requestedMode = rawBody.qualityMode;
  const legacySearchFlag = Boolean(rawBody.useSearchGrounding);
  const qualityMode: KhutbahQualityMode =
    requestedMode === 'fast' || requestedMode === 'scholarly' || requestedMode === 'verified'
      ? requestedMode
      : legacySearchFlag
      ? 'verified'
      : 'fast';

  if (topic.length < 3 && !hasAttachments) {
    return {
      ok: false,
      status: 400,
      error: 'يرجى كتابة موضوع أو عنوان واضح للخطبة، أو إرفاق صورة/ملف للخطبة لتطويرها.',
    };
  }

  const occasionLabel = OCCASIONS[occasionKey];
  const toneLabel = TONES[toneKey];
  const durationLabel = DURATIONS[durationKey];
  const monthLabel = MONTHS[monthFocus];

  const wantSearch = qualityMode === 'verified';
  const useSearch = wantSearch && isSearchGroundingAvailable();
  const thinkingLevel = qualityMode === 'scholarly' ? 'low' : 'minimal';

  const lengthGuidance =
    durationKey === 'short'
      ? 'نحو 550–750 كلمة (3–4 فقرات في الأولى و2 في الثانية).'
      : durationKey === 'long'
      ? 'نحو 1400–1750 كلمة (6–8 فقرات في الأولى و3–4 في الثانية).'
      : 'نحو 900–1200 كلمة (5 فقرات في الأولى و3 في الثانية).';

  const introInstruction =
    customIntro.length > 5
      ? `- **مقدمة الخطيب الخاصة (مهم جداً):** ضع المقدمة التالية في حقل openingPraise مع الحفاظ على روحها ونصها الأصلي (ولا تُغيّر فيها إلا الضبط أو الربط البسيط عند الحاجة لتنسجم بسلاسة تامة مع أول فقرة من الخطبة الأولى):\n"""\n${customIntro}\n"""`
      : `- توجيه المقدمة (openingPraise): ${INTRO_PRESET_GUIDES[introPresetId] || INTRO_PRESET_GUIDES.auto}`;

  const promptText = [
    hasAttachments
      ? 'أرفق الخطيب صوراً أو ملفات لمسودة خطبته أو ملاحظاته؛ اقرأها بدقة وطوّر منها خطبة شرعية متكاملة منسّقة ومحقّقة الأدلة مع الحفاظ على أفكار الخطيب الأساسية وتصحيح ما يلزم:'
      : 'أعدّ خطبة شرعية متكاملة وموثقة بالمصادر الصحيحة وفق المعطيات التالية:',
    topic ? `- الموضوع / التوجيه: ${topic}` : '- الموضوع: استخلص أنسب عنوان بليغ من الملفات المرفقة.',
    `- المناسبة: ${occasionLabel}`,
    `- الأسلوب المطلوب: ${toneLabel}`,
    `- المدة التقريبية: ${durationLabel} — ${lengthGuidance}`,
    `- الموسم / الشهر: ${monthLabel}`,
    introInstruction,
    extraNotes ? `- محاور أو توجيهات إضافية من الخطيب: ${extraNotes}` : '',
    ...parsedAttachments.textNotes,
    useSearch
      ? '- تحقّق عبر البحث من صحة الأحاديث وتخريجها بدقة قبل إدراجها في الخطبة.'
      : '',
    '- أضف openingAyah (آية محورية)، وoutline (محاور الخطبة)، وcompanionDua (دعاء قصير للمصلين)، وdeliveryTips (نصائح إلقاء).',
    '- أجب بصيغة JSON مطابقة للمخطط فقط.',
  ]
    .filter(Boolean)
    .join('\n');

  const inputPayload =
    parsedAttachments.blocks.length > 0
      ? [...parsedAttachments.blocks, { type: 'text' as const, text: promptText }]
      : promptText;

  let searchFallbackUsed = wantSearch && !useSearch;
  let interaction: unknown;

  try {
    const requestPromise = runInteractionWithRetry(ai, {
      model: FAST_KHUTBAH_MODEL,
      system_instruction: KHUTBAH_SYSTEM_INSTRUCTION,
      input: inputPayload,
      store: false,
      generation_config: { thinking_level: thinkingLevel },
      ...(useSearch ? { tools: [{ type: 'google_search' as const }] } : {}),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: KHUTBAH_JSON_SCHEMA,
      },
    });
    interaction = useSearch
      ? await withTimeout(requestPromise, 14_000, 'khutbah search grounding')
      : await requestPromise;
  } catch (err) {
    if (useSearch) {
      markSearchGroundingCooldown(err);
      console.warn('Search grounding failed or timed out, retrying fast without search tool:', err);
      try {
        searchFallbackUsed = true;
        interaction = await runInteractionWithRetry(ai, {
          model: FAST_KHUTBAH_MODEL,
          system_instruction: KHUTBAH_SYSTEM_INSTRUCTION,
          input: inputPayload,
          store: false,
          generation_config: { thinking_level: 'minimal' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: KHUTBAH_JSON_SCHEMA,
          },
        });
      } catch (fallbackErr) {
        console.error('Khutbah fallback generate error:', fallbackErr);
        const mapped = mapGeminiError(fallbackErr);
        return { ok: false, status: mapped.status, error: mapped.message };
      }
    } else {
      console.error('Khutbah generate error:', err);
      const mapped = mapGeminiError(err);
      return { ok: false, status: mapped.status, error: mapped.message };
    }
  }

  const rawText = ((interaction as { output_text?: string })?.output_text || '').trim();
  const parsed = safeParseJsonObject(rawText);
  if (!parsed) {
    return {
      ok: false,
      status: 502,
      error: 'عاد رد غير مكتمل من الخدمة. يرجى إعادة المحاولة.',
    };
  }

  const khutbah = normalizeKhutbahPayload(parsed, {
    occasionLabel,
    durationLabel,
    monthFocus,
    qualityMode: searchFallbackUsed ? 'fast' : qualityMode,
    searchFallbackUsed,
  });
  const webSources = useSearch && !searchFallbackUsed ? extractWebCitations(interaction) : [];

  return {
    ok: true,
    status: 200,
    data: {
      khutbah: {
        ...khutbah,
        webSources,
        status: 'draft',
        introPresetId,
        customIntroUsed: customIntro.length > 5,
      } as KhutbahPayload,
    },
  };
}

export async function refineKhutbahCore(
  rawBody: Record<string, unknown>
): Promise<CoreResult<{ khutbah: KhutbahPayload }>> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      ok: false,
      status: 503,
      error:
        'خدمة تعديل الخطب غير مفعّلة بعد على الخادم. يرجى إضافة GEMINI_API_KEY في إعدادات Vercel أو لوحة Settings > Secrets ثم إعادة النشر.',
    };
  }

  const currentKhutbah = rawBody.khutbah;
  const action = typeof rawBody.action === 'string' ? rawBody.action.trim() : '';
  const customInstruction =
    typeof rawBody.customInstruction === 'string' ? rawBody.customInstruction.trim().slice(0, 450) : '';

  if (!currentKhutbah || typeof currentKhutbah !== 'object') {
    return { ok: false, status: 400, error: 'لا توجد خطبة حالية لتعديلها.' };
  }

  const actionPrompts: Record<string, string> = {
    shorten: 'اختصر الخطبة لتصبح مركّزة وأقصر (5 إلى 7 دقائق) مع الحفاظ على أقوى الأدلة الصحيحة والتخريج.',
    expand: 'وسّع الخطبة وأضف محاور تطبيقية وشواهد قرآنية وحديثية صحيحة لتصبح مناسبة لخطبة موسّعة (18–22 دقيقة).',
    more_evidence: 'عزّز الخطبة بآيات قرآنية وأحاديث صحيحة إضافية مع بيان المصدر الدقيق والدرجة في حقل sources.',
    add_story: 'أضف موقفاً ثابتاً أو قصة صحيحة من السيرة النبوية أو سلف الأمة الموثوقين تخدم الفكرة المحورية.',
    youth_tone: 'أعد صياغة الخطبة بأسلوب تربوي دافئ ومؤثر وقريب من لغة الشباب المعاصر وتحدياتهم دون إخلال بالرصانة.',
    diacritics: 'أضف تشكيلاً عربياً مضبوطاً للآيات والأحاديث والمواضع المهمة ليسهل قراءتها وإلقاؤها على المنبر بدقة.',
    check_authenticity:
      'افحص جميع الأحاديث والآثار والآيات داخل الخطبة بدقة صارمة: احذف أو صحّح أي رواية ضعيفة أو غير ثابتة واستبدلها بأدلة صحيحة متفق عليها، وأضف كل ما استبدلته أو حذّرت منه في weakReportWarnings، وتحقق من أرقام السور والآيات في sources.',
    friday_hook:
      'قوِّ افتتاحية الخطبة الأولى بعنصر تشويق إيماني رصين وربط مباشر بواقع الناس اليومي، وأحكم تسلسل المحاور، واختم الخطبة الثانية بدعاء جامع مؤثر وخطوات عملية لا تُنسى.',
    custom: customInstruction || 'حسّن صياغة الخطبة وأدلتها مع الحفاظ على الأمانة العلمية.',
  };

  const instruction = actionPrompts[action] || actionPrompts.custom;
  const metaSource = currentKhutbah as Record<string, unknown>;

  const prompt = [
    'هذه خطبة سابقة بصيغة JSON:',
    JSON.stringify(currentKhutbah).slice(0, 18000),
    '',
    'المطلوب تعديله بدقة مع الالتزام التام بالأحاديث الصحيحة والمصادر الموثقة:',
    instruction,
    '',
    'أعد إخراج الخطبة الكاملة بصيغة JSON مطابقة للمخطط فقط.',
  ].join('\n');

  try {
    const interaction = await runInteractionWithRetry(ai, {
      model: FAST_KHUTBAH_MODEL,
      system_instruction: KHUTBAH_SYSTEM_INSTRUCTION,
      input: prompt,
      store: false,
      generation_config: { thinking_level: 'minimal' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: KHUTBAH_JSON_SCHEMA,
      },
    });

    const rawText = ((interaction as { output_text?: string })?.output_text || '').trim();
    const parsed = safeParseJsonObject(rawText);
    if (!parsed) {
      return {
        ok: false,
        status: 502,
        error: 'تعذّر تنسيق التعديل في هذه اللحظة. يرجى إعادة المحاولة.',
      };
    }

    const updated = normalizeKhutbahPayload(parsed, {
      occasionLabel: typeof metaSource.occasion === 'string' ? metaSource.occasion : OCCASIONS.friday,
      durationLabel: typeof metaSource.durationLabel === 'string' ? metaSource.durationLabel : DURATIONS.medium,
      monthFocus: typeof metaSource.monthFocus === 'string' ? metaSource.monthFocus : 'general',
      qualityMode:
        metaSource.qualityMode === 'scholarly' || metaSource.qualityMode === 'verified'
          ? metaSource.qualityMode
          : 'fast',
    });

    return { ok: true, status: 200, data: { khutbah: updated } };
  } catch (err) {
    console.error('Khutbah refine error:', err);
    const mapped = mapGeminiError(err);
    return { ok: false, status: mapped.status, error: mapped.message };
  }
}

export async function verifyHadithCore(
  rawBody: Record<string, unknown>
): Promise<CoreResult<{ result: HadithVerificationPayload }>> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      ok: false,
      status: 503,
      error:
        'خدمة التحقق من الأحاديث غير مفعّلة بعد على الخادم. يرجى إضافة GEMINI_API_KEY في إعدادات Vercel أو لوحة Settings > Secrets ثم إعادة النشر.',
    };
  }

  const text = typeof rawBody.text === 'string' ? rawBody.text.trim().slice(0, 700) : '';
  const wantSearch = Boolean(rawBody.useSearchGrounding);
  const useSearch = wantSearch && isSearchGroundingAvailable();

  if (text.length < 6) {
    return {
      ok: false,
      status: 400,
      error: 'يرجى كتابة نص الحديث أو العبارة المراد التحقق منها (6 أحرف على الأقل).',
    };
  }

  const prompt = [
    'افحص النص التالي وحقّق درجته وتخريجه الشرعي بأمانة علمية:',
    `"${text}"`,
    useSearch ? 'استعن بالبحث المباشر للتثبت من التخريج وأقوال المحدثين.' : '',
    'أرجع JSON مطابقاً للمخطط فقط.',
  ]
    .filter(Boolean)
    .join('\n');

  let searchFallbackUsed = wantSearch && !useSearch;
  let interaction: unknown;

  try {
    const requestPromise = runInteractionWithRetry(ai, {
      model: FAST_KHUTBAH_MODEL,
      system_instruction: VERIFY_SYSTEM_INSTRUCTION,
      input: prompt,
      store: false,
      generation_config: { thinking_level: 'minimal' },
      ...(useSearch ? { tools: [{ type: 'google_search' as const }] } : {}),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: VERIFY_HADITH_SCHEMA,
      },
    });
    interaction = useSearch
      ? await withTimeout(requestPromise, 14_000, 'hadith verify search grounding')
      : await requestPromise;
  } catch (err) {
    if (useSearch) {
      markSearchGroundingCooldown(err);
      try {
        searchFallbackUsed = true;
        interaction = await runInteractionWithRetry(ai, {
          model: FAST_KHUTBAH_MODEL,
          system_instruction: VERIFY_SYSTEM_INSTRUCTION,
          input: prompt,
          store: false,
          generation_config: { thinking_level: 'minimal' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: VERIFY_HADITH_SCHEMA,
          },
        });
      } catch (fallbackErr) {
        console.error('Hadith verify fallback error:', fallbackErr);
        const mapped = mapGeminiError(fallbackErr);
        return { ok: false, status: mapped.status, error: mapped.message };
      }
    } else {
      console.error('Hadith verify error:', err);
      const mapped = mapGeminiError(err);
      return { ok: false, status: mapped.status, error: mapped.message };
    }
  }

  const rawText = ((interaction as { output_text?: string })?.output_text || '').trim();
  const parsed = safeParseJsonObject(rawText);
  if (!parsed) {
    return {
      ok: false,
      status: 502,
      error: 'تعذّر إخراج نتيجة التحقق الآن. يرجى إعادة المحاولة.',
    };
  }

  const str = (v: unknown, fallback = '') => (typeof v === 'string' ? v.trim() : fallback);
  const verdict = str(parsed.verdict, 'يحتاج مراجعة متخصصة') as HadithVerificationPayload['verdict'];
  const level = str(parsed.verdictLevel, 'unknown') as HadithVerificationPayload['verdictLevel'];
  const webSources = useSearch && !searchFallbackUsed ? extractWebCitations(interaction) : [];

  return {
    ok: true,
    status: 200,
    data: {
      result: {
        inputText: text,
        verdict,
        verdictLevel: ['authentic', 'acceptable', 'weak', 'fabricated', 'unknown'].includes(level)
          ? level
          : 'unknown',
        summary: str(parsed.summary),
        reference: str(parsed.reference, 'يُراجع في مصادر السنة المعتمدة'),
        scholarsNotes: str(parsed.scholarsNotes),
        minbarAdvice: str(parsed.minbarAdvice),
        authenticAlternative: str(parsed.authenticAlternative) || undefined,
        webSources,
        searchFallbackUsed,
      },
    },
  };
}

export async function transcribeAudioCore(
  rawBody: Record<string, unknown>
): Promise<CoreResult<{ transcript: string }>> {
  const audioAi = getAudioGeminiClient();
  const textAi = getGeminiClient();
  if (!audioAi && !textAi) {
    return {
      ok: false,
      status: 503,
      error:
        'خدمة تحويل الصوت غير مفعّلة بعد على الخادم. يرجى إضافة GEMINI_API_KEY في إعدادات Vercel أو لوحة Settings > Secrets.',
    };
  }

  const dataBase64 = typeof rawBody.dataBase64 === 'string' ? rawBody.dataBase64.trim() : '';
  const rawMime = typeof rawBody.mimeType === 'string' ? rawBody.mimeType : 'audio/webm';
  const mimeType = normalizeAudioMimeType(rawMime);

  if (!dataBase64) {
    return { ok: false, status: 400, error: 'لم يصل أي تسجيل صوتي. يرجى إعادة التسجيل.' };
  }
  if (dataBase64.length > 4_200_000) {
    return { ok: false, status: 400, error: 'مدة التسجيل الصوتي كبيرة جداً. يرجى الاقتصار على دقيقة ونصف كحد أقصى.' };
  }

  const arabicPrompt =
    'فرّغ هذا التسجيل الصوتي باللغة العربية الفصحى أو العامية العربية بالحروف العربية القياسية فقط (يُمنع تماماً استخدام الحروف الأردية أو الفارسية مثل ہ أو ی أو ک). أعد النص المنطوق فقط دون أي مقدمات أو شرح أو علامات تنسيق.';

  let transcript = '';
  let lastError: unknown = null;

  // Primary: dedicated transcription model on v1beta
  if (audioAi) {
    try {
      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
          {
            type: 'audio',
            data: dataBase64,
            mime_type: mimeType,
          },
          {
            type: 'text',
            text: arabicPrompt,
          },
        ],
        store: false,
      });
      transcript = normalizeArabicTranscript((interaction.output_text || '').trim());
    } catch (err) {
      lastError = err;
      console.warn('Primary gemini-3.5-transcribe failed, falling back to gemini-3.5-flash-lite:', err);
    }
  }

  // Fallback: gemini-3.5-flash-lite multimodal audio (handles tricky containers & pure Arabic nicely)
  if (!transcript && textAi) {
    try {
      const interaction = await runInteractionWithRetry(textAi, {
        model: FAST_KHUTBAH_MODEL,
        input: [
          {
            type: 'audio',
            data: dataBase64,
            mime_type: mimeType,
          },
          {
            type: 'text',
            text: arabicPrompt,
          },
        ],
        store: false,
        generation_config: { thinking_level: 'minimal' },
      });
      transcript = normalizeArabicTranscript(
        ((interaction as { output_text?: string })?.output_text || '').trim()
      );
    } catch (fallbackErr) {
      lastError = fallbackErr;
      console.error('Fallback gemini-3.5-flash-lite audio transcribe error:', fallbackErr);
    }
  }

  if (!transcript) {
    if (lastError) {
      const mapped = mapGeminiError(lastError);
      return { ok: false, status: mapped.status, error: mapped.message };
    }
    return {
      ok: false,
      status: 422,
      error: 'لم يُسمع كلام واضح في التسجيل. حاول التحدث بصوت أوضح وأعد المحاولة.',
    };
  }

  return { ok: true, status: 200, data: { transcript } };
}

export async function chatKhutbahCore(
  rawBody: Record<string, unknown>
): Promise<
  CoreResult<{
    reply: string;
    didUpdateKhutbah: boolean;
    khutbah?: KhutbahPayload & { status?: 'draft' | 'finalized'; finalizedAtMs?: number; customIntroUsed?: boolean };
  }>
> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      ok: false,
      status: 503,
      error:
        'محادثة تطوير الخطب غير مفعّلة بعد على الخادم. يرجى إضافة GEMINI_API_KEY في إعدادات Vercel أو لوحة Settings > Secrets.',
    };
  }

  const currentKhutbah =
    rawBody.khutbah && typeof rawBody.khutbah === 'object'
      ? (rawBody.khutbah as Record<string, unknown>)
      : null;
  const userMessage = typeof rawBody.message === 'string' ? rawBody.message.trim().slice(0, 1800) : '';
  const customIntro = typeof rawBody.customIntro === 'string' ? rawBody.customIntro.trim().slice(0, 2200) : '';
  const mode = rawBody.mode === 'mount_intro' || rawBody.mode === 'finalize' ? rawBody.mode : 'chat';

  const parsedAttachments = buildAttachmentBlocks(rawBody.attachments);
  if (parsedAttachments.error) {
    return { ok: false, status: 400, error: parsedAttachments.error };
  }
  const hasAttachments = parsedAttachments.blocks.length > 0 || parsedAttachments.textNotes.length > 0;

  if (!userMessage && !hasAttachments && !customIntro && mode === 'chat') {
    return {
      ok: false,
      status: 400,
      error: 'يرجى كتابة رسالتك أو إرفاق صورة/ملف أو تسجيل صوت.',
    };
  }

  const historyRaw = Array.isArray(rawBody.history) ? rawBody.history.slice(-6) : [];
  const historyText = historyRaw
    .filter((m): m is Record<string, unknown> => Boolean(m) && typeof m === 'object')
    .map((m) => {
      const role = m.role === 'assistant' ? 'المساعد' : 'الخطيب';
      const txt = typeof m.text === 'string' ? m.text.trim().slice(0, 450) : '';
      return txt ? `${role}: ${txt}` : '';
    })
    .filter(Boolean)
    .join('\n');

  let taskDirective = userMessage;
  if (mode === 'mount_intro' && customIntro) {
    taskDirective = [
      'ركّب المقدمة الخاصة التالية للخطيب على الخطبة الحالية في حقل openingPraise، وحافظ على نصها وروحها بدقة، واضبط انتقال أول فقرة في الخطبة الأولى لتنسجم معها بسلاسة دون تكرار للحمد أو البداية:',
      `"""\n${customIntro}\n"""`,
      userMessage ? `توجيه إضافي من الخطيب: ${userMessage}` : '',
      'يجب أن يكون shouldUpdateKhutbah = true.',
    ]
      .filter(Boolean)
      .join('\n');
  } else if (mode === 'finalize') {
    taskDirective = [
      'جهّز النسخة النهائية الكاملة والجاهزة للإلقاء المباشر على المنبر:',
      '- راجع سلاسة الانتقالات بين المقدمة والخطبة الأولى وجلسة الاستراحة والخطبة الثانية والدعاء.',
      '- اضبط تشكيل الآيات القرآنية والأحاديث النبوية والعبارات المنبرية المفتاحية بدقة.',
      '- قوِّ الخاتمة والدعاء الجامع ليكون مهيباً مؤثراً وخالياً من التكلف.',
      '- تأكد من اكتمال المصادر والتنبيهات المنهجية والخطوات العملية ونصائح الإلقاء.',
      '- يجب أن يكون shouldUpdateKhutbah = true، وقدّم في reply ملخصاً مطمئناً وموجزاً بأن الخطبة أصبحت جاهزة ومعتمدة للإلقاء.',
    ].join('\n');
  }

  const promptText = [
    currentKhutbah
      ? `الخطبة الحالية (JSON):\n${JSON.stringify(currentKhutbah).slice(0, 20000)}`
      : 'لا توجد خطبة حالية بعد — إذا طلب المستخدم أو أرفق ملفاً/صورة لخطبة، فأنشئ الخطبة كاملة وضع shouldUpdateKhutbah = true.',
    historyText ? `\nسياق آخر رسائل المحادثة:\n${historyText}` : '',
    ...parsedAttachments.textNotes,
    `\nطلب الخطيب الآن:\n${taskDirective || 'اقرأ المرفق وطوّر منه خطبة شرعية موثّقة.'}`,
    '\nالتزم بإرجاع JSON مطابق للمخطط: reply (رد عربي ودود وموجز)، shouldUpdateKhutbah (منطقي)، وkhutbah (الكائن الكامل المحدّث متى كان shouldUpdateKhutbah = true).',
  ]
    .filter(Boolean)
    .join('\n');

  const inputPayload =
    parsedAttachments.blocks.length > 0
      ? [...parsedAttachments.blocks, { type: 'text' as const, text: promptText }]
      : promptText;

  try {
    const interaction = await runInteractionWithRetry(ai, {
      model: FAST_KHUTBAH_MODEL,
      system_instruction: `${KHUTBAH_SYSTEM_INSTRUCTION}\n\nأنت أيضاً محاور ذكي متواضع يساعد الخطيب في محادثة مستمرة لتعديل خطبته وقراءة صوره وملفاته وتركيب مقدمته الخاصة وإنهاء خطبته بأعلى جودة منبرية.`,
      input: inputPayload,
      store: false,
      generation_config: { thinking_level: 'minimal' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: CHAT_KHUTBAH_SCHEMA,
      },
    });

    const rawText = ((interaction as { output_text?: string })?.output_text || '').trim();
    const parsed = safeParseJsonObject(rawText);
    if (!parsed) {
      return {
        ok: false,
        status: 502,
        error: 'تعذّر تنسيق الرد في هذه اللحظة. يرجى إعادة المحاولة.',
      };
    }

    const reply =
      typeof parsed.reply === 'string' && parsed.reply.trim()
        ? parsed.reply.trim()
        : 'تم تنفيذ طلبك على الخطبة.';
    const shouldUpdate = Boolean(parsed.shouldUpdateKhutbah || mode !== 'chat');
    const khutbahRaw =
      parsed.khutbah && typeof parsed.khutbah === 'object'
        ? (parsed.khutbah as Record<string, unknown>)
        : null;

    if (shouldUpdate && khutbahRaw) {
      const normalized = normalizeKhutbahPayload(khutbahRaw, {
        occasionLabel:
          typeof currentKhutbah?.occasion === 'string' ? currentKhutbah.occasion : OCCASIONS.friday,
        durationLabel:
          typeof currentKhutbah?.durationLabel === 'string' ? currentKhutbah.durationLabel : DURATIONS.medium,
        monthFocus:
          typeof currentKhutbah?.monthFocus === 'string' ? currentKhutbah.monthFocus : 'general',
        qualityMode:
          currentKhutbah?.qualityMode === 'scholarly' || currentKhutbah?.qualityMode === 'verified'
            ? currentKhutbah.qualityMode
            : 'fast',
      });

      const keepId =
        typeof currentKhutbah?.id === 'string' && currentKhutbah.id ? currentKhutbah.id : normalized.id;

      return {
        ok: true,
        status: 200,
        data: {
          reply,
          didUpdateKhutbah: true,
          khutbah: {
            ...normalized,
            id: keepId,
            webSources: Array.isArray(currentKhutbah?.webSources)
              ? (currentKhutbah.webSources as KhutbahWebSourcePayload[])
              : [],
            status: mode === 'finalize' ? 'finalized' : 'draft',
            finalizedAtMs: mode === 'finalize' ? Date.now() : undefined,
            customIntroUsed: mode === 'mount_intro' ? true : Boolean(currentKhutbah?.customIntroUsed),
          },
        },
      };
    }

    return {
      ok: true,
      status: 200,
      data: {
        reply,
        didUpdateKhutbah: false,
      },
    };
  } catch (err) {
    console.error('Khutbah chat error:', err);
    const mapped = mapGeminiError(err);
    return { ok: false, status: mapped.status, error: mapped.message };
  }
}

const ALLOWED_TTS_VOICES = new Set(['Charon', 'Kore', 'Puck', 'Fenrir', 'Zephyr']);
const ALLOWED_TTS_LANGS = new Set(['ar-SA', 'ar-EG']);

interface TtsCacheEntry {
  audioBase64: string;
  mimeType: string;
  truncated: boolean;
}
const ttsServerCache = new Map<string, TtsCacheEntry>();
const MAX_TTS_CACHE_ITEMS = 48;
let studioTtsCooldownUntil = 0;

function trimAtBoundary(input: string, maxChars: number): { text: string; truncated: boolean } {
  const cleaned = input.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxChars) return { text: cleaned, truncated: false };
  const slice = cleaned.slice(0, maxChars);
  const candidates = [
    slice.lastIndexOf('.'),
    slice.lastIndexOf('۔'),
    slice.lastIndexOf('؛'),
    slice.lastIndexOf('!'),
    slice.lastIndexOf('؟'),
    slice.lastIndexOf('،'),
    slice.lastIndexOf(' '),
  ];
  const cut = candidates.find((idx) => idx > maxChars * 0.65) ?? maxChars;
  return { text: slice.slice(0, cut).trim(), truncated: true };
}

function writeTtsCache(key: string, entry: TtsCacheEntry) {
  if (ttsServerCache.size >= MAX_TTS_CACHE_ITEMS) {
    const oldest = ttsServerCache.keys().next().value;
    if (oldest) ttsServerCache.delete(oldest);
  }
  ttsServerCache.set(key, entry);
}

export async function speakTextCore(
  rawBody: Record<string, unknown>
): Promise<CoreResult<{ audioBase64: string; mimeType: string; truncated: boolean; cached?: boolean }>> {
  const audioAi = getAudioGeminiClient();
  if (!audioAi) {
    return {
      ok: false,
      status: 503,
      error:
        'خدمة القراءة الصوتية بالذكاء الاصطناعي غير مفعّلة بعد. يرجى إضافة GEMINI_API_KEY في إعدادات Vercel أو لوحة Settings > Secrets.',
    };
  }

  const rawText = typeof rawBody.text === 'string' ? rawBody.text.trim() : '';
  if (rawText.length < 4) {
    return { ok: false, status: 400, error: 'لا يوجد نص كافٍ للقراءة الصوتية.' };
  }

  // Keep under Vercel's 4.5MB response payload limit (~950 chars ≈ 40-55s WAV).
  const { text, truncated } = trimAtBoundary(rawText, 950);
  const requestedVoice = typeof rawBody.voice === 'string' ? rawBody.voice.trim() : 'Fenrir';
  const voice = ALLOWED_TTS_VOICES.has(requestedVoice) ? requestedVoice : 'Fenrir';
  const requestedLang = typeof rawBody.language === 'string' ? rawBody.language.trim() : 'ar-SA';
  const language = ALLOWED_TTS_LANGS.has(requestedLang) ? requestedLang : 'ar-SA';
  const rawStyle =
    typeof rawBody.style === 'string' && rawBody.style.trim()
      ? rawBody.style.trim().slice(0, 180)
      : 'Warm, serene, natural native Arabic devotional voice with crisp classical articulation, gentle measured pace, soft breathing pauses, and deeply calm spiritual warmth.';
  const requestStudio = rawBody.quality === 'studio' && text.length <= 360;
  const preferStudio = requestStudio && Date.now() >= studioTtsCooldownUntil;

  const cacheKey = `${language}|${voice}|${rawStyle}|${text}`;
  const cachedEntry = ttsServerCache.get(cacheKey);
  if (cachedEntry) {
    return {
      ok: true,
      status: 200,
      data: { ...cachedEntry, cached: true },
    };
  }

  const runTts = async (model: 'gemini-3.8-flash-tts' | 'gemini-3.8-flash-lite-tts') => {
    const interaction = await audioAi.interactions.create({
      model,
      input: [
        {
          type: 'text',
          text,
          annotations: [
            {
              type: 'speech_metadata',
              style: rawStyle,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [{ language, voice }],
      },
      store: false,
    });
    const audioObj = (interaction as { output_audio?: { data?: string; mime_type?: string } })?.output_audio;
    return typeof audioObj?.data === 'string' ? audioObj.data : '';
  };

  try {
    let audioBase64 = '';
    if (preferStudio) {
      try {
        audioBase64 = await runTts('gemini-3.8-flash-tts');
      } catch (studioErr) {
        if (isQuotaOrRateError(studioErr)) {
          // Cool down studio TTS after hitting Free Tier quota so subsequent calls go straight to lite TTS
          studioTtsCooldownUntil = Date.now() + 12 * 60 * 60 * 1000;
        }
        audioBase64 = '';
      }
    }
    if (!audioBase64) {
      try {
        audioBase64 = await runTts('gemini-3.8-flash-lite-tts');
      } catch (firstErr) {
        if (isQuotaOrRateError(firstErr)) {
          return {
            ok: false,
            status: 429,
            error: 'وصلت خدمة القراءة الصوتية للحد اليومي المجاني مؤقتاً. سيتم استخدام الصوت المحلي في المتصفح تلقائياً.',
          };
        }
        if (isTransientError(firstErr)) {
          await sleep(600);
          audioBase64 = await runTts('gemini-3.8-flash-lite-tts');
        } else {
          throw firstErr;
        }
      }
    }

    if (!audioBase64) {
      return {
        ok: false,
        status: 502,
        error: 'لم يصل صوت من خدمة القراءة الذكية. يرجى المحاولة مرة أخرى.',
      };
    }

    const entry: TtsCacheEntry = {
      audioBase64,
      mimeType: 'audio/wav',
      truncated,
    };
    writeTtsCache(cacheKey, entry);

    return {
      ok: true,
      status: 200,
      data: entry,
    };
  } catch (err) {
    console.error('Khutbah TTS error:', err);
    const mapped = mapGeminiError(err);
    return { ok: false, status: mapped.status, error: mapped.message };
  }
}

const IDEAS_JSON_SCHEMA = {
  type: 'object',
  properties: {
    ideas: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'عنوان خطبة بليغ وجذاب من 4 إلى 9 كلمات' },
          angle: { type: 'string', description: 'الفكرة المحورية للخطبة في جملة واضحة' },
          keyEvidence: { type: 'string', description: 'آية قرآنية أو حديث صحيح مخرّج يصلح مفتاحاً للخطبة' },
        },
        required: ['title', 'angle', 'keyEvidence'],
      },
    },
  },
  required: ['ideas'],
};

const REFLECTION_JSON_SCHEMA = {
  type: 'object',
  properties: {
    simpleMeaning: { type: 'string', description: 'معنى ميسّر للآية في جملتين دافئتين واضحتين' },
    eloquenceNote: { type: 'string', description: 'لطيفة بيانية أو تدبّرية لطيفة من الآية' },
    actionStep: { type: 'string', description: 'خطوة عملية يومية بسيطة يطبقها المسلم اليوم' },
    shortDua: { type: 'string', description: 'دعاء قصير مؤثر مستلهم من روح الآية' },
  },
  required: ['simpleMeaning', 'eloquenceNote', 'actionStep', 'shortDua'],
};

const SOCIAL_CARD_JSON_SCHEMA = {
  type: 'object',
  properties: {
    postText: {
      type: 'string',
      description: 'منشور عربي أنيق ومنسّق جاهز للنسخ والمشاركة على واتساب وفيسبوك دون استخدام Markdown نجوم كثيرة',
    },
    hashtags: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: ['postText', 'hashtags'],
};

export interface KhutbahIdeaItem {
  title: string;
  angle: string;
  keyEvidence: string;
}

export interface AyahReflectionItem {
  simpleMeaning: string;
  eloquenceNote: string;
  actionStep: string;
  shortDua: string;
}

export async function assistAiCore(
  rawBody: Record<string, unknown>
): Promise<
  CoreResult<{
    mode: 'ideas' | 'reflection' | 'social_card';
    ideas?: KhutbahIdeaItem[];
    reflection?: AyahReflectionItem;
    postText?: string;
    hashtags?: string[];
  }>
> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      ok: false,
      status: 503,
      error:
        'خدمات الذكاء الاصطناعي غير مفعّلة بعد على الخادم. يرجى إضافة GEMINI_API_KEY في إعدادات Vercel أو لوحة Settings > Secrets.',
    };
  }

  const mode =
    rawBody.mode === 'reflection' || rawBody.mode === 'social_card' ? rawBody.mode : 'ideas';

  try {
    if (mode === 'ideas') {
      const monthKey = typeof rawBody.monthFocus === 'string' ? rawBody.monthFocus : 'general';
      const occasionKey = typeof rawBody.occasion === 'string' ? rawBody.occasion : 'friday';
      const toneKey = typeof rawBody.tone === 'string' ? rawBody.tone : 'classic';
      const hint = typeof rawBody.hint === 'string' ? rawBody.hint.trim().slice(0, 220) : '';

      const prompt = [
        `اقترح 5 عناوين خطب مبتكرة ومؤثرة وموثّقة شرعياً باللغة العربية الفصيحة.`,
        `الموسم: ${MONTHS[monthKey] || MONTHS.general}.`,
        `المناسبة: ${OCCASIONS[occasionKey] || OCCASIONS.friday}.`,
        `الأسلوب: ${TONES[toneKey] || TONES.classic}.`,
        hint ? `اهتمام الخطيب أو تلميحه: ${hint}.` : '',
        'تجنب الأحاديث الضعيفة أو الموضوعة في keyEvidence، واذكر فقط آية قرآنية ثابتة أو حديثاً صحيحاً مخرّجاً في الصحيحين أو السنن المعتبرة.',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await runInteractionWithRetry(ai, {
        model: FAST_KHUTBAH_MODEL,
        system_instruction: KHUTBAH_SYSTEM_INSTRUCTION,
        input: prompt,
        store: false,
        generation_config: { thinking_level: 'minimal' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: IDEAS_JSON_SCHEMA,
        },
      });

      const parsed = safeParseJsonObject(((interaction as { output_text?: string })?.output_text || '').trim());
      const rawIdeas = Array.isArray(parsed?.ideas) ? parsed.ideas : [];
      const ideas: KhutbahIdeaItem[] = rawIdeas
        .filter((it): it is Record<string, unknown> => Boolean(it) && typeof it === 'object')
        .map((it) => ({
          title: typeof it.title === 'string' ? it.title.trim() : '',
          angle: typeof it.angle === 'string' ? it.angle.trim() : '',
          keyEvidence: typeof it.keyEvidence === 'string' ? it.keyEvidence.trim() : '',
        }))
        .filter((it) => it.title.length > 0)
        .slice(0, 5);

      if (ideas.length === 0) {
        return { ok: false, status: 502, error: 'تعذّر توليد العناوين حالياً. يرجى المحاولة مجدداً.' };
      }
      return { ok: true, status: 200, data: { mode: 'ideas', ideas } };
    }

    if (mode === 'reflection') {
      const verseText = typeof rawBody.verseText === 'string' ? rawBody.verseText.trim().slice(0, 600) : '';
      const surahName = typeof rawBody.surahName === 'string' ? rawBody.surahName.trim().slice(0, 80) : '';
      const ayahNumber = Number(rawBody.ayahNumber) || 0;
      if (!verseText) {
        return { ok: false, status: 400, error: 'لم يُحدَّد نص الآية للتدبر.' };
      }

      const prompt = [
        `قدّم بطاقة تدبّر قرآنية هادئة وموثّقة منضبطة بفهم أهل التفسير المعتبرين (كالسعدي وابن كثير والطبري) للآية التالية:`,
        `﴿ ${verseText} ﴾`,
        surahName ? `السورة: ${surahName}${ayahNumber ? ` · الآية ${ayahNumber}` : ''}` : '',
        'اكتب بلغة عربية رقيقة واضحة تمسّ القلب دون تكلف أو إطالة.',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await runInteractionWithRetry(ai, {
        model: FAST_KHUTBAH_MODEL,
        system_instruction:
          'أنت مفسّر ومدبّر قرآني منضبط بكتب التفسير المعتمدة كالسعدي وابن كثير، تجعل القرآن قريباً من القلوب بأسلوب هادئ أمين دون أي تحريف أو مبالغة.',
        input: prompt,
        store: false,
        generation_config: { thinking_level: 'minimal' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: REFLECTION_JSON_SCHEMA,
        },
      });

      const parsed = safeParseJsonObject(((interaction as { output_text?: string })?.output_text || '').trim());
      if (!parsed) {
        return { ok: false, status: 502, error: 'تعذّر تجهيز بطاقة التدبر الآن. حاول مرة أخرى.' };
      }

      const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
      return {
        ok: true,
        status: 200,
        data: {
          mode: 'reflection',
          reflection: {
            simpleMeaning: str(parsed.simpleMeaning),
            eloquenceNote: str(parsed.eloquenceNote),
            actionStep: str(parsed.actionStep),
            shortDua: str(parsed.shortDua),
          },
        },
      };
    }

    // mode === 'social_card'
    const title = typeof rawBody.title === 'string' ? rawBody.title.trim().slice(0, 200) : '';
    const subtitle = typeof rawBody.subtitle === 'string' ? rawBody.subtitle.trim().slice(0, 300) : '';
    const occasion = typeof rawBody.occasion === 'string' ? rawBody.occasion.trim().slice(0, 80) : '';
    const openingAyahText =
      typeof rawBody.openingAyahText === 'string' ? rawBody.openingAyahText.trim().slice(0, 400) : '';
    const openingAyahRef =
      typeof rawBody.openingAyahRef === 'string' ? rawBody.openingAyahRef.trim().slice(0, 120) : '';
    const companionDua =
      typeof rawBody.companionDua === 'string' ? rawBody.companionDua.trim().slice(0, 300) : '';
    const outline = Array.isArray(rawBody.outline)
      ? rawBody.outline
          .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
          .slice(0, 6)
      : [];

    if (!title) {
      return { ok: false, status: 400, error: 'لا توجد خطبة محددة لتحويلها إلى منشور.' };
    }

    const prompt = [
      'حوّل خلاصة الخطبة التالية إلى منشور دعوي أنيق وموجز وجاهز للمشاركة الفورية على واتساب وفيسبوك وتليجرام:',
      `العنوان: ${title}`,
      occasion ? `المناسبة: ${occasion}` : '',
      subtitle ? `الفكرة المحورية: ${subtitle}` : '',
      openingAyahText ? `الآية الافتتاحية: ﴿ ${openingAyahText} ﴾ (${openingAyahRef})` : '',
      outline.length ? `المحاور:\n- ${outline.join('\n- ')}` : '',
      companionDua ? `الدعاء القصير: ${companionDua}` : '',
      'استخدم فواصل أسطر واضحة وإيموجي هادئة جداً ومناسبة دون مبالغة، واختم بجملة دعوية طيبة. أعد أيضاً 4 وسوم (hashtags) عربية مناسبة بدون رمز #.',
    ]
      .filter(Boolean)
      .join('\n');

    const interaction = await runInteractionWithRetry(ai, {
      model: FAST_KHUTBAH_MODEL,
      system_instruction:
        'أنت محرّر محتوى دعوي إسلامي راقٍ، تحوّل الخطب الموثقة إلى رسائل قصيرة أنيقة تليق بالمشاركة في المساجد ومجموعات العائلة والأصدقاء.',
      input: prompt,
      store: false,
      generation_config: { thinking_level: 'minimal' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: SOCIAL_CARD_JSON_SCHEMA,
      },
    });

    const parsed = safeParseJsonObject(((interaction as { output_text?: string })?.output_text || '').trim());
    const postText = typeof parsed?.postText === 'string' ? parsed.postText.trim() : '';
    const hashtags = Array.isArray(parsed?.hashtags)
      ? parsed.hashtags
          .filter((h): h is string => typeof h === 'string' && h.trim().length > 0)
          .map((h) => h.trim().replace(/^#+/, ''))
          .slice(0, 5)
      : [];

    if (!postText) {
      return { ok: false, status: 502, error: 'تعذّر تجهيز المنشور حالياً. يرجى المحاولة مجدداً.' };
    }

    return {
      ok: true,
      status: 200,
      data: { mode: 'social_card', postText, hashtags },
    };
  } catch (err) {
    console.error('Assist AI error:', err);
    const mapped = mapGeminiError(err);
    return { ok: false, status: mapped.status, error: mapped.message };
  }
}

export interface SmartAssistantResponse {
  answer: string;
  verificationStatus: 'verified_high' | 'verified_medium' | 'needs_review' | 'caution_weak';
  verificationLabel: string;
  checkedPoints: string[];
  sourcesMentioned: string[];
  authenticAlternative?: string;
  caveat: string;
  followUps: string[];
  webSources: KhutbahWebSourcePayload[];
  searchUsed: boolean;
  searchFallbackUsed?: boolean;
}

export interface KhutbahAuditResponse {
  score: number;
  readinessLabel: string;
  summary: string;
  strengths: string[];
  issues: string[];
  suggestions: string[];
}

const SMART_ASSISTANT_SCHEMA = {
  type: 'object',
  properties: {
    answer: {
      type: 'string',
      description: 'إجابة عربية فصيحة واضحة ومنظمة ومباشرة تجيب السائل بأمانة علمية.',
    },
    verificationStatus: {
      type: 'string',
      enum: ['verified_high', 'verified_medium', 'needs_review', 'caution_weak'],
    },
    verificationLabel: {
      type: 'string',
      description: 'وسم قصير مثل: موثّق ومتحقق منه / مسألة خلافية معتبرة / يحتاج مراجعة متخصصة / تنبيه: غير دقيق أو ضعيف',
    },
    checkedPoints: {
      type: 'array',
      items: { type: 'string' },
      description: '2 إلى 4 نقاط تحقق مقتضبة تشرح كيف تم فحص الآية أو الحديث أو الحكم.',
    },
    sourcesMentioned: {
      type: 'array',
      items: { type: 'string' },
      description: 'المصادر الشرعية أو العلمية المعتمدة (السورة والآية، الصحيحين، كتب التجويد أو الفقه).',
    },
    authenticAlternative: {
      type: 'string',
      description: 'بديل صحيح موثق عند التحذير من حديث ضعيف أو معلومة خاطئة (اختياري).',
    },
    caveat: {
      type: 'string',
      description: 'تنبيه أمانة علمية موجز يبيّن حدود التحقق الآلي ومتى يُرجع لدار الإفتاء أو العلماء.',
    },
    followUps: {
      type: 'array',
      items: { type: 'string' },
      description: '2 إلى 3 أسئلة متابعة قصيرة مفيدة للسائل.',
    },
  },
  required: [
    'answer',
    'verificationStatus',
    'verificationLabel',
    'checkedPoints',
    'sourcesMentioned',
    'caveat',
    'followUps',
  ],
};

const KHUTBAH_AUDIT_SCHEMA = {
  type: 'object',
  properties: {
    score: { type: 'integer', description: 'تقييم من 0 إلى 100 لجودة الخطبة وجاهزيتها وتوثيقها.' },
    readinessLabel: { type: 'string', description: 'مثال: جاهزة للإلقاء / جيدة وتحتاج مراجعة يسيرة / تحتاج تقوية الأدلة' },
    summary: { type: 'string', description: 'ملخص موضوعي في جملتين.' },
    strengths: { type: 'array', items: { type: 'string' } },
    issues: { type: 'array', items: { type: 'string' } },
    suggestions: { type: 'array', items: { type: 'string' } },
  },
  required: ['score', 'readinessLabel', 'summary', 'strengths', 'issues', 'suggestions'],
};

const SMART_ASSISTANT_SYSTEM_INSTRUCTION = `أنت «مساعد مشكاة الذكي»، عالم باحث ومحقّق رصين ضمن منصة «مشكاة» للقرآن الكريم.
مهمتك مساعدة المستخدم في:
1. الإجابة على أسئلة القرآن الكريم، التفسير الميسر، أحكام التجويد ومخارج الحروف برواية حفص عن عاصم، الفقه الميسر، العقيدة، السيرة، الحديث، واستخدام أقسام منصة مشكاة.
2. التحقق الصارم والأمين من صحة الآيات والأحاديث والمعلومات الدينية والإجابات التي يلصقها المستخدم.

ضوابط الأمانة العلمية (غير قابلة للتجاوز):
- لا تجزم أبداً بنسبة 100% أو تصدر فتوى قطعية ملزمة في نوازل أو أحوال شخصية خاصة — بل بيّن الراجح مع ذكر الخلاف المعتبر إن وُجد، ووجّه لدار الإفتاء أو عالم مختص عند الحاجة.
- عند ذكر آية قرآنية اكتبها صحيحة بين قوسين مزهرين ﴿ ... ﴾ مع اسم السورة ورقم الآية بدقة.
- لا تختلق حديثاً ولا رقم حديث ولا مصدراً. إن لم تتثبت من صحة رواية فاختر verificationStatus = "needs_review" بصدق.
- إذا كان النص المراد التحقق منه حديثاً ضعيفاً أو موضوعاً أو معلومة مغلوطة فاختر "caution_weak" وقدّم البديل الصحيح في authenticAlternative.
- أجب باللغة العربية الواضحة المريحة الهادئة دون تطويل ممل، وأرجع JSON صالحاً يطابق المخطط فقط.`;

export async function auditKhutbahCore(
  rawBody: Record<string, unknown>
): Promise<CoreResult<{ audit: KhutbahAuditResponse }>> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      ok: false,
      status: 503,
      error: 'خدمة تدقيق الخطب غير مفعّلة بعد على الخادم.',
    };
  }

  const khutbah = rawBody.khutbah;
  if (!khutbah || typeof khutbah !== 'object') {
    return { ok: false, status: 400, error: 'لا توجد خطبة حالية لفحصها.' };
  }

  const prompt = [
    'افحص الخطبة التالية بدقة علمية ومنبرية صارمة وقدّم تقريراً موضوعياً:',
    '1. مدى سلامة الاستدلال القرآني وصحة أرقام السور والآيات.',
    '2. التحقق من الأحاديث والروايات والتنبيه على أي رواية ضعيفة أو مرسلة أو غير ثابتة.',
    '3. جودة البناء والانتقال بين المقدمة والخطبة الأولى والاستراحة والثانية والدعاء.',
    '4. ملاءمة اللغة للإلقاء على المنبر ووضوح الخطوات العملية.',
    '',
    JSON.stringify(khutbah).slice(0, 18000),
    '',
    'أرجع JSON مطابقاً للمخطط فقط.',
  ].join('\n');

  try {
    const interaction = await runInteractionWithRetry(ai, {
      model: FAST_KHUTBAH_MODEL,
      system_instruction: KHUTBAH_SYSTEM_INSTRUCTION,
      input: prompt,
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: KHUTBAH_AUDIT_SCHEMA,
      },
    });

    const parsed = safeParseJsonObject(((interaction as { output_text?: string })?.output_text || '').trim());
    if (!parsed) {
      return { ok: false, status: 502, error: 'تعذّر إخراج تقرير الفحص الآن.' };
    }

    const num = Number(parsed.score);
    const score = Number.isFinite(num) ? Math.max(0, Math.min(100, Math.round(num))) : 80;
    const str = (v: unknown, fb = '') => (typeof v === 'string' && v.trim() ? v.trim() : fb);
    const arr = (v: unknown) =>
      Array.isArray(v)
        ? v.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).map((x) => x.trim()).slice(0, 6)
        : [];

    return {
      ok: true,
      status: 200,
      data: {
        audit: {
          score,
          readinessLabel: str(parsed.readinessLabel, 'جيدة وجاهزة للمراجعة الأخيرة'),
          summary: str(parsed.summary),
          strengths: arr(parsed.strengths),
          issues: arr(parsed.issues),
          suggestions: arr(parsed.suggestions),
        },
      },
    };
  } catch (err) {
    console.error('Khutbah audit error:', err);
    const mapped = mapGeminiError(err);
    return { ok: false, status: mapped.status, error: mapped.message };
  }
}

export async function smartAssistantCore(
  rawBody: Record<string, unknown>
): Promise<CoreResult<{ result: SmartAssistantResponse }>> {
  if (rawBody.action === 'audit_khutbah') {
    return auditKhutbahCore(rawBody) as unknown as CoreResult<{ result: SmartAssistantResponse }>;
  }

  const ai = getGeminiClient();
  if (!ai) {
    return {
      ok: false,
      status: 503,
      error:
        'المساعد الذكي غير مفعّل بعد على الخادم. يرجى إضافة GEMINI_API_KEY في إعدادات البيئة ثم إعادة النشر.',
    };
  }

  const question = typeof rawBody.question === 'string' ? rawBody.question.trim().slice(0, 1600) : '';
  const rawMode = rawBody.mode;
  const mode: 'ask' | 'verify' | 'ayah_study' =
    rawMode === 'verify' || rawMode === 'ayah_study' ? rawMode : 'ask';
  const wantSearch = Boolean(rawBody.useSearchGrounding);
  const useSearch = wantSearch && isSearchGroundingAvailable();
  const pageContext = typeof rawBody.pageContext === 'string' ? rawBody.pageContext.trim().slice(0, 120) : '';

  // Optional single image attachment (for reading hadith screenshots / Quran pages / questions)
  const rawAttachment =
    rawBody.attachment && typeof rawBody.attachment === 'object'
      ? (rawBody.attachment as Record<string, unknown>)
      : null;
  let imageBlock: { type: 'image'; mime_type: string; data: string } | null = null;
  if (rawAttachment) {
    const mime = typeof rawAttachment.mimeType === 'string' ? rawAttachment.mimeType.trim().toLowerCase() : '';
    const data = typeof rawAttachment.dataBase64 === 'string' ? rawAttachment.dataBase64.trim() : '';
    const allowedMimes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    if (allowedMimes.has(mime) && data.length > 0 && data.length <= 3_000_000) {
      imageBlock = { type: 'image', mime_type: mime, data };
    } else if (data.length > 3_000_000) {
      return { ok: false, status: 400, error: 'حجم الصورة كبير جداً. يرجى اختيار صورة أصغر.' };
    }
  }

  if (question.length < 2 && !imageBlock) {
    return { ok: false, status: 400, error: 'يرجى كتابة سؤالك أو إرفاق صورة للتحقق منها.' };
  }

  const historyRaw = Array.isArray(rawBody.history) ? rawBody.history.slice(-6) : [];
  const historyText = historyRaw
    .filter((m): m is Record<string, unknown> => Boolean(m) && typeof m === 'object')
    .map((m) => {
      const role = m.role === 'assistant' ? 'المساعد' : 'السائل';
      const txt = typeof m.text === 'string' ? m.text.trim().slice(0, 420) : '';
      return txt ? `${role}: ${txt}` : '';
    })
    .filter(Boolean)
    .join('\n');

  const modeDirective =
    mode === 'verify'
      ? 'وضع التحقق والتدقيق العلمي: افحص المعلومة أو الإجابة أو الحديث أو الصورة التالية بأمانة تامة، وبيّن صحتها أو ضعفها وتخريجها والمصادر الموثوقة، مع تقديم البديل الصحيح عند التحذير:'
      : mode === 'ayah_study'
      ? 'وضع تحليل الآية القرآنية: اكتب إجابة منظمة وجميلة تتضمن: (1) التفسير الميسّر للآية، (2) أبرز أحكام التجويد برواية حفص عن عاصم في كلماتها، (3) لطيفة بيانية أو إعرابية ميسّرة، (4) عمل اليوم أو الفائدة الإيمانية ودعاء قصير:'
      : 'أجب عن سؤال المستخدم التالي بدقة وتواضع علمي وتنظيم مريح مع ذكر الأدلة والمصادر:';

  const promptParts = [
    modeDirective,
    pageContext ? `القسم الحالي للمستخدم داخل منصة مشكاة: ${pageContext}` : '',
    historyText ? `سياق آخر الرسائل:\n${historyText}` : '',
    question
      ? `\nالنص / السؤال:\n"""\n${question}\n"""`
      : '\nاقرأ الصورة المرفقة بعناية، واستخرج النص الديني أو الحديث أو الآية الواردة فيها ثم افحصها وأجب بأمانة علمية.',
    useSearch
      ? '\nاستعن بالبحث المباشر في المصادر الموثوقة (الدرر السنية، إسلام ويب، مجمع الملك فهد، المكتبة الشاملة) لتوثيق الإجابة.'
      : '',
    '\nأرجع JSON صالحاً يطابق المخطط فقط.',
  ]
    .filter(Boolean)
    .join('\n');

  const inputPayload = imageBlock
    ? [imageBlock, { type: 'text' as const, text: promptParts }]
    : promptParts;

  let searchFallbackUsed = wantSearch && !useSearch;
  let interaction: unknown;
  const thinkingLevel = mode === 'ask' && !imageBlock ? 'minimal' : 'low';
  const fastModel = 'gemini-3.5-flash-lite';

  try {
    const requestPromise = runInteractionWithRetry(ai, {
      model: fastModel,
      system_instruction: SMART_ASSISTANT_SYSTEM_INSTRUCTION,
      input: inputPayload,
      store: false,
      generation_config: { thinking_level: thinkingLevel },
      ...(useSearch ? { tools: [{ type: 'google_search' as const }] } : {}),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: SMART_ASSISTANT_SCHEMA,
      },
    });
    if (useSearch) {
      interaction = await Promise.race([
        requestPromise,
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('search grounding timeout')), 14_000)
        ),
      ]);
    } else {
      interaction = await requestPromise;
    }
  } catch (err) {
    if (useSearch) {
      markSearchGroundingCooldown(err);
      console.warn('Smart assistant search grounding failed, retrying fast without search:', err);
      try {
        searchFallbackUsed = true;
        interaction = await runInteractionWithRetry(ai, {
          model: fastModel,
          system_instruction: SMART_ASSISTANT_SYSTEM_INSTRUCTION,
          input: inputPayload,
          store: false,
          generation_config: { thinking_level: 'minimal' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: SMART_ASSISTANT_SCHEMA,
          },
        });
      } catch (fallbackErr) {
        console.error('Smart assistant fallback error:', fallbackErr);
        const mapped = mapGeminiError(fallbackErr);
        return { ok: false, status: mapped.status, error: mapped.message };
      }
    } else {
      // Secondary fallback without strict JSON schema in case lite schema failed transiently
      try {
        console.warn('Smart assistant fast JSON failed, retrying concise prose:', err);
        interaction = await runInteractionWithRetry(ai, {
          model: fastModel,
          system_instruction: SMART_ASSISTANT_SYSTEM_INSTRUCTION,
          input: inputPayload,
          store: false,
          generation_config: { thinking_level: 'minimal' },
        });
      } catch (secondaryErr) {
        console.error('Smart assistant error:', secondaryErr);
        const mapped = mapGeminiError(secondaryErr);
        return { ok: false, status: mapped.status, error: mapped.message };
      }
    }
  }

  const rawText = ((interaction as { output_text?: string })?.output_text || '').trim();
  const parsed = safeParseJsonObject(rawText);
  if (!parsed) {
    // Graceful plain-text fallback if model returned prose instead of strict JSON
    if (rawText.length > 20) {
      const webSources = useSearch && !searchFallbackUsed ? extractWebCitations(interaction) : [];
      return {
        ok: true,
        status: 200,
        data: {
          result: {
            answer: rawText.slice(0, 3500),
            verificationStatus: 'verified_medium',
            verificationLabel: 'مرجّح ويُستحسن المراجعة',
            checkedPoints: ['تمت صياغة الإجابة مباشرة؛ يُنصح بمراجعة المصادر الرسمية عند المسائل التفصيلية.'],
            sourcesMentioned: [],
            caveat: 'هذا المساعد أداة معرفية مساعدة ولا يُغني عن سؤال دار الإفتاء أو العلماء المتخصصين.',
            followUps: [],
            webSources,
            searchUsed: useSearch && !searchFallbackUsed,
            searchFallbackUsed,
          },
        },
      };
    }
    return {
      ok: false,
      status: 502,
      error: 'تعذّر إخراج الإجابة الآن. يرجى إعادة المحاولة.',
    };
  }

  const str = (v: unknown, fb = '') => (typeof v === 'string' && v.trim() ? v.trim() : fb);
  const arr = (v: unknown, max = 5) =>
    Array.isArray(v)
      ? v.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).map((x) => x.trim()).slice(0, max)
      : [];

  const rawStatus = str(parsed.verificationStatus, 'verified_medium');
  const verificationStatus: SmartAssistantResponse['verificationStatus'] =
    rawStatus === 'verified_high' ||
    rawStatus === 'verified_medium' ||
    rawStatus === 'needs_review' ||
    rawStatus === 'caution_weak'
      ? rawStatus
      : 'verified_medium';

  const defaultLabelByStatus: Record<SmartAssistantResponse['verificationStatus'], string> = {
    verified_high: 'موثّق ومتحقق منه',
    verified_medium: 'مرجّح / فيه خلاف معتبر',
    needs_review: 'يحتاج مراجعة متخصصة',
    caution_weak: 'تنبيه: ضعيف أو غير دقيق',
  };

  const webSources = useSearch && !searchFallbackUsed ? extractWebCitations(interaction) : [];

  return {
    ok: true,
    status: 200,
    data: {
      result: {
        answer: str(parsed.answer),
        verificationStatus,
        verificationLabel: str(parsed.verificationLabel, defaultLabelByStatus[verificationStatus]),
        checkedPoints: arr(parsed.checkedPoints, 4),
        sourcesMentioned: arr(parsed.sourcesMentioned, 6),
        authenticAlternative: str(parsed.authenticAlternative) || undefined,
        caveat: str(
          parsed.caveat,
          'هذه الإجابة مساعدة علمية وليست فتوى شرعية ملزمة؛ يُنصح بمراجعة أهل العلم أو دار الإفتاء في النوازل والأحوال الخاصة.'
        ),
        followUps: arr(parsed.followUps, 3),
        webSources,
        searchUsed: useSearch && !searchFallbackUsed,
        searchFallbackUsed,
      },
    },
  };
}


