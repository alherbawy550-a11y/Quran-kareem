import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  BookOpenText,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Headphones,
  Loader2,
  Maximize2,
  Minimize2,
  Minus,
  Play,
  Plus,
  ScrollText,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  JUZ_START_PAGES,
  cleanSurahName,
  fetchMushafPage,
  fetchSurahByRiwayah,
  fetchSurahList,
  getRecitersByRiwayah,
  searchQuranAyahs,
  stripLeadingBismillah,
} from '../lib/quranApi';
import {
  AUDIO_ONLY_RIWAYAT,
  MUSHAF_RIWAYAT,
  getRiwayahById,
} from '../data/riwayatData';
import { MushafPage, QuranSearchResult, RiwayahId, SurahDetail, SurahSummary } from '../types/app';
import { useAuth } from '../contexts/AuthContext';
import { useAudio } from '../contexts/AudioContext';

const MUSHAF_RIWAYAH_KEY = 'mishkat_mushaf_riwayah_v1';

interface MushafViewProps {
  initialSurahNumber: number;
  initialAyahNumber?: number | null;
  initialRiwayahId?: RiwayahId;
  onOpenRiwayahRecitations?: (riwayahId: RiwayahId | 'all') => void;
}

export const MushafView: React.FC<MushafViewProps> = ({
  initialSurahNumber,
  initialAyahNumber = null,
  initialRiwayahId,
  onOpenRiwayahRecitations,
}) => {
  const { user, profile, bookmarks, toggleBookmark, updateProfileFields } = useAuth();
  const { playSurah, setSelectedReciter } = useAudio();

  const [selectedRiwayah, setSelectedRiwayah] = useState<RiwayahId>(() => {
    if (initialRiwayahId && getRiwayahById(initialRiwayahId).mushafEditionId) {
      return initialRiwayahId;
    }
    try {
      const saved = localStorage.getItem(MUSHAF_RIWAYAH_KEY) as RiwayahId | null;
      if (saved && getRiwayahById(saved).mushafEditionId) return saved;
    } catch {
      // ignore storage errors
    }
    return 'hafs';
  });
  const [showRiwayahGuide, setShowRiwayahGuide] = useState(false);

  const [viewMode, setViewMode] = useState<'surah' | 'page'>('surah');
  const [focusMode, setFocusMode] = useState(false);
  const [surahs, setSurahs] = useState<SurahSummary[]>([]);
  const [selectedSurahNum, setSelectedSurahNum] = useState(initialSurahNumber || 1);
  const [highlightAyahNum, setHighlightAyahNum] = useState<number | null>(initialAyahNumber);
  const [selectedPageNum, setSelectedPageNum] = useState(profile?.lastPageNumber || 1);
  const [surahDetail, setSurahDetail] = useState<SurahDetail | null>(null);
  const [pageDetail, setPageDetail] = useState<MushafPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showTafsir, setShowTafsir] = useState(false);
  const [fontSize, setFontSize] = useState(profile?.fontSize || 30);
  const [copiedAyah, setCopiedAyah] = useState<number | null>(null);
  const [activeTafsirAyah, setActiveTafsirAyah] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Full-Quran Verse Search Modal
  const [showVerseSearch, setShowVerseSearch] = useState(false);
  const [verseQuery, setVerseQuery] = useState('');
  const [verseResults, setVerseResults] = useState<QuranSearchResult[]>([]);
  const [searchingVerses, setSearchingVerses] = useState(false);
  const [verseSearchError, setVerseSearchError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedSurahNum(initialSurahNumber || 1);
    setHighlightAyahNum(initialAyahNumber);
    setViewMode('surah');
  }, [initialSurahNumber, initialAyahNumber]);

  useEffect(() => {
    if (initialRiwayahId && getRiwayahById(initialRiwayahId).mushafEditionId) {
      setSelectedRiwayah(initialRiwayahId);
      setViewMode('surah');
      try {
        localStorage.setItem(MUSHAF_RIWAYAH_KEY, initialRiwayahId);
      } catch {
        // ignore storage errors
      }
    }
  }, [initialRiwayahId]);

  const activeRiwayahDef = getRiwayahById(selectedRiwayah);
  const matchingReciters = useMemo(() => getRecitersByRiwayah(selectedRiwayah), [selectedRiwayah]);
  const primaryReciter = matchingReciters[0];

  const handleChangeRiwayah = (nextId: RiwayahId) => {
    setSelectedRiwayah(nextId);
    setViewMode('surah');
    try {
      localStorage.setItem(MUSHAF_RIWAYAH_KEY, nextId);
    } catch {
      // ignore storage errors
    }
    const def = getRiwayahById(nextId);
    const rec = getRecitersByRiwayah(nextId)[0];
    if (rec) setSelectedReciter(rec);
    showNotice(`تم التحويل إلى مصحف برواية ${def.name}`);
  };

  useEffect(() => {
    let active = true;
    fetchSurahList()
      .then((list) => {
        if (active) setSurahs(list);
      })
      .catch(() => {
        if (active) setError('تعذّر تحميل فهرس السور. تحقق من الاتصال بالإنترنت.');
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (viewMode !== 'surah') return;
    let active = true;
    setLoading(true);
    setError(null);
    setActiveTafsirAyah(null);

    fetchSurahByRiwayah(selectedSurahNum, selectedRiwayah)
      .then((detail) => {
        if (!active) return;
        setSurahDetail(detail);
        setLoading(false);
        if (user && profile?.lastSurahNumber !== selectedSurahNum) {
          void updateProfileFields({
            lastSurahNumber: selectedSurahNum,
            lastPageNumber: detail.ayahs[0]?.page || 1,
          });
        }
      })
      .catch((err: Error) => {
        if (!active) return;
        setError(err.message || 'تعذّر تحميل السورة.');
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedSurahNum, viewMode, selectedRiwayah]);

  useEffect(() => {
    if (!loading && highlightAyahNum && viewMode === 'surah') {
      const el = document.getElementById(`ayah-${selectedSurahNum}-${highlightAyahNum}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [loading, highlightAyahNum, selectedSurahNum, viewMode]);

  useEffect(() => {
    if (viewMode !== 'page') return;
    let active = true;
    setLoading(true);
    setError(null);

    fetchMushafPage(selectedPageNum)
      .then((data) => {
        if (!active) return;
        setPageDetail(data);
        setLoading(false);
        if (user && profile?.lastPageNumber !== selectedPageNum) {
          void updateProfileFields({ lastPageNumber: selectedPageNum });
        }
      })
      .catch((err: Error) => {
        if (!active) return;
        setError(err.message || 'تعذّر تحميل الصفحة.');
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedPageNum, viewMode]);

  const filteredSurahs = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return surahs;
    return surahs.filter(
      (s) =>
        s.name.includes(q) ||
        cleanSurahName(s.name).includes(q) ||
        s.englishName.toLowerCase().includes(q.toLowerCase()) ||
        String(s.number) === q
    );
  }, [surahs, searchQuery]);

  const handleVerseSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (verseQuery.trim().length < 2) {
      setVerseSearchError('اكتب كلمتين أو حرفين على الأقل للبحث.');
      return;
    }
    setSearchingVerses(true);
    setVerseSearchError(null);
    try {
      const results = await searchQuranAyahs(verseQuery);
      setVerseResults(results);
      if (results.length === 0) {
        setVerseSearchError('لم يتم العثور على آيات مطابقة. جرّب كتابة الكلمة بدون تشكيل.');
      }
    } catch (err) {
      setVerseSearchError(err instanceof Error ? err.message : 'تعذّر تنفيذ البحث.');
    } finally {
      setSearchingVerses(false);
    }
  };

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  const handleFontChange = (delta: number) => {
    const next = Math.max(20, Math.min(46, fontSize + delta));
    setFontSize(next);
    if (user) {
      void updateProfileFields({ fontSize: next });
    }
  };

  const handleCopy = async (text: string, ayahNum: number, surahLabel: string) => {
    try {
      await navigator.clipboard.writeText(`${text} ﴿${ayahNum}﴾ — سورة ${surahLabel}`);
      setCopiedAyah(ayahNum);
      showNotice('تم نسخ الآية بنجاح');
      setTimeout(() => setCopiedAyah(null), 1500);
    } catch {
      showNotice('تعذّر النسخ تلقائياً');
    }
  };

  const handleToggleBookmark = async (
    surahNumber: number,
    surahName: string,
    ayahNumber: number,
    pageNumber: number,
    ayahText: string
  ) => {
    const added = await toggleBookmark({
      surahNumber,
      surahName,
      ayahNumber,
      pageNumber,
      ayahText,
    });
    showNotice(added ? 'تمت إضافة العلامة المرجعية' : 'تمت إزالة العلامة المرجعية');
  };

  const isBookmarked = (surahNum: number, ayahNum: number) =>
    bookmarks.some((b) => b.surahNumber === surahNum && b.ayahNumber === ayahNum);

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-8 sm:py-10 pb-28">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#E5DFD3] dark:border-[#243B38] pb-6 mb-5">
        <div>
          <p className={`text-xs font-semibold mb-1 ${activeRiwayahDef.accent.text}`}>
            برواية {activeRiwayahDef.name} · {activeRiwayahDef.dabtSystem}
          </p>
          <h1 className="font-serif-ar text-3xl sm:text-4xl font-bold text-[#14221E] dark:text-[#F5F2EA]">
            المصحف الشريف متعدد الروايات
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Global Ayah Search Trigger */}
          <button
            type="button"
            onClick={() => setShowVerseSearch(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D8D0C1] dark:border-[#27403D] text-xs font-medium text-[#14221E] dark:text-[#F5F2EA] hover:bg-[#F3EFE6] dark:hover:bg-[#172928] whitespace-nowrap"
          >
            <Search className="w-3.5 h-3.5 text-[#0B6B4F] dark:text-[#E5B84B]" />
            بحث في الآيات
          </button>

          {/* View mode switch */}
          <div className="inline-flex items-center p-1 rounded-xl bg-[#EFE9DA] dark:bg-[#142322]">
            <button
              type="button"
              onClick={() => setViewMode('surah')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'surah'
                  ? 'bg-white dark:bg-[#0B6B4F] text-[#14221E] dark:text-white shadow-sm'
                  : 'text-[#50605B] dark:text-[#A9B9B4]'
              }`}
            >
              السور (114)
            </button>
            <button
              type="button"
              onClick={() => {
                if (selectedRiwayah !== 'hafs') {
                  setSelectedRiwayah('hafs');
                  showNotice('تقسيم الـ604 صفحات خاص بمصحف المدينة (حفص عن عاصم) — تم التحويل إليه.');
                }
                setViewMode('page');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'page'
                  ? 'bg-white dark:bg-[#0B6B4F] text-[#14221E] dark:text-white shadow-sm'
                  : 'text-[#50605B] dark:text-[#A9B9B4]'
              }`}
            >
              الصفحات (604)
            </button>
          </div>

          {viewMode === 'surah' && (
            <button
              type="button"
              onClick={() => setShowTafsir((prev) => !prev)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                showTafsir
                  ? 'border-[#144535] bg-[#144535] text-white dark:border-[#2E7D63] dark:bg-[#2E7D63]'
                  : 'border-[#D8D0C1] dark:border-[#2F4038] text-[#1B1E1C] dark:text-[#F2EFE9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]'
              }`}
            >
              {showTafsir ? 'إخفاء التفسير' : 'التفسير الميسر'}
            </button>
          )}

          <button
            type="button"
            onClick={() => setFocusMode((f) => !f)}
            title={focusMode ? 'إظهار الفهرس' : 'وضع القراءة الهادئ'}
            className="hidden lg:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#1B1E1C] dark:hover:text-[#F2EFE9] whitespace-nowrap"
          >
            {focusMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            {focusMode ? 'إظهار الفهرس' : 'تركيز'}
          </button>

          {/* Font size */}
          <div className="inline-flex items-center gap-1 border border-[#D8D0C1] dark:border-[#2F4038] rounded-lg px-2 py-1">
            <button
              type="button"
              onClick={() => handleFontChange(-2)}
              aria-label="تصغير الخط"
              className="p-1 text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#1B1E1C] dark:hover:text-[#F2EFE9]"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-medium tabular-nums px-1.5 text-[#1B1E1C] dark:text-[#F2EFE9]">
              {fontSize}
            </span>
            <button
              type="button"
              onClick={() => handleFontChange(2)}
              aria-label="تكبير الخط"
              className="p-1 text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#1B1E1C] dark:hover:text-[#F2EFE9]"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Multi-Riwayah Script Switcher Bar & Collapsible Principles Card */}
      <div className="mb-7 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[#50605B] dark:text-[#A9B9B4] ml-1 inline-flex items-center gap-1.5">
            <ScrollText className="w-3.5 h-3.5 text-[#C28A1A] dark:text-[#E5B84B]" />
            اختر الرواية والرسم:
          </span>
          {MUSHAF_RIWAYAT.map((rw) => {
            const active = selectedRiwayah === rw.id;
            return (
              <button
                key={rw.id}
                type="button"
                onClick={() => handleChangeRiwayah(rw.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all whitespace-nowrap ${
                  active
                    ? `${rw.accent.activeBg} shadow-sm`
                    : 'bg-white dark:bg-[#122020] text-[#14221E] dark:text-[#F5F2EA] border-[#E2D9C5] dark:border-[#243B38] hover:border-[#C28A1A]/60'
                }`}
              >
                {rw.shortName}
              </button>
            );
          })}
          {onOpenRiwayahRecitations && (
            <button
              type="button"
              onClick={() => onOpenRiwayahRecitations('all')}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium border border-dashed border-[#C28A1A]/50 text-[#8F610C] dark:text-[#E5B84B] hover:bg-[#C28A1A]/10 whitespace-nowrap"
            >
              <Headphones className="w-3.5 h-3.5" />
              +{AUDIO_ONLY_RIWAYAT.length} روايات صوتية أخرى
            </button>
          )}
        </div>

        {/* Collapsible Principles & Dabt Guide Card */}
        <div className={`rounded-2xl border ${activeRiwayahDef.accent.border} bg-white dark:bg-[#101D1D] overflow-hidden`}>
          <button
            type="button"
            onClick={() => setShowRiwayahGuide((v) => !v)}
            className={`w-full px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-right ${activeRiwayahDef.accent.softBg}`}
          >
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Sparkles className={`w-4 h-4 shrink-0 ${activeRiwayahDef.accent.text}`} />
              <span className={`font-bold ${activeRiwayahDef.accent.text}`}>
                أصول وضبط رواية {activeRiwayahDef.name}
              </span>
              <span className="text-[#50605B] dark:text-[#A9B9B4] hidden sm:inline">
                · {activeRiwayahDef.ayahCountSystem} · {activeRiwayahDef.scriptStyle === 'maghribi' ? 'ضبط مغربي/مدني أصيل' : 'ضبط عثماني مشرقي'}
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#50605B] dark:text-[#A9B9B4]">
              {showRiwayahGuide ? 'إخفاء التفاصيل' : 'عرض القواعد والأمثلة'}
              {showRiwayahGuide ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </span>
          </button>

          {showRiwayahGuide && (
            <div className="p-4 sm:p-5 space-y-4 border-t border-[#E5DFD3] dark:border-[#243B38]">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl bg-[#FCF8EE] dark:bg-[#142322] p-3 space-y-1">
                  <div className="font-bold text-[#8F610C] dark:text-[#E5B84B]">الإمام والراوي والانتشار</div>
                  <p className="text-[#14221E] dark:text-[#F5F2EA] leading-relaxed">
                    {activeRiwayahDef.imam} — الراوي: {activeRiwayahDef.rawi}.<br />
                    <span className="text-[#50605B] dark:text-[#A9B9B4]">{activeRiwayahDef.region}</span>
                  </p>
                </div>
                <div className="rounded-xl bg-[#FCF8EE] dark:bg-[#142322] p-3 space-y-1">
                  <div className="font-bold text-[#8F610C] dark:text-[#E5B84B]">الرسم والضبط وعدّ الآي</div>
                  <p className="text-[#14221E] dark:text-[#F5F2EA] leading-relaxed">
                    {activeRiwayahDef.mushafEditionNote}<br />
                    <span className="text-[#50605B] dark:text-[#A9B9B4] tabular-nums">{activeRiwayahDef.ayahCountSystem}</span>
                  </p>
                </div>
                <div className="rounded-xl bg-[#FCF8EE] dark:bg-[#142322] p-3 space-y-1">
                  <div className="font-bold text-[#8F610C] dark:text-[#E5B84B]">حكم البسملة بين السور</div>
                  <p className="text-[#14221E] dark:text-[#F5F2EA] leading-relaxed">
                    {activeRiwayahDef.basmalahRuling}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                {activeRiwayahDef.keyRules.map((rule) => (
                  <div
                    key={rule.label}
                    className={`rounded-xl border ${activeRiwayahDef.accent.border} ${activeRiwayahDef.accent.softBg} p-3 space-y-0.5`}
                  >
                    <div className={`font-bold ${activeRiwayahDef.accent.text}`}>{rule.label}</div>
                    <div className="text-[#23332F] dark:text-[#DCE6E3] leading-relaxed">{rule.value}</div>
                  </div>
                ))}
              </div>

              {activeRiwayahDef.differenceExamples.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {activeRiwayahDef.differenceExamples.map((ex) => (
                    <div
                      key={`${ex.ref}-${ex.current}`}
                      className="rounded-xl border border-[#E2D9C5] dark:border-[#243B38] bg-[#FCF8EE] dark:bg-[#142322] p-3 space-y-1.5"
                    >
                      <div className="text-[11px] font-bold text-[#8F610C] dark:text-[#E5B84B]">{ex.ref}</div>
                      <div className="flex items-center justify-between gap-2 text-xs font-quran">
                        <span className="text-[#50605B] dark:text-[#A9B9B4]">حفص: {ex.hafs}</span>
                        <span className={`font-bold ${activeRiwayahDef.accent.text}`}>{activeRiwayahDef.shortName}: {ex.current}</span>
                      </div>
                      <p className="text-[11px] text-[#50605B] dark:text-[#A9B9B4]">{ex.note}</p>
                    </div>
                  ))}
                </div>
              )}

              {onOpenRiwayahRecitations && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                  <span className="text-[#50605B] dark:text-[#A9B9B4]">
                    يتوفر {matchingReciters.length} قارئ موثق للاستماع لرواية {activeRiwayahDef.name} كاملة.
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenRiwayahRecitations(selectedRiwayah)}
                    className={`font-semibold ${activeRiwayahDef.accent.text} hover:underline`}
                  >
                    استعراض جميع قراء رواية {activeRiwayahDef.shortName} ←
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sidebar: Surah List or Juz/Page Jumper */}
        {!focusMode && (
          <aside className="lg:col-span-4 xl:col-span-3 border border-[#E5DFD3] dark:border-[#28362F] rounded-xl bg-white dark:bg-[#17211C] overflow-hidden">
            {viewMode === 'surah' ? (
              <>
                <div className="p-3 border-b border-[#E5DFD3] dark:border-[#28362F]">
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#5C615B] dark:text-[#A9B1A9] absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="ابحث عن سورة أو رقم..."
                      className="w-full pr-9 pl-3 py-2 text-sm rounded-lg bg-[#F3EFE6] dark:bg-[#1C2722] text-[#1B1E1C] dark:text-[#F2EFE9] placeholder:text-[#787D77] focus:outline-none focus:ring-2 focus:ring-[#144535]"
                    />
                  </div>
                </div>
                <div className="max-h-[540px] overflow-y-auto divide-y divide-[#E5DFD3]/70 dark:divide-[#28362F]/70">
                  {filteredSurahs.map((s) => {
                    const active = s.number === selectedSurahNum;
                    return (
                      <button
                        key={s.number}
                        type="button"
                        onClick={() => {
                          setSelectedSurahNum(s.number);
                          setHighlightAyahNum(null);
                        }}
                        className={`w-full flex items-center justify-between gap-3 px-4 py-3 text-right transition-colors ${
                          active
                            ? 'bg-[#144535] text-white dark:bg-[#2E7D63]'
                            : 'hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722] text-[#1B1E1C] dark:text-[#F2EFE9]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`text-xs tabular-nums w-6 text-center shrink-0 ${
                              active ? 'text-white/85' : 'text-[#5C615B] dark:text-[#A9B1A9]'
                            }`}
                          >
                            {s.number}
                          </span>
                          <span className="font-serif-ar text-lg font-bold truncate">
                            {cleanSurahName(s.name)}
                          </span>
                        </div>
                        <span
                          className={`text-xs shrink-0 tabular-nums ${
                            active ? 'text-white/80' : 'text-[#5C615B] dark:text-[#A9B1A9]'
                          }`}
                        >
                          {s.numberOfAyahs} آية
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="p-4 space-y-4">
                <div>
                  <label
                    htmlFor="page-input"
                    className="block text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9] mb-2"
                  >
                    انتقل إلى رقم الصفحة (1 - 604)
                  </label>
                  <input
                    id="page-input"
                    type="number"
                    min={1}
                    max={604}
                    value={selectedPageNum}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (val >= 1 && val <= 604) setSelectedPageNum(val);
                    }}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-[#F3EFE6] dark:bg-[#1C2722] text-[#1B1E1C] dark:text-[#F2EFE9] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#144535]"
                  />
                </div>
                <div>
                  <p className="text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9] mb-2">
                    الانتقال السريع للأجزاء
                  </p>
                  <div className="grid grid-cols-5 gap-1.5">
                    {JUZ_START_PAGES.map((startPage, idx) => {
                      const juzNum = idx + 1;
                      const active = selectedPageNum === startPage;
                      return (
                        <button
                          key={juzNum}
                          type="button"
                          onClick={() => setSelectedPageNum(startPage)}
                          className={`py-1.5 rounded-md text-xs tabular-nums transition-colors ${
                            active
                              ? 'bg-[#144535] text-white dark:bg-[#2E7D63]'
                              : 'bg-[#F3EFE6] dark:bg-[#1C2722] text-[#1B1E1C] dark:text-[#F2EFE9] hover:bg-[#E5DFD3] dark:hover:bg-[#28362F]'
                          }`}
                        >
                          {juzNum}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </aside>
        )}

        {/* Main Reader Canvas */}
        <div className={focusMode ? 'lg:col-span-12 max-w-4xl mx-auto w-full' : 'lg:col-span-8 xl:col-span-9'}>
          {loading ? (
            <div className="border border-[#E5DFD3] dark:border-[#28362F] rounded-2xl bg-white dark:bg-[#17211C] p-16 flex flex-col items-center justify-center gap-3">
              <Loader2 className="w-6 h-6 animate-spin text-[#144535] dark:text-[#C9A45C]" />
              <p className="text-sm text-[#5C615B] dark:text-[#A9B1A9]">جاري تحميل الآيات الكريمة...</p>
            </div>
          ) : error ? (
            <div className="border border-red-200 dark:border-red-900/50 rounded-2xl bg-red-50/70 dark:bg-red-950/30 p-8 text-center">
              <p className="text-sm text-red-800 dark:text-red-200 mb-4">{error}</p>
              <button
                type="button"
                onClick={() =>
                  viewMode === 'surah'
                    ? setSelectedSurahNum((n) => n)
                    : setSelectedPageNum((p) => p)
                }
                className="px-4 py-2 rounded-lg bg-[#144535] text-white text-xs font-medium"
              >
                إعادة المحاولة
              </button>
            </div>
          ) : viewMode === 'surah' && surahDetail ? (
            <div className="border border-[#E5DFD3] dark:border-[#28362F] rounded-2xl bg-[#FEFDF9] dark:bg-[#17211C] p-6 sm:p-10">
              <div className="text-center border-b border-[#E5DFD3] dark:border-[#243B38] pb-7 mb-8">
                <div className="flex flex-wrap items-center justify-center gap-2 text-xs mb-2">
                  <span className={`px-2.5 py-0.5 rounded-lg font-semibold ${activeRiwayahDef.accent.badgeBg}`}>
                    رواية {activeRiwayahDef.name}
                  </span>
                  <span className="text-[#8F610C] dark:text-[#E5B84B] tabular-nums">
                    {surahDetail.revelationType === 'Meccan' ? 'مكية' : 'مدنية'} ·{' '}
                    {surahDetail.numberOfAyahs} آية
                    {selectedRiwayah === 'hafs' ? ` · الصفحة ${surahDetail.ayahs[0]?.page || 1}` : ''}
                  </span>
                </div>
                <h2 className="font-serif-ar text-4xl font-bold text-[#0B6B4F] dark:text-[#F5F2EA] mb-4">
                  {surahDetail.name}
                </h2>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (primaryReciter) setSelectedReciter(primaryReciter);
                      playSurah(
                        surahDetail.number,
                        cleanSurahName(surahDetail.name),
                        primaryReciter
                      );
                    }}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-xs font-semibold transition-colors ${activeRiwayahDef.accent.activeBg}`}
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    استماع برواية {activeRiwayahDef.shortName}
                    {primaryReciter ? ` — ${primaryReciter.name.split('(')[0].trim()}` : ''}
                  </button>
                </div>
                {activeRiwayahDef.scriptStyle === 'maghribi' && (
                  <p className="text-[11px] text-[#50605B] dark:text-[#A9B9B4] mt-3 max-w-xl mx-auto">
                    ملاحظة: يظهر النص بعلامات الضبط المغربي/المدني الأصيلة لهذه الرواية (نقطة الإمالة والتقليل والنقل: ۪ / ۬).
                  </p>
                )}
              </div>

              {surahDetail.number !== 1 && surahDetail.number !== 9 && (
                <p className="font-quran text-center text-2xl sm:text-3xl text-[#14221E] dark:text-[#F5F2EA] mb-8">
                  بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                </p>
              )}

              <div className="divide-y divide-[#E5DFD3]/70 dark:divide-[#28362F]/70">
                {surahDetail.ayahs.map((ayah) => {
                  const text = stripLeadingBismillah(
                    ayah.text,
                    surahDetail.number,
                    ayah.numberInSurah
                  );
                  const saved = isBookmarked(surahDetail.number, ayah.numberInSurah);
                  const tafsirOpen = showTafsir || activeTafsirAyah === ayah.numberInSurah;
                  const highlighted = highlightAyahNum === ayah.numberInSurah;
                  return (
                    <div
                      key={ayah.number}
                      id={`ayah-${surahDetail.number}-${ayah.numberInSurah}`}
                      className={`py-6 px-3 rounded-xl transition-colors ${
                        highlighted ? 'bg-[#C9A45C]/12 dark:bg-[#C9A45C]/10' : ''
                      }`}
                    >
                      <p
                        className="font-quran text-[#1B1E1C] dark:text-[#F2EFE9] text-right leading-[2.45]"
                        style={{ fontSize: `${fontSize}px` }}
                      >
                        {text}{' '}
                        <span className="inline-block font-sans text-sm text-[#8A6A2F] dark:text-[#C9A45C] align-middle mx-1 tabular-nums">
                          ﴿{ayah.numberInSurah}﴾
                        </span>
                      </p>

                      {tafsirOpen && ayah.tafsir && (
                        <div className="mt-4 rounded-xl bg-[#F3EFE6]/75 dark:bg-[#1C2722] px-4 py-3 text-sm leading-[1.9] text-[#454A45] dark:text-[#C7CEC7]">
                          <span className="font-semibold text-[#144535] dark:text-[#C9A45C] ml-1.5">
                            التفسير الميسر:
                          </span>
                          {ayah.tafsir}
                        </div>
                      )}

                      <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-[#5C615B] dark:text-[#A9B1A9]">
                        <button
                          type="button"
                          onClick={() =>
                            void handleToggleBookmark(
                              surahDetail.number,
                              cleanSurahName(surahDetail.name),
                              ayah.numberInSurah,
                              ayah.page,
                              text
                            )
                          }
                          className={`inline-flex items-center gap-1 hover:text-[#144535] dark:hover:text-[#C9A45C] transition-colors ${
                            saved ? 'text-[#144535] dark:text-[#C9A45C] font-medium' : ''
                          }`}
                        >
                          {saved ? (
                            <BookmarkCheck className="w-3.5 h-3.5" />
                          ) : (
                            <Bookmark className="w-3.5 h-3.5" />
                          )}
                          {saved ? 'محفوظة' : 'حفظ علامة'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setActiveTafsirAyah((prev) =>
                              prev === ayah.numberInSurah ? null : ayah.numberInSurah
                            )
                          }
                          className="hover:text-[#144535] dark:hover:text-[#C9A45C] transition-colors"
                        >
                          {tafsirOpen && !showTafsir ? 'إخفاء التفسير' : 'تفسير الآية'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopy(
                              text,
                              ayah.numberInSurah,
                              cleanSurahName(surahDetail.name)
                            )
                          }
                          className="inline-flex items-center gap-1 hover:text-[#144535] dark:hover:text-[#C9A45C] transition-colors"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          {copiedAyah === ayah.numberInSurah ? 'تم النسخ' : 'نسخ'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            window.dispatchEvent(
                              new CustomEvent('mishkat-open-assistant', {
                                detail: {
                                  mode: 'ayah_study',
                                  question: `﴿ ${text} ﴾ — سورة ${cleanSurahName(surahDetail.name)}: ${ayah.numberInSurah}`,
                                },
                              })
                            );
                          }}
                          className="inline-flex items-center gap-1 hover:text-[#144535] dark:hover:text-[#C9A45C] transition-colors"
                        >
                          <BookOpenText className="w-3.5 h-3.5" />
                          تحليل وتجويد الآية
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-8 pt-6 border-t border-[#E5DFD3] dark:border-[#28362F] flex items-center justify-between gap-4">
                <button
                  type="button"
                  disabled={selectedSurahNum <= 1}
                  onClick={() => {
                    setSelectedSurahNum((n) => Math.max(1, n - 1));
                    setHighlightAyahNum(null);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] text-xs font-medium text-[#1B1E1C] dark:text-[#F2EFE9] disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
                  السورة السابقة
                </button>
                <span className="text-xs text-[#5C615B] dark:text-[#A9B1A9] tabular-nums">
                  {selectedSurahNum} / 114
                </span>
                <button
                  type="button"
                  disabled={selectedSurahNum >= 114}
                  onClick={() => {
                    setSelectedSurahNum((n) => Math.min(114, n + 1));
                    setHighlightAyahNum(null);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] text-xs font-medium text-[#1B1E1C] dark:text-[#F2EFE9] disabled:opacity-40"
                >
                  السورة التالية
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : viewMode === 'page' && pageDetail ? (
            <div className="border border-[#E5DFD3] dark:border-[#28362F] rounded-2xl bg-[#FEFDF9] dark:bg-[#17211C] p-6 sm:p-10">
              <div className="flex items-center justify-between border-b border-[#E5DFD3] dark:border-[#28362F] pb-4 mb-8 text-xs text-[#5C615B] dark:text-[#A9B1A9]">
                <span>الجزء {pageDetail.ayahs[0]?.juz || 1}</span>
                <span className="font-serif-ar text-base font-bold text-[#144535] dark:text-[#C9A45C]">
                  {pageDetail.ayahs[0]?.surah?.name || ''}
                </span>
                <span className="tabular-nums">صفحة {pageDetail.pageNumber} من 604</span>
              </div>

              <div
                className="font-quran text-[#1B1E1C] dark:text-[#F2EFE9] text-justify leading-[2.5]"
                style={{ fontSize: `${fontSize}px` }}
              >
                {pageDetail.ayahs.map((ayah, idx) => {
                  const prevSurah = idx > 0 ? pageDetail.ayahs[idx - 1].surah.number : null;
                  const startsNewSurah = ayah.numberInSurah === 1 && prevSurah !== ayah.surah.number;
                  const text = stripLeadingBismillah(
                    ayah.text,
                    ayah.surah.number,
                    ayah.numberInSurah
                  );
                  return (
                    <React.Fragment key={ayah.number}>
                      {startsNewSurah && (
                        <div className="text-center my-6 py-3 border-y border-[#E5DFD3] dark:border-[#28362F]">
                          <div className="font-serif-ar text-2xl font-bold text-[#144535] dark:text-[#F2EFE9]">
                            {ayah.surah.name}
                          </div>
                          {ayah.surah.number !== 1 && ayah.surah.number !== 9 && (
                            <div className="font-quran text-xl mt-2 text-[#1B1E1C] dark:text-[#F2EFE9]">
                              بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                            </div>
                          )}
                        </div>
                      )}
                      <span>
                        {text}{' '}
                        <span className="font-sans text-sm text-[#8A6A2F] dark:text-[#C9A45C] tabular-nums mx-1">
                          ﴿{ayah.numberInSurah}﴾
                        </span>{' '}
                      </span>
                    </React.Fragment>
                  );
                })}
              </div>

              <div className="mt-10 pt-6 border-t border-[#E5DFD3] dark:border-[#28362F] flex items-center justify-between gap-4">
                <button
                  type="button"
                  disabled={selectedPageNum <= 1}
                  onClick={() => {
                    setSelectedPageNum((p) => Math.max(1, p - 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] text-xs font-medium text-[#1B1E1C] dark:text-[#F2EFE9] disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
                  الصفحة السابقة
                </button>
                <span className="text-xs text-[#5C615B] dark:text-[#A9B1A9] tabular-nums">
                  {selectedPageNum} / 604
                </span>
                <button
                  type="button"
                  disabled={selectedPageNum >= 604}
                  onClick={() => {
                    setSelectedPageNum((p) => Math.min(604, p + 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] text-xs font-medium text-[#1B1E1C] dark:text-[#F2EFE9] disabled:opacity-40"
                >
                  الصفحة التالية
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Full-Quran Verse Search Modal */}
      {showVerseSearch && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
        >
          <div className="max-w-2xl w-full max-h-[85vh] flex flex-col rounded-2xl bg-[#FEFDF9] dark:bg-[#17211C] border border-[#E5DFD3] dark:border-[#28362F] overflow-hidden">
            <div className="p-5 border-b border-[#E5DFD3] dark:border-[#28362F] flex items-center justify-between gap-3">
              <h2 className="font-serif-ar text-xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
                البحث الشامل في آيات القرآن الكريم
              </h2>
              <button
                type="button"
                onClick={() => setShowVerseSearch(false)}
                aria-label="إغلاق البحث"
                className="p-1.5 rounded-lg text-[#5C615B] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleVerseSearchSubmit(e)}
              className="p-5 border-b border-[#E5DFD3] dark:border-[#28362F] flex items-center gap-2"
            >
              <input
                type="text"
                value={verseQuery}
                onChange={(e) => setVerseQuery(e.target.value)}
                placeholder="اكتب كلمة بدون تشكيل (مثال: الصبر، الرحمة، الجنة)..."
                className="flex-1 px-4 py-2.5 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9] focus:outline-none focus:ring-2 focus:ring-[#144535]"
              />
              <button
                type="submit"
                disabled={searchingVerses}
                className="px-5 py-2.5 rounded-lg bg-[#144535] text-white text-xs font-medium disabled:opacity-60"
              >
                {searchingVerses ? 'بحث...' : 'بحث'}
              </button>
            </form>

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {verseSearchError && (
                <p className="text-sm text-[#5C615B] dark:text-[#A9B1A9] text-center py-6">
                  {verseSearchError}
                </p>
              )}
              {verseResults.map((match) => (
                <button
                  key={match.number}
                  type="button"
                  onClick={() => {
                    setSelectedSurahNum(match.surah.number);
                    setHighlightAyahNum(match.numberInSurah);
                    setViewMode('surah');
                    setShowVerseSearch(false);
                  }}
                  className="w-full text-right p-4 rounded-xl border border-[#E5DFD3] dark:border-[#28362F] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722] transition-colors"
                >
                  <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C] mb-1 tabular-nums">
                    سورة {cleanSurahName(match.surah.name)} · الآية {match.numberInSurah}
                  </p>
                  <p className="font-quran text-xl text-[#1B1E1C] dark:text-[#F2EFE9] leading-relaxed">
                    {match.text}
                  </p>
                </button>
              ))}
              {!searchingVerses && !verseSearchError && verseResults.length === 0 && (
                <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] text-center py-6">
                  ابحث عن أي كلمة قرآنية للانتقال مباشرة إلى السورة والآية المطابقة.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-[#144535] text-white text-xs font-medium shadow-md"
        >
          {toast}
        </div>
      )}
    </div>
  );
};
