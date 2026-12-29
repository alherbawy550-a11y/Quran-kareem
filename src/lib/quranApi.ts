import {
  MushafPage,
  PrayerCity,
  PrayerTimingsData,
  QuranSearchResult,
  RadioStation,
  Reciter,
  RiwayahId,
  SurahDetail,
  SurahSummary,
} from '../types/app';
import { getRiwayahById } from '../data/riwayatData';

import heroMushafImg from '../assets/images/hero_mushaf_light_1797855856579.jpg';
import recitationAlcoveImg from '../assets/images/recitation_alcove_1797855857359.jpg';
import libraryManuscriptsImg from '../assets/images/library_manuscripts_1797855857323.jpg';
import propheticInfusionsImg from '../assets/images/prophetic_infusions_1797855859732.jpg';
import quranMosqueDawnImg from '../assets/images/quran_mosque_dawn_1797933377518.jpg';
import quranLanternNightImg from '../assets/images/quran_lantern_night_1797933378777.jpg';
import quranKaabaCalmImg from '../assets/images/quran_kaaba_calm_1797933376486.jpg';
import quranCalligraphyArtImg from '../assets/images/quran_calligraphy_art_1797933379459.jpg';
import sacredMonthsCrescentImg from '../assets/images/sacred_months_crescent_1797935789923.jpg';
import minbarKhutbahLightImg from '../assets/images/minbar_khutbah_light_1797935792711.jpg';

const API_BASE = 'https://api.alquran.cloud/v1';

export const QURAN_RADIOS: RadioStation[] = [
  {
    id: 'radio-cairo',
    name: 'إذاعة القرآن الكريم — تلاوات مختارة',
    description: 'بث متواصل على مدار الساعة لتلاوات خاشعة لكبار القراء.',
    streamUrl: 'https://backup.qurango.net/radio/mix',
  },
  {
    id: 'radio-husary',
    name: 'إذاعة محمود خليل الحصري',
    description: 'مصحف مرتل مضبوط للتعلم والمراجعة اليومية.',
    streamUrl: 'https://backup.qurango.net/radio/mahmoud_khalil_alhussary',
  },
  {
    id: 'radio-minshawi',
    name: 'إذاعة محمد صديق المنشاوي',
    description: 'صوت خاشع متواصل في المدرسة المصرية الأصيلة.',
    streamUrl: 'https://backup.qurango.net/radio/mohammed_siddiq_alminshawi',
  },
  {
    id: 'radio-abdulbasit',
    name: 'إذاعة عبد الباسط عبد الصمد',
    description: 'تلاوات مرتلة ومجودة خالدة على مدار اليوم.',
    streamUrl: 'https://backup.qurango.net/radio/abdulbasit_abdulsamad_mojawwad',
  },
  {
    id: 'radio-mustafa',
    name: 'إذاعة مصطفى إسماعيل',
    description: 'روائع المقامات والتلاوات المصرية الخالدة.',
    streamUrl: 'https://backup.qurango.net/radio/mustafa_ismail',
  },
  {
    id: 'radio-banna',
    name: 'إذاعة محمود علي البنا',
    description: 'تلاوات ندية خاشعة من أعلام التلاوة بمصر.',
    streamUrl: 'https://backup.qurango.net/radio/mahmoud_ali__albanna',
  },
  {
    id: 'radio-tablawi',
    name: 'إذاعة محمد محمود الطبلاوي',
    description: 'نبرة مصرية أصيلة وتلاوات مباركة متواصلة.',
    streamUrl: 'https://backup.qurango.net/radio/mohammad_altablaway',
  },
  {
    id: 'radio-alafasy',
    name: 'إذاعة مشاري راشد العفاسي',
    description: 'بث مباشر لتلاوات الشيخ مشاري العفاسي.',
    streamUrl: 'https://backup.qurango.net/radio/mishary_alafasi',
  },
  {
    id: 'radio-dosari',
    name: 'إذاعة ياسر الدوسري',
    description: 'تلاوات خاشعة بصوت إمام المسجد الحرام الشيخ ياسر الدوسري.',
    streamUrl: 'https://backup.qurango.net/radio/yasser_aldosari',
  },
  {
    id: 'radio-maher',
    name: 'إذاعة ماهر المعيقلي',
    description: 'بث مباشر متواصل للختمة المرتلة للشيخ ماهر المعيقلي.',
    streamUrl: 'https://backup.qurango.net/radio/maher',
  },
  {
    id: 'radio-abkr',
    name: 'إذاعة إدريس أبكر',
    description: 'تلاوات مؤثرة خاشعة على مدار الساعة للشيخ إدريس أبكر.',
    streamUrl: 'https://backup.qurango.net/radio/idrees_abkr',
  },
  {
    id: 'radio-tarateel',
    name: 'إذاعة تراتيل قصيرة خاشعة',
    description: 'مقاطع قصيرة مؤثرة للسكينة والتدبر.',
    streamUrl: 'https://backup.qurango.net/radio/tarateel',
  },
];

export const PRAYER_CITIES: PrayerCity[] = [
  // Egypt — major governorates (method 5 = Egyptian General Authority of Survey)
  { id: 'cairo', nameAr: 'القاهرة، مصر', city: 'Cairo', country: 'Egypt', lat: 30.0444, lng: 31.2357, defaultMethod: 5 },
  { id: 'giza', nameAr: 'الجيزة، مصر', city: 'Giza', country: 'Egypt', lat: 30.0131, lng: 31.2089, defaultMethod: 5 },
  { id: 'alex', nameAr: 'الإسكندرية، مصر', city: 'Alexandria', country: 'Egypt', lat: 31.2001, lng: 29.9187, defaultMethod: 5 },
  { id: 'mansoura', nameAr: 'المنصورة، مصر', city: 'Mansoura', country: 'Egypt', lat: 31.0409, lng: 31.3785, defaultMethod: 5 },
  { id: 'tanta', nameAr: 'طنطا، مصر', city: 'Tanta', country: 'Egypt', lat: 30.7865, lng: 31.0004, defaultMethod: 5 },
  { id: 'zagazig', nameAr: 'الزقازيق، مصر', city: 'Zagazig', country: 'Egypt', lat: 30.5877, lng: 31.502, defaultMethod: 5 },
  { id: 'portsaid', nameAr: 'بورسعيد، مصر', city: 'Port Said', country: 'Egypt', lat: 31.2653, lng: 32.3019, defaultMethod: 5 },
  { id: 'suez', nameAr: 'السويس، مصر', city: 'Suez', country: 'Egypt', lat: 29.9668, lng: 32.5498, defaultMethod: 5 },
  { id: 'ismailia', nameAr: 'الإسماعيلية، مصر', city: 'Ismailia', country: 'Egypt', lat: 30.5965, lng: 32.2715, defaultMethod: 5 },
  { id: 'damanhur', nameAr: 'دمنهور، مصر', city: 'Damanhur', country: 'Egypt', lat: 31.0341, lng: 30.4682, defaultMethod: 5 },
  { id: 'damietta', nameAr: 'دمياط، مصر', city: 'Damietta', country: 'Egypt', lat: 31.4175, lng: 31.8144, defaultMethod: 5 },
  { id: 'fayoum', nameAr: 'الفيوم، مصر', city: 'Faiyum', country: 'Egypt', lat: 29.3084, lng: 30.8428, defaultMethod: 5 },
  { id: 'benisuef', nameAr: 'بني سويف، مصر', city: 'Beni Suef', country: 'Egypt', lat: 29.0661, lng: 31.0994, defaultMethod: 5 },
  { id: 'minya', nameAr: 'المنيا، مصر', city: 'Minya', country: 'Egypt', lat: 28.0871, lng: 30.7618, defaultMethod: 5 },
  { id: 'asyut', nameAr: 'أسيوط، مصر', city: 'Asyut', country: 'Egypt', lat: 27.1809, lng: 31.1837, defaultMethod: 5 },
  { id: 'sohag', nameAr: 'سوهاج، مصر', city: 'Sohag', country: 'Egypt', lat: 26.5569, lng: 31.6948, defaultMethod: 5 },
  { id: 'qena', nameAr: 'قنا، مصر', city: 'Qena', country: 'Egypt', lat: 26.1551, lng: 32.716, defaultMethod: 5 },
  { id: 'luxor', nameAr: 'الأقصر، مصر', city: 'Luxor', country: 'Egypt', lat: 25.6872, lng: 32.6396, defaultMethod: 5 },
  { id: 'aswan', nameAr: 'أسوان، مصر', city: 'Aswan', country: 'Egypt', lat: 24.0889, lng: 32.8998, defaultMethod: 5 },
  { id: 'hurghada', nameAr: 'الغردقة، مصر', city: 'Hurghada', country: 'Egypt', lat: 27.2579, lng: 33.8116, defaultMethod: 5 },
  { id: 'sharm', nameAr: 'شرم الشيخ، مصر', city: 'Sharm El Sheikh', country: 'Egypt', lat: 27.9158, lng: 34.33, defaultMethod: 5 },
  { id: 'matrouh', nameAr: 'مرسى مطروح، مصر', city: 'Marsa Matruh', country: 'Egypt', lat: 31.3543, lng: 27.2373, defaultMethod: 5 },

  // Arab & Islamic World (each using its official calculation method)
  { id: 'makkah', nameAr: 'مكة المكرمة', city: 'Makkah', country: 'Saudi Arabia', lat: 21.4225, lng: 39.8262, defaultMethod: 4 },
  { id: 'madinah', nameAr: 'المدينة المنورة', city: 'Madinah', country: 'Saudi Arabia', lat: 24.4672, lng: 39.6112, defaultMethod: 4 },
  { id: 'riyadh', nameAr: 'الرياض، السعودية', city: 'Riyadh', country: 'Saudi Arabia', lat: 24.7136, lng: 46.6753, defaultMethod: 4 },
  { id: 'jeddah', nameAr: 'جدة، السعودية', city: 'Jeddah', country: 'Saudi Arabia', lat: 21.4858, lng: 39.1925, defaultMethod: 4 },
  { id: 'dubai', nameAr: 'دبي، الإمارات', city: 'Dubai', country: 'United Arab Emirates', lat: 25.2048, lng: 55.2708, defaultMethod: 16 },
  { id: 'amman', nameAr: 'عمّان، الأردن', city: 'Amman', country: 'Jordan', lat: 31.9454, lng: 35.9284, defaultMethod: 23 },
  { id: 'kuwait', nameAr: 'مدينة الكويت', city: 'Kuwait City', country: 'Kuwait', lat: 29.3759, lng: 47.9774, defaultMethod: 9 },
  { id: 'doha', nameAr: 'الدوحة، قطر', city: 'Doha', country: 'Qatar', lat: 25.2854, lng: 51.531, defaultMethod: 10 },
  { id: 'casablanca', nameAr: 'الدار البيضاء، المغرب', city: 'Casablanca', country: 'Morocco', lat: 33.5731, lng: -7.5898, defaultMethod: 21 },
  { id: 'istanbul', nameAr: 'إسطنبول، تركيا', city: 'Istanbul', country: 'Turkey', lat: 41.0082, lng: 28.9784, defaultMethod: 13 },
  { id: 'london', nameAr: 'لندن، بريطانيا', city: 'London', country: 'United Kingdom', lat: 51.5072, lng: -0.1276, defaultMethod: 3 },
];

