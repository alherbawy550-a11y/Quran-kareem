import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Bell,
  BellRing,
  CheckCircle2,
  Compass,
  Heart,
  Loader2,
  MapPin,
  Navigation,
  RefreshCw,
  SlidersHorizontal,
  Square,
  Volume2,
} from 'lucide-react';
import {
  PRAYER_CITIES,
  calculateDistanceToKaabaKm,
  calculateQiblaBearing,
  fetchIpLocationFallback,
  fetchPrayerTimesByCity,
  fetchPrayerTimesByCoords,
  findNearestPrayerCity,
} from '../lib/quranApi';
import {
  ADHAN_VOICES,
  AdhanVoiceId,
  AlertPrayerKey,
  DHIKR_VOICES,
  DhikrVoiceId,
  PRAYER_AR_LABELS,
  PRAYER_CACHE_STORAGE_KEY,
  PRAYER_CALC_METHODS,
  PrayerAlertSettings,
  PrayerCalcPrefs,
  QUICK_ADHKAR_SETS,
  SalawatMode,
  SalawatReminderSettings,
  applyMinuteOffset,
  formatTime12h,
  getTodayKey,
  incrementSalawatCount,
  isAdhanPlaying,
  isAudioUnlocked,
  isDhikrSpeaking,
  loadLastSalawatFiredAt,
  loadPrayerAlertSettings,
  loadPrayerCalcPrefs,
  loadSalawatSettings,
  playAdhanAudio,
  playSalawatChime,
  prefetchDhikrAudio,
  savePrayerAlertSettings,
  savePrayerCalcPrefs,
  saveSalawatSettings,
  sendMishkatNotification,
  speakDhikrArabic,
  stopCurrentAdhan,
  stopCurrentDhikrSpeech,
  unlockMishkatAudio,
} from '../lib/prayerAlerts';
import { PrayerCity, PrayerTimingsData } from '../types/app';

const ALERT_KEYS: AlertPrayerKey[] = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
const SALAWAT_INTERVALS: SalawatReminderSettings['intervalMinutes'][] = [1, 3, 4, 5, 10, 15, 30, 60];
const SALAWAT_MODES: { id: SalawatMode; label: string }[] = [
  { id: 'both', label: 'صلاة على النبي ﷺ + أذكار متنوعة' },
  { id: 'salawat', label: 'صلاة على النبي ﷺ فقط' },
  { id: 'adhkar', label: 'أذكار متنوعة فقط' },
];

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

type OrientationEventWithWebkit = DeviceOrientationEvent & {
  webkitCompassHeading?: number;
};

