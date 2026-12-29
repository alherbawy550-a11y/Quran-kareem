export type AlertPrayerKey = 'Fajr' | 'Dhuhr' | 'Asr' | 'Maghrib' | 'Isha';

export type AdhanVoiceId = 'alafasy' | 'alafasy2' | 'nafees' | 'turkey' | 'chime';

export type SalawatMode = 'both' | 'salawat' | 'adhkar';

export interface AdhanVoiceOption {
  id: AdhanVoiceId;
  label: string;
  subtitle: string;
  url: string;
}

export const ADHAN_VOICES: AdhanVoiceOption[] = [
  {
    id: 'alafasy',
    label: 'الشيخ مشاري راشد العفاسي',
    subtitle: 'أذان خاشع بصوت الشيخ العفاسي',
    url: 'https://cdn.aladhan.com/audio/adhans/a4.mp3',
  },
  {
    id: 'nafees',
    label: 'القارئ أحمد النفيس',
    subtitle: 'أذان نديّ بصوت أحمد النفيس',
    url: 'https://cdn.aladhan.com/audio/adhans/a1.mp3',
  },
  {
    id: 'alafasy2',
    label: 'الشيخ مشاري العفاسي (هادئ)',
    subtitle: 'تسجيل ثانٍ هادئ للأذان',
    url: 'https://cdn.aladhan.com/audio/adhans/a7.mp3',
  },
  {
    id: 'turkey',
    label: 'حافظ مصطفى أوزجان',
    subtitle: 'أذان بالمقام التركي الهادئ',
    url: 'https://cdn.aladhan.com/audio/adhans/a2.mp3',
  },
  {
    id: 'chime',
    label: 'نغمة تنبيه هادئة فقط',
    subtitle: 'تعمل حتى بدون اتصال بالإنترنت',
    url: '',
  },
];

export interface PrayerAlertSettings {
  enabled: boolean;
  preAlert10m: boolean;
  chimeEnabled: boolean;
  adhanVoiceId: AdhanVoiceId;
  adhanVolume: number; // 0..1
  prayers: Record<AlertPrayerKey, boolean>;
}

export type DhikrVoiceId = 'Fenrir' | 'Charon' | 'Kore' | 'Zephyr' | 'Puck';

export interface DhikrVoiceOption {
  id: DhikrVoiceId;
  label: string;
  subtitle: string;
  language: 'ar-SA' | 'ar-EG';
  style: string;
}

export const DHIKR_VOICES: DhikrVoiceOption[] = [
  {
    id: 'Fenrir',
    label: 'صوت هادئ ودافئ (مُوصى به)',
    subtitle: 'نبرة عربية رجالية متزنة وواضحة ومريحة للأذن',
    language: 'ar-SA',
    style:
      'Warm, calm, deeply serene classical Arabic male voice reciting Islamic dhikr slowly and clearly with soft breathing pauses, natural human warmth, no robotic tone.',
  },
  {
    id: 'Charon',
    label: 'صوت وقور وعميق',
    subtitle: 'نبرة فصحى عميقة مناسبة للصلاة على النبي ﷺ والأذكار',
    language: 'ar-SA',
    style:
      'Deep, dignified, gentle classical Arabic male voice speaking reverently at a calm unhurried pace with crystal-clear articulation and warm natural resonance.',
  },
  {
    id: 'Kore',
    label: 'صوت رقيق ومطمئن',
    subtitle: 'نبرة عربية نسائية هادئة ومريحة قبل النوم',
    language: 'ar-SA',
    style:
      'Soft, gentle, soothing classical Arabic female voice reciting Islamic remembrance calmly with clear pronunciation and peaceful warmth.',
  },
  {
    id: 'Zephyr',
    label: 'صوت نديّ وصافٍ',
    subtitle: 'نبرة واضحة خفيفة بلهجة عربية سلسة',
    language: 'ar-EG',
    style:
      'Clear, gentle, warm Arabic voice with natural unhurried rhythm, soothing calm tone, and crisp articulation for spiritual reminders.',
  },
  {
    id: 'Puck',
    label: 'صوت حيوي وواضح',
    subtitle: 'نبرة مشرقة لطيفة ومفهومة للتذكيرات اليومية',
    language: 'ar-EG',
    style:
      'Friendly, clear, gentle warm Arabic male voice speaking calmly and respectfully with natural human cadence.',
  },
];

export interface SalawatReminderSettings {
  enabled: boolean;
  intervalMinutes: 1 | 3 | 4 | 5 | 10 | 15 | 30 | 60;
  mode: SalawatMode;
  voiceEnabled: boolean;
  chimeEnabled: boolean;
  voiceId: DhikrVoiceId;
  voiceVolume: number; // 0.2..1
  pauseDuringVideo: boolean;
  dailyCount: number;
  dateKey: string;
}

export interface PrayerCalcPrefs {
  methodOverride: number | 'auto';
  school: 0 | 1; // 0 = الشافعي/المالكي/الحنبلي, 1 = الحنفي
  offsetMinutes: number; // -120 .. +120 للتوقيت الصيفي أو الضبط الدقيق مع أذان المسجد
}

