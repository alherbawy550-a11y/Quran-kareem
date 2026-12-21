import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Bell,
  BellRing,
  Compass,
  Loader2,
  MapPin,
  Navigation,
  SlidersHorizontal,
  Volume2,
} from 'lucide-react';
import {
  PRAYER_CITIES,
  calculateQiblaBearing,
  fetchPrayerTimesByCity,
  fetchPrayerTimesByCoords,
} from '../lib/quranApi';
import {
  AlertPrayerKey,
  PRAYER_AR_LABELS,
  PRAYER_CACHE_STORAGE_KEY,
  PRAYER_CALC_METHODS,
  PrayerAlertSettings,
  PrayerCalcPrefs,
  applyMinuteOffset,
  formatTime12h,
  loadPrayerAlertSettings,
  loadPrayerCalcPrefs,
  playSoftAdhanChime,
  savePrayerAlertSettings,
  savePrayerCalcPrefs,
} from '../lib/prayerAlerts';
import { PrayerCity, PrayerTimingsData } from '../types/app';

const ALERT_KEYS: AlertPrayerKey[] = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

const PRAYER_LIST: {
  key: keyof Pick<PrayerTimingsData, 'Fajr' | 'Sunrise' | 'Dhuhr' | 'Asr' | 'Maghrib' | 'Isha'>;
  label: string;
}[] = [
  { key: 'Fajr', label: 'الفجر' },
  { key: 'Sunrise', label: 'الشروق' },
  { key: 'Dhuhr', label: 'الظهر' },
  { key: 'Asr', label: 'العصر' },
  { key: 'Maghrib', label: 'المغرب' },
  { key: 'Isha', label: 'العشاء' },
];

