import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  BookMarked,
  Compass,
  Heart,
  Layers,
  Pause,
  Play,
  Radio,
  ScrollText,
  Search,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  QURAN_RADIOS,
  RECITERS,
  cleanSurahName,
  fetchSurahList,
  getReciterRiwayahId,
  getRecitersByRiwayah,
} from '../lib/quranApi';
import {
  RIWAYAT_CATALOG,
  RiwayahDefinition,
  getRiwayahById,
} from '../data/riwayatData';
import { useAudio } from '../contexts/AudioContext';
import { RiwayahId, SurahSummary } from '../types/app';

interface RecitationsViewProps {
  onOpenSurah: (surahNumber: number, ayahNumber?: number, riwayahId?: RiwayahId) => void;
  initialRiwayahId?: RiwayahId | 'all';
}

const FAV_KEY = 'mishkat_fav_surahs_v1';

type ReciterGroup = 'all' | 'egypt' | 'mujawwad' | 'muallim' | 'world';
type DirectoryFilter = 'all' | 'seven' | 'three' | 'mushaf';

const QUICK_SURAHS = [
  { number: 1, label: 'الفاتحة' },
  { number: 18, label: 'الكهف' },
  { number: 36, label: 'يس' },
  { number: 55, label: 'الرحمن' },
  { number: 67, label: 'الملك' },
];