export const PRAYER_ALERT_STORAGE_KEY = 'mishkat_prayer_alerts_v1';
export const PRAYER_CACHE_STORAGE_KEY = 'mishkat_prayer_cache_v2';
export const PRAYER_CALC_STORAGE_KEY = 'mishkat_prayer_calc_v1';
export const SALAWAT_STORAGE_KEY_V1 = 'mishkat_salawat_reminder_v1';
export const SALAWAT_STORAGE_KEY_V2 = 'mishkat_salawat_reminder_v2';
export const SALAWAT_STORAGE_KEY_V3 = 'mishkat_salawat_reminder_v3';
export const SALAWAT_STORAGE_KEY = 'mishkat_salawat_reminder_v4';
export const SALAWAT_LAST_FIRED_KEY = 'mishkat_salawat_last_fired_v1';
export const FIRED_ALERTS_KEY = 'mishkat_fired_alerts_v1';

// Carefully vocalized Arabic phrases so TTS pronounces every syllable accurately and warmly
export const SALAWAT_PHRASES: string[] = [
  'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ، وَعَلَى آلِهِ وَصَحْبِهِ أَجْمَعِينَ.',
  'صَلِّ عَلَى الْحَبِيبِ الْمُصْطَفَى مُحَمَّدٍ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ.',
  'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ، كَمَا صَلَّيْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ، إِنَّكَ حَمِيدٌ مَجِيدٌ.',
  'مَنْ صَلَّى عَلَيَّ صَلَاةً صَلَّى اللَّهُ عَلَيْهِ بِهَا عَشْرًا. اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ.',
];

export const ADHKAR_PHRASES: string[] = [
  'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ.',
  'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ، حَمْدًا كَثِيرًا طَيِّبًا مُبَارَكًا فِيهِ.',
  'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.',
  'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ الَّذِي لَا إِلَهَ إِلَّا هُوَ الْحَيَّ الْقَيُّومَ وَأَتُوبُ إِلَيْهِ.',
  'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ الْعَلِيِّ الْعَظِيمِ.',
  'سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ.',
  'اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي.',
  'يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ، أَصْلِحْ لِي شَأْنِي كُلَّهُ.',
  'حَسْبِيَ اللَّهُ لَا إِلَهَ إِلَّا هُوَ، عَلَيْهِ تَوَكَّلْتُ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ.',
  'رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ نَبِيًّا.',
  'اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْمًا نَافِعًا، وَرِزْقًا طَيِّبًا، وَعَمَلًا مُتَقَبَّلًا.',
  'لَا إِلَهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنْتُ مِنَ الظَّالِمِينَ.',
];

export interface QuickAdhkarSet {
  id: 'sabah' | 'masa' | 'after_prayer' | 'salawat_full';
  label: string;
  subtitle: string;
  spokenText: string;
}

export const QUICK_ADHKAR_SETS: QuickAdhkarSet[] = [
  {
    id: 'sabah',
    label: 'أذكار الصباح',
    subtitle: 'مختصر مأثور لبداية اليوم',
    spokenText:
      'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ. اللَّهُمَّ بِكَ أَصْبَحْنَا وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا وَبِكَ نَمُوتُ وَإِلَيْكَ النُّشُورُ. اللَّهُمَّ إِنِّي أَسْأَلُكَ خَيْرَ هَذَا الْيَوْمِ فَتْحَهُ وَنَصْرَهُ وَنُورَهُ وَبَرَكَتَهُ وَهُدَاهُ. اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ.',
  },
  {
    id: 'masa',
    label: 'أذكار المساء',
    subtitle: 'سكينة وتحصين لنهاية اليوم',
    spokenText:
      'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ. اللَّهُمَّ بِكَ أَمْسَيْنَا وَبِكَ أَصْبَحْنَا، وَبِكَ نَحْيَا وَبِكَ نَمُوتُ وَإِلَيْكَ الْمَصِيرُ. أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ. اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ.',
  },
  {
    id: 'after_prayer',
    label: 'أذكار بعد الصلاة',
    subtitle: 'الأذكار الثابتة بعد السلام',
    spokenText:
      'أَسْتَغْفِرُ اللَّهَ، أَسْتَغْفِرُ اللَّهَ، أَسْتَغْفِرُ اللَّهَ. اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ. لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ. اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ. سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَاللَّهُ أَكْبَرُ.',
  },
  {
    id: 'salawat_full',
    label: 'الصلاة الإبراهيمية',
    subtitle: 'أفضل صيغ الصلاة على النبي ﷺ',
    spokenText:
      'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ، كَمَا صَلَّيْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ، إِنَّكَ حَمِيدٌ مَجِيدٌ. اللَّهُمَّ بَارِكْ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ، كَمَا بَارَكْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ، إِنَّكَ حَمِيدٌ مَجِيدٌ.',
  },
];

export const PRAYER_AR_LABELS: Record<AlertPrayerKey, string> = {
  Fajr: 'الفجر',
  Dhuhr: 'الظهر',
  Asr: 'العصر',
  Maghrib: 'المغرب',
  Isha: 'العشاء',
};