function parseTimeToMinutes(hhmm: string): number | null {
  const parts = hhmm.split(':');
  if (parts.length < 2) return null;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

function formatMinuteDiff(minsA: number | null, minsB: number | null): string {
  if (minsA === null || minsB === null) return '—';
  let diff = minsB - minsA;
  // Normalize across midnight for closest difference
  if (diff > 720) diff -= 1440;
  if (diff < -720) diff += 1440;
  if (diff === 0) return 'متطابق';
  const sign = diff > 0 ? '+' : '−';
  const abs = Math.abs(diff);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  if (h === 0) return `${sign}${m} د`;
  if (m === 0) return `${sign}${h} س`;
  return `${sign}${h} س ${m} د`;
}

export const PrayerTimesView: React.FC = () => {
  const [selectedCity, setSelectedCity] = useState<PrayerCity>(() => {
    try {
      const savedId = localStorage.getItem('mishkat_prayer_city');
      return PRAYER_CITIES.find((c) => c.id === savedId) || PRAYER_CITIES[0];
    } catch {
      return PRAYER_CITIES[0];
    }
  });
  const [compareCityId, setCompareCityId] = useState<string>(() => {
    try {
      return localStorage.getItem('mishkat_prayer_compare_city') || 'makkah';
    } catch {
      return 'makkah';
    }
  });
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [customLocationLabel, setCustomLocationLabel] = useState<string | null>(null);
  const [rawTimings, setRawTimings] = useState<PrayerTimingsData | null>(null);
  const [compareTimings, setCompareTimings] = useState<PrayerTimingsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [compareLoading, setCompareLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [geoLoading, setGeoLoading] = useState(false);
  const [showCalcSettings, setShowCalcSettings] = useState(false);
  const [nowTick, setNowTick] = useState(() => new Date());
  const [alerts, setAlerts] = useState<PrayerAlertSettings>(loadPrayerAlertSettings);
  const [calcPrefs, setCalcPrefs] = useState<PrayerCalcPrefs>(loadPrayerCalcPrefs);
  const [notifStatus, setNotifStatus] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });
  const [testToast, setTestToast] = useState<string | null>(null);

  const compareCity = useMemo(
    () => PRAYER_CITIES.find((c) => c.id === compareCityId) || PRAYER_CITIES.find((c) => c.id === 'makkah') || PRAYER_CITIES[0],
    [compareCityId]
  );

  const updateAlerts = (next: PrayerAlertSettings) => {
    setAlerts(next);
    savePrayerAlertSettings(next);
  };

  const updateCalcPrefs = (next: PrayerCalcPrefs) => {
    setCalcPrefs(next);
    savePrayerCalcPrefs(next);
  };

  const requestNotif = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifStatus('unsupported');
      return;
    }
    try {
      const res = await Notification.requestPermission();
      setNotifStatus(res);
    } catch {
      // ignore
    }
  };

  const triggerTestAdhan = () => {
    const sampleTime = rawTimings ? formatTime12h(applyMinuteOffset(rawTimings.Fajr, calcPrefs.offsetMinutes)) : '5:14 ص';
    const msg = `تجربة تنبيه الصلاة: حان الآن موعد صلاة الفجر (${sampleTime}) حسب توقيت مدينتك`;
    setTestToast(msg);
    window.setTimeout(() => setTestToast(null), 5000);
    if (alerts.chimeEnabled) playSoftAdhanChime();
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification('تنبيه مواقيت الصلاة — مشكاة', {
          body: msg,
          icon: './pwa-192x192.png',
          dir: 'rtl',
          lang: 'ar',
        });
      } catch {
        // ignore
      }
    }
  };

  useEffect(() => {
    const id = window.setInterval(() => setNowTick(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  // Fetch main city / GPS prayer times
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    const request = coords
      ? fetchPrayerTimesByCoords(
          coords.lat,
          coords.lng,
          calcPrefs.methodOverride === 'auto' ? 5 : calcPrefs.methodOverride,
          calcPrefs.school
        )
      : fetchPrayerTimesByCity(selectedCity, calcPrefs.methodOverride, calcPrefs.school);

    request
      .then((data) => {
        if (!active) return;
        setRawTimings(data);
        setLoading(false);
      })
      .catch((err: Error) => {
        if (!active) return;
        setError(err.message || 'تعذّر تحميل مواقيت الصلاة.');
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedCity, coords, calcPrefs.methodOverride, calcPrefs.school]);

  // Apply manual offset (for Egypt DST or local mosque precision)
  const timings = useMemo<PrayerTimingsData | null>(() => {
    if (!rawTimings) return null;
    const off = calcPrefs.offsetMinutes;
    if (!off) return rawTimings;
    return {
      ...rawTimings,
      Fajr: applyMinuteOffset(rawTimings.Fajr, off),
      Sunrise: applyMinuteOffset(rawTimings.Sunrise, off),
      Dhuhr: applyMinuteOffset(rawTimings.Dhuhr, off),
      Asr: applyMinuteOffset(rawTimings.Asr, off),
      Maghrib: applyMinuteOffset(rawTimings.Maghrib, off),
      Isha: applyMinuteOffset(rawTimings.Isha, off),
    };
  }, [rawTimings, calcPrefs.offsetMinutes]);

  // Save adjusted timings to localStorage for background alerts & HomeView strip
  useEffect(() => {
    if (!timings) return;
    try {
      const todayKey = new Date().toISOString().slice(0, 10);
      localStorage.setItem(
        PRAYER_CACHE_STORAGE_KEY,
        JSON.stringify({
          dateKey: todayKey,
          cityName: customLocationLabel || selectedCity.nameAr,
          timings,
        })
      );
      window.dispatchEvent(new Event('mishkat-prayer-cache-updated'));
    } catch {
      // ignore storage errors
    }
  }, [timings, customLocationLabel, selectedCity.nameAr]);

  // Fetch comparison city timings
  useEffect(() => {
    let active = true;
    setCompareLoading(true);
    fetchPrayerTimesByCity(compareCity, 'auto', calcPrefs.school)
      .then((data) => {
        if (!active) return;
        setCompareTimings(data);
        setCompareLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setCompareTimings(null);
        setCompareLoading(false);
      });
    return () => {
      active = false;
    };
  }, [compareCity, calcPrefs.school]);

  const handleSelectCity = (cityId: string) => {
    const found = PRAYER_CITIES.find((c) => c.id === cityId);
    if (!found) return;
    setCoords(null);
    setCustomLocationLabel(null);
    setSelectedCity(found);
    try {
      localStorage.setItem('mishkat_prayer_city', cityId);
    } catch {
      // ignore
    }
  };

  const handleSelectCompareCity = (cityId: string) => {
    setCompareCityId(cityId);
    try {
      localStorage.setItem('mishkat_prayer_compare_city', cityId);
    } catch {
      // ignore
    }
  };

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      setError('المتصفح لا يدعم تحديد الموقع الجغرافي.');
      return;
    }
    setGeoLoading(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setCustomLocationLabel('موقعك الحالي (GPS)');
        setGeoLoading(false);
      },
      () => {
        setError('تعذّر الوصول لموقعك. يمكنك اختيار مدينتك من القائمة.');
        setGeoLoading(false);
      },
      { timeout: 8000 }
    );
  };

  const activeMethodId =
    calcPrefs.methodOverride === 'auto'
      ? (coords ? 5 : selectedCity.defaultMethod ?? 5)
      : calcPrefs.methodOverride;
  const activeMethodLabel =
    PRAYER_CALC_METHODS.find((m) => m.id === activeMethodId)?.label || 'الهيئة المصرية العامة للمساحة';

  const activeLat = coords?.lat ?? selectedCity.lat;
  const activeLng = coords?.lng ?? selectedCity.lng;
  const qiblaBearing = useMemo(
    () => Math.round(calculateQiblaBearing(activeLat, activeLng)),
    [activeLat, activeLng]
  );

  const nextPrayerInfo = useMemo(() => {
    if (!timings) return null;
    const nowMins = nowTick.getHours() * 60 + nowTick.getMinutes();
    const candidates = PRAYER_LIST.filter((p) => p.key !== 'Sunrise');
    for (const p of candidates) {
      const target = parseTimeToMinutes(timings[p.key]);
      if (target !== null && target > nowMins) {
        const diff = target - nowMins;
        return {
          key: p.key,
          label: p.label,
          time12: formatTime12h(timings[p.key]),
          hoursLeft: Math.floor(diff / 60),
          minutesLeft: diff % 60,
        };
      }
    }
    const fajrTarget = parseTimeToMinutes(timings.Fajr);
    if (fajrTarget !== null) {
      const diff = 24 * 60 - nowMins + fajrTarget;
      return {
        key: 'Fajr' as const,
        label: 'الفجر',
        time12: formatTime12h(timings.Fajr),
        hoursLeft: Math.floor(diff / 60),
        minutesLeft: diff % 60,
      };
    }
    return null;
  }, [timings, nowTick]);

  const currentTime12 = useMemo(() => {
    const hh = String(nowTick.getHours()).padStart(2, '0');
    const mm = String(nowTick.getMinutes()).padStart(2, '0');
    return formatTime12h(`${hh}:${mm}`);
  }, [nowTick]);

  const egyptCities = PRAYER_CITIES.filter((c) => c.country === 'Egypt');
  const otherCities = PRAYER_CITIES.filter((c) => c.country !== 'Egypt');

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-8 sm:py-10 pb-28 space-y-10">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#E5DFD3] dark:border-[#28362F] pb-6">
        <div>
          <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C] mb-1 tabular-nums">
            {timings?.hijriDate || 'المواقيت الشرعية اليومية'}
            {timings?.gregorianDate ? ` · ${timings.gregorianDate}` : ''}
            {` · الساعة الآن ${currentTime12}`}
          </p>
          <h1 className="font-serif-ar text-3xl sm:text-4xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
            مواقيت الصلاة واتجاه القبلة
          </h1>
          <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] mt-1">
            نظام 12 ساعة (ص / م) · طريقة الحساب: {activeMethodLabel}
            {calcPrefs.offsetMinutes !== 0
              ? ` · تعديل يدوي (${calcPrefs.offsetMinutes > 0 ? `+${calcPrefs.offsetMinutes}` : calcPrefs.offsetMinutes} دقيقة)`
              : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-2 border border-[#D8D0C1] dark:border-[#2F4038] rounded-lg bg-white dark:bg-[#17211C] px-3 py-2">
            <MapPin className="w-4 h-4 text-[#144535] dark:text-[#C9A45C]" />
            <select
              value={customLocationLabel ? 'custom' : selectedCity.id}
              onChange={(e) => {
                if (e.target.value !== 'custom') handleSelectCity(e.target.value);
              }}
              aria-label="اختيار المدينة"
              className="text-sm bg-transparent text-[#1B1E1C] dark:text-[#F2EFE9] focus:outline-none"
            >
              {customLocationLabel && <option value="custom">{customLocationLabel}</option>}
              <optgroup label="محافظات مصر">
                {egyptCities.map((c) => (
                  <option key={c.id} value={c.id} className="text-[#1B1E1C]">
                    {c.nameAr}
                  </option>
                ))}
              </optgroup>
              <optgroup label="مدن عربية وعالمية">
                {otherCities.map((c) => (
                  <option key={c.id} value={c.id} className="text-[#1B1E1C]">
                    {c.nameAr}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <button
            type="button"
            onClick={handleUseLocation}
            disabled={geoLoading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-medium transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            {geoLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Navigation className="w-3.5 h-3.5" />}
            تحديد موقعي
          </button>

          <button
            type="button"
            onClick={() => setShowCalcSettings((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
              showCalcSettings
                ? 'border-[#144535] bg-[#144535]/10 text-[#144535] dark:border-[#C9A45C] dark:text-[#C9A45C]'
                : 'border-[#D8D0C1] dark:border-[#2F4038] text-[#1B1E1C] dark:text-[#F2EFE9]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            ضبط الحساب
          </button>
        </div>
      </div>

      {/* Accuracy / DST Adjustment Panel */}
      {showCalcSettings && (
        <section className="rounded-2xl border border-[#C9A45C]/50 bg-[#FEFDF9] dark:bg-[#15201B] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-serif-ar text-xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
                ضبط دقة المواقيت والتوقيت الصيفي
              </h2>
              <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] mt-0.5">
                اختر طريقة الحساب الرسمية لبلدك أو عدّل التوقيت (± ساعة للتوقيت الصيفي في مصر أو دقائق للمطابقة مع المسجد).
              </p>
            </div>
            <button
              type="button"
              onClick={() => updateCalcPrefs({ methodOverride: 'auto', school: 0, offsetMinutes: 0 })}
              className="text-xs text-[#8A6A2F] dark:text-[#C9A45C] hover:underline"
            >
              إعادة الضبط الافتراضي
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9]">
                طريقة الحساب
              </label>
              <select
                value={String(calcPrefs.methodOverride)}
                onChange={(e) =>
                  updateCalcPrefs({
                    ...calcPrefs,
                    methodOverride: e.target.value === 'auto' ? 'auto' : Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#17211C] text-[#1B1E1C] dark:text-[#F2EFE9]"
              >
                <option value="auto">تلقائي حسب الدولة المختارة</option>
                {PRAYER_CALC_METHODS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9]">
                مذهب حساب العصر
              </label>
              <select
                value={calcPrefs.school}
                onChange={(e) =>
                  updateCalcPrefs({ ...calcPrefs, school: e.target.value === '1' ? 1 : 0 })
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#17211C] text-[#1B1E1C] dark:text-[#F2EFE9]"
              >
                <option value={0}>الشافعي / المالكي / الحنبلي (الجمهور)</option>
                <option value={1}>الحنفي</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9] tabular-nums">
                تعديل الوقت اليدوي: {calcPrefs.offsetMinutes > 0 ? `+${calcPrefs.offsetMinutes}` : calcPrefs.offsetMinutes} دقيقة
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { label: '-1 س', val: -60 },
                  { label: '-5 د', val: -5 },
                  { label: '0', val: 0 },
                  { label: '+5 د', val: 5 },
                  { label: '+1 س', val: 60 },
                ].map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => updateCalcPrefs({ ...calcPrefs, offsetMinutes: opt.val })}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium border tabular-nums transition-colors ${
                      calcPrefs.offsetMinutes === opt.val
                        ? 'bg-[#144535] border-[#144535] text-white dark:bg-[#2E7D63]'
                        : 'border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#17211C] text-[#1B1E1C] dark:text-[#F2EFE9]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
                <input
                  type="number"
                  min={-120}
                  max={120}
                  value={calcPrefs.offsetMinutes}
                  onChange={(e) =>
                    updateCalcPrefs({
                      ...calcPrefs,
                      offsetMinutes: Math.max(-120, Math.min(120, Number(e.target.value) || 0)),
                    })
                  }
                  aria-label="تعديل الدقائق يدوياً"
                  className="w-16 px-2 py-1.5 text-xs rounded-md border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#17211C] text-[#1B1E1C] dark:text-[#F2EFE9] tabular-nums"
                />
              </div>
            </div>
          </div>
        </section>
      )}

      {error && (
        <div className="border border-red-200 dark:border-red-900/50 rounded-xl bg-red-50/70 dark:bg-red-950/30 p-4 text-sm text-red-800 dark:text-red-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Prayer Schedule */}
        <section className="lg:col-span-8 space-y-6">
          {nextPrayerInfo && !loading && (
            <div className="rounded-2xl bg-[#144535] dark:bg-[#1C382E] text-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs text-white/75 mb-1">
                  الصلاة القادمة · {customLocationLabel || selectedCity.nameAr}
                </p>
                <h2 className="font-serif-ar text-3xl sm:text-4xl font-bold">
                  صلاة {nextPrayerInfo.label} —{' '}
                  <span className="tabular-nums">{nextPrayerInfo.time12}</span>
                </h2>
              </div>
              <div className="sm:text-left">
                <p className="text-xs text-white/75 mb-1">الوقت المتبقي</p>
                <p className="text-2xl font-bold tabular-nums text-[#E4C98B]">
                  {nextPrayerInfo.hoursLeft} س {nextPrayerInfo.minutesLeft} د
                </p>
              </div>
            </div>
          )}

          {loading ? (
            <div className="border border-[#E5DFD3] dark:border-[#28362F] rounded-2xl bg-white dark:bg-[#17211C] p-16 flex flex-col items-center justify-center gap-3">
              <Loader2 className="w-6 h-6 animate-spin text-[#144535] dark:text-[#C9A45C]" />
              <p className="text-sm text-[#5C615B] dark:text-[#A9B1A9]">جاري حساب مواقيت الصلاة...</p>
            </div>
          ) : timings ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-px bg-[#E5DFD3] dark:bg-[#28362F] border border-[#E5DFD3] dark:border-[#28362F] rounded-2xl overflow-hidden">
              {PRAYER_LIST.map((item) => {
                const isNext = nextPrayerInfo?.key === item.key;
                return (
                  <div
                    key={item.key}
                    className={`p-6 transition-colors ${
                      isNext ? 'bg-[#F3EFE6] dark:bg-[#1F2E27]' : 'bg-white dark:bg-[#17211C]'
                    }`}
                  >
                    <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] mb-2">
                      {item.label}
                      {isNext ? ' · القادمة' : ''}
                    </p>
                    <p className="text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] tabular-nums">
                      {formatTime12h(timings[item.key])}
                    </p>
                  </div>
                );
              })}
            </div>
          ) : null}

          {/* Side-by-Side City Comparison */}
          <section className="rounded-2xl border border-[#E5DFD3] dark:border-[#28362F] bg-[#FEFDF9] dark:bg-[#17211C] p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-serif-ar text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] inline-flex items-center gap-2">
                  <ArrowLeftRight className="w-5 h-5 text-[#144535] dark:text-[#C9A45C]" />
                  مقارنة مواقيت الصلاة بين مدينتين
                </h2>
                <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] mt-1">
                  قارن توقيت {customLocationLabel || selectedCity.nameAr} مع أي مدينة أخرى بنظام 12 ساعة مع فرق الدقائق.
                </p>
              </div>
              <select
                value={compareCityId}
                onChange={(e) => handleSelectCompareCity(e.target.value)}
                aria-label="المدينة المقارنة"
                className="px-3.5 py-2 text-xs rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9] shrink-0"
              >
                <optgroup label="محافظات مصر">
                  {egyptCities.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameAr}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="مدن عربية وعالمية">
                  {otherCities.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameAr}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            {compareLoading || !timings || !compareTimings ? (
              <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] py-4">
                جاري تحميل مواقيت المقارنة...
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-[#E5DFD3] dark:border-[#28362F] text-xs text-[#5C615B] dark:text-[#A9B1A9]">
                      <th className="py-2.5 pl-3 font-medium">الصلاة</th>
                      <th className="py-2.5 px-3 font-medium text-[#144535] dark:text-[#C9A45C]">
                        {customLocationLabel || selectedCity.nameAr}
                      </th>
                      <th className="py-2.5 px-3 font-medium">{compareCity.nameAr}</th>
                      <th className="py-2.5 pr-3 font-medium">الفرق</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5DFD3]/70 dark:divide-[#28362F]/70 tabular-nums">
                    {PRAYER_LIST.map((item) => {
                      const mA = parseTimeToMinutes(timings[item.key]);
                      const mB = parseTimeToMinutes(compareTimings[item.key]);
                      return (
                        <tr key={item.key}>
                          <td className="py-3 pl-3 font-medium text-[#1B1E1C] dark:text-[#F2EFE9]">
                            {item.label}
                          </td>
                          <td className="py-3 px-3 font-bold text-[#144535] dark:text-[#C9A45C]">
                            {formatTime12h(timings[item.key])}
                          </td>
                          <td className="py-3 px-3 text-[#1B1E1C] dark:text-[#F2EFE9]">
                            {formatTime12h(compareTimings[item.key])}
                          </td>
                          <td className="py-3 pr-3 text-xs text-[#5C615B] dark:text-[#A9B1A9]">
                            {formatMinuteDiff(mA, mB)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Prayer Alerts Control Panel */}
          <div className="border border-[#E5DFD3] dark:border-[#28362F] rounded-2xl bg-[#FEFDF9] dark:bg-[#17211C] p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-serif-ar text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] inline-flex items-center gap-2">
                  <Bell className="w-5 h-5 text-[#144535] dark:text-[#C9A45C]" />
                  تنبيهات الأذان ومواقيت الصلاة
                </h2>
                <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] mt-1">
                  تصلك إشعارات داخل المنصة والمتصفح عند دخول وقت الصلاة أو قبلها بـ 10 دقائق.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {notifStatus === 'default' && (
                  <button
                    type="button"
                    onClick={() => void requestNotif()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-medium"
                  >
                    <BellRing className="w-3.5 h-3.5" />
                    تفعيل إشعارات الجهاز
                  </button>
                )}
                <button
                  type="button"
                  onClick={triggerTestAdhan}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] text-xs font-medium text-[#1B1E1C] dark:text-[#F2EFE9]"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  تجربة تنبيه الأذان
                </button>
              </div>
            </div>

            {testToast && (
              <p className="text-xs text-[#144535] dark:text-[#C9A45C] bg-[#144535]/10 dark:bg-[#2E7D63]/20 rounded-lg px-4 py-2">
                {testToast}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-5 text-xs text-[#1B1E1C] dark:text-[#F2EFE9]">
              <label className="inline-flex items-center gap-2 font-medium">
                <input
                  type="checkbox"
                  checked={alerts.enabled}
                  onChange={() => updateAlerts({ ...alerts, enabled: !alerts.enabled })}
                  className="w-4 h-4 accent-[#144535]"
                />
                تفعيل تنبيهات الصلاة
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={alerts.preAlert10m}
                  onChange={() => updateAlerts({ ...alerts, preAlert10m: !alerts.preAlert10m })}
                  className="w-4 h-4 accent-[#144535]"
                />
                تذكير قبل الأذان بـ 10 دقائق
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={alerts.chimeEnabled}
                  onChange={() => updateAlerts({ ...alerts, chimeEnabled: !alerts.chimeEnabled })}
                  className="w-4 h-4 accent-[#144535]"
                />
                تشغيل نغمة تنبيه هادئة
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {ALERT_KEYS.map((key) => {
                const active = alerts.prayers[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() =>
                      updateAlerts({
                        ...alerts,
                        prayers: { ...alerts.prayers, [key]: !active },
                      })
                    }
                    className={`py-2.5 px-3 rounded-lg border text-xs font-medium transition-colors ${
                      active && alerts.enabled
                        ? 'bg-[#144535] border-[#144535] text-white dark:bg-[#2E7D63] dark:border-[#2E7D63]'
                        : 'border-[#D8D0C1] dark:border-[#2F4038] text-[#5C615B] dark:text-[#A9B1A9]'
                    }`}
                  >
                    {PRAYER_AR_LABELS[key]}
                    {active && alerts.enabled ? ' · مفعّل' : ''}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Qibla Compass */}
        <aside className="lg:col-span-4 border border-[#E5DFD3] dark:border-[#28362F] rounded-2xl bg-[#FEFDF9] dark:bg-[#17211C] p-6 sm:p-8 flex flex-col items-center text-center">
          <div className="inline-flex items-center gap-1.5 text-xs text-[#8A6A2F] dark:text-[#C9A45C] mb-2">
            <Compass className="w-4 h-4" />
            اتجاه القبلة
          </div>
          <h2 className="font-serif-ar text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] mb-1">
            {customLocationLabel || selectedCity.nameAr}
          </h2>
          <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] mb-6 tabular-nums">
            زاوية الكعبة المشرفة من الشمال الجغرافي: {qiblaBearing}°
          </p>

          <svg viewBox="0 0 240 240" className="w-56 h-56" aria-label={`بوصلة القبلة بزاوية ${qiblaBearing} درجة`}>
            <circle cx="120" cy="120" r="106" fill="none" stroke="var(--line)" strokeWidth="2" />
            <circle cx="120" cy="120" r="90" fill="none" stroke="var(--line)" strokeWidth="1" strokeDasharray="4 6" />
            <text x="120" y="28" textAnchor="middle" fill="var(--ink-muted)" fontSize="12" fontWeight="600">
              ش (0°)
            </text>
            <text x="214" y="124" textAnchor="middle" fill="var(--ink-muted)" fontSize="12" fontWeight="600">
              ق (90°)
            </text>
            <text x="120" y="220" textAnchor="middle" fill="var(--ink-muted)" fontSize="12" fontWeight="600">
              ج (180°)
            </text>
            <text x="26" y="124" textAnchor="middle" fill="var(--ink-muted)" fontSize="12" fontWeight="600">
              غ (270°)
            </text>

            <g transform={`rotate(${qiblaBearing} 120 120)`}>
              <line x1="120" y1="120" x2="120" y2="40" stroke="var(--accent)" strokeWidth="4" strokeLinecap="round" />
              <polygon points="120,28 111,48 129,48" fill="var(--gold)" />
              <circle cx="120" cy="120" r="7" fill="var(--accent)" />
              <circle cx="120" cy="120" r="3" fill="#FBF9F4" />
            </g>
          </svg>

          <p className="text-xs leading-relaxed text-[#5C615B] dark:text-[#A9B1A9] mt-5">
            وجّه أعلى الشاشة نحو الشمال الجغرافي لتشير الإبرة الذهبية مباشرة إلى اتجاه المسجد الحرام بمكة المكرمة.
          </p>
        </aside>
      </div>
    </div>
  );
};