export async function searchQuranAyahs(keyword: string): Promise<QuranSearchResult[]> {
  const q = keyword.trim();
  if (q.length < 2) return [];
  const res = await fetch(`${API_BASE}/search/${encodeURIComponent(q)}/all/quran-simple-clean`);
  if (!res.ok) {
    if (res.status === 404) return [];
    throw new Error('تعذّر تنفيذ البحث في الآيات حالياً.');
  }
  const json = await res.json();
  const matches = (json.data?.matches || []) as QuranSearchResult[];
  return matches.slice(0, 40);
}

function formatHHMM(hoursFloat: number): string {
  const totalMins = ((Math.round(hoursFloat * 60) % 1440) + 1440) % 1440;
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Offline astronomical prayer times calculator (solar declination & equation of time).
 * Used cleanly as fallback when Aladhan API is temporarily unreachable.
 */
export function computeLocalPrayerTimesFallback(
  lat: number,
  lng: number,
  methodId: number = 5,
  school: 0 | 1 = 0,
  date: Date = new Date()
): PrayerTimingsData {
  const rad = Math.PI / 180;
  const deg = 180 / Math.PI;
  const start = new Date(date.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((date.getTime() - start.getTime()) / 86_400_000);
  const g = ((2 * Math.PI) / 365) * (dayOfYear - 1);
  // Equation of time in minutes
  const eqTime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(g) -
      0.032077 * Math.sin(g) -
      0.014615 * Math.cos(2 * g) -
      0.040849 * Math.sin(2 * g));
  // Solar declination in radians
  const decl =
    0.006918 -
    0.399912 * Math.cos(g) +
    0.070257 * Math.sin(g) -
    0.006758 * Math.cos(2 * g) +
    0.000907 * Math.sin(2 * g) -
    0.002697 * Math.cos(3 * g) +
    0.00148 * Math.sin(3 * g);

  const tzHours = -date.getTimezoneOffset() / 60;
  const noon = 12 + tzHours - lng / 15 - eqTime / 60;

  const hourAngleForAngle = (angleDeg: number): number => {
    const cosH =
      (Math.sin(angleDeg * rad) - Math.sin(lat * rad) * Math.sin(decl)) /
      (Math.cos(lat * rad) * Math.cos(decl));
    const clamped = Math.max(-0.999, Math.min(0.999, cosH));
    return (Math.acos(clamped) * deg) / 15;
  };

  // Standard angles by method (Egyptian=5 default)
  const fajrAngle = methodId === 4 ? 18.5 : methodId === 3 ? 18 : methodId === 2 ? 15 : 19.5;
  const ishaAngle = methodId === 3 ? 17 : methodId === 2 ? 15 : 17.5;

  const fajrH = hourAngleForAngle(-fajrAngle);
  const sunriseH = hourAngleForAngle(-0.833);
  const asrFactor = school === 1 ? 2 : 1;
  const asrAngle = Math.atan(1 / (asrFactor + Math.tan(Math.abs(lat * rad - decl)))) * deg;
  const asrH = hourAngleForAngle(asrAngle);
  const ishaH = hourAngleForAngle(-ishaAngle);

  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();

  return {
    Fajr: formatHHMM(noon - fajrH),
    Sunrise: formatHHMM(noon - sunriseH),
    Dhuhr: formatHHMM(noon + 1 / 60),
    Asr: formatHHMM(noon + asrH),
    Maghrib: formatHHMM(noon + sunriseH),
    Isha: methodId === 4 ? formatHHMM(noon + sunriseH + 1.5) : formatHHMM(noon + ishaH),
    hijriDate: 'حساب فلكي محلي (دون اتصال)',
    gregorianDate: `${dd}-${mm}-${yyyy}`,
  };
}

async function fetchWithTimeout(url: string, timeoutMs = 8500): Promise<Response> {
  const controller = new AbortController();
  const id = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    window.clearTimeout(id);
  }
}

export async function fetchPrayerTimesByCity(
  city: PrayerCity,
  methodOverride: number | 'auto' = 'auto',
  school: 0 | 1 = 0
): Promise<PrayerTimingsData> {
  const method = methodOverride === 'auto' ? (city.defaultMethod ?? 5) : methodOverride;
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const url = `https://api.aladhan.com/v1/timings/${dd}-${mm}-${yyyy}?latitude=${city.lat}&longitude=${city.lng}&method=${method}&school=${school}`;
  try {
    const res = await fetchWithTimeout(url);
    if (!res.ok) throw new Error('aladhan_failed');
    const json = await res.json();
    return parseAladhanResponse(json.data);
  } catch {
    return computeLocalPrayerTimesFallback(city.lat, city.lng, method, school, now);
  }
}

export async function fetchPrayerTimesByCoords(
  lat: number,
  lng: number,
  method: number = 5,
  school: 0 | 1 = 0
): Promise<PrayerTimingsData> {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const url = `https://api.aladhan.com/v1/timings/${dd}-${mm}-${yyyy}?latitude=${lat}&longitude=${lng}&method=${method}&school=${school}`;
  try {
    const res = await fetchWithTimeout(url);
    if (!res.ok) throw new Error('aladhan_failed');
    const json = await res.json();
    return parseAladhanResponse(json.data);
  } catch {
    return computeLocalPrayerTimesFallback(lat, lng, method, school, now);
  }
}

export async function fetchIpLocationFallback(): Promise<{
  lat: number;
  lng: number;
  label: string;
} | null> {
  // Primary IP Geo service
  try {
    const res = await fetchWithTimeout('https://get.geojs.io/v1/ip/geo.json', 6000);
    if (res.ok) {
      const json = (await res.json()) as {
        latitude?: string;
        longitude?: string;
        city?: string;
        country?: string;
      };
      const lat = Number(json.latitude);
      const lng = Number(json.longitude);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        const nearest = findNearestPrayerCity(lat, lng);
        const label =
          nearest.distanceKm <= 80
            ? `${nearest.city.nameAr} (تقريبي عبر الشبكة)`
            : [json.city, json.country].filter(Boolean).join('، ') || 'موقعك التقريبي (عبر الشبكة)';
        return { lat, lng, label };
      }
    }
  } catch {
    // try backup
  }

  // Secondary IP Geo service
  try {
    const res = await fetchWithTimeout('https://ipwho.is/', 6000);
    if (res.ok) {
      const json = (await res.json()) as {
        success?: boolean;
        latitude?: number;
        longitude?: number;
        city?: string;
        country?: string;
      };
      if (json.success && Number.isFinite(json.latitude) && Number.isFinite(json.longitude)) {
        const lat = Number(json.latitude);
        const lng = Number(json.longitude);
        const nearest = findNearestPrayerCity(lat, lng);
        const label =
          nearest.distanceKm <= 80
            ? `${nearest.city.nameAr} (تقريبي عبر الشبكة)`
            : [json.city, json.country].filter(Boolean).join('، ') || 'موقعك التقريبي (عبر الشبكة)';
        return { lat, lng, label };
      }
    }
  } catch {
    // ignore
  }
  return null;
}

export function calculateDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function calculateDistanceToKaabaKm(lat: number, lng: number): number {
  return Math.round(calculateDistanceKm(lat, lng, 21.4225, 39.8262));
}