export const PRAYER_CALC_METHODS: { id: number; label: string }[] = [
  { id: 5, label: 'الهيئة المصرية العامة للمساحة' },
  { id: 4, label: 'أم القرى — مكة المكرمة' },
  { id: 3, label: 'رابطة العالم الإسلامي' },
  { id: 23, label: 'وزارة الأوقاف الأردنية' },
  { id: 16, label: 'دائرة الشؤون الإسلامية — دبي' },
  { id: 9, label: 'دولة الكويت' },
  { id: 10, label: 'دولة قطر' },
  { id: 21, label: 'المغرب (وزارة الأوقاف)' },
  { id: 13, label: 'تركيا (رئاسة الشؤون الدينية)' },
  { id: 2, label: 'أمريكا الشمالية (ISNA)' },
  { id: 1, label: 'جامعة العلوم الإسلامية بكراتشي' },
];

export const DEFAULT_PRAYER_ALERTS: PrayerAlertSettings = {
  enabled: true,
  preAlert10m: true,
  chimeEnabled: true,
  adhanVoiceId: 'alafasy',
  adhanVolume: 0.85,
  prayers: {
    Fajr: true,
    Dhuhr: true,
    Asr: true,
    Maghrib: true,
    Isha: true,
  },
};

export function getTodayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const DEFAULT_SALAWAT_SETTINGS: SalawatReminderSettings = {
  enabled: true,
  intervalMinutes: 4,
  mode: 'both',
  voiceEnabled: true,
  chimeEnabled: true,
  voiceId: 'Fenrir',
  voiceVolume: 0.9,
  pauseDuringVideo: false,
  dailyCount: 0,
  dateKey: getTodayKey(),
};

/**
 * Safely parses a prayer time string such as "15:08" or "15:08 (EET)" into minutes from midnight.
 */
export function parsePrayerTimeMinutes(timeStr: string | undefined | null): number | null {
  if (!timeStr || !timeStr.includes(':')) return null;
  const clean = timeStr.trim().split(' ')[0];
  const [hStr, mStr] = clean.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  return h * 60 + m;
}

/**
 * Converts a 24-hour time string ("17:42", "05:14", "00:20") into 12-hour Arabic format ("5:42 م", "5:14 ص").
 */
