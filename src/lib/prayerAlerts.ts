export type AlertPrayerKey = 'Fajr' | 'Dhuhr' | 'Asr' | 'Maghrib' | 'Isha';

export type AdhanVoiceId = 'alafasy' | 'alafasy2' | 'nafees' | 'turkey' | 'chime';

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

export interface SalawatReminderSettings {
  enabled: boolean;
  intervalMinutes: 5 | 10 | 15 | 30 | 60;
  voiceEnabled: boolean;
  chimeEnabled: boolean;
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
export const SALAWAT_STORAGE_KEY = 'mishkat_salawat_reminder_v1';

export const SALAWAT_PHRASES: string[] = [
  'اللهم صلِّ وسلِّم على نبينا محمد ﷺ',
  'صلِّ على الحبيب المصطفى محمد ﷺ',
  'اللهم صلِّ على محمد وعلى آل محمد كما صليت على إبراهيم وعلى آل إبراهيم إنك حميد مجيد',
  'من صلّى عليّ صلاةً صلّى الله عليه بها عشراً — صلِّ على النبي ﷺ',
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
  enabled: false,
  intervalMinutes: 15,
  voiceEnabled: true,
  chimeEnabled: true,
  dailyCount: 0,
  dateKey: getTodayKey(),
};

export const DEFAULT_PRAYER_CALC: PrayerCalcPrefs = {
  methodOverride: 'auto',
  school: 0,
  offsetMinutes: 0,
};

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
  const total = ((h * 60 + m + offsetMinutes) % 1440 + 1440) % 1440;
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
  return DEFAULT_PRAYER_CALC;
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

export function loadSalawatSettings(): SalawatReminderSettings {
  const today = getTodayKey();
  try {
    const raw = localStorage.getItem(SALAWAT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SalawatReminderSettings>;
      const validInterval = [5, 10, 15, 30, 60].includes(Number(parsed.intervalMinutes))
        ? (Number(parsed.intervalMinutes) as SalawatReminderSettings['intervalMinutes'])
        : 15;
      return {
        enabled: Boolean(parsed.enabled),
        intervalMinutes: validInterval,
        voiceEnabled: parsed.voiceEnabled !== false,
        chimeEnabled: parsed.chimeEnabled !== false,
        dailyCount: parsed.dateKey === today ? Math.max(0, Number(parsed.dailyCount || 0)) : 0,
        dateKey: today,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_SALAWAT_SETTINGS, dateKey: today };
}

export function saveSalawatSettings(settings: SalawatReminderSettings): void {
  try {
    localStorage.setItem(SALAWAT_STORAGE_KEY, JSON.stringify(settings));
    window.dispatchEvent(new Event('mishkat-salawat-updated'));
  } catch {
    // ignore storage errors
  }
}

export function incrementSalawatCount(): number {
  const current = loadSalawatSettings();
  const next = { ...current, dailyCount: current.dailyCount + 1, dateKey: getTodayKey() };
  saveSalawatSettings(next);
  return next.dailyCount;
}

export function playSoftAdhanChime(): void {
  try {
    const ctx = new window.AudioContext();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.22);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.22);
      gain.gain.exponentialRampToValueAtTime(0.07, ctx.currentTime + idx * 0.22 + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.22 + 0.7);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.22);
      osc.stop(ctx.currentTime + idx * 0.22 + 0.75);
    });
  } catch {
    // ignore Web Audio blocks
  }
}

export function playSalawatChime(): void {
  try {
    const ctx = new window.AudioContext();
    const notes = [587.33, 880];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.16);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.05, ctx.currentTime + idx * 0.16 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.16 + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.16);
      osc.stop(ctx.currentTime + idx * 0.16 + 0.6);
    });
  } catch {
    // ignore
  }
}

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
): Promise<'audio' | 'chime'> {
  stopCurrentAdhan();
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
    return 'audio';
  } catch {
    activeAdhanAudio = null;
    notifyAdhanState();
    playSoftAdhanChime();
    return 'chime';
  }
}

export function speakSalawatArabic(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance('اللهم صلِّ وسلِّم على نبينا محمد');
    utter.lang = 'ar-SA';
    utter.rate = 0.92;
    utter.pitch = 1.0;
    const voices = window.speechSynthesis.getVoices();
    const arVoice =
      voices.find((v) => v.lang.startsWith('ar-EG')) ||
      voices.find((v) => v.lang.startsWith('ar-SA')) ||
      voices.find((v) => v.lang.startsWith('ar'));
    if (arVoice) utter.voice = arVoice;
    window.speechSynthesis.speak(utter);
  } catch {
    // ignore speechSynthesis restrictions
  }
}

export async function sendMishkatNotification(
  title: string,
  body: string,
  tag = 'mishkat-alert'
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  // Prefer Service Worker notification so mobile Chrome / PWA actually displays it reliably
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
        });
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
    });
    return true;
  } catch {
    return false;
  }
}
