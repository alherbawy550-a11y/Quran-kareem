export type AlertPrayerKey = 'Fajr' | 'Dhuhr' | 'Asr' | 'Maghrib' | 'Isha';

export interface PrayerAlertSettings {
  enabled: boolean;
  preAlert10m: boolean;
  chimeEnabled: boolean;
  prayers: Record<AlertPrayerKey, boolean>;
}

export interface PrayerCalcPrefs {
  methodOverride: number | 'auto';
  school: 0 | 1; // 0 = الشافعي/المالكي/الحنبلي, 1 = الحنفي
  offsetMinutes: number; // -120 .. +120 للتوقيت الصيفي أو الضبط الدقيق مع أذان المسجد
}

export const PRAYER_ALERT_STORAGE_KEY = 'mishkat_prayer_alerts_v1';
export const PRAYER_CACHE_STORAGE_KEY = 'mishkat_prayer_cache_v2';
export const PRAYER_CALC_STORAGE_KEY = 'mishkat_prayer_calc_v1';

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
  prayers: {
    Fajr: true,
    Dhuhr: true,
    Asr: true,
    Maghrib: true,
    Isha: true,
  },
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
      return {
        ...DEFAULT_PRAYER_ALERTS,
        ...parsed,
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

export function playSoftAdhanChime(): void {
  try {
    const ctx = new window.AudioContext();
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.22);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.22);
      gain.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + idx * 0.22 + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.22 + 0.65);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.22);
      osc.stop(ctx.currentTime + idx * 0.22 + 0.7);
    });
  } catch {
    // ignore Web Audio blocks
  }
}