export function formatTime12h(time24: string): string {
  if (!time24 || !time24.includes(':')) return '--:--';
  const clean = time24.trim().split(' ')[0];
  const [hStr, mStr] = clean.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return time24;
  const period = h >= 12 ? 'م' : 'ص';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

/**
 * Applies a signed minute offset to a 24-hour HH:MM string (wraps cleanly across midnight).
 */
export function applyMinuteOffset(time24: string, offsetMinutes: number): string {
  if (!offsetMinutes || !time24 || !time24.includes(':')) return time24;
  const clean = time24.trim().split(' ')[0];
  const [hStr, mStr] = clean.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return time24;
  const total = (((h * 60 + m + offsetMinutes) % 1440) + 1440) % 1440;
  const nh = Math.floor(total / 60);
  const nm = total % 60;
  return `${String(nh).padStart(2, '0')}:${String(nm).padStart(2, '0')}`;
}

export function loadPrayerCalcPrefs(): PrayerCalcPrefs {
  try {
    const raw = localStorage.getItem(PRAYER_CALC_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PrayerCalcPrefs>;
      return {
        methodOverride:
          parsed.methodOverride === 'auto' || typeof parsed.methodOverride === 'number'
            ? parsed.methodOverride
            : 'auto',
        school: parsed.school === 1 ? 1 : 0,
        offsetMinutes:
          typeof parsed.offsetMinutes === 'number' && Number.isFinite(parsed.offsetMinutes)
            ? Math.max(-120, Math.min(120, Math.round(parsed.offsetMinutes)))
            : 0,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { methodOverride: 'auto', school: 0, offsetMinutes: 0 };
}

export function savePrayerCalcPrefs(prefs: PrayerCalcPrefs): void {
  try {
    localStorage.setItem(PRAYER_CALC_STORAGE_KEY, JSON.stringify(prefs));
    window.dispatchEvent(new Event('mishkat-prayer-calc-updated'));
  } catch {
    // ignore storage errors
  }
}

export function loadPrayerAlertSettings(): PrayerAlertSettings {
  try {
    const raw = localStorage.getItem(PRAYER_ALERT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PrayerAlertSettings>;
      const validVoice = ADHAN_VOICES.some((v) => v.id === parsed.adhanVoiceId)
        ? (parsed.adhanVoiceId as AdhanVoiceId)
        : DEFAULT_PRAYER_ALERTS.adhanVoiceId;
      return {
        ...DEFAULT_PRAYER_ALERTS,
        ...parsed,
        adhanVoiceId: validVoice,
        adhanVolume:
          typeof parsed.adhanVolume === 'number' && Number.isFinite(parsed.adhanVolume)
            ? Math.max(0.1, Math.min(1, parsed.adhanVolume))
            : DEFAULT_PRAYER_ALERTS.adhanVolume,
        prayers: { ...DEFAULT_PRAYER_ALERTS.prayers, ...(parsed.prayers || {}) },
      };
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_PRAYER_ALERTS;
}

export function savePrayerAlertSettings(settings: PrayerAlertSettings): void {
  try {
    localStorage.setItem(PRAYER_ALERT_STORAGE_KEY, JSON.stringify(settings));
    window.dispatchEvent(new Event('mishkat-prayer-alerts-updated'));
  } catch {
    // ignore storage errors
  }
}

const VALID_INTERVALS = [1, 3, 4, 5, 10, 15, 30, 60] as const;

export function loadSalawatSettings(): SalawatReminderSettings {
  const today = getTodayKey();
  try {
    const rawV4 = localStorage.getItem(SALAWAT_STORAGE_KEY);
    if (rawV4) {
      const parsed = JSON.parse(rawV4) as Partial<SalawatReminderSettings>;
      const intervalNum = Number(parsed.intervalMinutes);
      const validInterval = VALID_INTERVALS.includes(
        intervalNum as SalawatReminderSettings['intervalMinutes']
      )
        ? (intervalNum as SalawatReminderSettings['intervalMinutes'])
        : 4;
      const validMode: SalawatMode =
        parsed.mode === 'salawat' || parsed.mode === 'adhkar' || parsed.mode === 'both'
          ? parsed.mode
          : 'both';
      const validVoice: DhikrVoiceId = DHIKR_VOICES.some((v) => v.id === parsed.voiceId)
        ? (parsed.voiceId as DhikrVoiceId)
        : 'Fenrir';
      const vol =
        typeof parsed.voiceVolume === 'number' && Number.isFinite(parsed.voiceVolume)
          ? Math.max(0.2, Math.min(1, parsed.voiceVolume))
          : 0.9;
      return {
        enabled: parsed.enabled !== false,
        intervalMinutes: validInterval,
        mode: validMode,
        voiceEnabled: parsed.voiceEnabled !== false,
        chimeEnabled: parsed.chimeEnabled !== false,
        voiceId: validVoice,
        voiceVolume: vol,
        pauseDuringVideo: Boolean(parsed.pauseDuringVideo),
        dailyCount: parsed.dateKey === today ? Math.max(0, Number(parsed.dailyCount || 0)) : 0,
        dateKey: today,
      };
    }

    // Migrate cleanly from v3 / v2 / v1 while upgrading default voice to Fenrir (warmer Arabic tone)
    const rawOld =
      localStorage.getItem(SALAWAT_STORAGE_KEY_V3) ||
      localStorage.getItem(SALAWAT_STORAGE_KEY_V2) ||
      localStorage.getItem(SALAWAT_STORAGE_KEY_V1);
    if (rawOld) {
      const old = JSON.parse(rawOld) as Partial<SalawatReminderSettings>;
      const intervalNum = Number(old.intervalMinutes);
      const validInterval = VALID_INTERVALS.includes(
        intervalNum as SalawatReminderSettings['intervalMinutes']
      )
        ? (intervalNum as SalawatReminderSettings['intervalMinutes'])
        : 4;
      return {
        ...DEFAULT_SALAWAT_SETTINGS,
        intervalMinutes: validInterval,
        enabled: old.enabled !== false,
        voiceEnabled: old.voiceEnabled !== false,
        chimeEnabled: old.chimeEnabled !== false,
        mode:
          old.mode === 'salawat' || old.mode === 'adhkar' || old.mode === 'both'
            ? old.mode
            : 'both',
        dailyCount: old.dateKey === today ? Math.max(0, Number(old.dailyCount || 0)) : 0,
        dateKey: today,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_SALAWAT_SETTINGS, dateKey: today };
}

export function saveSalawatSettings(settings: SalawatReminderSettings, resetTimer = true): void {
  try {
    localStorage.setItem(SALAWAT_STORAGE_KEY, JSON.stringify(settings));
    if (resetTimer) {
      saveLastSalawatFiredAt(Date.now());
    }
    window.dispatchEvent(new CustomEvent('mishkat-salawat-updated', { detail: { resetTimer } }));
  } catch {
    // ignore storage errors
  }
}

export function incrementSalawatCount(): number {
  const current = loadSalawatSettings();
  const next = { ...current, dailyCount: current.dailyCount + 1, dateKey: getTodayKey() };
  saveSalawatSettings(next, false);
  return next.dailyCount;
}

export function loadLastSalawatFiredAt(): number {
  try {
    const raw = Number(localStorage.getItem(SALAWAT_LAST_FIRED_KEY));
    if (Number.isFinite(raw) && raw > 0) return raw;
  } catch {
    // ignore
  }
  const now = Date.now();
  saveLastSalawatFiredAt(now);
  return now;
}

export function saveLastSalawatFiredAt(ts: number): void {
  try {
    localStorage.setItem(SALAWAT_LAST_FIRED_KEY, String(ts));
  } catch {
    // ignore
  }
}

/**
 * Picks the next spoken phrase according to the user's chosen reminder mode.
 */
export function pickNextDhikrPhrase(
  mode: SalawatMode,
  stepIndex: number
): { text: string; kind: 'salawat' | 'adhkar' } {
  if (mode === 'salawat') {
    return {
      text: SALAWAT_PHRASES[stepIndex % SALAWAT_PHRASES.length],
      kind: 'salawat',
    };
  }
  if (mode === 'adhkar') {
    return {
      text: ADHKAR_PHRASES[stepIndex % ADHKAR_PHRASES.length],
      kind: 'adhkar',
    };
  }
  // Alternate between Salawat and authentic Adhkar every cycle
  if (stepIndex % 2 === 0) {
    return {
      text: SALAWAT_PHRASES[Math.floor(stepIndex / 2) % SALAWAT_PHRASES.length],
      kind: 'salawat',
    };
  }
  return {
    text: ADHKAR_PHRASES[Math.floor(stepIndex / 2) % ADHKAR_PHRASES.length],
    kind: 'adhkar',
  };
}

/**
 * Persistent daily fired-alert tracker (so page refreshes/tab wakeups don't double-fire or lose state).
 */
export function hasAlertFired(key: string): boolean {
  try {
    const today = getTodayKey();
    const raw = localStorage.getItem(FIRED_ALERTS_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw) as { dateKey?: string; keys?: string[] };
    if (data.dateKey !== today || !Array.isArray(data.keys)) return false;
    return data.keys.includes(key);
  } catch {
    return false;
  }
}

export function markAlertFired(key: string): void {
  try {
    const today = getTodayKey();
    const raw = localStorage.getItem(FIRED_ALERTS_KEY);
    let keys: string[] = [];
    if (raw) {
      const data = JSON.parse(raw) as { dateKey?: string; keys?: string[] };
      if (data.dateKey === today && Array.isArray(data.keys)) {
        keys = data.keys;
      }
    }
    if (!keys.includes(key)) {
      keys.push(key);
      localStorage.setItem(FIRED_ALERTS_KEY, JSON.stringify({ dateKey: today, keys }));
    }
  } catch {
    // ignore
  }
}

// =========================================================================
// Active Video Playback State (optional non-interrupt coordination)
// =========================================================================

let activeVideoPlayingFlag = false;

export function setVideoPlayingState(playing: boolean): void {
  activeVideoPlayingFlag = playing;
}

export function isVideoPlayingNow(): boolean {
  return activeVideoPlayingFlag;
}

// =========================================================================
// Shared Unlocked Audio Context (prevents silent timers & WAV stuttering)
// =========================================================================

let sharedAudioCtx: AudioContext | null = null;
let audioUnlockedFlag = false;

function getSharedAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new Ctor();
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume();
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

export function isAudioUnlocked(): boolean {
  return audioUnlockedFlag;
}

function notifyAudioUnlocked() {
  try {
    window.dispatchEvent(new Event('mishkat-audio-unlocked'));
  } catch {
    // ignore
  }
}

/**
 * Call from any user gesture (pointerdown / click / keydown) so browsers allow
 * scheduled Adhan MP3 & Arabic Adhkar voice playback later inside timers.
 */
export function unlockMishkatAudio(): boolean {
  try {
    const ctx = getSharedAudioContext();
    if (ctx) {
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const buffer = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
    }
    if (!audioUnlockedFlag) {
      audioUnlockedFlag = true;
      notifyAudioUnlocked();
    }
    return true;
  } catch {
    return false;
  }
}

export function playSoftAdhanChime(): void {
  try {
    const ctx = getSharedAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.22);
      gain.gain.setValueAtTime(0.001, now + idx * 0.22);
      gain.gain.exponentialRampToValueAtTime(0.075, now + idx * 0.22 + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.22 + 0.72);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.22);
      osc.stop(now + idx * 0.22 + 0.78);
    });
  } catch {
    // ignore Web Audio blocks
  }
}

export function playSalawatChime(): void {
  try {
    const ctx = getSharedAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Soft, gentle harmonic two-note chime that ends cleanly before voice starts
    const notes = [523.25, 659.25];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.17);
      gain.gain.setValueAtTime(0.0005, now + idx * 0.17);
      gain.gain.exponentialRampToValueAtTime(0.042, now + idx * 0.17 + 0.045);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + idx * 0.17 + 0.5);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.17);
      osc.stop(now + idx * 0.17 + 0.55);
    });
  } catch {
    // ignore
  }
}