export function findNearestPrayerCity(
  lat: number,
  lng: number
): { city: PrayerCity; distanceKm: number } {
  let best = PRAYER_CITIES[0];
  let bestDist = Infinity;
  for (const c of PRAYER_CITIES) {
    const d = calculateDistanceKm(lat, lng, c.lat, c.lng);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return { city: best, distanceKm: bestDist };
}

function parseAladhanResponse(data: {
  timings: Record<string, string>;
  date?: {
    hijri?: { day?: string; month?: { ar?: string }; year?: string };
    gregorian?: { date?: string };
  };
}): PrayerTimingsData {
  const t = data.timings || {};
  const strip = (s?: string) => (s || '--:--').split(' ')[0];
  const hijri = data.date?.hijri;
  const hijriDate = hijri
    ? `${hijri.day || ''} ${hijri.month?.ar || ''} ${hijri.year || ''} هـ`.trim()
    : '';
  return {
    Fajr: strip(t.Fajr),
    Sunrise: strip(t.Sunrise),
    Dhuhr: strip(t.Dhuhr),
    Asr: strip(t.Asr),
    Maghrib: strip(t.Maghrib),
    Isha: strip(t.Isha),
    hijriDate,
    gregorianDate: data.date?.gregorian?.date || '',
  };
}

export function calculateQiblaBearing(lat: number, lng: number): number {
  const kaabaLat = (21.4225 * Math.PI) / 180;
  const kaabaLng = (39.8262 * Math.PI) / 180;
  const userLat = (lat * Math.PI) / 180;
  const userLng = (lng * Math.PI) / 180;
  const deltaLng = kaabaLng - userLng;
  const y = Math.sin(deltaLng);
  const x = Math.cos(userLat) * Math.tan(kaabaLat) - Math.sin(userLat) * Math.cos(deltaLng);
  const bearing = (Math.atan2(y, x) * 180) / Math.PI;
  return (bearing + 360) % 360;
}

const REFAAT_SURAHS = [
  1, 10, 11, 12, 17, 18, 19, 20, 48, 54, 55, 56, 69, 72, 73, 75, 76, 77, 78, 79,
  81, 82, 83, 85, 86, 87, 88, 89, 96, 98, 100,
];

const SAYYAD_SURAHS = [
  2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 16, 17, 19, 20, 21, 22, 24, 26, 27, 28, 29,
  32, 33, 35, 38, 40, 41, 42, 43, 45, 46, 47, 52, 53, 54, 59, 60, 67, 68, 69, 77,
  78, 79, 80, 81, 82, 87, 88, 89, 90, 91, 92, 94, 95, 96, 97, 98, 99, 100, 101,
  102, 103, 104, 105,
];

export const RECITERS: Reciter[] = [
  // ================= كبار مشايخ مصر =================
  {
    id: 'husary',
    name: 'محمود خليل الحصري',
    style: 'مرتل · حفص عن عاصم',
    country: 'مصر',
    serverBase: 'https://cdn.mp3quran.net/audio/mahmoud-husary/r1',
    description: 'مدرسة الضبط والإتقان، مثالي للمراجعة وتصحيح التلاوة.',
    isEgyptian: true,
    riwayahTag: 'murattal',
  },
  {
    id: 'husary-mujawwad',
    name: 'محمود خليل الحصري (المجوّد)',
    style: 'مجوّد · حفص عن عاصم',
    country: 'مصر',
    serverBase: 'https://cdn.mp3quran.net/audio/mahmoud-husary/r2',
    description: 'الختمة المجوّدة الكاملة بشيخ عموم المقارئ المصرية.',
    isEgyptian: true,
    riwayahTag: 'mujawwad',
  },
  {
    id: 'husary-muallim',
    name: 'محمود خليل الحصري (المعلّم)',
    style: 'المصحف المعلّم · للحفظ',
    country: 'مصر',
    serverBase: 'https://cdn.mp3quran.net/audio/mahmoud-husary/r6',
    description: 'النسخة التعليمية المثالية للحفظ وتكرار الآيات.',
    isEgyptian: true,
    riwayahTag: 'muallim',
  },
  {
    id: 'minshawi',
    name: 'محمد صديق المنشاوي',
    style: 'مرتل · حفص عن عاصم',
    country: 'مصر',
    serverBase: 'https://cdn.mp3quran.net/audio/muhammad-minshawi/r1',
    description: 'صوت خاشع مؤثر يبعث السكينة والتدبر في معاني الآيات.',
    isEgyptian: true,
    riwayahTag: 'murattal',
  },
  {
    id: 'minshawi-mujawwad',
    name: 'محمد صديق المنشاوي (المجوّد)',
    style: 'مجوّد · حفص عن عاصم',
    country: 'مصر',
    serverBase: 'https://cdn.mp3quran.net/audio/muhammad-minshawi/r2',
    description: 'أروع التلاوات المجوّدة الباكية الخاشعة في تاريخ مصر.',
    isEgyptian: true,
    riwayahTag: 'mujawwad',
  },
  {
    id: 'minshawi-muallim',
    name: 'محمد صديق المنشاوي (المعلّم)',
    style: 'المصحف المعلّم · مع الأطفال',
    country: 'مصر',
    serverBase: 'https://cdn.mp3quran.net/audio/muhammad-minshawi/r3',
    description: 'المصحف المعلّم بترديد الأطفال لتسهيل الحفظ والإتقان.',
    isEgyptian: true,
    riwayahTag: 'muallim',
  },
  {
    id: 'abdulbasit',
    name: 'عبد الباسط عبد الصمد',
    style: 'مرتل · حفص عن عاصم',
    country: 'مصر',
    serverBase: 'https://cdn.mp3quran.net/audio/abdulbasit-abdulsamad/r3',
    description: 'أداء كلاسيكي رفيع يحمل روح المدرسة المصرية الأصيلة.',
    isEgyptian: true,
    riwayahTag: 'murattal',
  },
  {
    id: 'abdulbasit-mujawwad',
    name: 'عبد الباسط عبد الصمد (المجوّد)',
    style: 'مجوّد · حفص عن عاصم',
    country: 'مصر',
    serverBase: 'https://cdn.mp3quran.net/audio/abdulbasit-abdulsamad/r1',
    description: 'الحنجرة الذهبية في أبدع ختمة مجوّدة كاملة.',
    isEgyptian: true,
    riwayahTag: 'mujawwad',
  },
  {
    id: 'mustafa-ismail',
    name: 'مصطفى إسماعيل',
    style: 'مرتل · حفص عن عاصم',
    country: 'مصر',
    serverBase: 'https://cdn.mp3quran.net/audio/mustafa-ismail/r1',
    description: 'أمير المقامات القرآنية وبلاغة الأداء الصوتي الفريد.',
    isEgyptian: true,
    riwayahTag: 'murattal',
  },
  {
    id: 'mustafa-ismail-mujawwad',
    name: 'مصطفى إسماعيل (المجوّد)',
    style: 'مجوّد · حفص عن عاصم',
    country: 'مصر',
    serverBase: 'https://cdn.mp3quran.net/audio/mustafa-ismail/r2',
    description: 'ختمة مجوّدة كاملة بروائع التنقلات النغمية والتفسير الصوتي.',
    isEgyptian: true,
    riwayahTag: 'mujawwad',
  },
  {
    id: 'banna',
    name: 'محمود علي البنا',
    style: 'مرتل · حفص عن عاصم',
    country: 'مصر',
    serverBase: 'https://cdn.mp3quran.net/audio/mahmoud-banna/r1',
    description: 'صوت عذب ندي يجمع بين الوقار وحلاوة النبرة المصرية.',
    isEgyptian: true,
    riwayahTag: 'murattal',
  },
  {
    id: 'banna-mujawwad',
    name: 'محمود علي البنا (المجوّد)',
    style: 'مجوّد · حفص عن عاصم',
    country: 'مصر',
    serverBase: 'https://cdn.mp3quran.net/audio/mahmoud-banna/r2',
    description: 'الختمة المجوّدة الكاملة بصوت الشيخ محمود علي البنا.',
    isEgyptian: true,
    riwayahTag: 'mujawwad',
  },
  {
    id: 'tablawi',
    name: 'محمد محمود الطبلاوي',
    style: 'مرتل · حفص عن عاصم',
    country: 'مصر',
    serverBase: 'https://cdn.mp3quran.net/audio/muhammad-tablawi/r1',
    description: 'قارئ مصر الأصيل بنبرته القوية وأدائه الراسخ.',
    isEgyptian: true,
    riwayahTag: 'murattal',
  },
  {
    id: 'tablawi-mujawwad',
    name: 'محمد محمود الطبلاوي (المجوّد)',
    style: 'مجوّد · حفص عن عاصم',
    country: 'مصر',
    serverBase: 'https://cdn.mp3quran.net/audio/muhammad-tablawi/r2',
    description: 'المصحف المجوّد الكامل لفضيلة الشيخ محمد محمود الطبلاوي.',
    isEgyptian: true,
    riwayahTag: 'mujawwad',
  },
  {
    id: 'refaat',
    name: 'محمد رفعت (تسجيلات نادرة)',
    style: 'تراث إذاعي · 31 سورة متوفرة',
    country: 'مصر',
    serverBase: 'https://cdn.mp3quran.net/audio/muhammad-refaat/r1',
    description: 'قيثارة السماء ومؤسس إذاعة القرآن الكريم بمصر.',
    isEgyptian: true,
    riwayahTag: 'mujawwad',
    availableSurahs: REFAAT_SURAHS,
  },
  {
    id: 'sayyad',
    name: 'شعبان الصياد (تسجيلات مختارة)',
    style: 'تراث مصري · 65 سورة متوفرة',
    country: 'مصر',
    serverBase: 'https://cdn.mp3quran.net/audio/shaban-sayyad/r1',
    description: 'أداء مصري عميق خاشع يحمل أصالة الرعيل الذهبي.',
    isEgyptian: true,
    riwayahTag: 'mujawwad',
    availableSurahs: SAYYAD_SURAHS,
  },
  {
    id: 'jibreel',
    name: 'محمد جبريل',
    style: 'مرتل · حفص عن عاصم',
    country: 'مصر',
    serverBase: 'https://cdn.mp3quran.net/audio/muhammad-jibreel/r1',
    description: 'أحد أشهر قراء التراويح بالقاهرة بصوته الرخيم الخاشع.',
    isEgyptian: true,
    riwayahTag: 'murattal',
  },
  {
    id: 'naina',
    name: 'أحمد نعينع',
    style: 'مرتل · حفص عن عاصم',
    country: 'مصر',
    serverBase: 'https://cdn.mp3quran.net/audio/ahmad-naina/r1',
    description: 'طبيب وقارئ مصر الشهير بتلاواته المتقنة الرصينة.',
    isEgyptian: true,
    riwayahTag: 'murattal',
  },
  {
    id: 'kamel',
    name: 'عبد الله كامل',
    style: 'مرتل · حفص عن عاصم',
    country: 'مصر',
    serverBase: 'https://cdn.mp3quran.net/audio/abdullah-kamel/r1',
    description: 'الشيخ الكفيف الراحل بصوته الشجي المؤثر الذي أحبته القلوب.',
    isEgyptian: true,
    riwayahTag: 'murattal',
  },
  {
    id: 'hassan-saleh',
    name: 'حسن صالح',
    style: 'مرتل · حفص عن عاصم',
    country: 'مصر',
    serverBase: 'https://cdn.mp3quran.net/audio/hassan-saleh/r1',
    description: 'تلاوة هادئة ندية بصوت دافئ يبعث الطمأنينة.',
    isEgyptian: true,
    riwayahTag: 'murattal',
  },
  {
    id: 'yasser-salama',
    name: 'ياسر سلامة',
    style: 'مرتل · حدر وتلاوة سريعة',
    country: 'مصر',
    serverBase: 'https://cdn.mp3quran.net/audio/yasser-salama/r1',
    description: 'مثالي لمراجعة الحفظ اليومي وسماع الأجزاء بسرعة متزنة.',
    isEgyptian: true,
    riwayahTag: 'murattal',
  },
  {
    id: 'lahouni',
    name: 'مصطفى اللاهوني',
    style: 'مرتل · حفص عن عاصم',
    country: 'مصر',
    serverBase: 'https://cdn.mp3quran.net/audio/mustafa-lahouni/r1',
    description: 'أسلوب مصري وقور واضح المخارج ومريح للاستماع.',
    isEgyptian: true,
    riwayahTag: 'murattal',
  },
  {
    id: 'abdulhakam',
    name: 'محمود عبد الحكم',
    style: 'مرتل · حفص عن عاصم',
    country: 'مصر',
    serverBase: 'https://cdn.mp3quran.net/audio/mahmoud-abdulhakam/r1',
    description: 'من أعلام إذاعة القرآن الكريم المصرية بأدائه الهادئ الخاشع.',
    isEgyptian: true,
    riwayahTag: 'murattal',
  },
  {
    id: 'ahmad-amer',
    name: 'أحمد عامر',
    style: 'مرتل · حفص عن عاصم',
    country: 'مصر',
    serverBase: 'https://cdn.mp3quran.net/audio/ahmad-amer/r1',
    description: 'شيخ المقارئ الراحل بصوته الوقور وضبطه العالي.',
    isEgyptian: true,
    riwayahTag: 'murattal',
  },
  {
    id: 'shahat',
    name: 'عبد الرحمن الشحات',
    style: 'مرتل · حفص عن عاصم',
    country: 'مصر',
    serverBase: 'https://cdn.mp3quran.net/audio/abdulrahman-shahat/r1',
    description: 'من الأصوات المصرية الشابة المتقنة العذبة.',
    isEgyptian: true,
    riwayahTag: 'murattal',
  },
  {
    id: 'sayed-ramadan',
    name: 'سيد رمضان',
    style: 'مرتل · حفص عن عاصم',
    country: 'مصر',
    serverBase: 'https://cdn.mp3quran.net/audio/sayed-ramadan/r1',
    description: 'قارئ مصري قدير يجمع بين الرصانة والخشوع.',
    isEgyptian: true,
    riwayahTag: 'murattal',
  },

  // ================= مشاهير القراء في العالم الإسلامي =================
  {
    id: 'alafasy',
    name: 'مشاري راشد العفاسي',
    style: 'مرتل · حفص عن عاصم',
    country: 'الكويت',
    serverBase: 'https://server8.mp3quran.net/afs',
    description: 'تلاوة ندية خاشعة تجمع بين جودة الأداء ووضوح المخارج.',
    riwayahTag: 'murattal',
  },
  {
    id: 'maher',
    name: 'ماهر المعيقلي',
    style: 'مرتل · حفص عن عاصم',
    country: 'السعودية',
    serverBase: 'https://server12.mp3quran.net/maher',
    description: 'تلاوة سلسة هادئة من رحاب المسجد الحرام مناسبة للختمات اليومية.',
    riwayahTag: 'murattal',
  },
  {
    id: 'sudais',
    name: 'عبد الرحمن السديس',
    style: 'مرتل · حفص عن عاصم',
    country: 'السعودية',
    serverBase: 'https://server11.mp3quran.net/sds',
    description: 'إمام المسجد الحرام بنبرته الواضحة وأسلوبه المميز.',
    riwayahTag: 'murattal',
  },
  {
    id: 'dosari',
    name: 'ياسر الدوسري',
    style: 'مرتل · حفص عن عاصم',
    country: 'السعودية',
    serverBase: 'https://cdn.mp3quran.net/audio/yasser-dosari/r1',
    description: 'تلاوات مؤثرة بخشوع عميق من محراب المسجد الحرام.',
    riwayahTag: 'murattal',
  },
  {
    id: 'shuraim',
    name: 'سعود الشريم',
    style: 'مرتل · حفص عن عاصم',
    country: 'السعودية',
    serverBase: 'https://cdn.mp3quran.net/audio/saud-shuraim/r1',
    description: 'أسلوب رصين متزن عُرف به في صلوات الحرم المكي لسنوات.',
    riwayahTag: 'murattal',
  },
  {
    id: 'hudhaifi',
    name: 'علي بن عبد الرحمن الحذيفي',
    style: 'مرتل · حفص عن عاصم',
    country: 'السعودية',
    serverBase: 'https://cdn.mp3quran.net/audio/ali-hudhaifi/r1',
    description: 'إمام المسجد النبوي بنبرة وقورة وضبط متقن.',
    riwayahTag: 'murattal',
  },
  {
    id: 'ali-jaber',
    name: 'علي جابر',
    style: 'مرتل · حفص عن عاصم',
    country: 'السعودية',
    serverBase: 'https://cdn.mp3quran.net/audio/ali-jaber/r1',
    description: 'إمام المسجد الحرام الراحل بصوته الندي المحفور في الذاكرة.',
    riwayahTag: 'murattal',
  },
  {
    id: 'ghamdi',
    name: 'سعد الغامدي',
    style: 'مرتل · حفص عن عاصم',
    country: 'السعودية',
    serverBase: 'https://cdn.mp3quran.net/audio/saad-ghamdi/r1',
    description: 'تلاوة مريحة هادئة من أحب الأصوات للورد اليومي.',
    riwayahTag: 'murattal',
  },
  {
    id: 'shatri',
    name: 'أبو بكر الشاطري',
    style: 'مرتل · حفص عن عاصم',
    country: 'السعودية',
    serverBase: 'https://cdn.mp3quran.net/audio/abubakr-shatri/r1',
    description: 'أداء مميز سلس سريع الفهم ومحبب للمستمعين.',
    riwayahTag: 'murattal',
  },
  {
    id: 'qatami',
    name: 'ناصر القطامي',
    style: 'مرتل · حفص عن عاصم',
    country: 'السعودية',
    serverBase: 'https://cdn.mp3quran.net/audio/nasser-qatami/r1',
    description: 'تلاوة مفعمة بالتدبر والسكينة ونبرة شجية محببة.',
    riwayahTag: 'murattal',
  },
  {
    id: 'abkar',
    name: 'إدريس أبكر',
    style: 'مرتل · حفص عن عاصم',
    country: 'اليمن',
    serverBase: 'https://cdn.mp3quran.net/audio/idrees-abkar/r1',
    description: 'صوت ندي خاشع معروف بصفائه وحسن وقوفه على المعاني.',
    riwayahTag: 'murattal',
  },
  {
    id: 'ajmi',
    name: 'أحمد بن علي العجمي',
    style: 'مرتل · حفص عن عاصم',
    country: 'السعودية',
    serverBase: 'https://cdn.mp3quran.net/audio/ahmad-ajmi/r1',
    description: 'أداء مميز متدفق يجمع بين القوة والصفاء الصوتي.',
    riwayahTag: 'murattal',
  },
  {
    id: 'jalil',
    name: 'خالد الجليل',
    style: 'مرتل · حفص عن عاصم',
    country: 'السعودية',
    serverBase: 'https://cdn.mp3quran.net/audio/khalid-jalil/r1',
    description: 'تلاوة هادئة تملأ القلب طمأنينة وخشوعاً.',
    riwayahTag: 'murattal',
  },
  {
    id: 'fares',
    name: 'فارس عباد',
    style: 'مرتل · حفص عن عاصم',
    country: 'اليمن',
    serverBase: 'https://cdn.mp3quran.net/audio/fares-abbad/r1',
    description: 'أداء عذب منضبط مناسب للاستماع الطويل والورد اليومي.',
    riwayahTag: 'murattal',
  },
  {
    id: 'ayyub',
    name: 'محمد أيوب',
    style: 'مرتل · حفص عن عاصم',
    country: 'السعودية',
    serverBase: 'https://cdn.mp3quran.net/audio/muhammad-ayyub/r2',
    description: 'إمام المسجد النبوي الراحل بصوته الوقور الأصيل.',
    riwayahTag: 'murattal',
  },
  {
    id: 'hani-rifai',
    name: 'هاني الرفاعي',
    style: 'مرتل · حفص عن عاصم',
    country: 'السعودية',
    serverBase: 'https://cdn.mp3quran.net/audio/hani-rifai/r1',
    description: 'تلاوة مؤثرة خاشعة تلامس القلوب بسكينتها.',
    riwayahTag: 'murattal',
  },
  {
    id: 'minshawi-1967',
    name: 'محمد صديق المنشاوي (تسجيل 1967م)',
    style: 'مرتل نادر · حفص عن عاصم',
    country: 'مصر',
    serverBase: 'https://cdn.mp3quran.net/audio/muhammad-minshawi/r4',
    description: 'تسجيل إذاعي نادر من عام 1387 هـ / 1967م للشيخ المنشاوي بروحانية استثنائية.',
    isEgyptian: true,
    riwayahTag: 'murattal',
  },
  {
    id: 'akram-alaqmi',
    name: 'أكرم العلاقمي',
    style: 'مرتل · حفص عن عاصم',
    country: 'ليبيا',
    serverBase: 'https://cdn.mp3quran.net/audio/akram-alaqmi/r1',
    description: 'تلاوة متزنة بصوت عذب وإتقان واضح لأحكام التلاوة.',
    riwayahTag: 'murattal',
  },
  {
    id: 'muhammad-luhaidan',
    name: 'محمد اللحيدان',
    style: 'مرتل · حفص عن عاصم',
    country: 'السعودية',
    serverBase: 'https://cdn.mp3quran.net/audio/muhammad-luhaidan/r1',
    description: 'صوت مؤثر قوي الأداء في الوقوف على معاني الآيات.',
    riwayahTag: 'murattal',
  },
  {
    id: 'ayyub-r1',
    name: 'محمد أيوب (التسجيل الكامل الأول)',
    style: 'مرتل · حفص عن عاصم',
    country: 'السعودية',
    serverBase: 'https://cdn.mp3quran.net/audio/muhammad-ayyub/r1',
    description: 'نسخة تسجيلية أخرى مميزة لإمام المسجد النبوي الراحل.',
    riwayahTag: 'murattal',
  },
  {
    id: 'muhammad-abdulkareem',
    name: 'محمد عبدالكريم (ورش الأصبهاني)',
    style: 'مرتل · ورش عن نافع',
    country: 'السودان',
    serverBase: 'https://cdn.mp3quran.net/audio/muhammad-abdulkareem/r2',
    description: 'ختمة مرتلة برواية ورش من طريق الأصبهاني بأداء رصين.',
    riwayahTag: 'murattal',
    riwayahId: 'warsh',
    riwayahName: 'ورش عن نافع',
  },
  {
    id: 'muhammad-abdullah-kisai',
    name: 'محمد عبدالحكيم سعيد العبدالله',
    style: 'مرتل · الدوري عن الكسائي',
    country: 'مصر',
    serverBase: 'https://cdn.mp3quran.net/audio/muhammad-abdullah/r2',
    description: 'قراءة متقنة برواية الدوري عن الكسائي بصوت هادئ.',
    isEgyptian: true,
    riwayahTag: 'murattal',
    riwayahId: 'doori_kisai',
    riwayahName: 'الدوري عن الكسائي',
  },
  {
    id: 'zain-ahmad',
    name: 'الزين محمد أحمد',
    style: 'مرتل · حفص عن عاصم',
    country: 'السودان',
    serverBase: 'https://cdn.mp3quran.net/audio/zain-ahmad/r1',
    description: 'تلاوة سودانية عريقة مفعمة بالخشوع والجمال.',
    riwayahTag: 'murattal',
  },
  {
    id: 'noreen-siddiq',
    name: 'نورين محمد صديق',
    style: 'مرتل · الدوري عن أبي عمرو',
    country: 'السودان',
    serverBase: 'https://cdn.mp3quran.net/audio/noreen-siddiq/r1',
    description: 'صوت شجي خالد برواية الدوري عن أبي عمرو.',
    riwayahTag: 'murattal',
    riwayahId: 'doori_amr',
    riwayahName: 'الدوري عن أبي عمرو',
  },
  {
    id: 'majed-zamil',
    name: 'ماجد الزامل',
    style: 'مرتل · حفص عن عاصم',
    country: 'السعودية',
    serverBase: 'https://cdn.mp3quran.net/audio/majed-zamil/r1',
    description: 'تلاوة صافية هادئة مناسبة للتدبر والسكينة.',
    riwayahTag: 'murattal',
  },
  {
    id: 'adel-kalbani',
    name: 'عادل الكلباني',
    style: 'مرتل · حفص عن عاصم',
    country: 'السعودية',
    serverBase: 'https://cdn.mp3quran.net/audio/adel-kalbani/r1',
    description: 'إمام المسجد الحرام سابقاً بنبرة عميقة رخيمة.',
    riwayahTag: 'murattal',
  },
  {
    id: 'tawfeeq-sayegh',
    name: 'توفيق الصايغ',
    style: 'مرتل · حفص عن عاصم',
    country: 'إريتريا',
    serverBase: 'https://cdn.mp3quran.net/audio/tawfeeq-sayegh/r1',
    description: 'قراءة متقنة شجية تحظى بمحبة واسعة في العالم الإسلامي.',
    riwayahTag: 'murattal',
  },
  {
    id: 'jamal-abdullah',
    name: 'جمال شاكر عبدالله',
    style: 'مرتل · حفص عن عاصم',
    country: 'العراق',
    serverBase: 'https://cdn.mp3quran.net/audio/jamal-abdullah/r1',
    description: 'تلاوة متأنية واضحة المخارج تبعث على الهدوء.',
    riwayahTag: 'murattal',
  },
  {
    id: 'moeedh-harthi',
    name: 'معيض الحارثي',
    style: 'مرتل · حفص عن عاصم',
    country: 'السعودية',
    serverBase: 'https://cdn.mp3quran.net/audio/moeedh-harthi/r1',
    description: 'تلاوة متزنة منضبطة بصوت واضح ومريح للأذن.',
    riwayahTag: 'murattal',
  },
  {
    id: 'abdullah-kandari',
    name: 'عبدالله الكندري',
    style: 'مرتل · حفص عن عاصم',
    country: 'الكويت',
    serverBase: 'https://cdn.mp3quran.net/audio/abdullah-kandari/r1',
    description: 'صوت نقي رقيق ومؤثر في تلاوة السور والآيات.',
    riwayahTag: 'murattal',
  },
  {
    id: 'abdullah-qarafi',
    name: 'عبدالله القرافي',
    style: 'مرتل · حفص عن عاصم',
    country: 'السعودية',
    serverBase: 'https://cdn.mp3quran.net/audio/abdullah-qarafi/r1',
    description: 'إمام مسجد قباء بنبرة روحانية مريحة ومؤثرة.',
    riwayahTag: 'murattal',
  },
  {
    id: 'junaid-abdullah',
    name: 'جنيد آدم عبدالله',
    style: 'مرتل · حفص عن عاصم',
    country: 'تشاد',
    serverBase: 'https://cdn.mp3quran.net/audio/junaid-abdullah/r1',
    description: 'قراءة متميزة بالثبات والوضوح والخشوع.',
    riwayahTag: 'murattal',
  },
  {
    id: 'wadee-yamani',
    name: 'وديع اليمني',
    style: 'مرتل · حفص عن عاصم',
    country: 'اليمن',
    serverBase: 'https://cdn.mp3quran.net/audio/wadee-yamani/r1',
    description: 'من أعذب الأصوات الشابة في التلاوة الخاشعة الهادئة.',
    riwayahTag: 'murattal',
  },
  {
    id: 'raad-kurdi',
    name: 'رعد محمد الكردي',
    style: 'مرتل · حفص عن عاصم',
    country: 'العراق',
    serverBase: 'https://cdn.mp3quran.net/audio/raad-kurdi/r1',
    description: 'صوت مؤثر جداً يمتاز بعذوبة النبرة وعمق التدبر.',
    riwayahTag: 'murattal',
  },
  {
    id: 'abdulrahman-oosi',
    name: 'عبدالرحمن العوسي',
    style: 'مرتل · حفص عن عاصم',
    country: 'السعودية',
    serverBase: 'https://cdn.mp3quran.net/audio/abdulrahman-oosi/r1',
    description: 'تلاوة مريحة صافية مناسبة للصلاة والمراجعة اليومية.',
    riwayahTag: 'murattal',
  },
  {
    id: 'khalifa-tunaiji',
    name: 'خليفة الطنيجي',
    style: 'مرتل · حفص عن عاصم',
    country: 'الإمارات',
    serverBase: 'https://cdn.mp3quran.net/audio/khalifa-tunaiji/r1',
    description: 'قراءة متقنة بأداء وقور ونبرة مطمئنة.',
    riwayahTag: 'murattal',
  },
  {
    id: 'abdullah-mousa',
    name: 'عبدالله الموسى',
    style: 'مرتل · حفص عن عاصم',
    country: 'السعودية',
    serverBase: 'https://cdn.mp3quran.net/audio/abdullah-mousa/r1',
    description: 'أداء هادئ سلس ييسّر الاستماع والمتابعة في المصحف.',
    riwayahTag: 'murattal',
  },
  {
    id: 'abdullah-khalaf',
    name: 'عبدالله الخلف',
    style: 'مرتل · حفص عن عاصم',
    country: 'السعودية',
    serverBase: 'https://cdn.mp3quran.net/audio/abdullah-khalaf/r1',
    description: 'تلاوة ندية خاشعة مع عناية دقيقة بمخارج الحروف.',
    riwayahTag: 'murattal',
  },
  {
    id: 'mansour-salimi',
    name: 'منصور السالمي',
    style: 'مرتل · حفص عن عاصم',
    country: 'السعودية',
    serverBase: 'https://cdn.mp3quran.net/audio/mansour-salimi/r1',
    description: 'تلاوات مؤثرة قريبة من القلوب تزيد الإيمان والخشوع.',
    riwayahTag: 'murattal',
  },
  {
    id: 'ahmad-deeban',
    name: 'أحمد ديبان (ورش الأزرق)',
    style: 'مرتل · ورش عن نافع',
    country: 'المغرب العربي',
    serverBase: 'https://cdn.mp3quran.net/audio/ahmad-deeban/r7',
    description: 'ختمة متقنة برواية ورش عن نافع من طريق الأزرق.',
    riwayahTag: 'murattal',
    riwayahId: 'warsh',
    riwayahName: 'ورش عن نافع',
  },
  {
    id: 'malallah-jaber',
    name: 'مال الله عبدالرحمن الجابر',
    style: 'مرتل · حفص عن عاصم',
    country: 'قطر',
    serverBase: 'https://cdn.mp3quran.net/audio/malallah-jaber/r1',
    description: 'تلاوة خليجية هادئة رصينة الأداء والمخارج.',
    riwayahTag: 'murattal',
  },
  {
    id: 'shirzad-taher',
    name: 'شيرزاد عبدالرحمن طاهر',
    style: 'مرتل · حفص عن عاصم',
    country: 'العراق',
    serverBase: 'https://cdn.mp3quran.net/audio/shirzad-taher/r1',
    description: 'قراءة شجية مميزة جمعت بين الخشوع وحسن الصوت.',
    riwayahTag: 'murattal',
  },
  {
    id: 'salah-budair',
    name: 'صلاح البدير',
    style: 'مرتل · حفص عن عاصم',
    country: 'السعودية',
    serverBase: 'https://cdn.mp3quran.net/audio/salah-budair/r1',
    description: 'إمام المسجد النبوي الشريف بصوته الوقور المتدبر.',
    riwayahTag: 'murattal',
  },
  {
    id: 'salah-bukhatir',
    name: 'صلاح بو خاطر',
    style: 'مرتل · حفص عن عاصم',
    country: 'الإمارات',
    serverBase: 'https://cdn.mp3quran.net/audio/salah-bukhatir/r1',
    description: 'صوت عذب قريب من النفوس مثالي للورد اليومي.',
    riwayahTag: 'murattal',
  },
  {
    id: 'abdullah-buaijan',
    name: 'عبدالله البعيجان',
    style: 'مرتل · حفص عن عاصم',
    country: 'السعودية',
    serverBase: 'https://cdn.mp3quran.net/audio/abdullah-buaijan/r1',
    description: 'إمام المسجد النبوي الشريف بقراءة صافية خاشعة.',
    riwayahTag: 'murattal',
  },
  {
    id: 'abdullah-matrood',
    name: 'عبدالله المطرود',
    style: 'مرتل · حفص عن عاصم',
    country: 'السعودية',
    serverBase: 'https://cdn.mp3quran.net/audio/abdullah-matrood/r1',
    description: 'تلاوة محبوبة معروفة بالخشوع والتدبر الهادئ.',
    riwayahTag: 'murattal',
  },

  // ================= ختمات القراءات والروايات المتواترة =================
  // ورش عن نافع
  {
    id: 'husary-warsh',
    name: 'محمود خليل الحصري (ورش)',
    style: 'مرتل · ورش عن نافع',
    country: 'مصر',
    serverBase: 'https://cdn.mp3quran.net/audio/mahmoud-husary/r3',
    description: 'الختمة الموثّقة برواية ورش عن نافع لشيخ عموم المقارئ المصرية.',
    isEgyptian: true,
    riwayahTag: 'murattal',
    riwayahId: 'warsh',
    riwayahName: 'ورش عن نافع',
  },
  {
    id: 'laayoun-warsh',
    name: 'العيون الكوشي (ورش)',
    style: 'مرتل · ورش عن نافع',
    country: 'المغرب',
    serverBase: 'https://cdn.mp3quran.net/audio/laayoun-kouchi/r1',
    description: 'من أشهر أصوات المغرب العربي في رواية ورش عن نافع من طريق الأزرق.',
    riwayahTag: 'murattal',
    riwayahId: 'warsh',
    riwayahName: 'ورش عن نافع',
  },
  {
    id: 'yassen-warsh',
    name: 'القارئ ياسين الجزائري (ورش)',
    style: 'مرتل · ورش عن نافع',
    country: 'الجزائر',
    serverBase: 'https://cdn.mp3quran.net/audio/yassen-jazairi/r1',
    description: 'ختمة جزائرية خاشعة عذبة برواية ورش عن نافع.',
    riwayahTag: 'murattal',
    riwayahId: 'warsh',
    riwayahName: 'ورش عن نافع',
  },

  // قالون عن نافع
  {
    id: 'husary-qaloon',
    name: 'محمود خليل الحصري (قالون)',
    style: 'مرتل · قالون عن نافع',
    country: 'مصر',
    serverBase: 'https://cdn.mp3quran.net/audio/mahmoud-husary/r5',
    description: 'الختمة المرجعية المضبوطة برواية قالون عن نافع.',
    isEgyptian: true,
    riwayahTag: 'murattal',
    riwayahId: 'qaloon',
    riwayahName: 'قالون عن نافع',
  },
  {
    id: 'tarabulsi-qaloon',
    name: 'أحمد الطرابلسي (قالون)',
    style: 'مرتل · قالون عن نافع',
    country: 'ليبيا',
    serverBase: 'https://cdn.mp3quran.net/audio/ahmad-tarabulsi/r1',
    description: 'قراءة ليبية أصيلة متقنة برواية قالون عن نافع.',
    riwayahTag: 'murattal',
    riwayahId: 'qaloon',
    riwayahName: 'قالون عن نافع',
  },
  {
    id: 'dokali-qaloon',
    name: 'الدوكالي محمد العالم (قالون)',
    style: 'مرتل · قالون عن نافع',
    country: 'ليبيا',
    serverBase: 'https://cdn.mp3quran.net/audio/dokali-alim/r1',
    description: 'ختمة مباركة بصوت الشيخ الدوكالي برواية قالون.',
    riwayahTag: 'murattal',
    riwayahId: 'qaloon',
    riwayahName: 'قالون عن نافع',
  },
  {
    id: 'naehi-qaloon',
    name: 'وليد النائحي (قالون — أبي نشيط)',
    style: 'مرتل · قالون عن نافع',
    country: 'ليبيا',
    serverBase: 'https://cdn.mp3quran.net/audio/waleed-naehi/r1',
    description: 'رواية قالون عن نافع من طريق أبي نشيط بصوت هادئ متزن.',
    riwayahTag: 'murattal',
    riwayahId: 'qaloon',
    riwayahName: 'قالون عن نافع',
  },

  // شعبة عن عاصم
  {
    id: 'sufi-shouba',
    name: 'عبد الرشيد صوفي (شعبة)',
    style: 'مرتل · شعبة عن عاصم',
    country: 'الصومال',
    serverBase: 'https://cdn.mp3quran.net/audio/abdulrasheed-sufi/r5',
    description: 'ختمة متقنة برواية شعبة عن عاصم بصوت الشيخ عبد الرشيد صوفي.',
    riwayahTag: 'murattal',
    riwayahId: 'shouba',
    riwayahName: 'شعبة عن عاصم',
  },
  {
    id: 'hudhaifi-shouba',
    name: 'علي بن عبد الرحمن الحذيفي (شعبة)',
    style: 'مرتل · شعبة عن عاصم',
    country: 'السعودية',
    serverBase: 'https://cdn.mp3quran.net/audio/ali-hudhaifi/r3',
    description: 'إمام المسجد النبوي في ختمة مضبوطة برواية شعبة عن عاصم.',
    riwayahTag: 'murattal',
    riwayahId: 'shouba',
    riwayahName: 'شعبة عن عاصم',
  },
  {
    id: 'deeban-shouba',
    name: 'أحمد ديبان (شعبة)',
    style: 'مرتل · شعبة عن عاصم',
    country: 'المغرب العربي',
    serverBase: 'https://cdn.mp3quran.net/audio/ahmad-deeban/r2',
    description: 'قراءة متقنة صافية برواية شعبة عن عاصم.',
    riwayahTag: 'murattal',
    riwayahId: 'shouba',
    riwayahName: 'شعبة عن عاصم',
  },

  // البزي عن ابن كثير
  {
    id: 'abdullah-bazzi',
    name: 'محمد عبد الحكيم سعيد العبدالله (البزي)',
    style: 'مرتل · البزي عن ابن كثير',
    country: 'مصر',
    serverBase: 'https://cdn.mp3quran.net/audio/muhammad-abdullah/r3',
    description: 'ختمة متقنة برواية البزي عن ابن كثير المكي.',
    isEgyptian: true,
    riwayahTag: 'murattal',
    riwayahId: 'bazzi',
    riwayahName: 'البزي عن ابن كثير',
  },
  {
    id: 'okasha-bazzi',
    name: 'عكاشة كميني (البزي)',
    style: 'مرتل · البزي عن ابن كثير',
    country: 'غانا',
    serverBase: 'https://cdn.mp3quran.net/audio/okasha-kameny/r2',
    description: 'تلاوة خاشعة مؤثرة برواية البزي عن ابن كثير المكي.',
    riwayahTag: 'murattal',
    riwayahId: 'bazzi',
    riwayahName: 'البزي عن ابن كثير',
  },

  // قنبل عن ابن كثير
  {
    id: 'abdullah-qumbul',
    name: 'محمد عبد الحكيم سعيد العبدالله (قنبل)',
    style: 'مرتل · قنبل عن ابن كثير',
    country: 'مصر',
    serverBase: 'https://cdn.mp3quran.net/audio/muhammad-abdullah/r4',
    description: 'ختمة متقنة برواية قنبل عن ابن كثير المكي.',
    isEgyptian: true,
    riwayahTag: 'murattal',
    riwayahId: 'qumbul',
    riwayahName: 'قنبل عن ابن كثير',
  },
  {
    id: 'deeban-qumbul',
    name: 'أحمد ديبان (قنبل)',
    style: 'مرتل · قنبل عن ابن كثير',
    country: 'المغرب العربي',
    serverBase: 'https://cdn.mp3quran.net/audio/ahmad-deeban/r3',
    description: 'تلاوة واضحة دقيقة برواية قنبل عن ابن كثير.',
    riwayahTag: 'murattal',
    riwayahId: 'qumbul',
    riwayahName: 'قنبل عن ابن كثير',
  },

  // الدوري عن أبي عمرو
  {
    id: 'husary-doori-amr',
    name: 'محمود خليل الحصري (الدوري — أبو عمرو)',
    style: 'مرتل · الدوري عن أبي عمرو',
    country: 'مصر',
    serverBase: 'https://cdn.mp3quran.net/audio/mahmoud-husary/r4',
    description: 'الختمة التعليمية المرجعية برواية الدوري عن أبي عمرو البصري.',
    isEgyptian: true,
    riwayahTag: 'murattal',
    riwayahId: 'doori_amr',
    riwayahName: 'الدوري عن أبي عمرو',
  },
  {
    id: 'fateh-doori-amr',
    name: 'الفاتح محمد الزبير (الدوري — أبو عمرو)',
    style: 'مرتل · الدوري عن أبي عمرو',
    country: 'السودان',
    serverBase: 'https://cdn.mp3quran.net/audio/fateh-zubair/r1',
    description: 'أحد أعذب أصوات السودان في رواية الدوري عن أبي عمرو.',
    riwayahTag: 'murattal',
    riwayahId: 'doori_amr',
    riwayahName: 'الدوري عن أبي عمرو',
  },

  // السوسي عن أبي عمرو
  {
    id: 'sufi-soosi',
    name: 'عبد الرشيد صوفي (السوسي)',
    style: 'مرتل · السوسي عن أبي عمرو',
    country: 'الصومال',
    serverBase: 'https://cdn.mp3quran.net/audio/abdulrasheed-sufi/r2',
    description: 'الختمة الأشهر لرواية السوسي عن أبي عمرو بالإدغام الكبير.',
    riwayahTag: 'murattal',
    riwayahId: 'soosi',
    riwayahName: 'السوسي عن أبي عمرو',
  },

  // خلف عن حمزة
  {
    id: 'sufi-khalaf',
    name: 'عبد الرشيد صوفي (خلف عن حمزة)',
    style: 'مرتل · خلف عن حمزة',
    country: 'الصومال',
    serverBase: 'https://cdn.mp3quran.net/audio/abdulrasheed-sufi/r1',
    description: 'ختمة نادرة متقنة برواية خلف عن حمزة الكوفي.',
    riwayahTag: 'murattal',
    riwayahId: 'khalaf',
    riwayahName: 'خلف عن حمزة',
  },

  // خلاد عن حمزة
  {
    id: 'saltani-khallad',
    name: 'مفتاح السلطني (خلاد عن حمزة)',
    style: 'مرتل · خلاد عن حمزة',
    country: 'ليبيا',
    serverBase: 'https://cdn.mp3quran.net/audio/muftah-saltani/r7',
    description: 'قراءة متقنة من القراءات السبع برواية خلاد عن حمزة.',
    riwayahTag: 'murattal',
    riwayahId: 'khallad',
    riwayahName: 'خلاد عن حمزة',
  },

  // الدوري عن الكسائي
  {
    id: 'sufi-doori-kisai',
    name: 'عبد الرشيد صوفي (الدوري — الكسائي)',
    style: 'مرتل · الدوري عن الكسائي',
    country: 'الصومال',
    serverBase: 'https://cdn.mp3quran.net/audio/abdulrasheed-sufi/r8',
    description: 'ختمة كاملة متقنة برواية الدوري عن الكسائي.',
    riwayahTag: 'murattal',
    riwayahId: 'doori_kisai',
    riwayahName: 'الدوري عن الكسائي',
  },
  {
    id: 'sheimy-doori-kisai',
    name: 'محمود الشيمي (الدوري — الكسائي)',
    style: 'مرتل · الدوري عن الكسائي',
    country: 'مصر',
    serverBase: 'https://cdn.mp3quran.net/audio/mahmoud-sheimy/r1',
    description: 'قراءة مصرية أصيلة متقنة برواية الدوري عن الكسائي.',
    isEgyptian: true,
    riwayahTag: 'murattal',
    riwayahId: 'doori_kisai',
    riwayahName: 'الدوري عن الكسائي',
  },

  // أبو الحارث عن الكسائي
  {
    id: 'sufi-abuharith',
    name: 'عبد الرشيد صوفي (أبو الحارث)',
    style: 'مرتل · أبو الحارث عن الكسائي',
    country: 'الصومال',
    serverBase: 'https://cdn.mp3quran.net/audio/abdulrasheed-sufi/r7',
    description: 'ختمة موثّقة برواية أبي الحارث عن الكسائي.',
    riwayahTag: 'murattal',
    riwayahId: 'abuharith',
    riwayahName: 'أبو الحارث عن الكسائي',
  },

  // هشام عن ابن عامر
  {
    id: 'saltani-hisham',
    name: 'مفتاح السلطني (هشام)',
    style: 'مرتل · هشام عن ابن عامر',
    country: 'ليبيا',
    serverBase: 'https://cdn.mp3quran.net/audio/muftah-saltani/r6',
    description: 'ختمة نادرة برواية هشام عن ابن عامر الشامي.',
    riwayahTag: 'murattal',
    riwayahId: 'hisham',
    riwayahName: 'هشام عن ابن عامر',
  },

  // ابن ذكوان عن ابن عامر
  {
    id: 'saltani-dhakwan',
    name: 'مفتاح السلطني (ابن ذكوان)',
    style: 'مرتل · ابن ذكوان عن ابن عامر',
    country: 'ليبيا',
    serverBase: 'https://cdn.mp3quran.net/audio/muftah-saltani/r5',
    description: 'ختمة نادرة برواية ابن ذكوان عن ابن عامر الشامي.',
    riwayahTag: 'murattal',
    riwayahId: 'dhakwan',
    riwayahName: 'ابن ذكوان عن ابن عامر',
  },

  // رويس عن يعقوب الحضرمي
  {
    id: 'mazrouei-ruways',
    name: 'ياسر المزروعي (رويس)',
    style: 'مرتل · رويس عن يعقوب',
    country: 'السعودية',
    serverBase: 'https://cdn.mp3quran.net/audio/yasser-mazrouei/r2',
    description: 'ختمة نادرة من القراءات العشر برواية رويس عن يعقوب الحضرمي.',
    riwayahTag: 'murattal',
    riwayahId: 'ruways',
    riwayahName: 'رويس عن يعقوب الحضرمي',
  },

  // روح عن يعقوب الحضرمي
  {
    id: 'mazrouei-rawh',
    name: 'ياسر المزروعي (روح)',
    style: 'مرتل · روح عن يعقوب',
    country: 'السعودية',
    serverBase: 'https://cdn.mp3quran.net/audio/yasser-mazrouei/r3',
    description: 'ختمة نادرة من القراءات العشر برواية روح عن يعقوب الحضرمي.',
    riwayahTag: 'murattal',
    riwayahId: 'rawh',
    riwayahName: 'روح عن يعقوب الحضرمي',
  },
];

export function getReciterRiwayahId(reciter: Reciter): RiwayahId {
  return reciter.riwayahId || 'hafs';
}

export function getRecitersByRiwayah(riwayahId: RiwayahId): Reciter[] {
  return RECITERS.filter((r) => getReciterRiwayahId(r) === riwayahId);
}

export function extractYouTubeId(input: string): string | null {
  const raw = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(raw)) return raw;
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
    /[?&]v=([a-zA-Z0-9_-]{11})/,
  ];
  for (const re of patterns) {
    const m = raw.match(re);
    if (m?.[1]) return m[1];
  }
  return null;
}

