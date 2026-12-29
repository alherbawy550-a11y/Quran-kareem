import React, { useEffect, useState } from 'react';
import { ArrowLeft, BookOpen, CalendarDays, Check, Compass, Copy, Download, Headphones, Images, Loader2, MessageCircle, MoonStar, Play, RefreshCw, Share2, Sparkles, Video, X } from 'lucide-react';
import { ActiveTab, PrayerTimingsData } from '../types/app';
import { FEATURED_IMAGE_PATHS, QURAN_GALLERY_ITEMS, QuranGalleryItem, RECITERS } from '../lib/quranApi';
import { PRAYER_CACHE_STORAGE_KEY, formatTime12h } from '../lib/prayerAlerts';
import { downloadVerseCardPng } from '../lib/cardGenerator';
import { postKhutbahApi } from '../lib/khutbahMedia';
import { MishkatShareTarget } from '../lib/shareHelper';
import { useAuth } from '../contexts/AuthContext';
import { useAudio } from '../contexts/AudioContext';
import { DAILY_HABITS, DAILY_VERSES, LESSONS, LIBRARY_FILES, PROPHETIC_DRINKS } from '../data/content';
import { EXTRA_LESSONS } from '../data/extraLessons';
import { CURATED_BOOKS, CURATED_VIDEOS } from '../data/mediaCatalog';
import { FULL_RECITATION_CATALOG } from '../data/surahRecitations';
import { SafeImage } from './SafeImage';

import type { SeerahSubTab } from './SeerahProphetsView';

const ALL_LESSONS_LIST = [...LESSONS, ...EXTRA_LESSONS];
const TOTAL_MEDIA_COUNT = CURATED_VIDEOS.length + FULL_RECITATION_CATALOG.length;