// =========================================================================
// Real Adhan Audio Playback
// =========================================================================

let activeAdhanAudio: HTMLAudioElement | null = null;

function notifyAdhanState() {
  try {
    window.dispatchEvent(
      new CustomEvent('mishkat-adhan-state', { detail: { playing: Boolean(activeAdhanAudio) } })
    );
  } catch {
    // ignore
  }
}

export function isAdhanPlaying(): boolean {
  return Boolean(activeAdhanAudio);
}

export function stopCurrentAdhan(): void {
  if (activeAdhanAudio) {
    try {
      activeAdhanAudio.pause();
      activeAdhanAudio.currentTime = 0;
      activeAdhanAudio.src = '';
    } catch {
      // ignore
    }
    activeAdhanAudio = null;
    notifyAdhanState();
  }
}

export async function playAdhanAudio(
  voiceId: AdhanVoiceId = 'alafasy',
  volume = 0.85
): Promise<'audio' | 'blocked' | 'chime'> {
  stopCurrentAdhan();
  stopCurrentDhikrSpeech();
  const voice = ADHAN_VOICES.find((v) => v.id === voiceId) || ADHAN_VOICES[0];
  if (!voice.url) {
    playSoftAdhanChime();
    return 'chime';
  }

  try {
    const audio = new Audio(voice.url);
    audio.volume = Math.max(0.1, Math.min(1, volume));
    audio.preload = 'auto';
    audio.onended = () => {
      if (activeAdhanAudio === audio) {
        activeAdhanAudio = null;
        notifyAdhanState();
      }
    };
    audio.onerror = () => {
      if (activeAdhanAudio === audio) {
        activeAdhanAudio = null;
        notifyAdhanState();
      }
      playSoftAdhanChime();
    };
    activeAdhanAudio = audio;
    notifyAdhanState();
    await audio.play();
    audioUnlockedFlag = true;
    notifyAudioUnlocked();
    return 'audio';
  } catch (err) {
    activeAdhanAudio = null;
    notifyAdhanState();
    const errName = (err as { name?: string })?.name;
    playSoftAdhanChime();
    if (errName === 'NotAllowedError') {
      return 'blocked';
    }
    return 'chime';
  }
}