type OrientationConstructorWithPermission = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<'granted' | 'denied'>;
};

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
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(() => {
    try {
      const raw = localStorage.getItem('mishkat_prayer_coords_v1');
      if (!raw) return null;
      const p = JSON.parse(raw) as { lat?: number; lng?: number };
      return Number.isFinite(p.lat) && Number.isFinite(p.lng)
        ? { lat: Number(p.lat), lng: Number(p.lng) }
        : null;
    } catch {
      return null;
    }
  });
  const [customLocationLabel, setCustomLocationLabel] = useState<string | null>(() => {
    try {
      return localStorage.getItem('mishkat_prayer_custom_label_v1');
    } catch {
      return null;
    }
  });
  const [rawTimings, setRawTimings] = useState<PrayerTimingsData | null>(null);
  const [compareTimings, setCompareTimings] = useState<PrayerTimingsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [compareLoading, setCompareLoading] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [geoLoading, setGeoLoading] = useState(false);
  const [showCalcSettings, setShowCalcSettings] = useState(false);
  const [nowTick, setNowTick] = useState(() => new Date());
  const [alerts, setAlerts] = useState<PrayerAlertSettings>(loadPrayerAlertSettings);
  const [salawat, setSalawat] = useState<SalawatReminderSettings>(loadSalawatSettings);
  const [calcPrefs, setCalcPrefs] = useState<PrayerCalcPrefs>(loadPrayerCalcPrefs);
  const [adhanPlaying, setAdhanPlaying] = useState<boolean>(isAdhanPlaying);
  const [dhikrSpeaking, setDhikrSpeaking] = useState<boolean>(isDhikrSpeaking);
  const [activeQuickSetId, setActiveQuickSetId] = useState<string | null>(null);
  const [audioUnlocked, setAudioUnlocked] = useState<boolean>(isAudioUnlocked);
  const [countdownSec, setCountdownSec] = useState<number>(0);
  const [notifStatus, setNotifStatus] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });
  const [testToast, setTestToast] = useState<string | null>(null);

  // Live Qibla compass state
  const [compassActive, setCompassActive] = useState(false);
  const [compassStatus, setCompassStatus] = useState<string | null>(null);
  const [deviceHeading, setDeviceHeading] = useState<number>(0);
  const [manualHeading, setManualHeading] = useState<number>(0);
  const alignedVibratedRef = useRef(false);

  const compareCity = useMemo(
    () =>
      PRAYER_CITIES.find((c) => c.id === compareCityId) ||
      PRAYER_CITIES.find((c) => c.id === 'makkah') ||
      PRAYER_CITIES[0],
    [compareCityId]
  );

  // Keep synced with global Adhan playback, Dhikr voice, audio unlock & Salawat counter updates
  useEffect(() => {
    const onAdhanState = (e: Event) => {
      const detail = (e as CustomEvent<{ playing?: boolean }>).detail;
      setAdhanPlaying(Boolean(detail?.playing));
    };
    const onDhikrState = (e: Event) => {
      const detail = (e as CustomEvent<{ speaking?: boolean }>).detail;
      const speaking = Boolean(detail?.speaking);
      setDhikrSpeaking(speaking);
      if (!speaking) setActiveQuickSetId(null);
    };
    const onAudioUnlocked = () => setAudioUnlocked(true);
    const onSalawatUpdate = () => setSalawat(loadSalawatSettings());
    window.addEventListener('mishkat-adhan-state', onAdhanState);
    window.addEventListener('mishkat-dhikr-state', onDhikrState);
    window.addEventListener('mishkat-audio-unlocked', onAudioUnlocked);
    window.addEventListener('mishkat-salawat-updated', onSalawatUpdate);
    return () => {
      window.removeEventListener('mishkat-adhan-state', onAdhanState);
      window.removeEventListener('mishkat-dhikr-state', onDhikrState);
      window.removeEventListener('mishkat-audio-unlocked', onAudioUnlocked);
      window.removeEventListener('mishkat-salawat-updated', onSalawatUpdate);
    };
  }, []);

  // Live countdown ticker until the next Salawat / Adhkar voice reminder
  useEffect(() => {
    const compute = () => {
      if (!salawat.enabled) {
        setCountdownSec(0);
        return;
      }
      const nextAt = loadLastSalawatFiredAt() + salawat.intervalMinutes * 60_000;
      setCountdownSec(Math.max(0, Math.ceil((nextAt - Date.now()) / 1000)));
    };
    compute();
    const id = window.setInterval(compute, 1000);
    return () => window.clearInterval(id);
  }, [salawat.enabled, salawat.intervalMinutes]);

  const updateAlerts = (next: PrayerAlertSettings) => {
    setAlerts(next);
    savePrayerAlertSettings(next);
  };

  const updateSalawat = (next: SalawatReminderSettings) => {
    setSalawat(next);
    saveSalawatSettings(next);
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
      if (res === 'granted') {
        await sendMishkatNotification(
          'مشكاة — الإشعارات مفعّلة ✓',
          'ستصلك تنبيهات الأذان وتذكير الصلاة على النبي ﷺ بإذن الله.',
          'mishkat-welcome'
        );
      }
    } catch {
      // ignore
    }
  };

  const showTempToast = (msg: string) => {
    setTestToast(msg);
    window.setTimeout(() => setTestToast(null), 6500);
  };

  const triggerTestAdhan = async () => {
    unlockMishkatAudio();
    const sampleTime = rawTimings
      ? formatTime12h(applyMinuteOffset(rawTimings.Fajr, calcPrefs.offsetMinutes))
      : '5:15 ص';
    const voiceLabel =
      ADHAN_VOICES.find((v) => v.id === alerts.adhanVoiceId)?.label || 'الأذان';
    const msg = `تجربة الأذان (${voiceLabel}): حان الآن موعد الصلاة (${sampleTime})`;
    showTempToast(msg);
    const mode = await playAdhanAudio(alerts.adhanVoiceId, alerts.adhanVolume);
    if (mode === 'chime' && alerts.adhanVoiceId !== 'chime') {
      showTempToast('تعذّر تشغيل التسجيل الخارجي الآن، فتم تشغيل النغمة الهادئة البديلة.');
    } else if (mode === 'blocked') {
      showTempToast('المتصفح طلب تفاعلاً مباشراً لتشغيل الصوت. اضغط زر التشغيل مرة أخرى.');
    }
    await sendMishkatNotification('تجربة الأذان — مشكاة', msg, 'mishkat-adhan-test', true);
  };

  const triggerTestSalawat = async () => {
    unlockMishkatAudio();
    const msg =
      salawat.mode === 'adhkar'
        ? 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ.'
        : 'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ، سُبْحَانَ اللَّهِ وَبِحَمْدِهِ سُبْحَانَ اللَّهِ الْعَظِيمِ.';
    const chosenVoiceLabel = DHIKR_VOICES.find((v) => v.id === salawat.voiceId)?.label || '';
    showTempToast(`جارٍ تشغيل التجربة (${chosenVoiceLabel})...`);
    if (salawat.chimeEnabled) {
      playSalawatChime();
      await new Promise((r) => window.setTimeout(r, 680));
    }
    if (salawat.voiceEnabled) {
      const mode = await speakDhikrArabic(msg, {
        voiceId: salawat.voiceId,
        volume: salawat.voiceVolume,
      });
      if (mode === 'server') {
        showTempToast(`يعمل الآن بالصوت الهادئ (${chosenVoiceLabel}) ✓`);
      } else if (mode === 'browser') {
        showTempToast('تم التشغيل بالصوت الاحتياطي للجهاز لعدم توفر الاتصال حالياً.');
      }
    }
    await sendMishkatNotification('صلِّ على النبي ﷺ والأذكار — مشكاة', msg, 'mishkat-salawat-test');
  };

  const handlePlayQuickAdhkar = async (setId: string, label: string, spokenText: string) => {
    unlockMishkatAudio();
    if (activeQuickSetId === setId && dhikrSpeaking) {
      stopCurrentDhikrSpeech();
      setActiveQuickSetId(null);
      return;
    }
    if (adhanPlaying) stopCurrentAdhan();
    setActiveQuickSetId(setId);
    showTempToast(`يُتلى الآن: ${label}`);
    const mode = await speakDhikrArabic(spokenText);
    if (mode === 'none' || mode === 'blocked') {
      setActiveQuickSetId(null);
    }
  };

  useEffect(() => {
    const id = window.setInterval(() => setNowTick(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  // Fetch main city / GPS prayer times (with offline astronomical fallback inside quranApi.ts)
  const loadSchedule = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = coords
        ? await fetchPrayerTimesByCoords(
            coords.lat,
            coords.lng,
            calcPrefs.methodOverride === 'auto' ? 5 : calcPrefs.methodOverride,
            calcPrefs.school
          )
        : await fetchPrayerTimesByCity(selectedCity, calcPrefs.methodOverride, calcPrefs.school);
      setRawTimings(data);
    } catch (err) {
      setError((err as Error).message || 'تعذّر تحميل مواقيت الصلاة.');
    } finally {
      setLoading(false);
    }
  }, [coords, selectedCity, calcPrefs.methodOverride, calcPrefs.school]);

  useEffect(() => {
    void loadSchedule();
  }, [loadSchedule]);

  // Apply manual offset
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
      const todayKey = getTodayKey();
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

  const applyDetectedCoords = (lat: number, lng: number, label: string, notice: string) => {
    const nearest = findNearestPrayerCity(lat, lng);
    setCoords({ lat, lng });
    setSelectedCity(nearest.city);
    setCustomLocationLabel(label);
    setLocationNotice(notice);
    try {
      localStorage.setItem('mishkat_prayer_coords_v1', JSON.stringify({ lat, lng }));
      localStorage.setItem('mishkat_prayer_custom_label_v1', label);
      localStorage.setItem('mishkat_prayer_city', nearest.city.id);
    } catch {
      // ignore
    }
  };

  const handleSelectCity = (cityId: string) => {
    const found = PRAYER_CITIES.find((c) => c.id === cityId);
    if (!found) return;
    setCoords(null);
    setCustomLocationLabel(null);
    setLocationNotice(null);
    setSelectedCity(found);
    try {
      localStorage.removeItem('mishkat_prayer_coords_v1');
      localStorage.removeItem('mishkat_prayer_custom_label_v1');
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

  // Resilient 3-stage Geolocation: High-accuracy GPS -> Low-accuracy GPS -> IP Geo fallback
  const handleUseLocation = async () => {
    setGeoLoading(true);
    setError(null);
    setLocationNotice(null);

    const tryGps = (highAccuracy: boolean, timeout: number) =>
      new Promise<GeolocationPosition>((resolve, reject) => {
        if (!navigator.geolocation) {
          reject(new Error('unsupported'));
          return;
        }
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: highAccuracy,
          timeout,
          maximumAge: 120_000,
        });
      });

    try {
      let pos: GeolocationPosition;
      try {
        pos = await tryGps(true, 9000);
      } catch (firstErr) {
        const code = (firstErr as GeolocationPositionError)?.code;
        if (code === 1) throw firstErr; // Permission denied — skip 2nd GPS try, go straight to IP
        pos = await tryGps(false, 10000);
      }
      const { latitude, longitude } = pos.coords;
      const nearest = findNearestPrayerCity(latitude, longitude);
      const label =
        nearest.distanceKm <= 60
          ? `${nearest.city.nameAr} (GPS)`
          : 'موقعك الدقيق الحالي (GPS)';
      applyDetectedCoords(
        latitude,
        longitude,
        label,
        `تم تحديد موقعك بدقة عبر GPS (خط عرض ${latitude.toFixed(3)}، خط طول ${longitude.toFixed(3)}).`
      );
      setGeoLoading(false);
      return;
    } catch {
      // Fall back smoothly to IP geolocation so it STILL works on desktop/blocked GPS
      const ipLoc = await fetchIpLocationFallback();
      if (ipLoc) {
        applyDetectedCoords(
          ipLoc.lat,
          ipLoc.lng,
          ipLoc.label,
          'لم يتوفر GPS المباشر، فتم تحديد أقرب موقع عبر الشبكة تلقائياً. يمكنك اختيار مدينتك بدقة من القائمة أيضاً.'
        );
        setGeoLoading(false);
        return;
      }
      setError('تعذّر تحديد موقعك تلقائياً. تأكد من السماح بصلاحية الموقع أو اختر مدينتك من القائمة.');
      setGeoLoading(false);
    }
  };

  // Live Compass listener
  useEffect(() => {
    if (!compassActive) return;

    const handleOrientation = (ev: Event) => {
      const event = ev as OrientationEventWithWebkit;
      let heading: number | null = null;
      if (typeof event.webkitCompassHeading === 'number' && Number.isFinite(event.webkitCompassHeading)) {
        heading = event.webkitCompassHeading;
      } else if (typeof event.alpha === 'number' && Number.isFinite(event.alpha)) {
        heading = (360 - event.alpha) % 360;
      }
      if (heading !== null) {
        setDeviceHeading(((heading % 360) + 360) % 360);
        setCompassStatus('البوصلة الحية تعمل الآن — حرّك الهاتف على شكل رقم 8 للمعايرة عند الحاجة.');
      }
    };

    const win = window as Window & {
      ondeviceorientationabsolute?: unknown;
    };
    const eventName =
      'ondeviceorientationabsolute' in win ? 'deviceorientationabsolute' : 'deviceorientation';

    window.addEventListener(eventName, handleOrientation);
    return () => {
      window.removeEventListener(eventName, handleOrientation);
    };
  }, [compassActive]);

  const handleToggleCompass = async () => {
    if (compassActive) {
      setCompassActive(false);
      setCompassStatus(null);
      return;
    }

    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      setCompassStatus(
        'جهازك الحالي لا يحتوي على مستشعر بوصلة. استخدم شريط المعايرة اليدوي بالأسفل.'
      );
      return;
    }

    const OrientationCtor = window.DeviceOrientationEvent as OrientationConstructorWithPermission;
    if (typeof OrientationCtor.requestPermission === 'function') {
      try {
        const perm = await OrientationCtor.requestPermission();
        if (perm !== 'granted') {
          setCompassStatus(
            'لم يُسمح بالوصول إلى البوصلة. يمكنك استخدام شريط التدوير اليدوي بالأسفل.'
          );
          return;
        }
      } catch {
        setCompassStatus('تعذّر طلب إذن البوصلة. يمكنك استخدام شريط التدوير اليدوي.');
        return;
      }
    }

    setCompassActive(true);
    setCompassStatus('جاري قراءة مستشعر البوصلة... على الكمبيوتر استخدم التدوير اليدوي.');
  };

  const activeMethodId =
    calcPrefs.methodOverride === 'auto'
      ? coords
        ? 5
        : selectedCity.defaultMethod ?? 5
      : calcPrefs.methodOverride;
  const activeMethodLabel =
    PRAYER_CALC_METHODS.find((m) => m.id === activeMethodId)?.label ||
    'الهيئة المصرية العامة للمساحة';

  const activeLat = coords?.lat ?? selectedCity.lat;
  const activeLng = coords?.lng ?? selectedCity.lng;
  const qiblaBearing = useMemo(
    () => Math.round(calculateQiblaBearing(activeLat, activeLng)),
    [activeLat, activeLng]
  );
  const kaabaDistanceKm = useMemo(
    () => calculateDistanceToKaabaKm(activeLat, activeLng),
    [activeLat, activeLng]
  );

  // Effective heading (live sensor when active, else manual calibration slider)
  const effectiveHeading = compassActive ? deviceHeading : manualHeading;
  const relativeQiblaAngle = ((qiblaBearing - effectiveHeading) % 360 + 360) % 360;
  const diffFromAligned = Math.min(relativeQiblaAngle, 360 - relativeQiblaAngle);
  const isAlignedWithQibla = (compassActive || manualHeading > 0) && diffFromAligned <= 8;

  useEffect(() => {
    if (isAlignedWithQibla && compassActive && !alignedVibratedRef.current) {
      alignedVibratedRef.current = true;
      try {
        navigator.vibrate?.([40, 40, 80]);
      } catch {
        // ignore
      }
    } else if (!isAlignedWithQibla) {
      alignedVibratedRef.current = false;
    }
  }, [isAlignedWithQibla, compassActive]);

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
              className="text-sm bg-transparent text-[#1B1E1C] dark:text-[#F2EFE9] focus:outline-none max-w-[200px]"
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
            onClick={() => void handleUseLocation()}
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

          <button
            type="button"
            onClick={() => void loadSchedule()}
            title="تحديث المواقيت"
            aria-label="تحديث المواقيت"
            className="p-2 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] text-[#1B1E1C] dark:text-[#F2EFE9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]"
          >
            <RefreshCw className="w-3.5 h-3.5" />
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

      {/* Location feedback */}
      {locationNotice && (
        <div className="border border-[#144535]/25 dark:border-[#C9A45C]/30 rounded-xl bg-[#144535]/5 dark:bg-[#1A2A23] px-4 py-3 text-xs text-[#144535] dark:text-[#E4C98B] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{locationNotice}</span>
        </div>
      )}

      {/* Accuracy / DST Adjustment Panel */}
      {showCalcSettings && (
        <section className="rounded-2xl border border-[#C9A45C]/50 bg-[#FEFDF9] dark:bg-[#15201B] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-serif-ar text-xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
                ضبط دقة المواقيت والتوقيت الصيفي
              </h2>
              <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] mt-0.5">
                اختر طريقة الحساب الرسمية لبلدك أو عدّل التوقيت (± ساعة للتوقيت الصيفي أو دقائق للمطابقة مع المسجد).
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
                تعديل الوقت اليدوي:{' '}
                {calcPrefs.offsetMinutes > 0 ? `+${calcPrefs.offsetMinutes}` : calcPrefs.offsetMinutes}{' '}
                دقيقة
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
        {/* Prayer Schedule & Alert Controls */}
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

          {/* Full Adhan Audio & Notification Panel */}
          <div className="border border-[#E5DFD3] dark:border-[#28362F] rounded-2xl bg-[#FEFDF9] dark:bg-[#17211C] p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-serif-ar text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] inline-flex items-center gap-2">
                  <Bell className="w-5 h-5 text-[#144535] dark:text-[#C9A45C]" />
                  الأذان الصوتي وتنبيهات الصلاة
                </h2>
                <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] mt-1">
                  يعمل الأذان بصوت حقيقي مع إشعار الجهاز فور دخول وقت الصلاة (طالما الصفحة مفتوحة في المتصفح أو التطبيق).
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
                {notifStatus === 'granted' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#144535]/10 text-[#144535] dark:bg-[#2E7D63]/20 dark:text-[#98C9B7] text-[11px] font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    الإشعارات مفعّلة
                  </span>
                )}
                {adhanPlaying ? (
                  <button
                    type="button"
                    onClick={stopCurrentAdhan}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-medium"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                    إيقاف الأذان
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void triggerTestAdhan()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#C9A45C] bg-[#C9A45C]/12 hover:bg-[#C9A45C]/25 text-xs font-semibold text-[#7A5C24] dark:text-[#E4C98B]"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    تشغيل الأذان الآن
                  </button>
                )}
              </div>
            </div>

            {notifStatus === 'denied' && (
              <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 rounded-lg px-4 py-2.5">
                إشعارات المتصفح محظورة حالياً. يمكنك السماح بها من أيقونة القفل بجانب رابط الموقع لتصلك تنبيهات الأذان وصلِّ على النبي.
              </p>
            )}

            {testToast && (
              <p className="text-xs text-[#144535] dark:text-[#E4C98B] bg-[#144535]/10 dark:bg-[#2E7D63]/20 rounded-lg px-4 py-2.5">
                {testToast}
              </p>
            )}

            {/* Mu'adhdhin voice selector + Volume */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              <div className="md:col-span-2 space-y-1.5">
                <label className="block text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9]">
                  صوت المؤذن
                </label>
                <select
                  value={alerts.adhanVoiceId}
                  onChange={(e) =>
                    updateAlerts({ ...alerts, adhanVoiceId: e.target.value as AdhanVoiceId })
                  }
                  className="w-full px-3.5 py-2.5 text-xs rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
                >
                  {ADHAN_VOICES.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label} — {v.subtitle}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9] tabular-nums">
                  مستوى صوت الأذان: {Math.round(alerts.adhanVolume * 100)}%
                </label>
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={alerts.adhanVolume}
                  onChange={(e) =>
                    updateAlerts({ ...alerts, adhanVolume: Number(e.target.value) })
                  }
                  className="w-full accent-[#144535] mt-2 cursor-pointer"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-5 text-xs text-[#1B1E1C] dark:text-[#F2EFE9]">
              <label className="inline-flex items-center gap-2 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={alerts.enabled}
                  onChange={() => updateAlerts({ ...alerts, enabled: !alerts.enabled })}
                  className="w-4 h-4 accent-[#144535]"
                />
                تفعيل الأذان التلقائي
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={alerts.preAlert10m}
                  onChange={() => updateAlerts({ ...alerts, preAlert10m: !alerts.preAlert10m })}
                  className="w-4 h-4 accent-[#144535]"
                />
                تذكير قبل الأذان بـ 10 دقائق
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={alerts.chimeEnabled}
                  onChange={() => updateAlerts({ ...alerts, chimeEnabled: !alerts.chimeEnabled })}
                  className="w-4 h-4 accent-[#144535]"
                />
                تشغيل الصوت عند التنبيه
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

          {/* Dedicated Periodic Salawat & Spoken Adhkar Card */}
          <div className="border border-[#C9A45C]/60 rounded-2xl bg-gradient-to-l from-[#144535]/[0.07] to-transparent dark:from-[#C9A45C]/12 dark:bg-[#17211C] p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-serif-ar text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] inline-flex items-center gap-2">
                  <Heart className="w-5 h-5 text-[#8A6A2F] dark:text-[#E4C98B]" />
                  الأذكار الصوتية وتذكير «صلِّ على النبي ﷺ»
                </h2>
                <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] mt-1">
                  ينطق الموقع تلقائياً بالصلاة على النبي ﷺ والأذكار المأثورة بصوت عربي هادئ مع إشعار الجهاز.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {salawat.enabled && (
                  <span className="px-2.5 py-1.5 rounded-lg bg-[#144535]/10 dark:bg-[#2E7D63]/20 text-[11px] font-semibold text-[#144535] dark:text-[#98C9B7] tabular-nums">
                    القادم خلال {Math.floor(countdownSec / 60)}:
                    {String(countdownSec % 60).padStart(2, '0')}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    unlockMishkatAudio();
                    const next = { ...salawat, enabled: !salawat.enabled };
                    updateSalawat(next);
                    if (next.enabled && notifStatus === 'default') {
                      void requestNotif();
                    }
                  }}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    salawat.enabled
                      ? 'bg-[#144535] text-white dark:bg-[#C9A45C] dark:text-[#101714]'
                      : 'border border-[#C9A45C] text-[#7A5C24] dark:text-[#E4C98B] hover:bg-[#C9A45C]/15'
                  }`}
                >
                  {salawat.enabled ? 'مفعّل ويعمل ✓' : 'تفعيل التذكير الآن'}
                </button>
              </div>
            </div>

            {/* Audio unlock status for mobile/Chrome autoplay */}
            {!audioUnlocked ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300/70 dark:border-amber-700/50 bg-amber-50/80 dark:bg-amber-950/30 px-4 py-2.5">
                <p className="text-[11px] text-amber-900 dark:text-amber-200">
                  اضغط مرة واحدة لتفعيل التشغيل التلقائي لصوت الأذان والأذكار في المتصفح.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    unlockMishkatAudio();
                    playSalawatChime();
                    if (notifStatus === 'default') void requestNotif();
                    showTempToast('تم تفعيل الصوت التلقائي للأذان والأذكار بنجاح ✓');
                  }}
                  className="px-3 py-1 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-[11px] font-semibold shrink-0"
                >
                  تفعيل الصوت الآن
                </button>
              </div>
            ) : (
              <p className="text-[11px] text-[#144535] dark:text-[#98C9B7] inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                الصوت التلقائي مفعّل وجاهز لنطق الأذان والأذكار في وقتها.
              </p>
            )}

            {/* Mode Selector */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-[#5C615B] dark:text-[#A9B1A9] ml-1">محتوى التذكير:</span>
              {SALAWAT_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => updateSalawat({ ...salawat, mode: m.id })}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                    salawat.mode === m.id
                      ? 'bg-[#C9A45C] border-[#C9A45C] text-[#1B1E1C] font-semibold'
                      : 'border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {/* Interval Selector */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-[#5C615B] dark:text-[#A9B1A9] ml-1">التكرار كل:</span>
              {SALAWAT_INTERVALS.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => {
                    unlockMishkatAudio();
                    updateSalawat({ ...salawat, intervalMinutes: mins });
                  }}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium tabular-nums transition-colors ${
                    salawat.intervalMinutes === mins
                      ? 'bg-[#144535] border-[#144535] text-white dark:bg-[#2E7D63] dark:border-[#2E7D63]'
                      : 'border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]'
                  }`}
                >
                  {mins === 60 ? 'ساعة' : `${mins} د`}
                </button>
              ))}
            </div>

            {/* Quick Play Adhkar Audio Sets */}
            <div className="space-y-2 pt-2 border-t border-[#E5DFD3]/70 dark:border-[#28362F]/70">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#1B1E1C] dark:text-[#F2EFE9]">
                  استمع الآن إلى الأذكار بصوت هادئ:
                </span>
                {dhikrSpeaking && (
                  <button
                    type="button"
                    onClick={() => {
                      stopCurrentDhikrSpeech();
                      setActiveQuickSetId(null);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-red-700 text-white text-[11px] font-medium"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    إيقاف التلاوة
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {QUICK_ADHKAR_SETS.map((set) => {
                  const playingThis = activeQuickSetId === set.id && dhikrSpeaking;
                  return (
                    <button
                      key={set.id}
                      type="button"
                      onClick={() => void handlePlayQuickAdhkar(set.id, set.label, set.spokenText)}
                      className={`p-2.5 rounded-xl border text-right transition-colors ${
                        playingThis
                          ? 'bg-[#144535] border-[#144535] text-white dark:bg-[#2E7D63]'
                          : 'border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#101714] hover:border-[#C9A45C] text-[#1B1E1C] dark:text-[#F2EFE9]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold">{set.label}</span>
                        <Volume2 className={`w-3.5 h-3.5 shrink-0 ${playingThis ? 'text-[#E4C98B] animate-pulse' : 'text-[#8A6A2F] dark:text-[#C9A45C]'}`} />
                      </div>
                      <p className={`text-[10px] mt-0.5 line-clamp-1 ${playingThis ? 'text-white/80' : 'text-[#5C615B] dark:text-[#A9B1A9]'}`}>
                        {set.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Voice Persona & Volume Controls */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-[#E5DFD3]/70 dark:border-[#28362F]/70">
              <div className="md:col-span-2 space-y-1.5">
                <label className="block text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9]">
                  صوت قراءة الأذكار والصلاة على النبي ﷺ
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={salawat.voiceId}
                    onChange={(e) => {
                      const nextVoice = e.target.value as DhikrVoiceId;
                      updateSalawat({ ...salawat, voiceId: nextVoice });
                      prefetchDhikrAudio(
                        'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ، وَعَلَى آلِهِ وَصَحْبِهِ أَجْمَعِينَ.',
                        nextVoice
                      );
                    }}
                    className="flex-1 px-3 py-2 text-xs rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
                  >
                    {DHIKR_VOICES.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label} — {v.subtitle}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      unlockMishkatAudio();
                      void speakDhikrArabic(
                        'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ، وَعَلَى آلِهِ وَصَحْبِهِ أَجْمَعِينَ.',
                        { voiceId: salawat.voiceId, volume: salawat.voiceVolume }
                      );
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#C9A45C] bg-[#C9A45C]/12 hover:bg-[#C9A45C]/25 text-[#7A5C24] dark:text-[#E4C98B] text-xs font-semibold shrink-0 whitespace-nowrap"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    استمع للصوت
                  </button>
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9] tabular-nums">
                  مستوى صوت التذكير: {Math.round(salawat.voiceVolume * 100)}%
                </label>
                <input
                  type="range"
                  min={0.2}
                  max={1}
                  step={0.05}
                  value={salawat.voiceVolume}
                  onChange={(e) =>
                    updateSalawat({ ...salawat, voiceVolume: Number(e.target.value) })
                  }
                  aria-label="مستوى صوت التذكير"
                  className="w-full accent-[#144535] mt-2 cursor-pointer"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E5DFD3]/70 dark:border-[#28362F]/70">
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#1B1E1C] dark:text-[#F2EFE9]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={salawat.voiceEnabled}
                    onChange={() =>
                      updateSalawat({ ...salawat, voiceEnabled: !salawat.voiceEnabled })
                    }
                    className="w-4 h-4 accent-[#144535]"
                  />
                  نطق صوتي عربي واضح
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={salawat.chimeEnabled}
                    onChange={() =>
                      updateSalawat({ ...salawat, chimeEnabled: !salawat.chimeEnabled })
                    }
                    className="w-4 h-4 accent-[#144535]"
                  />
                  نغمة تنبيه هادئة
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={salawat.pauseDuringVideo}
                    onChange={() =>
                      updateSalawat({ ...salawat, pauseDuringVideo: !salawat.pauseDuringVideo })
                    }
                    className="w-4 h-4 accent-[#144535]"
                  />
                  عدم مقاطعة التلاوة/الفيديو بالصوت
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    incrementSalawatCount();
                    setSalawat(loadSalawatSettings());
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C9A45C]/20 hover:bg-[#C9A45C]/30 text-[#7A5C24] dark:text-[#F4DDA8] text-xs font-semibold tabular-nums"
                >
                  صلّيت وذكرت ({salawat.dailyCount.toLocaleString('ar-EG')})
                </button>
                <button
                  type="button"
                  onClick={() => void triggerTestSalawat()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] text-xs font-medium text-[#1B1E1C] dark:text-[#F2EFE9] hover:border-[#144535]"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  جرّب الصوت الآن
                </button>
              </div>
            </div>
          </div>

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
        </section>

        {/* Interactive Live Qibla Compass */}
        <aside className="lg:col-span-4 lg:sticky lg:top-20 border border-[#E5DFD3] dark:border-[#28362F] rounded-2xl bg-[#FEFDF9] dark:bg-[#17211C] p-6 sm:p-8 flex flex-col items-center text-center space-y-4">
          <div className="inline-flex items-center gap-1.5 text-xs text-[#8A6A2F] dark:text-[#C9A45C]">
            <Compass className="w-4 h-4" />
            بوصلة القبلة التفاعلية
          </div>
          <div>
            <h2 className="font-serif-ar text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
              {customLocationLabel || selectedCity.nameAr}
            </h2>
            <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] mt-1 tabular-nums">
              زاوية الكعبة: {qiblaBearing}° · المسافة: {kaabaDistanceKm.toLocaleString('ar-EG')} كم
            </p>
          </div>

          {/* Live Alignment Status */}
          {isAlignedWithQibla && (
            <div className="w-full py-2 px-3 rounded-xl bg-[#144535] text-[#F4DDA8] text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-sm">
              <CheckCircle2 className="w-4 h-4" />
              أنت الآن متجه نحو القبلة ✓
            </div>
          )}

          {/* Rotating Compass Dial */}
          <div className="relative">
            <svg
              viewBox="0 0 260 260"
              className="w-60 h-60 transition-transform duration-150"
              aria-label={`بوصلة القبلة بزاوية ${qiblaBearing} درجة`}
            >
              {/* Outer glow ring when aligned */}
              <circle
                cx="130"
                cy="130"
                r="118"
                fill="none"
                stroke={isAlignedWithQibla ? '#C9A45C' : 'var(--line)'}
                strokeWidth={isAlignedWithQibla ? '4' : '2'}
              />
              <circle
                cx="130"
                cy="130"
                r="100"
                fill="none"
                stroke="var(--line)"
                strokeWidth="1"
                strokeDasharray="4 6"
              />

              {/* Top fixed phone-direction marker */}
              <polygon points="130,2 123,14 137,14" fill="var(--accent)" />

              {/* Rotating cardinal dial (rotates opposite to device heading) */}
              <g
                transform={`rotate(${-effectiveHeading} 130 130)`}
                style={{ transition: 'transform 140ms ease-out' }}
              >
                <text x="130" y="38" textAnchor="middle" fill="var(--gold)" fontSize="13" fontWeight="700">
                  ش
                </text>
                <text x="224" y="135" textAnchor="middle" fill="var(--ink-muted)" fontSize="12" fontWeight="600">
                  ق
                </text>
                <text x="130" y="232" textAnchor="middle" fill="var(--ink-muted)" fontSize="12" fontWeight="600">
                  ج
                </text>
                <text x="36" y="135" textAnchor="middle" fill="var(--ink-muted)" fontSize="12" fontWeight="600">
                  غ
                </text>

                {/* Qibla needle inside the north-referenced dial */}
                <g transform={`rotate(${qiblaBearing} 130 130)`}>
                  <line
                    x1="130"
                    y1="130"
                    x2="130"
                    y2="48"
                    stroke={isAlignedWithQibla ? '#C9A45C' : 'var(--accent)'}
                    strokeWidth="4.5"
                    strokeLinecap="round"
                  />
                  <polygon points="130,30 120,52 140,52" fill="#C9A45C" />
                  {/* Small Kaaba square emblem */}
                  <rect
                    x="122"
                    y="54"
                    width="16"
                    height="14"
                    rx="2"
                    fill="#141816"
                    stroke="#C9A45C"
                    strokeWidth="1.5"
                  />
                  <line x1="122" y1="59" x2="138" y2="59" stroke="#C9A45C" strokeWidth="1.5" />
                </g>
              </g>

              <circle cx="130" cy="130" r="8" fill="var(--accent)" />
              <circle cx="130" cy="130" r="3" fill="#FBF9F4" />
            </svg>
          </div>

          <button
            type="button"
            onClick={() => void handleToggleCompass()}
            className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
              compassActive
                ? 'bg-[#C9A45C] text-[#101714] hover:bg-[#D5B26E]'
                : 'bg-[#144535] text-white dark:bg-[#2E7D63] hover:bg-[#0F3629]'
            }`}
          >
            <Compass className="w-4 h-4" />
            {compassActive ? 'إيقاف البوصلة الحية' : 'تفعيل البوصلة الحية (للهاتف)'}
          </button>

          {compassStatus && (
            <p className="text-[11px] leading-relaxed text-[#5C615B] dark:text-[#A9B1A9]">
              {compassStatus}
            </p>
          )}

          {/* Manual Heading Slider for Desktop / Calibration */}
          {!compassActive && (
            <div className="w-full pt-3 border-t border-[#E5DFD3] dark:border-[#28362F] space-y-2 text-right">
              <div className="flex items-center justify-between text-[11px] text-[#5C615B] dark:text-[#A9B1A9] tabular-nums">
                <span>توجيه الشمال يدوياً</span>
                <span>{manualHeading}°</span>
              </div>
              <input
                type="range"
                min={0}
                max={359}
                value={manualHeading}
                onChange={(e) => setManualHeading(Number(e.target.value))}
                aria-label="تدوير البوصلة يدوياً"
                className="w-full accent-[#144535] cursor-pointer"
              />
              <p className="text-[11px] text-[#5C615B] dark:text-[#A9B1A9] leading-relaxed">
                حرّك المؤشر ليطابق اتجاه وجهتك مقارنةً بالشمال الجغرافي حتى تصبح الإبرة الذهبية (الكعبة) بالأعلى تماماً.
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