interface HomeViewProps {
  onNavigate: (tab: ActiveTab) => void;
  onOpenSurah: (surahNumber: number, ayahNumber?: number) => void;
  onOpenSeerah?: (section: SeerahSubTab) => void;
  onShare?: (target: MishkatShareTarget) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({ onNavigate, onOpenSurah, onOpenSeerah, onShare }) => {
  const { user, profile, bookmarks, completedLessons, todayHabits } = useAuth();
  const { playSurah } = useAudio();
  const [verseIdx, setVerseIdx] = useState<number>(() => new Date().getDate() % DAILY_VERSES.length);
  const [verseCopied, setVerseCopied] = useState(false);
  const [nextPrayerBanner, setNextPrayerBanner] = useState<{ label: string; time12: string; city: string } | null>(null);
  const [lightboxItem, setLightboxItem] = useState<QuranGalleryItem | null>(null);

  // AI Ayah Tadabbur state
  const [tadabburLoading, setTadabburLoading] = useState(false);
  const [tadabburError, setTadabburError] = useState<string | null>(null);
  const [tadabburCopied, setTadabburCopied] = useState(false);
  const [tadabburData, setTadabburData] = useState<{
    simpleMeaning: string;
    eloquenceNote: string;
    actionStep: string;
    shortDua: string;
  } | null>(null);

  useEffect(() => {
    const computeNext = () => {
      try {
        const raw = localStorage.getItem(PRAYER_CACHE_STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw) as { cityName?: string; timings?: PrayerTimingsData };
        const t = parsed.timings;
        if (!t) return;
        const now = new Date();
        const nowMins = now.getHours() * 60 + now.getMinutes();
        const list: { key: keyof Pick<PrayerTimingsData, 'Fajr' | 'Dhuhr' | 'Asr' | 'Maghrib' | 'Isha'>; label: string }[] = [
          { key: 'Fajr', label: 'الفجر' },
          { key: 'Dhuhr', label: 'الظهر' },
          { key: 'Asr', label: 'العصر' },
          { key: 'Maghrib', label: 'المغرب' },
          { key: 'Isha', label: 'العشاء' },
        ];
        for (const item of list) {
          const val = t[item.key];
          if (!val || !val.includes(':')) continue;
          const [h, m] = val.split(':').map(Number);
          if (h * 60 + m > nowMins) {
            setNextPrayerBanner({
              label: item.label,
              time12: formatTime12h(val),
              city: parsed.cityName || 'القاهرة، مصر',
            });
            return;
          }
        }
        setNextPrayerBanner({
          label: 'الفجر',
          time12: formatTime12h(t.Fajr),
          city: parsed.cityName || 'القاهرة، مصر',
        });
      } catch {
        // ignore storage errors
      }
    };
    computeNext();
    window.addEventListener('mishkat-prayer-cache-updated', computeNext);
    return () => window.removeEventListener('mishkat-prayer-cache-updated', computeNext);
  }, []);

  const currentVerse = DAILY_VERSES[verseIdx];
  const lastSurah = profile?.lastSurahNumber || 1;
  const completedJuzCount = profile?.khatmaCompletedJuz?.length || 0;
  const completedLessonsCount = ALL_LESSONS_LIST.filter((l) => Boolean(completedLessons[l.id])).length;
  const egyptRecitersCount = RECITERS.filter((r) => r.isEgyptian).length;
  const todayDayOfWeek = new Date().getDay(); // 5 = Friday
  const daysUntilFriday = (5 - todayDayOfWeek + 7) % 7;

  const handleCopyVerse = async () => {
    try {
      await navigator.clipboard.writeText(
        `﴿ ${currentVerse.text} ﴾ — سورة ${currentVerse.surahName} (${currentVerse.ayahNumber})`
      );
      setVerseCopied(true);
      setTimeout(() => setVerseCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleGenerateTadabbur = async () => {
    if (tadabburLoading) return;
    setTadabburError(null);
    setTadabburLoading(true);
    try {
      const res = await postKhutbahApi<{
        reflection?: {
          simpleMeaning: string;
          eloquenceNote: string;
          actionStep: string;
          shortDua: string;
        };
      }>('/api/khutbah/assist', {
        mode: 'reflection',
        verseText: currentVerse.text,
        surahName: currentVerse.surahName,
        ayahNumber: currentVerse.ayahNumber,
      });
      if (!res.ok || !res.data?.reflection) {
        setTadabburError(res.error || 'تعذّر تجهيز التدبّر الذكي حالياً.');
        return;
      }
      setTadabburData(res.data.reflection);
    } catch {
      setTadabburError('تعذّر الاتصال بخدمة التدبّر الذكي.');
    } finally {
      setTadabburLoading(false);
    }
  };

  const handleCopyTadabbur = async () => {
    if (!tadabburData) return;
    const text = [
      `﴿ ${currentVerse.text} ﴾ (${currentVerse.surahName}: ${currentVerse.ayahNumber})`,
      `• المعنى الميسّر: ${tadabburData.simpleMeaning}`,
      `• لطيفة تدبّرية: ${tadabburData.eloquenceNote}`,
      `• عمل اليوم: ${tadabburData.actionStep}`,
      `• دعاء: ${tadabburData.shortDua}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setTadabburCopied(true);
      setTimeout(() => setTadabburCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-16 sm:space-y-24 pb-20">
      {/* Editorial Hero Split */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-8 sm:pt-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <div className="flex items-center gap-3 mb-4">
              <span aria-hidden="true" className="h-px w-8 bg-[#CFA95E]" />
              <p className="text-xs font-medium text-[#8E6B29] dark:text-[#CFA95E]">
                القرآن الكريم · التلاوات · العلم النافع · زاد العافية
              </p>
            </div>
            <h1 className="font-serif-ar text-[clamp(2.5rem,4.5vw,4rem)] font-bold leading-[1.24] text-[#171B18] dark:text-[#F3EFE7] text-balance mb-5">
              سكينة التلاوة ووضوح الفهم في محرابٍ واحد
            </h1>
            <p className="text-base sm:text-[17px] leading-[1.9] text-[#585F59] dark:text-[#A4AEA5] max-w-xl mb-8">
              منصة عربية متكاملة لقراءة المصحف الشريف بالتصفح حسب السور والصفحات، الاستماع لتلاوات كبار القراء، دراسة التجويد والتفسير، تحميل الملفات المنظمة، متابعة المشروبات والأغذية القرآنية والنبوية، والذكر عبر السبحة الإلكترونية بحساب يحفظ تقدمك.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onOpenSurah(lastSurah)}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-l from-[#0B6B4F] via-[#0F6E63] to-[#0F5C75] hover:from-[#0E7E5D] hover:to-[#13708E] text-white text-sm font-semibold shadow-[0_10px_24px_-10px_rgba(11,107,79,0.55)] transition-all hover:-translate-y-0.5 whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4 text-[#FDE68A]" />
                {user && lastSurah > 1 ? `متابعة السورة رقم ${lastSurah}` : 'افتح المصحف الشريف'}
              </button>
              <button
                type="button"
                onClick={() => playSurah(36, 'يس')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[#D4A02E]/60 bg-[#FFF9E6] dark:bg-[#1B2419] text-[#6B4E0E] dark:text-[#FDE68A] hover:bg-[#FEF0C3] dark:hover:bg-[#243020] text-sm font-semibold transition-colors whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current text-[#C28A1A] dark:text-[#F0C75E]" />
                استمع لسورة يس
              </button>
              <button
                type="button"
                onClick={() => onNavigate('videos')}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-[#0F5C75]/25 bg-[#EDF7FA] dark:bg-[#11282F] text-[#0F5C75] dark:text-[#7CD0E4] hover:bg-[#DDF0F5] dark:hover:bg-[#15353E] text-sm font-semibold transition-colors whitespace-nowrap"
              >
                <Video className="w-4 h-4" />
                التلاوات والفيديوهات ({TOTAL_MEDIA_COUNT})
              </button>
            </div>
            {nextPrayerBanner && (
              <button
                type="button"
                onClick={() => onNavigate('prayers')}
                className="mt-5 inline-flex items-center gap-2 text-xs text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#144535] dark:hover:text-[#C9A45C] self-start tabular-nums"
              >
                <Compass className="w-3.5 h-3.5 text-[#144535] dark:text-[#C9A45C]" />
                الصلاة القادمة ({nextPrayerBanner.city}):{' '}
                <strong className="font-semibold text-[#1B1E1C] dark:text-[#F2EFE9]">
                  {nextPrayerBanner.label} — {nextPrayerBanner.time12}
                </strong>
              </button>
            )}
            <div className="mt-4 space-y-1.5 text-xs text-[#5C615B] dark:text-[#A9B1A9]">
              <p>
                برعاية وتطوير: <strong className="font-semibold text-[#144535] dark:text-[#C9A45C]">محمد رمضان الحرباوي</strong>
                <span className="mx-2 text-[#D8D0C1] dark:text-[#2F4038]">·</span>
                <span>المنصة غير محققة للربح المادي نهائيًا</span>
              </p>
              <a
                href={`https://wa.me/201500492203?text=${encodeURIComponent('السلام عليكم، أرغب في طلب موقع مثل منصة مشكاة.')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[#144535] dark:text-[#C9A45C] hover:underline font-medium"
              >
                <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                <span>إذا كنت ترغب في موقع مثل هذا، اطلب الآن عبر واتساب</span>
                <span dir="ltr" className="tabular-nums font-semibold">201500492203</span>
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="mishkat-corner-frame relative overflow-hidden rounded-2xl border border-[#CFA95E]/45 dark:border-[#CFA95E]/35 h-full min-h-[300px] sm:min-h-[430px] shadow-[0_24px_60px_-28px_rgba(15,56,43,0.45)]">
              <SafeImage
                src={FEATURED_IMAGE_PATHS.heroMushaf}
                alt="مصحف كريم على حامل خشبي في فناء حجري مضاء بنور الصباح"
                fallbackTitle="مشكاة — نور القرآن"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#060E0A]/85 via-[#07110D]/20 to-transparent" />
              <div className="absolute bottom-7 inset-x-7 text-[#FAF6EC]">
                <p className="font-quran text-xl sm:text-2xl leading-[2.15] text-balance">
                  ﴿اللَّهُ نُورُ السَّمَاوَاتِ وَالْأَرْضِ ۚ مَثَلُ نُورِهِ كَمِشْكَاةٍ فِيهَا مِصْبَاحٌ﴾
                </p>
                <p className="text-xs text-[#E8CF92] mt-2">سورة النور · الآية 35</p>
              </div>
            </div>
          </div>
        </div>

        {/* Utility Ribbon — Full-width 4-column jewel-accented strip below hero */}
        <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => onNavigate('mushaf')}
            className="rounded-xl border border-[#0B6B4F]/25 dark:border-[#1B9976]/35 bg-gradient-to-br from-[#F0FAF6] to-[#FFFFFF] dark:from-[#102924] dark:to-[#132829] hover:border-[#0B6B4F]/55 p-5 text-right transition-all hover:-translate-y-0.5"
          >
            <div className="text-xs font-semibold text-[#0B6B4F] dark:text-[#5FD4B0] mb-1">المصحف الشريف</div>
            <div className="text-lg font-bold text-[#14221E] dark:text-[#F5F2EA] tabular-nums">
              114 سورة · 604 صفحات
            </div>
            <div className="text-xs text-[#4C615A] dark:text-[#A4C0BA] mt-1 tabular-nums">
              {bookmarks.length} علامة محفوظة
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('account')}
            className="rounded-xl border border-[#D4A02E]/35 dark:border-[#E6BC5A]/35 bg-gradient-to-br from-[#FFF9EB] to-[#FFFFFF] dark:from-[#262010] dark:to-[#1A211C] hover:border-[#D4A02E]/70 p-5 text-right transition-all hover:-translate-y-0.5"
          >
            <div className="text-xs font-semibold text-[#A8720C] dark:text-[#F0C75E] mb-1">خطة الختمة</div>
            <div className="text-lg font-bold text-[#14221E] dark:text-[#F5F2EA] tabular-nums">
              {completedJuzCount} من 30 جزءاً
            </div>
            <div className="text-xs text-[#6B5A38] dark:text-[#CFC09C] mt-1">
              {user ? 'مرتبطة بحسابك' : 'سجّل الدخول للمزامنة'}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('lessons')}
            className="rounded-xl border border-[#0F5C75]/25 dark:border-[#2D9CB8]/35 bg-gradient-to-br from-[#EFF8FB] to-[#FFFFFF] dark:from-[#0E242E] dark:to-[#132829] hover:border-[#0F5C75]/55 p-5 text-right transition-all hover:-translate-y-0.5"
          >
            <div className="text-xs font-semibold text-[#0F5C75] dark:text-[#6ECBE0] mb-1">الدروس وموسوعة التجويد</div>
            <div className="text-lg font-bold text-[#14221E] dark:text-[#F5F2EA] tabular-nums">
              {completedLessonsCount} / {ALL_LESSONS_LIST.length} مكتمل
            </div>
            <div className="text-xs text-[#486068] dark:text-[#A4BEC5] mt-1">
              10 مسارات · تجويد وتفسير
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('wellness')}
            className="rounded-xl border border-[#C26D27]/28 dark:border-[#E89B55]/35 bg-gradient-to-br from-[#FFF4EC] to-[#FFFFFF] dark:from-[#261B12] dark:to-[#1B221C] hover:border-[#C26D27]/55 p-5 text-right transition-all hover:-translate-y-0.5"
          >
            <div className="text-xs font-semibold text-[#A55415] dark:text-[#F0AA6E] mb-1">عادات اليوم والعافية</div>
            <div className="text-lg font-bold text-[#14221E] dark:text-[#F5F2EA] tabular-nums">
              {todayHabits.length} / {DAILY_HABITS.length} منجز
            </div>
            <div className="text-xs text-[#6B5443] dark:text-[#CBB5A4] mt-1">
              أذكار ومشروبات طبيعية
            </div>
          </button>
        </div>

        {/* Next Friday Countdown & Quick Khutbah Strip */}
        <div className="mt-5 rounded-2xl border border-[#D4A02E]/45 bg-gradient-to-l from-[#FFF6E0] via-[#F7FBF7] to-[#EAF5F3] dark:from-[#231D0F] dark:via-[#112420] dark:to-[#0F2329] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#D4A02E] to-[#B07A16] text-[#091314] flex items-center justify-center shrink-0 shadow-sm">
              <CalendarDays className="w-5 h-5" />
            </div>
            <div className="space-y-0.5">
              <p className="text-sm font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
                {daysUntilFriday === 0
                  ? 'جمعة مباركة — اليوم يوم النور والبركة'
                  : daysUntilFriday === 1
                  ? 'غداً يوم الجمعة المبارك'
                  : `باقي ${daysUntilFriday} أيام على الجمعة القادمة`}
              </p>
              <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9]">
                {daysUntilFriday === 0
                  ? 'لا تنسَ سورة الكهف والإكثار من الصلاة على النبي ﷺ، أو راجع خطبتك على وضع المنبر.'
                  : 'استعد مبكراً بقراءة سورة الكهف أو تحضير خطبة الجمعة القادمة بالذكاء الاصطناعي.'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenSurah(18)}
              className="px-4 py-2 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#17211C] text-xs font-semibold text-[#1B1E1C] dark:text-[#F2EFE9] hover:border-[#144535]"
            >
              سورة الكهف
            </button>
            <button
              type="button"
              onClick={() => onNavigate('khutbah')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-semibold"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#E4C98B]" />
              جهّز خطبة الجمعة
            </button>
          </div>
        </div>

        {/* New Encyclopedia Showcase: Complete Seerah, 25 Prophets & Righteous Stories */}
        <div className="mt-8 rounded-3xl border border-[#DFD4BC] dark:border-white/10 bg-[#FCFBF8] dark:bg-[#0C1815] overflow-hidden shadow-[0_18px_48px_-32px_rgba(12,56,43,0.35)]">
          <div className="p-6 sm:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#EAE2D1] dark:border-white/10">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-[#9B6B16] dark:text-[#E8C97A] mb-1.5">
                إضافة كبرى جديدة · موسوعة موثّقة
              </p>
              <h2 className="font-amiri text-3xl sm:text-4xl font-bold text-[#0E3329] dark:text-[#FAF6EC] leading-tight text-balance">
                السيرة النبوية الكاملة وقصص الأنبياء والصالحين
              </h2>
              <p className="mt-2 text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                سيرة النبي ﷺ كاملةً، وقصص الأنبياء الـ25، والعشرة المبشرين بالجنة، وأمهات المؤمنين، و19 قصة للصالحين والصحابة، و12 درساً تعليمياً وفقهياً ميسراً — مع القراءة الصوتية والطباعة والربط بآيات المصحف واختبار من 21 سؤالاً.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => (onOpenSeerah ? onOpenSeerah('promised') : onNavigate('seerah'))}
                className="px-3.5 py-2 rounded-xl border border-[#D8CBB0] dark:border-white/15 bg-white dark:bg-white/[0.04] text-xs font-semibold text-stone-800 dark:text-stone-100 hover:border-[#0F4C3C] whitespace-nowrap shrink-0 cursor-pointer"
              >
                المبشرون بالجنة (10)
              </button>
              <button
                type="button"
                onClick={() => (onOpenSeerah ? onOpenSeerah('mothers') : onNavigate('seerah'))}
                className="px-3.5 py-2 rounded-xl border border-[#D8CBB0] dark:border-white/15 bg-white dark:bg-white/[0.04] text-xs font-semibold text-stone-800 dark:text-stone-100 hover:border-[#0F4C3C] whitespace-nowrap shrink-0 cursor-pointer"
              >
                أمهات المؤمنين (12)
              </button>
              <button
                type="button"
                onClick={() => (onOpenSeerah ? onOpenSeerah('fiqh') : onNavigate('seerah'))}
                className="px-3.5 py-2 rounded-xl border border-[#D8CBB0] dark:border-white/15 bg-white dark:bg-white/[0.04] text-xs font-semibold text-stone-800 dark:text-stone-100 hover:border-[#0F4C3C] whitespace-nowrap shrink-0 cursor-pointer"
              >
                دروس فقهية وتعليمية (12)
              </button>
              <button
                type="button"
                onClick={() => (onOpenSeerah ? onOpenSeerah('quiz') : onNavigate('seerah'))}
                className="px-4 py-2 rounded-xl bg-[#0F4C3C] hover:bg-[#0B3A2E] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#F2D384]" />
                اختبر معلوماتك
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-[#EAE2D1] dark:divide-white/10">
            <button
              type="button"
              onClick={() => (onOpenSeerah ? onOpenSeerah('seerah') : onNavigate('seerah'))}
              className="group relative text-right overflow-hidden flex flex-col cursor-pointer"
            >
              <div className="relative h-44 w-full overflow-hidden">
                <img
                  src="./assets/seerah-madinah-golden.jpg"
                  alt="السيرة النبوية الشريفة"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#08221B]/80 via-transparent to-transparent" />
                <span className="absolute bottom-3 right-4 text-xs font-semibold text-[#F2D384] tabular-nums">
                  14 فصلاً · عام الفيل ← 11 هـ
                </span>
              </div>
              <div className="p-5">
                <h3 className="font-amiri text-2xl font-bold text-[#0E3329] dark:text-[#FAF6EC] group-hover:text-[#0F6B52] dark:group-hover:text-[#F2D384] transition-colors">
                  السيرة النبوية المتكاملة
                </h3>
                <p className="mt-1.5 text-xs sm:text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                  من المولد والوحي والهجرة إلى فتح مكة وحجة الوداع والشمائل وأمهات المؤمنين.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => (onOpenSeerah ? onOpenSeerah('prophets') : onNavigate('seerah'))}
              className="group relative text-right overflow-hidden flex flex-col cursor-pointer"
            >
              <div className="relative h-44 w-full overflow-hidden">
                <img
                  src="./assets/prophets-desert-dawn.jpg"
                  alt="قصص الأنبياء في القرآن الكريم"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1C140C]/80 via-transparent to-transparent" />
                <span className="absolute bottom-3 right-4 text-xs font-semibold text-[#F2D384] tabular-nums">
                  25 نبياً ورسولاً بالترتيب الزمني
                </span>
              </div>
              <div className="p-5">
                <h3 className="font-amiri text-2xl font-bold text-[#0E3329] dark:text-[#FAF6EC] group-hover:text-[#0F6B52] dark:group-hover:text-[#F2D384] transition-colors">
                  قصص الأنبياء كاملةً
                </h3>
                <p className="mt-1.5 text-xs sm:text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                  من آدم إلى خاتم المرسلين محمد ﷺ مع المعجزات والعبر وفتح الآيات في المصحف مباشرة.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => (onOpenSeerah ? onOpenSeerah('righteous') : onNavigate('seerah'))}
              className="group relative text-right overflow-hidden flex flex-col cursor-pointer"
            >
              <div className="relative h-44 w-full overflow-hidden">
                <img
                  src="./assets/righteous-manuscripts-hall.jpg"
                  alt="قصص الصالحين والصحابة"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#101C18]/80 via-transparent to-transparent" />
                <span className="absolute bottom-3 right-4 text-xs font-semibold text-[#F2D384] tabular-nums">
                  19 قصة · قرآن وسنة وصحابة
                </span>
              </div>
              <div className="p-5">
                <h3 className="font-amiri text-2xl font-bold text-[#0E3329] dark:text-[#FAF6EC] group-hover:text-[#0F6B52] dark:group-hover:text-[#F2D384] transition-colors">
                  قصص الصالحين والصحابة
                </h3>
                <p className="mt-1.5 text-xs sm:text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                  لقمان، ذو القرنين، أصحاب الكهف، الخضر، مريم، آسية، والخلفاء الراشدون والصحابة.
                </p>
              </div>
            </button>
          </div>
        </div>
      </section>

      {/* Editorial 3-Feature Directory */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5DFD3] dark:border-[#28362F] pb-5 mb-10">
          <div>
            <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C] mb-1.5">أقسام المنصة</p>
            <h2 className="font-serif-ar text-3xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
              رحلتك اليومية مع القرآن الكريم
            </h2>
          </div>
          <p className="text-sm text-[#5C615B] dark:text-[#A9B1A9] max-w-md">
            صُممت الأقسام لتجمع بين القراءة الهادئة، الاستماع الخاشع، التعلّم المنهجي، وروتين العافية اليومي.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Card 1: Recitations */}
          <article className="group flex flex-col">
            <button
              type="button"
              onClick={() => onNavigate('recitations')}
              className="overflow-hidden rounded-xl border border-[#E5DFD3] dark:border-[#28362F] aspect-[4/3] mb-4 text-right"
            >
              <SafeImage
                src={FEATURED_IMAGE_PATHS.recitationAlcove}
                alt="ركن هادئ لتلاوة القرآن الكريم قرب نافذة مطلة على شجر الزيتون"
                fallbackTitle="التلاوات الصوتية"
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              />
            </button>
            <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] mb-1.5 tabular-nums">
              {RECITERS.length} قارئاً ({egyptRecitersCount} من مشايخ مصر) · مقارنة التلاوات
            </p>
            <h3 className="font-serif-ar text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] mb-2">
              التلاوات الصوتية الخاشعة
            </h3>
            <p className="text-sm leading-relaxed text-[#5C615B] dark:text-[#A9B1A9] mb-4 flex-1">
              استمع لكامل المصحف بأصوات كبار مشايخ مصر كالحصري والمنشاوي وعبد الباسط ومصطفى إسماعيل والبنا والطبلاوي ومحمد رفعت، مع مقارنة فورية بين القراء.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('recitations')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#144535] dark:text-[#C9A45C] hover:underline self-start"
            >
              <Headphones className="w-4 h-4" />
              تصفح القراء والسور
            </button>
          </article>

          {/* Card 2: Lessons & Library */}
          <article className="group flex flex-col">
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="overflow-hidden rounded-xl border border-[#E5DFD3] dark:border-[#28362F] aspect-[4/3] mb-4 text-right"
            >
              <SafeImage
                src={FEATURED_IMAGE_PATHS.libraryManuscripts}
                alt="مكتبة تراثية هادئة تضم كتباً ومخطوطات ودفتراً للملاحظات"
                fallbackTitle="الدروس والمكتبة"
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              />
            </button>
            <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] mb-1.5 tabular-nums">
              {TOTAL_MEDIA_COUNT} تلاوة وفيديو · {CURATED_BOOKS.length} كتاب ومصحف · {LIBRARY_FILES.length} ملف
            </p>
            <h3 className="font-serif-ar text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] mb-2">
              المكتبة والكتب والدروس المرئية
            </h3>
            <p className="text-sm leading-relaxed text-[#5C615B] dark:text-[#A9B1A9] mb-4 flex-1">
              سلاسل مرتبة في التجويد المصوّر وتفسير الشعراوي والسيرة وقصص الأنبياء مع أمهات الكتب والمصاحف المعتمدة وجداول الختمات الجاهزة للطباعة.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#144535] dark:text-[#C9A45C] hover:underline self-start"
            >
              افتح المكتبة والملفات
              <ArrowLeft className="w-4 h-4" />
            </button>
          </article>