// =========================================================================
// Arabic Dhikr & Salawat Spoken Voice
// (Persistent Cache API + WebAudio smooth fade playback + fixed fallback)
// =========================================================================

const DHIKR_CACHE_NAME = 'mishkat-dhikr-audio-v2';
const memoryAudioCache = new Map<string, ArrayBuffer>();
const inflightFetches = new Map<string, Promise<ArrayBuffer | null>>();

let activeBufferSource: AudioBufferSourceNode | null = null;
let activeDhikrGain: GainNode | null = null;
let activeDhikrAudio: HTMLAudioElement | null = null;
let activeObjectUrl: string | null = null;
let dhikrSpeakingFlag = false;
let speechRequestToken = 0;

function notifyDhikrState() {
  try {
    window.dispatchEvent(
      new CustomEvent('mishkat-dhikr-state', { detail: { speaking: dhikrSpeakingFlag } })
    );
  } catch {
    // ignore
  }
}

export function isDhikrSpeaking(): boolean {
  return dhikrSpeakingFlag;
}

function revokeActiveObjectUrl() {
  if (activeObjectUrl) {
    try {
      URL.revokeObjectURL(activeObjectUrl);
    } catch {
      // ignore
    }
    activeObjectUrl = null;
  }
}

export function stopCurrentDhikrSpeech(): void {
  speechRequestToken += 1;
  if (activeBufferSource) {
    try {
      activeBufferSource.onended = null;
      activeBufferSource.stop();
      activeBufferSource.disconnect();
    } catch {
      // ignore
    }
    activeBufferSource = null;
  }
  if (activeDhikrGain) {
    try {
      activeDhikrGain.disconnect();
    } catch {
      // ignore
    }
    activeDhikrGain = null;
  }
  if (activeDhikrAudio) {
    try {
      activeDhikrAudio.onended = null;
      activeDhikrAudio.onerror = null;
      activeDhikrAudio.pause();
      activeDhikrAudio.currentTime = 0;
      activeDhikrAudio.src = '';
    } catch {
      // ignore
    }
    activeDhikrAudio = null;
  }
  revokeActiveObjectUrl();
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
  if (dhikrSpeakingFlag) {
    dhikrSpeakingFlag = false;
    notifyDhikrState();
  }
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function buildCacheKey(voiceId: DhikrVoiceId, text: string): string {
  return `https://mishkat.local/dhikr-tts/${voiceId}/${encodeURIComponent(text.slice(0, 180))}_${text.length}`;
}

async function readFromPersistentCache(cacheKey: string): Promise<ArrayBuffer | null> {
  const mem = memoryAudioCache.get(cacheKey);
  if (mem && mem.byteLength > 100) return mem.slice(0);
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await caches.open(DHIKR_CACHE_NAME);
      const match = await cache.match(cacheKey);
      if (match) {
        const buf = await match.arrayBuffer();
        if (buf.byteLength > 100) {
          memoryAudioCache.set(cacheKey, buf);
          return buf.slice(0);
        }
      }
    } catch {
      // ignore Cache API errors (private mode, etc.)
    }
  }
  return null;
}

async function writeToPersistentCache(cacheKey: string, buf: ArrayBuffer): Promise<void> {
  if (memoryAudioCache.size >= 30) {
    const oldest = memoryAudioCache.keys().next().value;
    if (oldest) memoryAudioCache.delete(oldest);
  }
  memoryAudioCache.set(cacheKey, buf);
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await caches.open(DHIKR_CACHE_NAME);
      await cache.put(
        cacheKey,
        new Response(buf.slice(0), {
          headers: { 'Content-Type': 'audio/wav' },
        })
      );
    } catch {
      // ignore quota/private mode errors
    }
  }
}

let ttsBackoffUntil = 0;

