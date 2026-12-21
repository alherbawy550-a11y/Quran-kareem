import React, { useEffect, useMemo, useState } from 'react';
import { Compass, Loader2, MapPin, Navigation } from 'lucide-react';
import {
  PRAYER_CITIES,
  calculateQiblaBearing,
  fetchPrayerTimesByCity,
  fetchPrayerTimesByCoords,
} from '../lib/quranApi';
import { PrayerCity, PrayerTimingsData } from '../types/app';

const PRAYER_LIST: { key: keyof Pick<PrayerTimingsData, 'Fajr' | 'Sunrise' | 'Dhuhr' | 'Asr' | 'Maghrib' | 'Isha'>; label: string }[] = [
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

export const PrayerTimesView: React.FC = () => {
  const [selectedCity, setSelectedCity] = useState<PrayerCity>(() => {
    try {
      const savedId = localStorage.getItem('mishkat_prayer_city');
      return PRAYER_CITIES.find((c) => c.id === savedId) || PRAYER_CITIES[0];
    } catch {
      return PRAYER_CITIES[0];
    }
  });
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [customLocationLabel, setCustomLocationLabel] = useState<string | null>(null);
  const [timings, setTimings] = useState<PrayerTimingsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [geoLoading, setGeoLoading] = useState(false);
  const [nowTick, setNowTick] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNowTick(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    const request = coords
      ? fetchPrayerTimesByCoords(coords.lat, coords.lng)
      : fetchPrayerTimesByCity(selectedCity);

    request
      .then((data) => {
        if (!active) return;
        setTimings(data);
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
  }, [selectedCity, coords]);

  const handleSelectCity = (cityId: string) => {
    const found = PRAYER_CITIES.find((c) => c.id === cityId);
    if (!found) return;
    setCoords(null);
    setCustomLocationLabel(null);
    setSelectedCity(found);
    try {
      localStorage.setItem('mishkat_prayer_city', cityId);
    } catch {
      // ignore storage errors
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
        setCustomLocationLabel('موقعك الحالي');
        setGeoLoading(false);
      },
      () => {
        setError('تعذّر الوصول لموقعك. يمكنك اختيار مدينتك من القائمة.');
        setGeoLoading(false);
      },
      { timeout: 8000 }
    );
  };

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
          time: timings[p.key],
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
        time: timings.Fajr,
        hoursLeft: Math.floor(diff / 60),
        minutesLeft: diff % 60,
      };
    }
    return null;
  }, [timings, nowTick]);

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-8 sm:py-10 pb-28 space-y-10">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#E5DFD3] dark:border-[#28362F] pb-6">
        <div>
          <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C] mb-1">
            {timings?.hijriDate || 'المواقيت الشرعية اليومية'}
            {timings?.gregorianDate ? ` · ${timings.gregorianDate}` : ''}
          </p>
          <h1 className="font-serif-ar text-3xl sm:text-4xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
            مواقيت الصلاة واتجاه القبلة
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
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
              {customLocationLabel && (
                <option value="custom">{customLocationLabel}</option>
              )}
              {PRAYER_CITIES.map((c) => (
                <option key={c.id} value={c.id} className="text-[#1B1E1C]">
                  {c.nameAr}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleUseLocation}
            disabled={geoLoading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-medium transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            {geoLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Navigation className="w-3.5 h-3.5" />
            )}
            تحديد موقعي
          </button>
        </div>
      </div>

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
                  صلاة {nextPrayerInfo.label} — <span className="tabular-nums">{nextPrayerInfo.time}</span>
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
                      isNext
                        ? 'bg-[#F3EFE6] dark:bg-[#1F2E27]'
                        : 'bg-white dark:bg-[#17211C]'
                    }`}
                  >
                    <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] mb-2">
                      {item.label}
                      {isNext ? ' · القادمة' : ''}
                    </p>
                    <p className="text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] tabular-nums">
                      {timings[item.key]}
                    </p>
                  </div>
                );
              })}
            </div>
          ) : null}

          <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9]">
            المصدر: واجهة Aladhan وفق طريقة الهيئة المصرية العامة للمساحة (يُرجى مطابقة الدقيقة الدقيقة مع أذان مدينتك عند الاحتياط).
          </p>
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
            <circle
              cx="120"
              cy="120"
              r="106"
              fill="none"
              stroke="var(--line)"
              strokeWidth="2"
            />
            <circle
              cx="120"
              cy="120"
              r="90"
              fill="none"
              stroke="var(--line)"
              strokeWidth="1"
              strokeDasharray="4 6"
            />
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

            {/* Qibla needle rotated from North clockwise */}
            <g transform={`rotate(${qiblaBearing} 120 120)`}>
              <line
                x1="120"
                y1="120"
                x2="120"
                y2="40"
                stroke="var(--accent)"
                strokeWidth="4"
                strokeLinecap="round"
              />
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