          {/* Card 3: Wellness & Prophetic Drinks */}
          <article className="group flex flex-col">
            <button
              type="button"
              onClick={() => onNavigate('wellness')}
              className="overflow-hidden rounded-xl border border-[#E5DFD3] dark:border-[#28362F] aspect-[4/3] mb-4 text-right"
            >
              <SafeImage
                src={FEATURED_IMAGE_PATHS.propheticInfusions}
                alt="مشروب الزنجبيل الدافئ مع عسل طبيعي وحبة البركة وتمر وتين وأغصان زيتون"
                fallbackTitle="زاد الصحة والمشروبات"
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              />
            </button>
            <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] mb-1.5 tabular-nums">
              {PROPHETIC_DRINKS.length} وصفات · أذكار · رقية شرعية
            </p>
            <h3 className="font-serif-ar text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] mb-2">
              زاد الصحة والمشروبات النبوية
            </h3>
            <p className="text-sm leading-relaxed text-[#5C615B] dark:text-[#A9B1A9] mb-4 flex-1">
              دليل متوازن للمشروبات والأغذية المذكورة في القرآن والسنة كالعسل والزنجبيل والحبة السوداء والتمر والتين والزيتون مع قائمة عادات يومية.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('wellness')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#144535] dark:text-[#C9A45C] hover:underline self-start"
            >
              استكشف زاد الصحة
              <ArrowLeft className="w-4 h-4" />
            </button>
          </article>
        </div>
      </section>

      {/* Daily Verse Spotlight Card */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8">
        <div className="mishkat-corner-frame rounded-2xl border border-[#EAB308]/45 bg-gradient-to-br from-[#0B6B4F] via-[#0E5961] to-[#0D3B56] dark:from-[#0E4A3E] dark:via-[#0F3C4A] dark:to-[#0C293B] text-white p-7 sm:p-11 shadow-[0_24px_60px_-24px_rgba(11,107,79,0.5)]">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="space-y-4 max-w-2xl">
              <p className="text-xs text-[#E4C98B]">
                آية وتدبر اليوم · سورة {currentVerse.surahName} · الآية {currentVerse.ayahNumber}
              </p>
              <p className="font-quran text-3xl sm:text-4xl leading-[2.0] text-[#FBF9F4]">
                ﴿ {currentVerse.text} ﴾
              </p>
              <p className="text-sm sm:text-base text-white/80 leading-relaxed">
                {currentVerse.reflection}
              </p>
            </div>

            <div className="flex flex-wrap lg:flex-col items-stretch gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => void downloadVerseCardPng(currentVerse)}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#C9A45C] hover:bg-[#D5B26E] text-[#101714] text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                حفظ كبطاقة صورة
              </button>
              <button
                type="button"
                onClick={() => onOpenSurah(currentVerse.surahNumber, currentVerse.ayahNumber)}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-white/25 hover:bg-white/10 text-white text-xs font-medium transition-colors whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4" />
                اقرأها في المصحف
              </button>
              <button
                type="button"
                onClick={() => void handleGenerateTadabbur()}
                disabled={tadabburLoading}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-white/15 hover:bg-white/25 border border-[#E4C98B]/50 text-[#FBF9F4] text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-60"
              >
                {tadabburLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#E4C98B]" />
                ) : (
                  <Sparkles className="w-4 h-4 text-[#E4C98B]" />
                )}
                {tadabburLoading ? 'جاري التدبّر...' : 'تدبّر الآية بالـ AI'}
              </button>
              {onShare && (
                <button
                  type="button"
                  onClick={() =>
                    onShare({
                      kind: 'verse',
                      tab: 'mushaf',
                      title: currentVerse.text,
                      subtitle: `سورة ${currentVerse.surahName} · الآية ${currentVerse.ayahNumber}`,
                      description: currentVerse.reflection,
                      badge: 'آية وتدبر من منصة مشكاة',
                      params: { surah: currentVerse.surahNumber, ayah: currentVerse.ayahNumber },
                    })
                  }
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-[#E4C98B]/50 hover:bg-white/10 text-[#F4DDA8] text-xs font-medium transition-colors whitespace-nowrap"
                >
                  <Share2 className="w-4 h-4" />
                  مشاركة من مشكاة
                </button>
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyVerse()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg border border-white/20 hover:bg-white/10 text-white text-xs font-medium transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {verseCopied ? 'تم النسخ' : 'نسخ'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setVerseIdx((i) => (i + 1) % DAILY_VERSES.length);
                    setTadabburData(null);
                    setTadabburError(null);
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg border border-white/20 hover:bg-white/10 text-white text-xs font-medium transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  آية أخرى
                </button>
              </div>
            </div>
          </div>

          {tadabburError && (
            <p className="mt-5 text-xs text-red-200 bg-red-950/40 border border-red-400/30 rounded-xl px-4 py-2.5">
              {tadabburError}
            </p>
          )}

          {tadabburData && (
            <div className="mt-6 pt-6 border-t border-white/15 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#E4C98B] inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  تدبّر ذكي منضبط بالتفسير الميسّر
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyTadabbur()}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-medium"
                  >
                    {tadabburCopied ? <Check className="w-3 h-3 text-[#E4C98B]" /> : <Copy className="w-3 h-3" />}
                    {tadabburCopied ? 'تم النسخ' : 'نسخ التدبّر'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTadabburData(null)}
                    aria-label="إغلاق التدبر"
                    className="p-1 text-white/70 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm leading-relaxed">
                <div className="rounded-xl bg-white/10 p-4 space-y-1">
                  <p className="text-[11px] font-semibold text-[#E4C98B]">المعنى الميسّر</p>
                  <p className="text-white/95">{tadabburData.simpleMeaning}</p>
                </div>
                <div className="rounded-xl bg-white/10 p-4 space-y-1">
                  <p className="text-[11px] font-semibold text-[#E4C98B]">لطيفة بيانية وتدبّرية</p>
                  <p className="text-white/95">{tadabburData.eloquenceNote}</p>
                </div>
                <div className="rounded-xl bg-white/10 p-4 space-y-1">
                  <p className="text-[11px] font-semibold text-[#E4C98B]">خطوة عملية ليومك</p>
                  <p className="text-white/95">{tadabburData.actionStep}</p>
                </div>
                <div className="rounded-xl bg-white/10 p-4 space-y-1">
                  <p className="text-[11px] font-semibold text-[#E4C98B]">دعاء مستلهم من الآية</p>
                  <p className="text-white/95 font-serif-ar text-base">{tadabburData.shortDua}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Sacred Months & AI Khutbah Studio Dual Spotlight */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5DFD3] dark:border-[#28362F] pb-5 mb-8">
          <div>
            <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C] mb-1.5">
              إضافات مشكاة الجديدة
            </p>
            <h2 className="font-serif-ar text-3xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
              مواسم الطاعة ومنبر الخطب الذكي
            </h2>
          </div>
          <p className="text-sm text-[#5C615B] dark:text-[#A9B1A9] max-w-md">
            دليل موثّق لفضائل رجب وشعبان ورمضان مع تنبيهات للروايات الضعيفة، وأداة ذكاء اصطناعي لإعداد الخطب بمصادر صحيحة ومحققة.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <button
            type="button"
            onClick={() => onNavigate('seasons')}
            className="group relative overflow-hidden rounded-2xl border border-[#E5DFD3] dark:border-[#28362F] min-h-[300px] sm:min-h-[330px] text-right flex items-end"
          >
            <SafeImage
              src={FEATURED_IMAGE_PATHS.sacredMonthsCrescent}
              alt="هلال رجب وشعبان ورمضان في سماء هادئة فوق قبة مسجد وفوانيس دافئة"
              fallbackTitle="فضائل رجب وشعبان ورمضان"
              className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#09120E]/92 via-[#09120E]/45 to-transparent" />
            <div className="relative z-10 p-6 sm:p-8 space-y-3 text-white w-full">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#E4C98B]">
                <MoonStar className="w-4 h-4" />
                الأدلة المحققة وخطة 90 يوماً
              </div>
              <h3 className="font-serif-ar text-2xl sm:text-3xl font-bold leading-snug">
                فضائل رجب وشعبان ورمضان
              </h3>
              <p className="text-sm text-white/85 leading-relaxed max-w-lg">
                آيات وأحاديث صحيحة مخرّجة في فضائل الأشهر الثلاثة، مع تمييز واضح للأحاديث الضعيفة والموضوعة، وقائمة استعداد عملية حتى ليلة القدر.
              </p>
              <span className="inline-flex items-center gap-1.5 pt-1 text-sm font-semibold text-[#E4C98B] group-hover:gap-2.5 transition-all">
                تصفّح دليل المواسم
                <ArrowLeft className="w-4 h-4" />
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('khutbah')}
            className="group relative overflow-hidden rounded-2xl border border-[#E5DFD3] dark:border-[#28362F] min-h-[300px] sm:min-h-[330px] text-right flex items-end"
          >
            <SafeImage
              src={FEATURED_IMAGE_PATHS.minbarKhutbahLight}
              alt="منبر خشبي تقليدي مضاء بأشعة شمس ذهبية في مسجد هادئ"
              fallbackTitle="منبر مشكاة الذكي"
              className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#09120E]/92 via-[#09120E]/45 to-transparent" />
            <div className="relative z-10 p-6 sm:p-8 space-y-3 text-white w-full">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#E4C98B]">
                <Sparkles className="w-4 h-4" />
                ذكاء اصطناعي بمصادر موثقة وبحث تحقق
              </div>
              <h3 className="font-serif-ar text-2xl sm:text-3xl font-bold leading-snug">
                منبر مشكاة الذكي لإعداد الخطب
              </h3>
              <p className="text-sm text-white/85 leading-relaxed max-w-lg">
                صُمّم للخطباء والدعاة وطلبة العلم: أنشئ خطبة جمعة أو درساً متكاملاً بالأدلة الصحيحة وتنبيهات الروايات الضعيفة، ثم ألقِها عبر وضع المنبر وتمرير تلقائي.
              </p>
              <span className="inline-flex items-center gap-1.5 pt-1 text-sm font-semibold text-[#E4C98B] group-hover:gap-2.5 transition-all">
                ابدأ إعداد خطبتك الآن
                <ArrowLeft className="w-4 h-4" />
              </span>
            </div>
          </button>
        </div>
      </section>

      {/* Quranic Images & Serene Wallpapers Gallery */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5DFD3] dark:border-[#28362F] pb-5 mb-8">
          <div>
            <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C] inline-flex items-center gap-1.5 mb-1.5">
              <Images className="w-3.5 h-3.5" />
              صور قرآنية وخلفيات هادئة
            </p>
            <h2 className="font-serif-ar text-3xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
              معرض مشكاة البصري للتحميل
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[#5C615B] dark:text-[#A9B1A9] max-w-md">
            اضغط على أي صورة لمعاينتها بالحجم الكامل وتحميلها كخلفية هادئة أو لمشاركتها مع من تحب.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {QURAN_GALLERY_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setLightboxItem(item)}
              className="group text-right flex flex-col rounded-xl overflow-hidden border border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C] hover:border-[#144535]/50 dark:hover:border-[#C9A45C]/60 transition-all"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#16201B]">
                <SafeImage
                  src={item.src}
                  alt={item.title}
                  fallbackTitle={item.title}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-3">
                  <span className="inline-flex items-center gap-1 text-[11px] text-white font-medium">
                    <Download className="w-3.5 h-3.5" />
                    معاينة وتحميل
                  </span>
                </div>
              </div>
              <div className="p-3.5 space-y-1">
                <p className="text-[11px] text-[#8A6A2F] dark:text-[#C9A45C]">{item.category}</p>
                <h3 className="font-serif-ar text-base font-bold text-[#1B1E1C] dark:text-[#F2EFE9] leading-snug line-clamp-1">
                  {item.title}
                </h3>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Secondary Quiet Links: Tasbeeh + Prayers + Community + Quick Surahs */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8">
        <div className="border-t border-[#E5DFD3] dark:border-[#28362F] pt-12 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C]">الذكر والصلاة والمجتمع</p>
            <h2 className="font-serif-ar text-3xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
              السبحة وأذكار اليوم ومواقيت الصلاة
            </h2>
            <p className="text-sm leading-relaxed text-[#5C615B] dark:text-[#A9B1A9]">
              تابع أوقات الصلاة واتجاه القبلة، وحافظ على أذكار الصباح والمساء والتسبيح عبر سبحة تفاعلية تحفظ مجموعك، وشارك تدبراتك في مساحة الخواطر.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('prayers')}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] dark:hover:bg-[#389375] text-white text-sm font-medium transition-colors"
              >
                <Compass className="w-4 h-4" />
                مواقيت الصلاة والقبلة
              </button>
              <button
                type="button"
                onClick={() => onNavigate('tasbeeh')}
                className="px-5 py-2.5 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] text-[#1B1E1C] dark:text-[#F2EFE9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722] text-sm font-medium transition-colors"
              >
                السبحة وحصن المسلم
              </button>
              <button
                type="button"
                onClick={() => onNavigate('community')}
                className="px-5 py-2.5 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] text-[#1B1E1C] dark:text-[#F2EFE9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722] text-sm font-medium transition-colors"
              >
                الخواطر
              </button>
            </div>
          </div>

          <div className="lg:col-span-7">
            <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] mb-4">سور يُنصح بقراءتها يومياً</p>
            <div className="divide-y divide-[#E5DFD3] dark:divide-[#28362F] border-y border-[#E5DFD3] dark:border-[#28362F]">
              {[
                { num: 1, name: 'الفاتحة', meta: 'مكية · 7 آيات · فاتحة الكتاب' },
                { num: 18, name: 'الكهف', meta: 'مكية · 110 آيات · نور الجمعة' },
                { num: 36, name: 'يس', meta: 'مكية · 83 آية · تذكير وخشوع' },
                { num: 55, name: 'الرحمن', meta: 'مدنية · 78 آية · تأمل في النعم' },
                { num: 67, name: 'الملك', meta: 'مكية · 30 آية · قبل النوم' },
              ].map((s) => (
                <div
                  key={s.num}
                  className="flex items-center justify-between gap-4 py-3.5 hover:bg-[#F3EFE6]/60 dark:hover:bg-[#1C2722]/60 px-2 rounded-lg transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onOpenSurah(s.num)}
                    className="flex items-center gap-4 text-right min-w-0 flex-1"
                  >
                    <span className="w-8 h-8 rounded-full border border-[#D8D0C1] dark:border-[#2F4038] text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9] flex items-center justify-center tabular-nums shrink-0">
                      {s.num}
                    </span>
                    <div className="min-w-0">
                      <div className="font-serif-ar text-lg font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
                        سورة {s.name}
                      </div>
                      <div className="text-xs text-[#5C615B] dark:text-[#A9B1A9] truncate">
                        {s.meta}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => playSurah(s.num, s.name)}
                    aria-label={`تشغيل سورة ${s.name}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-[#144535] dark:text-[#C9A45C] hover:bg-[#144535]/10 dark:hover:bg-[#2E7D63]/25 transition-colors shrink-0"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    استماع
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Gallery Lightbox Modal */}
      {lightboxItem && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxItem(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-4xl w-full rounded-2xl overflow-hidden bg-[#FEFDF9] dark:bg-[#141E19] border border-[#E5DFD3] dark:border-[#2C3E36] shadow-2xl"
          >
            <div className="relative bg-[#070E0B] max-h-[68vh] overflow-hidden flex items-center justify-center">
              <img
                src={lightboxItem.src}
                alt={lightboxItem.title}
                className="w-full max-h-[68vh] object-contain"
              />
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                aria-label="إغلاق المعاينة"
                className="absolute top-3 left-3 w-9 h-9 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C]">{lightboxItem.category}</p>
                <h3 className="font-serif-ar text-xl sm:text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
                  {lightboxItem.title}
                </h3>
                <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9]">{lightboxItem.subtitle}</p>
              </div>
              <a
                href={lightboxItem.src}
                download={lightboxItem.downloadName}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-semibold shrink-0 transition-colors"
              >
                <Download className="w-4 h-4" />
                تحميل الصورة
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