async function fetchDhikrWavBuffer(
  text: string,
  voiceId: DhikrVoiceId
): Promise<ArrayBuffer | null> {
  const cleanText = text.replace(/ﷺ/g, 'صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ').trim();
  if (!cleanText) return null;

  const cacheKey = buildCacheKey(voiceId, cleanText);
  const cached = await readFromPersistentCache(cacheKey);
  if (cached) return cached;

  const inflight = inflightFetches.get(cacheKey);
  if (inflight) {
    const res = await inflight;
    return res ? res.slice(0) : null;
  }

  if (Date.now() < ttsBackoffUntil) return null;

  const voice = DHIKR_VOICES.find((v) => v.id === voiceId) || DHIKR_VOICES[0];

  const promise = (async (): Promise<ArrayBuffer | null> => {
    try {
      const controller = new AbortController();
      // Generous 18s timeout so Vercel cold starts never kill TTS and drop prematurely to browser TTS
      const tid = window.setTimeout(() => controller.abort(), 18000);
      const res = await fetch('/api/khutbah/speak', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          text: cleanText,
          voice: voice.id,
          language: voice.language,
          style: voice.style,
          quality: 'lite',
        }),
      });
      window.clearTimeout(tid);
      if (res.status === 429) {
        ttsBackoffUntil = Date.now() + 15 * 60 * 1000;
        return null;
      }
      if (!res.ok) return null;
      const json = (await res.json()) as { audioBase64?: string };
      if (!json.audioBase64) return null;
      const buf = base64ToArrayBuffer(json.audioBase64);
      if (buf.byteLength < 100) return null;
      await writeToPersistentCache(cacheKey, buf);
      return buf;
    } catch {
      return null;
    } finally {
      inflightFetches.delete(cacheKey);
    }
  })();

  inflightFetches.set(cacheKey, promise);
  const out = await promise;
  return out ? out.slice(0) : null;
}

/**
 * Silently pre-downloads the next scheduled reminder so it plays INSTANTLY
 * with zero delay, zero stutter, and studio-quality Arabic pronunciation.
 */
export function prefetchDhikrAudio(text: string, voiceId?: DhikrVoiceId): void {
  const chosenVoice = voiceId || loadSalawatSettings().voiceId;
  void fetchDhikrWavBuffer(text, chosenVoice);
}

function speakWithBrowserFallback(text: string, volume: number, reqToken: number): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  if (reqToken !== speechRequestToken) return false;
  try {
    window.speechSynthesis.cancel();
    let started = false;

    const run = () => {
      if (started || reqToken !== speechRequestToken) return;
      started = true;
      // Remove diacritics for browser speechSynthesis since many OS voices misread tashkeel
      const plain = text.replace(/[\u064B-\u065F\u0670]/g, '').replace(/ﷺ/g, 'صلى الله عليه وسلم');
      const utter = new SpeechSynthesisUtterance(plain);
      utter.lang = 'ar-SA';
      utter.rate = 0.88;
      utter.pitch = 1.0;
      utter.volume = Math.max(0.2, Math.min(1, volume));

      const voices = window.speechSynthesis.getVoices();
      const arVoice =
        voices.find((v) => v.lang.toLowerCase().startsWith('ar-eg') && !v.name.toLowerCase().includes('compact')) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('ar-sa') && !v.name.toLowerCase().includes('compact')) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('ar-eg')) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('ar-sa')) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('ar'));
      if (arVoice) utter.voice = arVoice;

      utter.onend = () => {
        if (reqToken !== speechRequestToken) return;
        dhikrSpeakingFlag = false;
        notifyDhikrState();
      };
      utter.onerror = () => {
        if (reqToken !== speechRequestToken) return;
        dhikrSpeakingFlag = false;
        notifyDhikrState();
      };
      dhikrSpeakingFlag = true;
      notifyDhikrState();
      window.speechSynthesis.speak(utter);
    };

    if (window.speechSynthesis.getVoices().length > 0) {
      run();
    } else {
      window.speechSynthesis.addEventListener('voiceschanged', run, { once: true });
      window.setTimeout(run, 350);
    }
    return true;
  } catch {
    return false;
  }
}

async function playWavViaWebAudio(
  wavBuf: ArrayBuffer,
  volume: number,
  reqToken: number
): Promise<'ok' | 'blocked' | 'decode_error'> {
  const ctx = getSharedAudioContext();
  if (!ctx) return 'decode_error';
  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (ctx.state !== 'running') {
      return 'blocked';
    }
    const decoded = await ctx.decodeAudioData(wavBuf.slice(0));
    if (reqToken !== speechRequestToken || isAdhanPlaying()) return 'ok';

    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = decoded;

    const targetVol = Math.max(0.2, Math.min(1, volume));
    const startAt = ctx.currentTime + 0.02;
    const endAt = startAt + decoded.duration;

    // Gentle fade-in and fade-out completely eliminate clicks, pops, and abrupt cutoffs
    gain.gain.setValueAtTime(0.001, startAt);
    gain.gain.linearRampToValueAtTime(targetVol, Math.min(startAt + 0.04, endAt));
    if (decoded.duration > 0.15) {
      gain.gain.setValueAtTime(targetVol, Math.max(startAt + 0.05, endAt - 0.06));
      gain.gain.linearRampToValueAtTime(0.001, endAt);
    }

    source.connect(gain);
    gain.connect(ctx.destination);

    source.onended = () => {
      if (activeBufferSource === source) {
        activeBufferSource = null;
        activeDhikrGain = null;
        dhikrSpeakingFlag = false;
        notifyDhikrState();
      }
    };

    activeBufferSource = source;
    activeDhikrGain = gain;
    dhikrSpeakingFlag = true;
    notifyDhikrState();
    source.start(startAt);
    audioUnlockedFlag = true;
    notifyAudioUnlocked();
    return 'ok';
  } catch {
    return 'decode_error';
  }
}

