import {
  MushafPage,
  PrayerCity,
  PrayerTimingsData,
  QuranSearchResult,
  RadioStation,
  Reciter,
  SurahDetail,
  SurahSummary,
} from '../types/app';

import heroMushafImg from '../assets/images/hero_mushaf_light_1797855856579.jpg';
import recitationAlcoveImg from '../assets/images/recitation_alcove_1797855857359.jpg';
import libraryManuscriptsImg from '../assets/images/library_manuscripts_1797855857323.jpg';
import propheticInfusionsImg from '../assets/images/prophetic_infusions_1797855859732.jpg';

const API_BASE = 'https://api.alquran.cloud/v1';

export const QURAN_RADIOS: RadioStation[] = [
  {
    id: 'radio-cairo',
    name: 'إذاعة القرآن الكريم — تلاوات مختارة',
    description: 'بث متواصل على مدار الساعة لتلاوات خاشعة لكبار القراء.',
    streamUrl: 'https://backup.qurango.net/radio/mix',
  },
  {
    id: 'radio-alafasy',
    name: 'إذاعة مشاري راشد العفاسي',
    description: 'بث مباشر لتلاوات الشيخ مشاري العفاسي.',
    streamUrl: 'https://backup.qurango.net/radio/mishary_alafasi',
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
    id: 'radio-tarateel',
    name: 'إذاعة تراتيل قصيرة خاشعة',
    description: 'مقاطع قصيرة مؤثرة للسكينة والتدبر.',
    streamUrl: 'https://backup.qurango.net/radio/tarateel',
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
    id: 'radio-qatami',
    name: 'إذاعة ناصر القطامي',
    description: 'مقاطع وختمات مرتلة ندية للشيخ ناصر القطامي.',
    streamUrl: 'https://backup.qurango.net/radio/nasser_alqatami',
  },
];