export function getSurahAudioUrl(reciter: Reciter, surahNumber: number): string {
  const padded = String(surahNumber).padStart(3, '0');
  const base = reciter.serverBase.replace(/\/+$/, '');
  return `${base}/${padded}.mp3`;
}

const surahListCache = new Map<string, SurahSummary[]>();
const surahDetailCache = new Map<number, SurahDetail>();
const pageCache = new Map<number, MushafPage>();

export async function fetchSurahList(): Promise<SurahSummary[]> {
  const cached = surahListCache.get('all');
  if (cached) return cached;

  try {
    const local = localStorage.getItem('mishkat_surahs_v1');
    if (local) {
      const parsed = JSON.parse(local) as SurahSummary[];
      if (Array.isArray(parsed) && parsed.length === 114) {
        surahListCache.set('all', parsed);
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }

  const res = await fetch(`${API_BASE}/surah`);
  if (!res.ok) throw new Error('تعذر تحميل قائمة السور حالياً.');
  const json = await res.json();
  const data = (json.data || []) as SurahSummary[];
  surahListCache.set('all', data);
  try {
    localStorage.setItem('mishkat_surahs_v1', JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
  return data;
}

export async function fetchSurahWithTafsir(surahNumber: number): Promise<SurahDetail> {
  const cached = surahDetailCache.get(surahNumber);
  if (cached) return cached;

  const res = await fetch(`${API_BASE}/surah/${surahNumber}/editions/quran-uthmani,ar.muyassar`);
  if (!res.ok) throw new Error('تعذر تحميل آيات السورة حالياً.');
  const json = await res.json();
  const editions = json.data as Array<{
    number: number;
    name: string;
    englishName: string;
    revelationType: 'Meccan' | 'Medinan';
    numberOfAyahs: number;
    ayahs: Array<{
      number: number;
      numberInSurah: number;
      text: string;
      juz: number;
      page: number;
      hizbQuarter: number;
      sajda?: boolean | object;
    }>;
  }>;

  if (!editions || editions.length === 0) {
    throw new Error('لم يتم العثور على بيانات السورة.');
  }

  const uthmani = editions[0];
  const tafsir = editions[1];

  const detail: SurahDetail = {
    number: uthmani.number,
    name: uthmani.name,
    englishName: uthmani.englishName,
    revelationType: uthmani.revelationType,
    numberOfAyahs: uthmani.numberOfAyahs,
    ayahs: uthmani.ayahs.map((ayah, idx) => ({
      ...ayah,
      tafsir: tafsir?.ayahs?.[idx]?.text || '',
    })),
  };

  surahDetailCache.set(surahNumber, detail);
  return detail;
}

export async function fetchMushafPage(pageNumber: number): Promise<MushafPage> {
  const clamped = Math.max(1, Math.min(604, pageNumber));
  const cached = pageCache.get(clamped);
  if (cached) return cached;

  const res = await fetch(`${API_BASE}/page/${clamped}/quran-uthmani`);
  if (!res.ok) throw new Error('تعذر تحميل صفحة المصحف حالياً.');
  const json = await res.json();
  const pageData: MushafPage = {
    pageNumber: clamped,
    ayahs: json.data?.ayahs || [],
  };
  pageCache.set(clamped, pageData);
  return pageData;
}

const riwayahSurahCache = new Map<string, SurahDetail>();

export async function fetchSurahByRiwayah(
  surahNumber: number,
  riwayahId: RiwayahId = 'hafs'
): Promise<SurahDetail> {
  if (riwayahId === 'hafs') {
    const hafs = await fetchSurahWithTafsir(surahNumber);
    return {
      ...hafs,
      riwayahId: 'hafs',
      riwayahLabel: 'حفص عن عاصم',
    };
  }

  const def = getRiwayahById(riwayahId);
  if (!def.mushafEditionId || def.mushafEditionId === 'alquran-cloud') {
    const fallback = await fetchSurahWithTafsir(surahNumber);
    return {
      ...fallback,
      riwayahId: 'hafs',
      riwayahLabel: 'حفص عن عاصم',
    };
  }

  const cacheKey = `${riwayahId}:${surahNumber}`;
  const cached = riwayahSurahCache.get(cacheKey);
  if (cached) return cached;

  const editionUrl = `https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions/${def.mushafEditionId}/${surahNumber}.json`;

  const [editionRes, hafsMetaResult, surahListResult] = await Promise.all([
    fetch(editionUrl),
    fetchSurahWithTafsir(surahNumber).catch(() => null),
    fetchSurahList().catch(() => [] as SurahSummary[]),
  ]);

  if (!editionRes.ok) {
    throw new Error(`تعذّر تحميل نص سورة برواية ${def.name} حالياً. تحقق من الاتصال بالإنترنت.`);
  }

  const editionJson = (await editionRes.json()) as {
    chapter?: Array<{ chapter: number; verse: number; text: string }>;
  };
  const verses = editionJson.chapter || [];
  if (verses.length === 0) {
    throw new Error(`لم تتوفر آيات لهذه السورة برواية ${def.name}.`);
  }

  const summary = surahListResult.find((s) => s.number === surahNumber);
  const name = hafsMetaResult?.name || summary?.name || `سورة ${surahNumber}`;
  const englishName = hafsMetaResult?.englishName || summary?.englishName || `Surah ${surahNumber}`;
  const revelationType = hafsMetaResult?.revelationType || summary?.revelationType || 'Meccan';

  const detail: SurahDetail = {
    number: surahNumber,
    name,
    englishName,
    revelationType,
    numberOfAyahs: verses.length,
    riwayahId: def.id,
    riwayahLabel: def.name,
    ayahs: verses.map((v, idx) => {
      const refAyah = hafsMetaResult?.ayahs?.[idx];
      return {
        number: surahNumber * 1000 + v.verse,
        numberInSurah: v.verse,
        text: v.text,
        juz: refAyah?.juz || 1,
        page: refAyah?.page || 1,
        hizbQuarter: refAyah?.hizbQuarter || 1,
        tafsir: refAyah?.tafsir || '',
      };
    }),
  };

  riwayahSurahCache.set(cacheKey, detail);
  return detail;
}

export function cleanSurahName(name: string): string {
  return name.replace(/^سُورَةُ\s*/u, '').trim();
}

export function stripLeadingBismillah(text: string, surahNumber: number, ayahNumberInSurah: number): string {
  if (surahNumber === 1 || surahNumber === 9 || ayahNumberInSurah !== 1) return text;
  const bismillahVariants = [
    'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ ',
    'بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ ',
    'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ ',
    'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ',
    'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ',
    'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ',
  ];
  for (const b of bismillahVariants) {
    if (text.startsWith(b)) {
      return text.slice(b.length).trim();
    }
  }
  // Fallback for Maghribi/Warsh/Qaloon diacritics encoding where Bismillah precedes the ayah
  const match = text.match(/^بِسْمِ\s+[^\s]+\s+[^\s]+\s+[^\s]+\s+/u);
  if (match && match[0].includes('ر') && match[0].includes('ح') && text.length > match[0].length) {
    const firstWord = match[0].trim();
    if (firstWord.startsWith('بِسْمِ')) {
      return text.slice(match[0].length).trim();
    }
  }
  return text;
}

export const JUZ_START_PAGES: number[] = [
  1, 22, 42, 62, 82, 102, 121, 142, 162, 182,
  201, 222, 242, 262, 282, 302, 322, 342, 362, 382,
  402, 422, 442, 462, 482, 502, 522, 542, 562, 582,
];

export const FEATURED_IMAGE_PATHS = {
  heroMushaf: heroMushafImg,
  recitationAlcove: recitationAlcoveImg,
  libraryManuscripts: libraryManuscriptsImg,
  propheticInfusions: propheticInfusionsImg,
  mosqueDawn: quranMosqueDawnImg,
  lanternNight: quranLanternNightImg,
  kaabaCalm: quranKaabaCalmImg,
  calligraphyArt: quranCalligraphyArtImg,
  sacredMonthsCrescent: sacredMonthsCrescentImg,
  minbarKhutbahLight: minbarKhutbahLightImg,
} as const;

export interface QuranGalleryItem {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  src: string;
  downloadName: string;
}

export const QURAN_GALLERY_ITEMS: QuranGalleryItem[] = [
  {
    id: 'sacred-months-crescent',
    title: 'هلال المواسم المباركة',
    subtitle: 'مشهد ليلي هادئ لأروقة المسجد تحت هلال رجب وشعبان ورمضان.',
    category: 'مواسم الطاعة',
    src: sacredMonthsCrescentImg,
    downloadName: 'mishkat-sacred-months.jpg',
  },
  {
    id: 'minbar-khutbah-light',
    title: 'نور المنبر والعلم الشرعي',
    subtitle: 'أشعة الصباح على منبر خشبي ومصحف مفتوح في أجواء الوقار والسكينة.',
    category: 'مساجد ونور',
    src: minbarKhutbahLightImg,
    downloadName: 'mishkat-minbar-light.jpg',
  },
  {
    id: 'mosque-dawn',
    title: 'سكينة الفجر في رحاب المسجد',
    subtitle: 'نور الصباح الأولى على الأروقة والأقواس الهادئة للخشوع والتدبر.',
    category: 'مساجد ونور',
    src: quranMosqueDawnImg,
    downloadName: 'mishkat-mosque-dawn.jpg',
  },
  {
    id: 'lantern-night',
    title: 'أنس الليل ومشكاة الذكر',
    subtitle: 'مصباح دافئ على مصحف كريم في أجواء قيام الليل والسكينة.',
    category: 'قرآن وتلاوة',
    src: quranLanternNightImg,
    downloadName: 'mishkat-lantern-night.jpg',
  },
  {
    id: 'kaaba-calm',
    title: 'رحاب بيت الله الحرام',
    subtitle: 'مشهد مطمئن للحرم المكي الشريف يبعث السكينة والشوق في القلوب.',
    category: 'الحرمين الشريفين',
    src: quranKaabaCalmImg,
    downloadName: 'mishkat-kaaba-calm.jpg',
  },
  {
    id: 'calligraphy-art',
    title: 'جماليات الزخرفة والخط الإسلامي',
    subtitle: 'تفاصيل ذهبية وألوان زمردية أصيلة مستوحاة من فنون المصاحف العريقة.',
    category: 'فنون وزخارف',
    src: quranCalligraphyArtImg,
    downloadName: 'mishkat-calligraphy-art.jpg',
  },
  {
    id: 'hero-mushaf',
    title: 'المصحف الشريف في ضوء الصباح',
    subtitle: 'مصحف مفتوح على حامل خشبي في فناء حجري مضاء بنور النهار.',
    category: 'قرآن وتلاوة',
    src: heroMushafImg,
    downloadName: 'mishkat-hero-mushaf.jpg',
  },
  {
    id: 'recitation-alcove',
    title: 'ركن التلاوة والتدبر',
    subtitle: 'زاوية هادئة للاستماع والمراجعة قرب نافذة مطلة على الطبيعة.',
    category: 'مساجد ونور',
    src: recitationAlcoveImg,
    downloadName: 'mishkat-recitation-alcove.jpg',
  },
  {
    id: 'library-manuscripts',
    title: 'المكتبة التراثية والمخطوطات',
    subtitle: 'كتب التفسير والسيرة ودفاتر التدوين في أجواء طلب العلم.',
    category: 'فنون وزخارف',
    src: libraryManuscriptsImg,
    downloadName: 'mishkat-library-manuscripts.jpg',
  },
  {
    id: 'prophetic-infusions',
    title: 'خيرات الطبيعة وزاد العافية',
    subtitle: 'العسل والحبة السوداء والتمر والتين والزيتون كما وردت في الهدي النبوي.',
    category: 'زاد العافية',
    src: propheticInfusionsImg,
    downloadName: 'mishkat-prophetic-infusions.jpg',
  },
];
