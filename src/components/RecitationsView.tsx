import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Heart, Pause, Play, Radio, Search } from 'lucide-react';
import { QURAN_RADIOS, RECITERS, cleanSurahName, fetchSurahList } from '../lib/quranApi';
import { useAudio } from '../contexts/AudioContext';
import { SurahSummary } from '../types/app';

interface RecitationsViewProps {
  onOpenSurah: (surahNumber: number) => void;
}

const FAV_KEY = 'mishkat_fav_surahs_v1';

export const RecitationsView: React.FC<RecitationsViewProps> = ({ onOpenSurah }) => {
  const {
    selectedReciter,
    setSelectedReciter,
    currentTrack,
    isPlaying,
    playSurah,
    playRadio,
  } = useAudio();
  const [surahs, setSurahs] = useState<SurahSummary[]>([]);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'Meccan' | 'Medinan' | 'fav'>('all');
  const [favorites, setFavorites] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem(FAV_KEY);
      return saved ? (JSON.parse(saved) as number[]) : [1, 18, 36, 55, 67];
    } catch {
      return [1, 18, 36, 55, 67];
    }
  });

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

  const filtered = useMemo(() => {
    return surahs.filter((s) => {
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
  }, [surahs, search, filterType, favorites]);

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-8 sm:py-10 pb-28 space-y-12">
      <div className="border-b border-[#E5DFD3] dark:border-[#28362F] pb-6">
        <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C] mb-1">
          بث صوتي متواصل · 114 سورة · إذاعات مباشرة على مدار الساعة
        </p>
        <h1 className="font-serif-ar text-3xl sm:text-4xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
          التلاوات والإذاعات المباشرة
        </h1>
      </div>

      {/* Live 24/7 Quran Radio Stations */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Radio className="w-4 h-4 text-[#8A6A2F] dark:text-[#C9A45C]" />
          <h2 className="text-sm font-semibold text-[#1B1E1C] dark:text-[#F2EFE9]">
            إذاعات القرآن الكريم المباشرة
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {QURAN_RADIOS.map((station) => {
            const active = currentTrack?.radioStation?.id === station.id;
            return (
              <button
                key={station.id}
                type="button"
                onClick={() => playRadio(station)}
                className={`flex items-center justify-between gap-3 p-4 rounded-xl border text-right transition-colors ${
                  active
                    ? 'border-[#144535] bg-[#144535]/10 dark:border-[#2E7D63] dark:bg-[#2E7D63]/25'
                    : 'border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#1B1E1C] dark:text-[#F2EFE9] truncate">
                    {station.name}
                  </div>
                  <div className="text-xs text-[#5C615B] dark:text-[#A9B1A9] mt-0.5 truncate">
                    {station.description}
                  </div>
                </div>
                <span className="w-9 h-9 rounded-full bg-[#144535] dark:bg-[#2E7D63] text-white flex items-center justify-center shrink-0">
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
      </section>

      {/* Reciter Selector Grid */}
      <section>
        <h2 className="text-sm font-semibold text-[#1B1E1C] dark:text-[#F2EFE9] mb-4">
          اختر القارئ المفضل
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {RECITERS.map((reciter) => {
            const active = selectedReciter.id === reciter.id;
            return (
              <button
                key={reciter.id}
                type="button"
                onClick={() => setSelectedReciter(reciter)}
                className={`text-right p-5 rounded-xl border transition-colors ${
                  active
                    ? 'border-[#144535] bg-[#144535] text-white dark:border-[#2E7D63] dark:bg-[#2E7D63]'
                    : 'border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C] text-[#1B1E1C] dark:text-[#F2EFE9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]'
                }`}
              >
                <p
                  className={`text-xs mb-1 ${
                    active ? 'text-white/80' : 'text-[#8A6A2F] dark:text-[#C9A45C]'
                  }`}
                >
                  {reciter.country} · {reciter.style}
                </p>
                <h3 className="font-serif-ar text-xl font-bold mb-1.5">{reciter.name}</h3>
                <p
                  className={`text-xs leading-relaxed ${
                    active ? 'text-white/85' : 'text-[#5C615B] dark:text-[#A9B1A9]'
                  }`}
                >
                  {reciter.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Filter & Surah List */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="relative w-full sm:max-w-xs">
            <Search className="w-4 h-4 text-[#5C615B] dark:text-[#A9B1A9] absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث باسم السورة أو رقمها..."
              className="w-full pr-9 pl-3 py-2 text-sm rounded-lg border border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C] text-[#1B1E1C] dark:text-[#F2EFE9] focus:outline-none focus:ring-2 focus:ring-[#144535]"
            />
          </div>

          <div className="inline-flex flex-wrap items-center p-1 rounded-lg bg-[#F3EFE6] dark:bg-[#1C2722] self-start">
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
                className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  filterType === opt.id
                    ? 'bg-white dark:bg-[#144535] text-[#1B1E1C] dark:text-white shadow-sm'
                    : 'text-[#5C615B] dark:text-[#A9B1A9]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 border-t border-[#E5DFD3] dark:border-[#28362F]">
          {filtered.map((s) => {
            const name = cleanSurahName(s.name);
            const active =
              !currentTrack?.isLiveRadio &&
              currentTrack?.surahNumber === s.number &&
              currentTrack?.reciter.id === selectedReciter.id;
            const isFav = favorites.includes(s.number);
            return (
              <div
                key={s.number}
                className="flex items-center justify-between gap-2 py-3.5 border-b border-[#E5DFD3]/80 dark:border-[#28362F]/80"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => playSurah(s.number, name, selectedReciter)}
                    aria-label={active && isPlaying ? `إيقاف سورة ${name}` : `تشغيل سورة ${name}`}
                    className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                      active
                        ? 'bg-[#144535] text-white dark:bg-[#2E7D63]'
                        : 'bg-[#F3EFE6] dark:bg-[#1C2722] text-[#144535] dark:text-[#C9A45C] hover:bg-[#144535] hover:text-white'
                    }`}
                  >
                    {active && isPlaying ? (
                      <Pause className="w-3.5 h-3.5" />
                    ) : (
                      <Play className="w-3.5 h-3.5 fill-current" />
                    )}
                  </button>
                  <div className="min-w-0">
                    <div className="font-serif-ar text-lg font-bold text-[#1B1E1C] dark:text-[#F2EFE9] truncate">
                      {s.number}. {name}
                    </div>
                    <div className="text-xs text-[#5C615B] dark:text-[#A9B1A9] tabular-nums">
                      {s.revelationType === 'Meccan' ? 'مكية' : 'مدنية'} · {s.numberOfAyahs} آية
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleFav(s.number)}
                    aria-label={isFav ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
                    className={`p-2 rounded-md transition-colors ${
                      isFav
                        ? 'text-[#8A6A2F] dark:text-[#C9A45C]'
                        : 'text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#144535]'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenSurah(s.number)}
                    title="قراءة السورة"
                    className="p-2 rounded-md text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#144535] dark:hover:text-[#C9A45C] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]"
                  >
                    <BookOpen className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