async function playWavViaBlobAudio(
  wavBuf: ArrayBuffer,
  volume: number,
  reqToken: number,
  fallbackText: string
): Promise<'server' | 'blocked'> {
  revokeActiveObjectUrl();
  const blob = new Blob([wavBuf], { type: 'audio/wav' });
  const url = URL.createObjectURL(blob);
  activeObjectUrl = url;

  const audio = new Audio(url);
  audio.volume = Math.max(0.2, Math.min(1, volume));
  audio.preload = 'auto';
  audio.onended = () => {
    if (activeDhikrAudio === audio) {
      activeDhikrAudio = null;
      revokeActiveObjectUrl();
      dhikrSpeakingFlag = false;
      notifyDhikrState();
    }
  };
  audio.onerror = () => {
    if (activeDhikrAudio === audio) {
      activeDhikrAudio = null;
      revokeActiveObjectUrl();
      dhikrSpeakingFlag = false;
      notifyDhikrState();
    }
    speakWithBrowserFallback(fallbackText, volume, reqToken);
  };

  if (reqToken !== speechRequestToken || isAdhanPlaying()) {
    revokeActiveObjectUrl();
    return 'server';
  }
  activeDhikrAudio = audio;
  dhikrSpeakingFlag = true;
  notifyDhikrState();
  try {
    await audio.play();
    audioUnlockedFlag = true;
    notifyAudioUnlocked();
    return 'server';
  } catch (err) {
    activeDhikrAudio = null;
    revokeActiveObjectUrl();
    dhikrSpeakingFlag = false;
    notifyDhikrState();
    const errName = (err as { name?: string })?.name;
    if (errName === 'NotAllowedError') return 'blocked';
    speakWithBrowserFallback(fallbackText, volume, reqToken);
    return 'server';
  }
}

/**
 * Speaks an Arabic Salawat or Dhikr aloud with studio-quality smooth playback.
 * Uses Cache API + WebAudio AudioBufferSourceNode (zero stutter/clicks) with Blob URL
 * fallback and fixed browser SpeechSynthesis fallback if completely offline.
 */
export async function speakDhikrArabic(
  text: string,
  options?: { voiceId?: DhikrVoiceId; volume?: number }
): Promise<'server' | 'browser' | 'blocked' | 'none'> {
  if (isAdhanPlaying()) return 'none';
  const cleanText = text.replace(/ﷺ/g, 'صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ').trim();
  if (!cleanText) return 'none';

  stopCurrentDhikrSpeech();
  const myToken = speechRequestToken;
  const settings = loadSalawatSettings();
  const chosenVoice = options?.voiceId || settings.voiceId;
  const chosenVolume = options?.volume ?? settings.voiceVolume;

  // 1) Fetch or read cached studio WAV buffer
  const wavBuf = await fetchDhikrWavBuffer(cleanText, chosenVoice);
  if (myToken !== speechRequestToken || isAdhanPlaying()) return 'none';

  if (wavBuf) {
    // Prefer WebAudio buffer playback (click-free fades, never clips on mobile/Chrome)
    const webAudioResult = await playWavViaWebAudio(wavBuf, chosenVolume, myToken);
    if (myToken !== speechRequestToken || isAdhanPlaying()) return 'none';
    if (webAudioResult === 'ok') return 'server';

    // Secondary path: Blob ObjectURL HTMLAudioElement (still studio AI voice!)
    const blobResult = await playWavViaBlobAudio(wavBuf, chosenVolume, myToken, cleanText);
    return blobResult;
  }

  // 2) Only if completely offline or API unavailable, use fixed single-shot browser speech
  return speakWithBrowserFallback(cleanText, chosenVolume, myToken) ? 'browser' : 'none';
}

export function speakSalawatArabic(): void {
  void speakDhikrArabic(SALAWAT_PHRASES[0]);
}

export async function sendMishkatNotification(
  title: string,
  body: string,
  tag = 'mishkat-alert',
  requireInteraction = false
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: './pwa-192x192.png',
          badge: './pwa-192x192.png',
          dir: 'rtl',
          lang: 'ar',
          tag,
          requireInteraction,
          renotify: true,
        } as NotificationOptions);
        return true;
      }
    }
  } catch {
    // fallback to Notification constructor
  }

  try {
    new Notification(title, {
      body,
      icon: './pwa-192x192.png',
      dir: 'rtl',
      lang: 'ar',
      tag,
      requireInteraction,
    });
    return true;
  } catch {
    return false;
  }
}
