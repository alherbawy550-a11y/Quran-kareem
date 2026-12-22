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

// Lightweight per-IP rate limiter for long-running server environments
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimitByKey(ipKey: string, maxPerMinute = 18): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(ipKey);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(ipKey, { count: 1, resetAt: now + 60_000 });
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

async function runInteractionWithRetry(
  ai: GoogleGenAI,
  params: Parameters<GoogleGenAI['interactions']['create']>[0]
) {
  try {
    return await ai.interactions.create(params);
  } catch (err) {
    if (isTransientError(err)) {
      await sleep(900);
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
  const extraNotes = typeof rawBody.extraNotes === 'string' ? rawBody.extraNotes.trim().slice(0, 700) : '';

  const requestedMode = rawBody.qualityMode;
  const legacySearchFlag = Boolean(rawBody.useSearchGrounding);
  const qualityMode: KhutbahQualityMode =
    requestedMode === 'fast' || requestedMode === 'scholarly' || requestedMode === 'verified'
      ? requestedMode
      : legacySearchFlag
      ? 'verified'
      : 'fast';

  if (topic.length < 3) {
    return {
      ok: false,
      status: 400,
      error: 'يرجى كتابة موضوع أو عنوان واضح للخطبة (3 أحرف على الأقل).',
    };
  }

  const occasionLabel = OCCASIONS[occasionKey];
  const toneLabel = TONES[toneKey];
  const durationLabel = DURATIONS[durationKey];
  const monthLabel = MONTHS[monthFocus];

  const useSearch = qualityMode === 'verified';
  const thinkingLevel = qualityMode === 'scholarly' ? 'low' : 'minimal';

  const lengthGuidance =
    durationKey === 'short'
      ? 'نحو 550–750 كلمة (3–4 فقرات في الأولى و2 في الثانية).'
      : durationKey === 'long'
      ? 'نحو 1400–1750 كلمة (6–8 فقرات في الأولى و3–4 في الثانية).'
      : 'نحو 900–1200 كلمة (5 فقرات في الأولى و3 في الثانية).';

  const prompt = [
    'أعدّ خطبة شرعية متكاملة وموثقة بالمصادر الصحيحة وفق المعطيات التالية:',
    `- الموضوع: ${topic}`,
    `- المناسبة: ${occasionLabel}`,
    `- الأسلوب المطلوب: ${toneLabel}`,
    `- المدة التقريبية: ${durationLabel} — ${lengthGuidance}`,
    `- الموسم / الشهر: ${monthLabel}`,
    extraNotes ? `- محاور أو توجيهات إضافية من الخطيب: ${extraNotes}` : '',
    useSearch
      ? '- تحقّق عبر البحث من صحة الأحاديث وتخريجها بدقة قبل إدراجها في الخطبة.'
      : '',
    '- أضف openingAyah (آية محورية)، وoutline (محاور الخطبة)، وcompanionDua (دعاء قصير للمصلين)، وdeliveryTips (نصائح إلقاء).',
    '- أجب بصيغة JSON مطابقة للمخطط فقط.',
  ]
    .filter(Boolean)
    .join('\n');

  let searchFallbackUsed = false;
  let interaction: unknown;

  try {
    interaction = await runInteractionWithRetry(ai, {
      model: 'gemini-helium',
      system_instruction: KHUTBAH_SYSTEM_INSTRUCTION,
      input: prompt,
      store: false,
      generation_config: { thinking_level: thinkingLevel },
      ...(useSearch ? { tools: [{ type: 'google_search' as const }] } : {}),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: KHUTBAH_JSON_SCHEMA,
      },
    });
  } catch (err) {
    // Graceful fallback: if live search grounding hits quota or fails, regenerate without search so the user gets a fast verified sermon
    if (useSearch) {
      console.warn('Search grounding failed, retrying without search tool:', err);
      try {
        searchFallbackUsed = true;
        interaction = await runInteractionWithRetry(ai, {
          model: 'gemini-helium',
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
    data: { khutbah: { ...khutbah, webSources } },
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
      model: 'gemini-helium',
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
  const useSearch = Boolean(rawBody.useSearchGrounding);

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

  let searchFallbackUsed = false;
  let interaction: unknown;

  try {
    interaction = await runInteractionWithRetry(ai, {
      model: 'gemini-helium',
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
  } catch (err) {
    if (useSearch) {
      try {
        searchFallbackUsed = true;
        interaction = await runInteractionWithRetry(ai, {
          model: 'gemini-helium',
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
