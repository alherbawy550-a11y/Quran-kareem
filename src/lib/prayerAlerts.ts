export type AlertPrayerKey = 'Fajr' | 'Dhuhr' | 'Asr' | 'Maghrib' | 'Isha';

export interface PrayerAlertSettings {
  enabled: boolean;
  preAlert10m: boolean;
  chimeEnabled: boolean;
  prayers: Record<AlertPrayerKey, boolean>;
}

export const PRAYER_ALERT_STORAGE_KEY = 'mishkat_prayer_alerts_v1';
export const PRAYER_CACHE_STORAGE_KEY = 'mishkat_prayer_cache_v1';

export const PRAYER_AR_LABELS: Record<AlertPrayerKey, string> = {
  Fajr: 'الفجر',
  Dhuhr: 'الظهر',
  Asr: 'العصر',
  Maghrib: 'المغرب',
  Isha: 'العشاء',
};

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
    const notes = [523.25, 659.25, 783.99]; // C5 - E5 - G5 soft calm chime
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