export const PRAYER_CITIES: PrayerCity[] = [
  { id: 'cairo', nameAr: 'القاهرة، مصر', city: 'Cairo', country: 'Egypt', lat: 30.0444, lng: 31.2357 },
  { id: 'alex', nameAr: 'الإسكندرية، مصر', city: 'Alexandria', country: 'Egypt', lat: 31.2001, lng: 29.9187 },
  { id: 'makkah', nameAr: 'مكة المكرمة', city: 'Makkah', country: 'Saudi Arabia', lat: 21.4225, lng: 39.8262 },
  { id: 'madinah', nameAr: 'المدينة المنورة', city: 'Madinah', country: 'Saudi Arabia', lat: 24.4672, lng: 39.6112 },
  { id: 'riyadh', nameAr: 'الرياض، السعودية', city: 'Riyadh', country: 'Saudi Arabia', lat: 24.7136, lng: 46.6753 },
  { id: 'jeddah', nameAr: 'جدة، السعودية', city: 'Jeddah', country: 'Saudi Arabia', lat: 21.4858, lng: 39.1925 },
  { id: 'dubai', nameAr: 'دبي، الإمارات', city: 'Dubai', country: 'United Arab Emirates', lat: 25.2048, lng: 55.2708 },
  { id: 'amman', nameAr: 'عمّان، الأردن', city: 'Amman', country: 'Jordan', lat: 31.9454, lng: 35.9284 },
  { id: 'kuwait', nameAr: 'مدينة الكويت', city: 'Kuwait City', country: 'Kuwait', lat: 29.3759, lng: 47.9774 },
  { id: 'doha', nameAr: 'الدوحة، قطر', city: 'Doha', country: 'Qatar', lat: 25.2854, lng: 51.531 },
  { id: 'casablanca', nameAr: 'الدار البيضاء، المغرب', city: 'Casablanca', country: 'Morocco', lat: 33.5731, lng: -7.5898 },
  { id: 'istanbul', nameAr: 'إسطنبول، تركيا', city: 'Istanbul', country: 'Turkey', lat: 41.0082, lng: 28.9784 },
  { id: 'london', nameAr: 'لندن، بريطانيا', city: 'London', country: 'United Kingdom', lat: 51.5072, lng: -0.1276 },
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

export async function fetchPrayerTimesByCity(city: PrayerCity): Promise<PrayerTimingsData> {
  const url = `https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(
    city.city
  )}&country=${encodeURIComponent(city.country)}&method=5`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('تعذّر جلب مواقيت الصلاة حالياً.');
  const json = await res.json();
  const data = json.data;
  return parseAladhanResponse(data);
}

export async function fetchPrayerTimesByCoords(
  lat: number,
  lng: number
): Promise<PrayerTimingsData> {
  const url = `https://api.aladhan.com/v1/timings?latitude=${lat}&longitude=${lng}&method=5`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('تعذّر جلب مواقيت الصلاة لموقعك.');
  const json = await res.json();
  return parseAladhanResponse(json.data);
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

export const RECITERS: Reciter[] = [
  {
    id: 'alafasy',
    name: 'مشاري راشد العفاسي',
    style: 'مرتل · حفص عن عاصم',
    country: 'الكويت',
    serverBase: 'https://server8.mp3quran.net/afs',
    description: 'تلاوة ندية خاشعة تجمع بين جودة الأداء ووضوح المخارج.',
  },
  {
    id: 'husary',
    name: 'محمود خليل الحصري',
    style: 'مرتل · حفص عن عاصم',
    country: 'مصر',
    serverBase: 'https://server13.mp3quran.net/husr',
    description: 'مدرسة الضبط والإتقان، مثالي للمراجعة وتصحيح التلاوة.',
  },
  {
    id: 'minshawi',
    name: 'محمد صديق المنشاوي',
    style: 'مرتل · حفص عن عاصم',
    country: 'مصر',
    serverBase: 'https://server10.mp3quran.net/minsh',
    description: 'صوت خاشع مؤثر يبعث السكينة والتدبر في معاني الآيات.',
  },
  {
    id: 'abdulbasit',
    name: 'عبد الباسط عبد الصمد',
    style: 'مرتل · حفص عن عاصم',
    country: 'مصر',
    serverBase: 'https://server7.mp3quran.net/basit',
    description: 'أداء كلاسيكي رفيع يحمل روح المدرسة المصرية الأصيلة.',
  },
  {
    id: 'maher',
    name: 'ماهر المعيقلي',
    style: 'مرتل · حفص عن عاصم',
    country: 'السعودية',
    serverBase: 'https://server12.mp3quran.net/maher',
    description: 'تلاوة سلسة هادئة من رحاب المسجد الحرام مناسبة للختمات اليومية.',
  },
  {
    id: 'sudais',
    name: 'عبد الرحمن السديس',
    style: 'مرتل · حفص عن عاصم',
    country: 'السعودية',
    serverBase: 'https://server11.mp3quran.net/sds',
    description: 'إمام المسجد الحرام بنبرته الواضحة وأسلوبه المميز.',
  },
  {
    id: 'dosari',
    name: 'ياسر الدوسري',
    style: 'مرتل · حفص عن عاصم',
    country: 'السعودية',
    serverBase: 'https://cdn.mp3quran.net/audio/yasser-dosari/r1',
    description: 'تلاوات مؤثرة بخشوع عميق من محراب المسجد الحرام.',
  },
  {
    id: 'abkar',
    name: 'إدريس أبكر',
    style: 'مرتل · حفص عن عاصم',
    country: 'اليمن',
    serverBase: 'https://cdn.mp3quran.net/audio/idrees-abkar/r1',
    description: 'صوت ندي خاشع معروف بصفائه وحسن وقوفه على المعاني.',
  },
  {
    id: 'shuraim',
    name: 'سعود الشريم',
    style: 'مرتل · حفص عن عاصم',
    country: 'السعودية',
    serverBase: 'https://cdn.mp3quran.net/audio/saud-shuraim/r1',
    description: 'أسلوب رصين متزن عُرف به في صلوات الحرم المكي لسنوات.',
  },
  {
    id: 'qatami',
    name: 'ناصر القطامي',
    style: 'مرتل · حفص عن عاصم',
    country: 'السعودية',
    serverBase: 'https://cdn.mp3quran.net/audio/nasser-qatami/r1',
    description: 'تلاوة مفعمة بالتدبر والسكينة ونبرة شجية محببة.',
  },
  {
    id: 'ajmi',
    name: 'أحمد بن علي العجمي',
    style: 'مرتل · حفص عن عاصم',
    country: 'السعودية',
    serverBase: 'https://cdn.mp3quran.net/audio/ahmad-ajmi/r1',
    description: 'أداء مميز متدفق يجمع بين القوة والصفاء الصوتي.',
  },
  {
    id: 'jalil',
    name: 'خالد الجليل',
    style: 'مرتل · حفص عن عاصم',
    country: 'السعودية',
    serverBase: 'https://cdn.mp3quran.net/audio/khalid-jalil/r1',
    description: 'تلاوة هادئة تملأ القلب طمأنينة وخشوعاً.',
  },
  {
    id: 'fares',
    name: 'فارس عباد',
    style: 'مرتل · حفص عن عاصم',
    country: 'اليمن',
    serverBase: 'https://cdn.mp3quran.net/audio/fares-abbad/r1',
    description: 'أداء عذب منضبط مناسب للاستماع الطويل والورد اليومي.',
  },
  {
    id: 'ayyub',
    name: 'محمد أيوب',
    style: 'مرتل · حفص عن عاصم',
    country: 'السعودية',
    serverBase: 'https://cdn.mp3quran.net/audio/muhammad-ayyub/r2',
    description: 'إمام المسجد النبوي الراحل بصوته الوقور الأصيل.',
  },
];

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
  return `${reciter.serverBase}/${padded}.mp3`;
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

export function cleanSurahName(name: string): string {
  return name.replace(/^سُورَةُ\s*/u, '').trim();
}

export function stripLeadingBismillah(text: string, surahNumber: number, ayahNumberInSurah: number): string {
  if (surahNumber === 1 || surahNumber === 9 || ayahNumberInSurah !== 1) return text;
  const bismillahVariants = [
    'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ ',
    'بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ ',
    'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ',
  ];
  for (const b of bismillahVariants) {
    if (text.startsWith(b)) {
      return text.slice(b.length).trim();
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
} as const;