export const RecitationsView: React.FC<RecitationsViewProps> = ({
  onOpenSurah,
  initialRiwayahId = 'all',
}) => {
  const {
    selectedReciter,
    setSelectedReciter,
    currentTrack,
    isPlaying,
    playSurah,
    playRadio,
  } = useAudio();

  const [surahs, setSurahs] = useState<SurahSummary[]>([]);
  const [selectedRiwayah, setSelectedRiwayah] = useState<RiwayahId | 'all'>(initialRiwayahId);
  const [directoryFilter, setDirectoryFilter] = useState<DirectoryFilter>('all');
  const [search, setSearch] = useState('');
  const [reciterSearch, setReciterSearch] = useState('');
  const [reciterGroup, setReciterGroup] = useState<ReciterGroup>('all');
  const [filterType, setFilterType] = useState<'all' | 'Meccan' | 'Medinan' | 'fav'>('all');
  const [showRadios, setShowRadios] = useState(true);

  // Side-by-side Reciter / Riwayah Comparison Tool
  const [compareA, setCompareA] = useState<string>('husary');
  const [compareB, setCompareB] = useState<string>('husary-warsh');
  const [compareSurahNum, setCompareSurahNum] = useState<number>(1);

  const [favorites, setFavorites] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem(FAV_KEY);
      return saved ? (JSON.parse(saved) as number[]) : [1, 18, 36, 55, 67];
    } catch {
      return [1, 18, 36, 55, 67];
    }
  });

  useEffect(() => {
    if (initialRiwayahId && initialRiwayahId !== 'all') {
      setSelectedRiwayah(initialRiwayahId);
      const match = getRecitersByRiwayah(initialRiwayahId);
      if (match.length > 0 && getReciterRiwayahId(selectedReciter) !== initialRiwayahId) {
        setSelectedReciter(match[0]);
      }
    }
  }, [initialRiwayahId]);

  useEffect(() => {
    fetchSurahList()
      .then(setSurahs)
      .catch(() => {
        // leave empty cleanly
      });
  }, []);

  const toggleFav = (num: number) => {
    setFavorites((prev) => {
      const next = prev.includes(num) ? prev.filter((n) => n !== num) : [...prev, num];
      try {
        localStorage.setItem(FAV_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const handleSelectRiwayah = (id: RiwayahId | 'all') => {
    setSelectedRiwayah(id);
    setReciterSearch('');
    setReciterGroup('all');
    if (id !== 'all') {
      const matching = getRecitersByRiwayah(id);
      if (matching.length > 0) {
        setSelectedReciter(matching[0]);
      }
      window.setTimeout(() => {
        const el = document.getElementById('active-riwayah-section');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  };

  const nonHafsReciterCount = useMemo(
    () => RECITERS.filter((r) => getReciterRiwayahId(r) !== 'hafs').length,
    []
  );
  const mushafRiwayatCount = useMemo(
    () => RIWAYAT_CATALOG.filter((r) => r.mushafEditionId !== null).length,
    []
  );
  const egyptCount = useMemo(() => RECITERS.filter((r) => r.isEgyptian).length, []);

  const visibleCatalog = useMemo(() => {
    return RIWAYAT_CATALOG.filter((item) => {
      if (directoryFilter === 'seven' && item.qiraahGroup !== 'seven') return false;
      if (directoryFilter === 'three' && item.qiraahGroup !== 'three') return false;
      if (directoryFilter === 'mushaf' && !item.mushafEditionId) return false;
      return true;
    });
  }, [directoryFilter]);

  const activeRiwayahDef: RiwayahDefinition | null =
    selectedRiwayah === 'all' ? null : getRiwayahById(selectedRiwayah);

  const filteredReciters = useMemo(() => {
    const q = reciterSearch.trim().toLowerCase();
    return RECITERS.filter((r) => {
      if (selectedRiwayah !== 'all' && getReciterRiwayahId(r) !== selectedRiwayah) return false;
      if (selectedRiwayah === 'hafs') {
        if (reciterGroup === 'egypt' && !r.isEgyptian) return false;
        if (reciterGroup === 'world' && r.isEgyptian) return false;
        if (reciterGroup === 'mujawwad' && r.riwayahTag !== 'mujawwad') return false;
        if (reciterGroup === 'muallim' && r.riwayahTag !== 'muallim') return false;
      }
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.country.toLowerCase().includes(q) ||
        r.style.toLowerCase().includes(q) ||
        (r.riwayahName || '').toLowerCase().includes(q)
      );
    });
  }, [selectedRiwayah, reciterGroup, reciterSearch]);

  const filteredSurahs = useMemo(() => {
    return surahs.filter((s) => {
      if (selectedReciter.availableSurahs && !selectedReciter.availableSurahs.includes(s.number)) {
        return false;
      }
      if (filterType === 'fav' && !favorites.includes(s.number)) return false;
      if (filterType === 'Meccan' && s.revelationType !== 'Meccan') return false;
      if (filterType === 'Medinan' && s.revelationType !== 'Medinan') return false;
      const q = search.trim();
      if (!q) return true;
      return (
        s.name.includes(q) ||
        cleanSurahName(s.name).includes(q) ||
        String(s.number) === q
      );
    });
  }, [surahs, search, filterType, favorites, selectedReciter]);

  const activeReciterRiwayah = getRiwayahById(getReciterRiwayahId(selectedReciter));
  const reciterAObj = RECITERS.find((r) => r.id === compareA) || RECITERS[0];
  const reciterBObj = RECITERS.find((r) => r.id === compareB) || RECITERS[1];
  const compareSurahObj = surahs.find((s) => s.number === compareSurahNum);
  const compareSurahName = compareSurahObj ? cleanSurahName(compareSurahObj.name) : 'الفاتحة';

  const openSurahWithRiwayah = (surahNum: number, rId: RiwayahId) => {
    const def = getRiwayahById(rId);
    onOpenSurah(surahNum, undefined, def.mushafEditionId ? def.id : 'hafs');
  };

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-8 sm:py-10 pb-28 space-y-10">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-[#C28A1A]/35 dark:border-[#D4A02E]/30 bg-gradient-to-l from-[#0B6B4F] via-[#0F5C75] to-[#113C4A] text-white p-6 sm:p-9 shadow-lg">
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-15 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle at 18% 25%, #F2D281 0%, transparent 42%), radial-gradient(circle at 82% 80%, #2EC49E 0%, transparent 45%)',
          }}
        />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2.5 max-w-3xl">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#F5D98E]">
              <Layers className="w-4 h-4" />
              <span>موسوعة القراءات والروايات القرآنية المتواترة</span>
            </div>
            <h1 className="font-serif-ar text-3xl sm:text-4xl lg:text-[42px] font-bold leading-tight">
              جميع تلاوات القرآن الكريم بكل رواياته
            </h1>
            <p className="text-sm text-white/85 leading-relaxed">
              تصفّح قسماً مستقلاً لكل رواية من الروايات المتواترة عبر القراءات السبع والثلاث المتممة للعشر — مع
              مصحف حقيقي برسم وضبط الرواية، ودليل أصولها وقواعدها وعدّ آياتها، وختمات صوتية موثقة.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2.5 shrink-0">
            <div className="rounded-2xl bg-white/10 backdrop-blur-sm border border-white/15 px-4 py-3 text-center">
              <div className="text-2xl font-bold text-[#F5D98E] tabular-nums">{RIWAYAT_CATALOG.length}</div>
              <div className="text-[11px] text-white/85">قسم رواية متواترة</div>
            </div>
            <div className="rounded-2xl bg-white/10 backdrop-blur-sm border border-white/15 px-4 py-3 text-center">
              <div className="text-2xl font-bold text-[#8BE6C5] tabular-nums">{mushafRiwayatCount}</div>
              <div className="text-[11px] text-white/85">مصحف برسم الرواية</div>
            </div>
            <div className="rounded-2xl bg-white/10 backdrop-blur-sm border border-white/15 px-4 py-3 text-center">
              <div className="text-2xl font-bold text-white tabular-nums">{RECITERS.length}</div>
              <div className="text-[11px] text-white/85">ختمة وقارئ ({nonHafsReciterCount} خارج حفص)</div>
            </div>
            <div className="rounded-2xl bg-white/10 backdrop-blur-sm border border-white/15 px-4 py-3 text-center">
              <div className="text-2xl font-bold text-[#F5D98E] tabular-nums">{QURAN_RADIOS.length}</div>
              <div className="text-[11px] text-white/85">إذاعة بث مباشر</div>
            </div>
          </div>
        </div>
      </div>

      {/* Riwayat Section Tabs / Selector */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Compass className="w-5 h-5 text-[#0B6B4F] dark:text-[#6AD4AF]" />
            <h2 className="font-serif-ar text-2xl font-bold text-[#14221E] dark:text-[#F5F2EA]">
              اختر قسم الرواية
            </h2>
          </div>

          <div className="inline-flex flex-wrap items-center p-1 rounded-xl bg-[#EFE9DA] dark:bg-[#142322] gap-1">
            {[
              { id: 'all' as const, label: `الكل (${RIWAYAT_CATALOG.length})` },
              { id: 'seven' as const, label: 'القراءات السبع' },
              { id: 'three' as const, label: 'المتممة للعشر' },
              { id: 'mushaf' as const, label: `لها مصحف نصي (${mushafRiwayatCount})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setDirectoryFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  directoryFilter === tab.id
                    ? 'bg-white dark:bg-[#0B6B4F] text-[#14221E] dark:text-white shadow-sm'
                    : 'text-[#50605B] dark:text-[#A9B9B4] hover:text-[#14221E] dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleSelectRiwayah('all')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all whitespace-nowrap ${
              selectedRiwayah === 'all'
                ? 'bg-[#0B6B4F] text-white border-[#0B6B4F] shadow-sm dark:bg-[#198A68]'
                : 'bg-white dark:bg-[#122020] text-[#14221E] dark:text-[#F5F2EA] border-[#E2D9C5] dark:border-[#243B38] hover:border-[#0B6B4F]/50'
            }`}
          >
            عرض جميع الأقسام ({visibleCatalog.length})
          </button>

          {visibleCatalog.map((item) => {
            const count = getRecitersByRiwayah(item.id).length;
            const active = selectedRiwayah === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectRiwayah(item.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all whitespace-nowrap ${
                  active
                    ? `${item.accent.activeBg} shadow-sm`
                    : `bg-white dark:bg-[#122020] text-[#14221E] dark:text-[#F5F2EA] border-[#E2D9C5] dark:border-[#243B38] hover:border-[#C28A1A]/60`
                }`}
              >
                <span>{item.shortName}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-md tabular-nums ${
                    active ? 'bg-white/20 text-white' : item.accent.badgeBg
                  }`}
                >
                  {count}
                </span>
                {item.mushafEditionId && (
                  <BookOpen
                    className={`w-3 h-3 ${active ? 'text-white' : item.accent.text}`}
                    aria-label="مصحف نصي متاح"
                  />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Side-by-Side Comparison Tool (Hafs vs Warsh vs Qaloon vs Doori vs Soosi...) */}
      <section className="rounded-2xl border border-[#C28A1A]/45 bg-[#FFFDF7] dark:bg-[#111E1D] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="space-y-0.5">
            <h2 className="font-serif-ar text-2xl font-bold text-[#14221E] dark:text-[#F5F2EA] inline-flex items-center gap-2">
              <ArrowLeftRight className="w-5 h-5 text-[#0B6B4F] dark:text-[#D4A02E]" />
              مقارنة التلاوة بين روايتين أو قارئين
            </h2>
            <p className="text-xs text-[#50605B] dark:text-[#A9B9B4]">
              استمع لنفس السورة مباشرة بين حفص وورش وقالون والدوري والسوسي وغيرها لملاحظة الفروق الصوتية والأصول.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              { label: 'حفص × ورش', a: 'husary', b: 'husary-warsh' },
              { label: 'حفص × قالون', a: 'husary', b: 'husary-qaloon' },
              { label: 'حفص × الدوري', a: 'husary', b: 'husary-doori-amr' },
              { label: 'شعبة × السوسي', a: 'sufi-shouba', b: 'sufi-soosi' },
            ].map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setCompareA(preset.a);
                  setCompareB(preset.b);
                }}
                className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-[#EFE9DA] dark:bg-[#192C2A] text-[#14221E] dark:text-[#F5F2EA] hover:bg-[#0B6B4F] hover:text-white transition-colors"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#50605B] dark:text-[#A9B9B4]">
              السورة للمقارنة
            </label>
            <select
              value={compareSurahNum}
              onChange={(e) => setCompareSurahNum(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs rounded-xl border border-[#D8CEB8] dark:border-[#27403D] bg-white dark:bg-[#142423] text-[#14221E] dark:text-[#F5F2EA]"
            >
              {(surahs.length > 0
                ? surahs
                : [
                    { number: 1, name: 'سُورَةُ ٱلْفَاتِحَةِ' },
                    { number: 18, name: 'سُورَةُ الكَهْفِ' },
                    { number: 36, name: 'سُورَةُ يسٓ' },
                    { number: 55, name: 'سُورَةُ الرَّحْمَٰن' },
                    { number: 67, name: 'سُورَةُ المُلْكِ' },
                  ]
              ).map((s) => (
                <option key={s.number} value={s.number}>
                  {s.number}. {cleanSurahName(s.name)}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#50605B] dark:text-[#A9B9B4]">
              القارئ / الرواية الأولى
            </label>
            <div className="flex items-center gap-2">
              <select
                value={compareA}
                onChange={(e) => setCompareA(e.target.value)}
                className="flex-1 min-w-0 px-3 py-2 text-xs rounded-xl border border-[#D8CEB8] dark:border-[#27403D] bg-white dark:bg-[#142423] text-[#14221E] dark:text-[#F5F2EA]"
              >
                {RECITERS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} — {r.riwayahName || 'حفص عن عاصم'}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => playSurah(compareSurahNum, compareSurahName, reciterAObj)}
                disabled={Boolean(
                  reciterAObj.availableSurahs &&
                    !reciterAObj.availableSurahs.includes(compareSurahNum)
                )}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#0B6B4F] hover:bg-[#08533D] dark:bg-[#198A68] text-white text-xs font-medium shrink-0 disabled:opacity-40"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                تشغيل
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#50605B] dark:text-[#A9B9B4]">
              القارئ / الرواية الثانية
            </label>
            <div className="flex items-center gap-2">
              <select
                value={compareB}
                onChange={(e) => setCompareB(e.target.value)}
                className="flex-1 min-w-0 px-3 py-2 text-xs rounded-xl border border-[#D8CEB8] dark:border-[#27403D] bg-white dark:bg-[#142423] text-[#14221E] dark:text-[#F5F2EA]"
              >
                {RECITERS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} — {r.riwayahName || 'حفص عن عاصم'}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => playSurah(compareSurahNum, compareSurahName, reciterBObj)}
                disabled={Boolean(
                  reciterBObj.availableSurahs &&
                    !reciterBObj.availableSurahs.includes(compareSurahNum)
                )}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#0F5C75] hover:bg-[#0B4659] dark:bg-[#1A7A99] text-white text-xs font-medium shrink-0 disabled:opacity-40"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                تشغيل
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== VIEW 1: ALL RIWAYAT DEDICATED SECTIONS ==================== */}
      {selectedRiwayah === 'all' && (
        <section className="space-y-8">
          <div className="flex items-center justify-between border-b border-[#E2D9C5] dark:border-[#243B38] pb-3">
            <h2 className="font-serif-ar text-2xl sm:text-3xl font-bold text-[#14221E] dark:text-[#F5F2EA] inline-flex items-center gap-2">
              <ScrollText className="w-6 h-6 text-[#C28A1A] dark:text-[#E5B84B]" />
              أقسام الروايات الكاملة ({visibleCatalog.length})
            </h2>
            <span className="text-xs text-[#50605B] dark:text-[#A9B9B4]">
              كل قسم يضم قراءه وأصوله ورابط مصحفه
            </span>
          </div>

          <div className="space-y-7">
            {visibleCatalog.map((def) => {
              const riwayahReciters = getRecitersByRiwayah(def.id);
              const previewReciters = def.id === 'hafs' ? riwayahReciters.slice(0, 6) : riwayahReciters;
              return (
                <article
                  key={def.id}
                  className={`rounded-3xl border ${def.accent.border} bg-white dark:bg-[#101D1D] overflow-hidden shadow-sm`}
                >
                  <div className={`h-1.5 w-full ${def.accent.barColor}`} />
                  <div className="p-5 sm:p-7 space-y-5">
                    {/* Card Header */}
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                      <div className="space-y-1.5 max-w-3xl">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                          <span className={`px-2.5 py-1 rounded-lg ${def.accent.badgeBg}`}>
                            {def.qiraahLabel}
                          </span>
                          <span className="px-2.5 py-1 rounded-lg bg-[#EFE9DA] dark:bg-[#192C2A] text-[#50605B] dark:text-[#C5D2CE] tabular-nums">
                            {def.ayahCountSystem}
                          </span>
                          {def.mushafEditionId ? (
                            <span className="px-2.5 py-1 rounded-lg bg-[#0B6B4F]/12 text-[#0B6B4F] dark:bg-[#198A68]/30 dark:text-[#8BE6C5]">
                              مصحف نصي بالرسم والضبط متاح
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-lg bg-[#C28A1A]/12 text-[#8F610C] dark:bg-[#C28A1A]/25 dark:text-[#F2D281]">
                              تلاوة صوتية + دليل الأصول
                            </span>
                          )}
                        </div>
                        <h3 className={`font-serif-ar text-2xl sm:text-3xl font-bold ${def.accent.text}`}>
                          رواية {def.name}
                        </h3>
                        <p className="text-xs text-[#50605B] dark:text-[#A9B9B4]">
                          {def.imam} · الراوي: {def.rawi}
                        </p>
                        <p className="text-sm text-[#2A3B36] dark:text-[#D5E0DD] leading-relaxed pt-1">
                          {def.summary}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {def.mushafEditionId && (
                          <button
                            type="button"
                            onClick={() => openSurahWithRiwayah(1, def.id)}
                            className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold border transition-colors ${def.accent.activeBg}`}
                          >
                            <BookOpen className="w-4 h-4" />
                            اقرأ المصحف برواية {def.shortName}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleSelectRiwayah(def.id)}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold border border-[#D8CEB8] dark:border-[#27403D] bg-[#FCF8EE] dark:bg-[#152524] text-[#14221E] dark:text-[#F5F2EA] hover:bg-[#EFE9DA] dark:hover:bg-[#1D3230] transition-colors"
                        >
                          <Volume2 className="w-4 h-4" />
                          {def.id === 'hafs'
                            ? `كل قراء حفص والسور (${riwayahReciters.length})`
                            : `افتح القسم والأصول (${riwayahReciters.length} قراء)`}
                        </button>
                      </div>
                    </div>

                    {/* Key rules compact grid */}
                    <div className={`rounded-2xl ${def.accent.softBg} border ${def.accent.border} p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3`}>
                      {def.keyRules.slice(0, 3).map((rule) => (
                        <div key={rule.label} className="space-y-0.5">
                          <div className={`text-[11px] font-bold ${def.accent.text}`}>{rule.label}</div>
                          <div className="text-xs text-[#23332F] dark:text-[#DCE6E3] leading-relaxed">
                            {rule.value}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Reciters for this Riwayah */}
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#50605B] dark:text-[#A9B9B4]">
                          {def.id === 'hafs'
                            ? `أبرز قراء حفص عن عاصم (${previewReciters.length} من أصل ${riwayahReciters.length})`
                            : `جميع القراء الموثّقين لرواية ${def.shortName} (${riwayahReciters.length})`}
                        </span>
                        <span className="text-[11px] text-[#7A8A85] dark:text-[#8BA09A]">
                          تشغيل فوري لسورة الفاتحة أو الكهف أو يس أو الملك
                        </span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {previewReciters.map((reciter) => {
                          const isCurrentReciter = currentTrack?.reciter.id === reciter.id;
                          return (
                            <div
                              key={reciter.id}
                              className={`rounded-2xl border p-4 space-y-3 transition-colors ${
                                isCurrentReciter
                                  ? `${def.accent.border} ${def.accent.softBg}`
                                  : 'border-[#E7DFCD] dark:border-[#213634] bg-[#FCF8EE]/60 dark:bg-[#132221]'
                              }`}
                            >
                              <div>
                                <div className="text-[11px] text-[#8F610C] dark:text-[#E5B84B] mb-0.5">
                                  {reciter.country} · {reciter.style}
                                </div>
                                <h4 className="font-serif-ar text-lg font-bold text-[#14221E] dark:text-[#F5F2EA] leading-snug">
                                  {reciter.name}
                                </h4>
                                <p className="text-[11px] text-[#50605B] dark:text-[#A9B9B4] mt-1 line-clamp-2">
                                  {reciter.description}
                                </p>
                              </div>
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {QUICK_SURAHS.map((qs) => {
                                  const isTrackActive =
                                    !currentTrack?.isLiveRadio &&
                                    currentTrack?.reciter.id === reciter.id &&
                                    currentTrack?.surahNumber === qs.number;
                                  return (
                                    <button
                                      key={qs.number}
                                      type="button"
                                      onClick={() => playSurah(qs.number, qs.label, reciter)}
                                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                                        isTrackActive
                                          ? `${def.accent.activeBg} border`
                                          : 'bg-white dark:bg-[#192C2A] text-[#14221E] dark:text-[#E5ECEA] border border-[#E2D9C5] dark:border-[#2A423F] hover:border-[#0B6B4F]'
                                      }`}
                                    >
                                      {isTrackActive && isPlaying ? (
                                        <Pause className="w-2.5 h-2.5" />
                                      ) : (
                                        <Play className="w-2.5 h-2.5 fill-current" />
                                      )}
                                      {qs.label}
                                    </button>
                                  );
                                })}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedReciter(reciter);
                                    handleSelectRiwayah(def.id);
                                  }}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${def.accent.text} hover:underline`}
                                >
                                  114 سورة ←
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* ==================== VIEW 2: FOCUSED RIWAYAH SECTION ==================== */}
      {activeRiwayahDef && (
        <section id="active-riwayah-section" className="space-y-8 scroll-mt-20">
          {/* Scholarly Principles & Script Card */}
          <div className={`rounded-3xl border ${activeRiwayahDef.accent.border} bg-white dark:bg-[#101D1D] overflow-hidden shadow-md`}>
            <div className={`h-2 w-full ${activeRiwayahDef.accent.barColor}`} />
            <div className="p-6 sm:p-8 space-y-6">
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="space-y-2 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => handleSelectRiwayah('all')}
                      className="px-2.5 py-1 rounded-lg bg-[#EFE9DA] dark:bg-[#1A2D2B] text-[#14221E] dark:text-[#F5F2EA] hover:opacity-80"
                    >
                      ← كل الروايات
                    </button>
                    <span className={`px-2.5 py-1 rounded-lg ${activeRiwayahDef.accent.badgeBg}`}>
                      {activeRiwayahDef.qiraahLabel}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-[#EFE9DA] dark:bg-[#1A2D2B] text-[#50605B] dark:text-[#C5D2CE] tabular-nums">
                      {activeRiwayahDef.ayahCountSystem}
                    </span>
                  </div>
                  <h2 className={`font-serif-ar text-3xl sm:text-4xl font-bold ${activeRiwayahDef.accent.text}`}>
                    رواية {activeRiwayahDef.name}
                  </h2>
                  <p className="text-sm text-[#2A3B36] dark:text-[#D5E0DD] leading-relaxed">
                    {activeRiwayahDef.summary}
                  </p>
                </div>

                {activeRiwayahDef.mushafEditionId ? (
                  <button
                    type="button"
                    onClick={() => openSurahWithRiwayah(1, activeRiwayahDef.id)}
                    className={`inline-flex items-center gap-2 px-5 py-3 rounded-xl text-xs font-bold border shadow-sm shrink-0 ${activeRiwayahDef.accent.activeBg}`}
                  >
                    <BookMarked className="w-4 h-4" />
                    افتح المصحف برسم وضبط {activeRiwayahDef.shortName}
                  </button>
                ) : (
                  <div className="rounded-xl border border-[#C28A1A]/35 bg-[#C28A1A]/10 px-4 py-2.5 text-xs text-[#8F610C] dark:text-[#F2D281] max-w-xs">
                    {activeRiwayahDef.mushafEditionNote}
                  </div>
                )}
              </div>

              {/* Metadata Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div className="rounded-2xl bg-[#FCF8EE] dark:bg-[#142322] border border-[#E7DFCD] dark:border-[#243B38] p-3.5 space-y-1">
                  <div className="font-bold text-[#8F610C] dark:text-[#E5B84B]">الإمام والراوي</div>
                  <div className="text-[#14221E] dark:text-[#F5F2EA] leading-relaxed">
                    {activeRiwayahDef.imam}
                    <br />
                    <span className="text-[#50605B] dark:text-[#A9B9B4]">{activeRiwayahDef.rawi}</span>
                  </div>
                </div>
                <div className="rounded-2xl bg-[#FCF8EE] dark:bg-[#142322] border border-[#E7DFCD] dark:border-[#243B38] p-3.5 space-y-1">
                  <div className="font-bold text-[#8F610C] dark:text-[#E5B84B]">الطريق ومناطق الانتشار</div>
                  <div className="text-[#14221E] dark:text-[#F5F2EA] leading-relaxed">
                    {activeRiwayahDef.tariq}
                    <br />
                    <span className="text-[#50605B] dark:text-[#A9B9B4]">{activeRiwayahDef.region}</span>
                  </div>
                </div>
                <div className="rounded-2xl bg-[#FCF8EE] dark:bg-[#142322] border border-[#E7DFCD] dark:border-[#243B38] p-3.5 space-y-1">
                  <div className="font-bold text-[#8F610C] dark:text-[#E5B84B]">الرسم والضبط وعدّ الآي</div>
                  <div className="text-[#14221E] dark:text-[#F5F2EA] leading-relaxed">
                    {activeRiwayahDef.dabtSystem}
                    <br />
                    <span className="text-[#50605B] dark:text-[#A9B9B4] tabular-nums">{activeRiwayahDef.ayahCountSystem}</span>
                  </div>
                </div>
                <div className="rounded-2xl bg-[#FCF8EE] dark:bg-[#142322] border border-[#E7DFCD] dark:border-[#243B38] p-3.5 space-y-1">
                  <div className="font-bold text-[#8F610C] dark:text-[#E5B84B]">حكم البسملة بين السور</div>
                  <div className="text-[#14221E] dark:text-[#F5F2EA] leading-relaxed">
                    {activeRiwayahDef.basmalahRuling}
                  </div>
                </div>
              </div>

              {/* All Key Rules */}
              <div className="space-y-2.5">
                <h3 className="text-sm font-bold text-[#14221E] dark:text-[#F5F2EA] inline-flex items-center gap-1.5">
                  <Sparkles className={`w-4 h-4 ${activeRiwayahDef.accent.text}`} />
                  أبرز الأصول والقواعد في رواية {activeRiwayahDef.name}
                </h3>
                <div className={`rounded-2xl ${activeRiwayahDef.accent.softBg} border ${activeRiwayahDef.accent.border} p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4`}>
                  {activeRiwayahDef.keyRules.map((rule) => (
                    <div key={rule.label} className="space-y-0.5">
                      <div className={`text-xs font-bold ${activeRiwayahDef.accent.text}`}>{rule.label}</div>
                      <div className="text-xs text-[#23332F] dark:text-[#DCE6E3] leading-relaxed">
                        {rule.value}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Practical Examples vs Hafs */}
              {activeRiwayahDef.differenceExamples.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-sm font-bold text-[#14221E] dark:text-[#F5F2EA]">
                    أمثلة تطبيقية مقارنة مع رواية حفص عن عاصم
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {activeRiwayahDef.differenceExamples.map((ex) => (
                      <div
                        key={`${ex.ref}-${ex.current}`}
                        className="rounded-2xl border border-[#E2D9C5] dark:border-[#243B38] bg-[#FCF8EE] dark:bg-[#142322] p-4 space-y-2"
                      >
                        <div className="text-[11px] font-bold text-[#8F610C] dark:text-[#E5B84B]">
                          {ex.ref}
                        </div>
                        <div className="flex items-center justify-between gap-2 text-center">
                          <div className="flex-1 rounded-xl bg-white dark:bg-[#0E1818] p-2 border border-[#E7DFCD] dark:border-[#243B38]">
                            <div className="text-[10px] text-[#788883]">حفص</div>
                            <div className="font-quran text-base text-[#14221E] dark:text-[#F5F2EA]">{ex.hafs}</div>
                          </div>
                          <span className="text-xs text-[#8F610C] font-bold">←</span>
                          <div className={`flex-1 rounded-xl p-2 border ${activeRiwayahDef.accent.softBg} ${activeRiwayahDef.accent.border}`}>
                            <div className={`text-[10px] font-semibold ${activeRiwayahDef.accent.text}`}>
                              {activeRiwayahDef.shortName}
                            </div>
                            <div className="font-quran text-base text-[#14221E] dark:text-[#F5F2EA]">{ex.current}</div>
                          </div>
                        </div>
                        <p className="text-[11px] text-[#50605B] dark:text-[#A9B9B4] leading-relaxed">
                          {ex.note}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Reciter Selection for Active Riwayah */}
          <div className="space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              {selectedRiwayah === 'hafs' ? (
                <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#EFE9DA] dark:bg-[#142322] w-fit">
                  {[
                    { id: 'all' as const, label: `كل قراء حفص (${getRecitersByRiwayah('hafs').length})` },
                    { id: 'egypt' as const, label: `مشايخ مصر (${egyptCount})` },
                    { id: 'mujawwad' as const, label: 'المصحف المجوّد' },
                    { id: 'muallim' as const, label: 'المصحف المعلّم' },
                    { id: 'world' as const, label: 'باقي العالم الإسلامي' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setReciterGroup(tab.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                        reciterGroup === tab.id
                          ? 'bg-white dark:bg-[#0B6B4F] text-[#14221E] dark:text-white shadow-sm'
                          : 'text-[#50605B] dark:text-[#A9B9B4]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              ) : (
                <h3 className="font-serif-ar text-2xl font-bold text-[#14221E] dark:text-[#F5F2EA]">
                  اختر القارئ لرواية {activeRiwayahDef.shortName} ({filteredReciters.length})
                </h3>
              )}

              <div className="relative w-full lg:w-72">
                <Search className="w-4 h-4 text-[#50605B] dark:text-[#A9B9B4] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={reciterSearch}
                  onChange={(e) => setReciterSearch(e.target.value)}
                  placeholder="ابحث باسم القارئ..."
                  className="w-full pr-9 pl-3 py-2 text-xs rounded-xl border border-[#D8CEB8] dark:border-[#27403D] bg-white dark:bg-[#122020] text-[#14221E] dark:text-[#F5F2EA]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-h-[500px] overflow-y-auto pl-1">
              {filteredReciters.map((reciter) => {
                const active = selectedReciter.id === reciter.id;
                return (
                  <button
                    key={reciter.id}
                    type="button"
                    onClick={() => setSelectedReciter(reciter)}
                    className={`text-right p-5 rounded-2xl border transition-all ${
                      active
                        ? `${activeRiwayahDef.accent.activeBg} shadow-md`
                        : 'border-[#E2D9C5] dark:border-[#243B38] bg-white dark:bg-[#122020] text-[#14221E] dark:text-[#F5F2EA] hover:bg-[#F7F2E7] dark:hover:bg-[#172928]'
                    }`}
                  >
                    <p
                      className={`text-xs mb-1 ${
                        active ? 'text-white/85' : 'text-[#8F610C] dark:text-[#E5B84B]'
                      }`}
                    >
                      {reciter.country} · {reciter.style}
                    </p>
                    <h4 className="font-serif-ar text-xl font-bold mb-1.5">{reciter.name}</h4>
                    <p
                      className={`text-xs leading-relaxed ${
                        active ? 'text-white/90' : 'text-[#50605B] dark:text-[#A9B9B4]'
                      }`}
                    >
                      {reciter.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Full 114 Surah Grid for Selected Reciter */}
          <div className="space-y-5 pt-2">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2D9C5] dark:border-[#243B38] pb-3">
              <div>
                <h3 className="font-serif-ar text-2xl font-bold text-[#14221E] dark:text-[#F5F2EA]">
                  سور المصحف بصوت {selectedReciter.name}
                </h3>
                <p className="text-xs text-[#50605B] dark:text-[#A9B9B4] mt-0.5">
                  الرواية: {activeReciterRiwayah.name} · اضغط تشغيل للاستماع أو أيقونة المصحف للقراءة بنفس الرواية
                </p>
              </div>
              {activeRiwayahDef.mushafEditionId && (
                <button
                  type="button"
                  onClick={() => openSurahWithRiwayah(1, activeRiwayahDef.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border ${activeRiwayahDef.accent.softBg} ${activeRiwayahDef.accent.border} ${activeRiwayahDef.accent.text}`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  فتح مصحف {activeRiwayahDef.shortName}
                </button>
              )}
            </div>

            {selectedReciter.availableSurahs && (
              <p className="text-xs text-[#8F610C] dark:text-[#E5B84B] bg-[#C28A1A]/10 rounded-xl px-4 py-2.5">
                تُعرض هنا السور النادرة المسجّلة والمتوفرة رسمياً بصوت الشيخ {selectedReciter.name} ({selectedReciter.availableSurahs.length} سورة).
              </p>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="relative w-full sm:max-w-xs">
                <Search className="w-4 h-4 text-[#50605B] dark:text-[#A9B9B4] absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ابحث باسم السورة أو رقمها..."
                  className="w-full pr-9 pl-3 py-2 text-sm rounded-xl border border-[#E2D9C5] dark:border-[#243B38] bg-white dark:bg-[#122020] text-[#14221E] dark:text-[#F5F2EA] focus:outline-none focus:ring-2 focus:ring-[#0B6B4F]"
                />
              </div>

              <div className="inline-flex flex-wrap items-center p-1 rounded-xl bg-[#EFE9DA] dark:bg-[#142322] self-start">
                {(
                  [
                    { id: 'all', label: 'الكل' },
                    { id: 'fav', label: `المفضلة (${favorites.length})` },
                    { id: 'Meccan', label: 'مكية' },
                    { id: 'Medinan', label: 'مدنية' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFilterType(opt.id)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      filterType === opt.id
                        ? 'bg-white dark:bg-[#0B6B4F] text-[#14221E] dark:text-white shadow-sm'
                        : 'text-[#50605B] dark:text-[#A9B9B4]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 border-t border-[#E2D9C5] dark:border-[#243B38]">
              {filteredSurahs.map((s) => {
                const name = cleanSurahName(s.name);
                const active =
                  !currentTrack?.isLiveRadio &&
                  currentTrack?.surahNumber === s.number &&
                  currentTrack?.reciter.id === selectedReciter.id;
                const isFav = favorites.includes(s.number);
                return (
                  <div
                    key={s.number}
                    className="flex items-center justify-between gap-2 py-3.5 border-b border-[#E2D9C5]/80 dark:border-[#243B38]/80"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => playSurah(s.number, name, selectedReciter)}
                        aria-label={active && isPlaying ? `إيقاف سورة ${name}` : `تشغيل سورة ${name}`}
                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                          active
                            ? 'bg-[#0B6B4F] text-white dark:bg-[#198A68]'
                            : 'bg-[#EFE9DA] dark:bg-[#172928] text-[#0B6B4F] dark:text-[#E5B84B] hover:bg-[#0B6B4F] hover:text-white'
                        }`}
                      >
                        {active && isPlaying ? (
                          <Pause className="w-3.5 h-3.5" />
                        ) : (
                          <Play className="w-3.5 h-3.5 fill-current" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <div className="font-serif-ar text-lg font-bold text-[#14221E] dark:text-[#F5F2EA] truncate">
                          {s.number}. {name}
                        </div>
                        <div className="text-xs text-[#50605B] dark:text-[#A9B9B4] tabular-nums">
                          {s.revelationType === 'Meccan' ? 'مكية' : 'مدنية'} · {s.numberOfAyahs} آية
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleFav(s.number)}
                        aria-label={isFav ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
                        className={`p-2 rounded-lg transition-colors ${
                          isFav
                            ? 'text-[#C28A1A] dark:text-[#E5B84B]'
                            : 'text-[#50605B] dark:text-[#A9B9B4] hover:text-[#0B6B4F]'
                        }`}
                      >
                        <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => openSurahWithRiwayah(s.number, getReciterRiwayahId(selectedReciter))}
                        title={
                          activeReciterRiwayah.mushafEditionId
                            ? `قراءة السورة برواية ${activeReciterRiwayah.shortName}`
                            : 'قراءة السورة في المصحف'
                        }
                        className="p-2 rounded-lg text-[#50605B] dark:text-[#A9B9B4] hover:text-[#0B6B4F] dark:hover:text-[#E5B84B] hover:bg-[#EFE9DA] dark:hover:bg-[#172928]"
                      >
                        <BookOpen className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Live 24/7 Quran Radio Stations */}
      <section className="space-y-4 pt-4 border-t border-[#E2D9C5] dark:border-[#243B38]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-[#C28A1A] dark:text-[#E5B84B]" />
            <h2 className="font-serif-ar text-xl font-bold text-[#14221E] dark:text-[#F5F2EA]">
              إذاعات القرآن الكريم المباشرة ({QURAN_RADIOS.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowRadios((v) => !v)}
            className="text-xs font-medium text-[#0B6B4F] dark:text-[#6AD4AF] hover:underline"
          >
            {showRadios ? 'إخفاء' : 'إظهار'}
          </button>
        </div>

        {showRadios && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {QURAN_RADIOS.map((station) => {
              const active = currentTrack?.radioStation?.id === station.id;
              return (
                <button
                  key={station.id}
                  type="button"
                  onClick={() => playRadio(station)}
                  className={`flex items-center justify-between gap-3 p-4 rounded-2xl border text-right transition-colors ${
                    active
                      ? 'border-[#0B6B4F] bg-[#0B6B4F]/10 dark:border-[#2E9E7B] dark:bg-[#0B6B4F]/25'
                      : 'border-[#E2D9C5] dark:border-[#243B38] bg-white dark:bg-[#122020] hover:bg-[#F7F2E7] dark:hover:bg-[#172928]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#14221E] dark:text-[#F5F2EA] truncate">
                      {station.name}
                    </div>
                    <div className="text-xs text-[#50605B] dark:text-[#A9B9B4] mt-0.5 truncate">
                      {station.description}
                    </div>
                  </div>
                  <span className="w-9 h-9 rounded-full bg-[#0B6B4F] dark:bg-[#198A68] text-white flex items-center justify-center shrink-0">
                    {active && isPlaying ? (
                      <Pause className="w-3.5 h-3.5" />
                    ) : (
                      <Play className="w-3.5 h-3.5 fill-current" />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
