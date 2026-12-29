import React, { useEffect, useMemo, useState } from 'react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import {
  ArrowDown,
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  Headphones,
  Heart,
  LayoutGrid,
  List,
  Moon,
  Play,
  Plus,
  Search,
  Send,
  Share2,
  Shuffle,
  Video,
  X,
} from 'lucide-react';
import { CURATED_VIDEOS, VIDEO_CATEGORIES } from '../data/mediaCatalog';
import {
  FEATURED_CINEMA_RECITERS,
  FULL_RECITATION_CATALOG,
} from '../data/surahRecitations';
import { db } from '../lib/firebase';
import { sanitizeHttpsUrl, sanitizeYoutubeId } from '../lib/security';
import { MishkatShareTarget } from '../lib/shareHelper';
import {
  VIDEO_COLLECTIONS,
  VIDEO_META_EVENT,
  formatVideoSeconds,
  normalizeArabicSearch,
  readFavoriteVideoIds,
  readVideoDurations,
  readVideoHistory,
  readVideoPositions,
  toggleFavoriteVideo,
} from '../lib/videoLibrary';
import { AdminTab, VideoLessonItem } from '../types/app';
import { useAuth } from '../contexts/AuthContext';
import { MishkatMediaPlayer } from './MishkatMediaPlayer';
import { VideoRequestModal } from './VideoRequestModal';

const QUICK_VIDEO_CHIPS = [
  'الشعراوي',
  'تجويد',
  'قبل النوم',
  'سورة الكهف',
  'سورة البقرة',
  'قصص الأنبياء',
  'السيرة',
  'أذكار',
];

const SLEEP_SURAHS = new Set([18, 32, 36, 55, 56, 67, 73, 87, 93, 94, 112, 113, 114]);

type SpecialTab = 'all' | 'favorites' | 'history' | VideoLessonItem['category'];
type SortOption = 'default' | 'unwatched' | 'completed' | 'title';
type AudioFilterMode = 'all' | 'sleep' | 'favorites';

interface VideosViewProps {
  onOpenAdmin?: (tab: AdminTab) => void;
  initialVideoId?: string;
  onShare?: (target: MishkatShareTarget) => void;
  onOpenSurah?: (surahNumber: number) => void;
}

const YouTubeThumb: React.FC<{
  video: VideoLessonItem;
  isSelected?: boolean;
  progressPct?: number;
  compact?: boolean;
}> = ({ video, isSelected = false, progressPct = 0, compact = false }) => {
  const [failed, setFailed] = useState(false);
  const safeId = sanitizeYoutubeId(video.youtubeId);

  useEffect(() => {
    setFailed(false);
  }, [safeId]);

  return (
    <div
      className={`relative bg-gradient-to-br from-[#143D2F] via-[#0F2A21] to-[#081510] overflow-hidden shrink-0 ${
        compact ? 'w-32 sm:w-40 aspect-video rounded-lg' : 'aspect-video w-full'
      }`}
    >
      {safeId && !failed ? (
        <img
          src={`https://img.youtube.com/vi/${safeId}/hqdefault.jpg`}
          alt={video.title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center p-2 text-center text-[#E4C98B]/80">
          <Video className={compact ? 'w-5 h-5 mb-1' : 'w-7 h-7 mb-1.5'} />
          <span className="text-[10px] line-clamp-1 px-2 text-white/75">{video.title}</span>
        </div>
      )}

      <div
        className={`absolute inset-0 transition-colors flex items-center justify-center ${
          isSelected ? 'bg-black/35' : 'bg-black/15 group-hover:bg-black/35'
        }`}
      >
        <span
          className={`${
            compact ? 'w-9 h-9' : 'w-12 h-12'
          } rounded-full flex items-center justify-center transition-transform group-hover:scale-110 shadow-md ${
            isSelected ? 'bg-[#C9A45C] text-[#101714]' : 'bg-white/95 text-[#144535]'
          }`}
        >
          <Play className={`${compact ? 'w-4 h-4' : 'w-5 h-5'} fill-current mr-[-2px]`} />
        </span>
      </div>

      {progressPct > 2 && (
        <div className="absolute inset-x-0 bottom-0 h-1 bg-black/50">
          <div
            className="h-full bg-[#C9A45C]"
            style={{ width: `${Math.min(100, Math.round(progressPct))}%` }}
          />
        </div>
      )}
    </div>
  );
};

export const VideosView: React.FC<VideosViewProps> = ({
  onOpenAdmin,
  initialVideoId,
  onShare,
  onOpenSurah,
}) => {
  const { isOwner, completedLessons, toggleLessonComplete } = useAuth();

  // Video section state (TOP)
  const [selectedCategory, setSelectedCategory] = useState<SpecialTab>('all');
  const [activeCollectionId, setActiveCollectionId] = useState<string | null>(null);
  const [selectedInstructor, setSelectedInstructor] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortOption>('default');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [videoSearch, setVideoSearch] = useState('');
  const [videoLimit, setVideoLimit] = useState(18);

  // Audio & Sheikhs section state (BELOW)
  const [selectedReciterId, setSelectedReciterId] = useState<string>(
    FEATURED_CINEMA_RECITERS[0]?.id || 'minshawi-mujawwad'
  );
  const [audioSearch, setAudioSearch] = useState('');
  const [audioFilter, setAudioFilter] = useState<AudioFilterMode>('all');
  const [audioLimit, setAudioLimit] = useState(24);

  const [dynamicVideos, setDynamicVideos] = useState<VideoLessonItem[]>([]);
  const [requestModalOpen, setRequestModalOpen] = useState(false);

  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => readFavoriteVideoIds());
  const [positions, setPositions] = useState<Record<string, number>>(() => readVideoPositions());
  const [durations, setDurations] = useState<Record<string, number>>(() => readVideoDurations());
  const [history, setHistory] = useState<{ id: string; watchedAt: number }[]>(() =>
    readVideoHistory()
  );

  // Default strictly to the FIRST YouTube video so videos always lead at the top!
  const [activeItemId, setActiveItemId] = useState<string>(
    initialVideoId || CURATED_VIDEOS[0]?.id || ''
  );

  useEffect(() => {
    if (initialVideoId) setActiveItemId(initialVideoId);
  }, [initialVideoId]);

  useEffect(() => {
    const syncMeta = () => {
      setFavoriteIds(readFavoriteVideoIds());
      setPositions(readVideoPositions());
      setDurations(readVideoDurations());
      setHistory(readVideoHistory());
    };
    window.addEventListener(VIDEO_META_EVENT, syncMeta);
    return () => window.removeEventListener(VIDEO_META_EVENT, syncMeta);
  }, []);

  useEffect(() => {
    let mounted = true;
    const loadVideos = async () => {
      try {
        const snap = await getDocs(
          query(collection(db, 'videos'), where('visibility', '==', 'public'), limit(60))
        );
        if (!mounted) return;
        const rows: VideoLessonItem[] = snap.docs
          .map((s) => {
            const d = s.data();
            const ts = d.createdAt as { toMillis?: () => number } | undefined;
            const safeYtId = sanitizeYoutubeId(String(d.youtubeId || ''));
            return {
              id: s.id,
              title: String(d.title || ''),
              instructor: String(d.instructor || ''),
              category: (d.category as VideoLessonItem['category']) || 'general',
              youtubeId: safeYtId,
              durationLabel: String(d.durationLabel || 'درس مرئي'),
              description: String(d.description || ''),
              isDynamic: true,
              _ts: ts?.toMillis ? ts.toMillis() : 0,
            };
          })
          .filter((row) => Boolean(row.youtubeId))
          .sort((a, b) => b._ts - a._ts)
          .map(({ _ts: _ignore, ...rest }) => rest);
        setDynamicVideos(rows);
      } catch {
        // Offline or unreachable — fall back to curated catalog
      }
    };
    void loadVideos();
    const handler = () => void loadVideos();
    window.addEventListener('mishkat-videos-updated', handler);
    return () => {
      mounted = false;
      window.removeEventListener('mishkat-videos-updated', handler);
    };
  }, []);

  const videoItems = useMemo(
    () => [...dynamicVideos, ...CURATED_VIDEOS],
    [dynamicVideos]
  );

  const allItems = useMemo(
    () => [...videoItems, ...FULL_RECITATION_CATALOG],
    [videoItems]
  );

  const itemMap = useMemo(() => {
    const map = new Map<string, VideoLessonItem>();
    allItems.forEach((v) => map.set(v.id, v));
    return map;
  }, [allItems]);

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const historyOrderMap = useMemo(() => {
    const map = new Map<string, number>();
    history.forEach((entry, idx) => map.set(entry.id, idx));
    return map;
  }, [history]);

  // Video section calculations (TOP)
  const videoInstructors = useMemo(() => {
    const counts = new Map<string, number>();
    videoItems.forEach((v) => {
      const k = v.instructor.trim();
      if (k) counts.set(k, (counts.get(k) || 0) + 1);
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ar'))
      .map(([name, count]) => ({ name, count }));
  }, [videoItems]);

  const videoCategoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: videoItems.length };
    let fav = 0;
    let hist = 0;
    videoItems.forEach((v) => {
      counts[v.category] = (counts[v.category] || 0) + 1;
      if (favoriteSet.has(v.id)) fav += 1;
      if (historyOrderMap.has(v.id)) hist += 1;
    });
    counts.favorites = fav;
    counts.history = hist;
    return counts;
  }, [videoItems, favoriteSet, historyOrderMap]);

  const filteredVideos = useMemo(() => {
    const q = normalizeArabicSearch(videoSearch);
    const activeCol = activeCollectionId
      ? VIDEO_COLLECTIONS.find((c) => c.id === activeCollectionId) || null
      : null;

    let list = videoItems.filter((v) => {
      if (activeCol && !activeCol.match(v)) return false;
      if (selectedCategory === 'favorites' && !favoriteSet.has(v.id)) return false;
      if (selectedCategory === 'history' && !historyOrderMap.has(v.id)) return false;
      if (
        selectedCategory !== 'all' &&
        selectedCategory !== 'favorites' &&
        selectedCategory !== 'history' &&
        v.category !== selectedCategory
      ) {
        return false;
      }
      if (selectedInstructor !== 'all' && v.instructor.trim() !== selectedInstructor) return false;
      if (!q) return true;
      const catLabel = VIDEO_CATEGORIES.find((c) => c.id === v.category)?.label || '';
      return normalizeArabicSearch(
        `${v.title} ${v.instructor} ${v.description} ${v.durationLabel} ${catLabel}`
      ).includes(q);
    });

    if (selectedCategory === 'history' && sortBy === 'default') {
      list = [...list].sort(
        (a, b) => (historyOrderMap.get(a.id) ?? 999) - (historyOrderMap.get(b.id) ?? 999)
      );
    } else if (sortBy === 'unwatched') {
      list = [...list].sort(
        (a, b) => Number(Boolean(completedLessons[a.id])) - Number(Boolean(completedLessons[b.id]))
      );
    } else if (sortBy === 'completed') {
      list = [...list].sort(
        (a, b) => Number(Boolean(completedLessons[b.id])) - Number(Boolean(completedLessons[a.id]))
      );
    } else if (sortBy === 'title') {
      list = [...list].sort((a, b) => a.title.localeCompare(b.title, 'ar'));
    }

    return list;
  }, [
    videoItems,
    activeCollectionId,
    selectedCategory,
    selectedInstructor,
    videoSearch,
    sortBy,
    favoriteSet,
    historyOrderMap,
    completedLessons,
  ]);

  const visibleVideos = useMemo(
    () => filteredVideos.slice(0, videoLimit),
    [filteredVideos, videoLimit]
  );

  useEffect(() => {
    setVideoLimit(18);
  }, [selectedCategory, activeCollectionId, selectedInstructor, videoSearch, sortBy]);

  // Audio & Sheikhs section calculations (BELOW)
  const filteredAudioRecitations = useMemo(() => {
    const q = normalizeArabicSearch(audioSearch);
    return FULL_RECITATION_CATALOG.filter((rec) => {
      if (rec.reciterId !== selectedReciterId) return false;
      if (audioFilter === 'sleep' && (!rec.surahNumber || !SLEEP_SURAHS.has(rec.surahNumber))) {
        return false;
      }
      if (audioFilter === 'favorites' && !favoriteSet.has(rec.id)) return false;
      if (!q) return true;
      return normalizeArabicSearch(`${rec.title} ${rec.durationLabel} ${rec.instructor}`).includes(q);
    });
  }, [selectedReciterId, audioSearch, audioFilter, favoriteSet]);

  const visibleAudioRecitations = useMemo(
    () => filteredAudioRecitations.slice(0, audioLimit),
    [filteredAudioRecitations, audioLimit]
  );

  useEffect(() => {
    setAudioLimit(24);
  }, [selectedReciterId, audioSearch, audioFilter]);

  const activeItem =
    itemMap.get(activeItemId) || filteredVideos[0] || videoItems[0] || FULL_RECITATION_CATALOG[0];

  const activeQueue = useMemo(() => {
    if (!activeItem) return filteredVideos;
    if (activeItem.sourceType === 'audio') {
      return FULL_RECITATION_CATALOG.filter((r) => r.reciterId === activeItem.reciterId);
    }
    return filteredVideos.length > 0 ? filteredVideos : videoItems;
  }, [activeItem, filteredVideos, videoItems]);

  const continueWatchingVideos = useMemo(() => {
    return Object.entries(positions)
      .filter(([id, sec]) => sec >= 10 && itemMap.has(id) && !completedLessons[id])
      .sort((a, b) => {
        const ha = history.find((h) => h.id === a[0])?.watchedAt || 0;
        const hb = history.find((h) => h.id === b[0])?.watchedAt || 0;
        return hb - ha || b[1] - a[1];
      })
      .slice(0, 6)
      .map(([id, sec]) => ({
        item: itemMap.get(id)!,
        sec,
        pct: durations[id] > 0 ? Math.min(99, (sec / durations[id]) * 100) : 15,
      }));
  }, [positions, durations, history, itemMap, completedLessons]);

  const completedCount = useMemo(
    () => allItems.filter((v) => Boolean(completedLessons[v.id])).length,
    [allItems, completedLessons]
  );

  const selectedReciterMeta = useMemo(
    () => FEATURED_CINEMA_RECITERS.find((r) => r.id === selectedReciterId) || FEATURED_CINEMA_RECITERS[0],
    [selectedReciterId]
  );

  const getCategoryLabel = (cat: VideoLessonItem['category']) =>
    VIDEO_CATEGORIES.find((c) => c.id === cat)?.label || 'عام';

  const selectItemAndScroll = (id: string) => {
    setActiveItemId(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleFavorite = (id: string) => {
    const next = toggleFavoriteVideo(id);
    setFavoriteIds(next);
  };

  const handlePickRandom = () => {
    const pool = activeItem?.sourceType === 'audio' ? filteredAudioRecitations : filteredVideos;
    const fallback = pool.length > 0 ? pool : allItems;
    if (fallback.length === 0) return;
    const chosen = fallback[Math.floor(Math.random() * fallback.length)];
    if (chosen) selectItemAndScroll(chosen.id);
  };

  const hasVideoFilters =
    selectedCategory !== 'all' ||
    activeCollectionId !== null ||
    selectedInstructor !== 'all' ||
    videoSearch.trim().length > 0 ||
    sortBy !== 'default';

  const getProgressPct = (id: string) => {
    const sec = positions[id] || 0;
    const dur = durations[id] || 0;
    if (sec < 5) return 0;
    return dur > 0 ? Math.min(99, (sec / dur) * 100) : 12;
  };

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-8 sm:py-10 pb-28 space-y-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5DFD3] dark:border-[#28362F] pb-6">
        <div className="space-y-1.5">
          <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C]">
            الفيديوهات المرئية والدروس أولاً · ثم التلاوات الصوتية والمشايخ بالأسفل
          </p>
          <h1 className="font-serif-ar text-3xl sm:text-4xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
            الفيديوهات والتلاوات والمشايخ
          </h1>
          <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] tabular-nums">
            {allItems.length} مادة متاحة للتشغيل ({videoItems.length} فيديو مرئي · {FULL_RECITATION_CATALOG.length} سورة MP3 لـ {FEATURED_CINEMA_RECITERS.length} قارئًا) · {completedCount} مكتمل · {favoriteIds.length} بالمفضلة
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start shrink-0">
          <button
            type="button"
            onClick={() =>
              document.getElementById('audio-sheikhs-section')?.scrollIntoView({ behavior: 'smooth' })
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#17211C] hover:border-[#144535] dark:hover:border-[#C9A45C] text-[#144535] dark:text-[#E4C98B] text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <ArrowDown className="w-3.5 h-3.5" />
            الأصوات والمشايخ ({FULL_RECITATION_CATALOG.length})
          </button>
          <button
            type="button"
            onClick={handlePickRandom}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#17211C] hover:border-[#144535] dark:hover:border-[#C9A45C] text-[#1B1E1C] dark:text-[#F2EFE9] text-xs font-medium transition-colors whitespace-nowrap"
          >
            <Shuffle className="w-3.5 h-3.5 text-[#8A6A2F] dark:text-[#C9A45C]" />
            اختر لي
          </button>
          <button
            type="button"
            onClick={() => setRequestModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#C9A45C] bg-[#C9A45C]/12 hover:bg-[#C9A45C]/25 text-[#7A5C24] dark:text-[#E4C98B] text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5" />
            اطلب فيديو
          </button>
          {isOwner && onOpenAdmin && (
            <button
              type="button"
              onClick={() => onOpenAdmin('videos')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-medium transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              إضافة
            </button>
          )}
        </div>
      </div>

      {/* Unified Rebuilt Mishkat Media Player */}
      {activeItem && (
        <MishkatMediaPlayer
          item={activeItem}
          queue={activeQueue}
          categoryLabel={getCategoryLabel(activeItem.category)}
          isDone={Boolean(completedLessons[activeItem.id])}
          isFavorite={favoriteSet.has(activeItem.id)}
          onToggleDone={() => void toggleLessonComplete(activeItem.id, 'videos')}
          onToggleFavorite={() => handleToggleFavorite(activeItem.id)}
          onSelectItem={selectItemAndScroll}
          onOpenSurah={onOpenSurah}
          onPickRandom={handlePickRandom}
          onGetCategoryLabel={getCategoryLabel}
          completedLessons={completedLessons}
          onShare={onShare}
        />
      )}

      {/* Continue Watching / Listening Strip */}
      {continueWatchingVideos.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-serif-ar text-xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] inline-flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#8A6A2F] dark:text-[#C9A45C]" />
            أكمل المشاهدة والاستماع
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {continueWatchingVideos.map(({ item, sec }) => (
              <button
                key={item.id}
                type="button"
                onClick={() => selectItemAndScroll(item.id)}
                className="text-right flex items-center gap-3 p-3 rounded-xl border border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C] hover:border-[#144535]/60 dark:hover:border-[#C9A45C]/60 transition-colors"
              >
                <span className="w-10 h-10 rounded-xl bg-[#144535]/10 dark:bg-[#C9A45C]/15 text-[#144535] dark:text-[#E4C98B] flex items-center justify-center shrink-0">
                  {item.sourceType === 'audio' ? (
                    <Headphones className="w-4 h-4" />
                  ) : (
                    <Video className="w-4 h-4" />
                  )}
                </span>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-xs font-semibold text-[#1B1E1C] dark:text-[#F2EFE9] truncate">
                    {item.title}
                  </p>
                  <p className="text-[11px] text-[#5C615B] dark:text-[#A9B1A9] truncate">
                    {item.instructor}
                  </p>
                  <p className="text-[10.5px] font-medium text-[#8A6A2F] dark:text-[#C9A45C] tabular-nums">
                    متابعة من {formatVideoSeconds(sec)}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* ==================== SECTION 1 (TOP): VISUAL YOUTUBE VIDEOS ==================== */}
      <section id="visual-videos-section" className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="font-serif-ar text-2xl sm:text-3xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] inline-flex items-center gap-2">
              <Video className="w-6 h-6 text-[#144535] dark:text-[#C9A45C]" />
              الفيديوهات المرئية والدروس
            </h2>
            <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] mt-1 tabular-nums">
              {videoItems.length} درس وفيديو مرئي موثق في التفسير والتجويد والسيرة وقصص القرآن والأذكار.
            </p>
          </div>
        </div>

        {/* Search & Filters Panel */}
        <div className="space-y-4 rounded-2xl border border-[#E5DFD3] dark:border-[#28362F] bg-[#FEFDF9] dark:bg-[#17211C] p-4 sm:p-5">
          <div className="flex flex-col lg:flex-row lg:items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#5C615B] dark:text-[#A9B1A9] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={videoSearch}
                onChange={(e) => setVideoSearch(e.target.value)}
                placeholder="ابحث في الفيديوهات عن شيخ، سورة، تجويد، سيرة، قصص..."
                className="w-full pr-10 pl-9 py-2.5 text-sm rounded-xl border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9] focus:outline-none focus:ring-2 focus:ring-[#144535]/40"
              />
              {videoSearch && (
                <button
                  type="button"
                  aria-label="مسح البحث"
                  onClick={() => setVideoSearch('')}
                  className="p-1 rounded-md text-[#5C615B] absolute left-2 top-1/2 -translate-y-1/2"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <select
                value={selectedInstructor}
                onChange={(e) => setSelectedInstructor(e.target.value)}
                aria-label="تصفية حسب الشيخ"
                className="px-3 py-2.5 text-xs rounded-xl border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9] max-w-[210px]"
              >
                <option value="all">جميع الشيوخ والقراء</option>
                {videoInstructors.map((opt) => (
                  <option key={opt.name} value={opt.name}>
                    {opt.name} ({opt.count})
                  </option>
                ))}
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="ترتيب الفيديوهات"
                className="px-3 py-2.5 text-xs rounded-xl border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
              >
                <option value="default">الترتيب الافتراضي</option>
                <option value="unwatched">لم أُكملها أولاً</option>
                <option value="completed">المكتملة أولاً</option>
                <option value="title">حسب العنوان</option>
              </select>

              <div className="inline-flex items-center p-1 rounded-xl bg-[#EFEAE0] dark:bg-[#101714] border border-[#E5DFD3] dark:border-[#28362F]">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-label="عرض شبكة"
                  className={`p-1.5 rounded-lg ${
                    viewMode === 'grid'
                      ? 'bg-white dark:bg-[#1E2B25] text-[#144535] dark:text-[#E4C98B] shadow-sm'
                      : 'text-[#5C615B] dark:text-[#A9B1A9]'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  aria-label="عرض قائمة"
                  className={`p-1.5 rounded-lg ${
                    viewMode === 'list'
                      ? 'bg-white dark:bg-[#1E2B25] text-[#144535] dark:text-[#E4C98B] shadow-sm'
                      : 'text-[#5C615B] dark:text-[#A9B1A9]'
                  }`}
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {QUICK_VIDEO_CHIPS.map((chip) => {
              const active = normalizeArabicSearch(videoSearch) === normalizeArabicSearch(chip);
              return (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setVideoSearch(active ? '' : chip)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-[#144535] border-[#144535] text-white dark:bg-[#C9A45C] dark:border-[#C9A45C] dark:text-[#101714]'
                      : 'border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#101714] text-[#5C615B] dark:text-[#A9B1A9]'
                  }`}
                >
                  {chip}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5DFD3]/70 dark:border-[#28362F]/70">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {VIDEO_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat.id);
                    setActiveCollectionId(null);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 tabular-nums transition-colors ${
                    selectedCategory === cat.id && !activeCollectionId
                      ? 'bg-[#144535] dark:bg-[#2E7D63] text-white'
                      : 'bg-[#F3EFE6] dark:bg-[#1C2722] text-[#5C615B] dark:text-[#A9B1A9]'
                  }`}
                >
                  {cat.label} ({videoCategoryCounts[cat.id] || 0})
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('favorites');
                  setActiveCollectionId(null);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1 tabular-nums ${
                  selectedCategory === 'favorites'
                    ? 'bg-[#8A6A2F] dark:bg-[#C9A45C] text-white dark:text-[#101714]'
                    : 'bg-[#F3EFE6] dark:bg-[#1C2722] text-[#5C615B] dark:text-[#A9B1A9]'
                }`}
              >
                <Heart className="w-3.5 h-3.5" />
                المفضلة ({videoCategoryCounts.favorites || 0})
              </button>
            </div>
            {hasVideoFilters && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('all');
                  setActiveCollectionId(null);
                  setSelectedInstructor('all');
                  setVideoSearch('');
                  setSortBy('default');
                }}
                className="text-xs text-[#8A6A2F] dark:text-[#C9A45C] hover:underline font-medium"
              >
                مسح الفلاتر
              </button>
            )}
          </div>
        </div>

        {/* Videos Grid / List */}
        {filteredVideos.length === 0 ? (
          <div className="border border-dashed border-[#D8D0C1] dark:border-[#2F4038] rounded-2xl p-10 text-center text-sm text-[#5C615B] dark:text-[#A9B1A9]">
            لا توجد فيديوهات مرئية مطابقة لبحثك حاليًا.
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleVideos.map((video) => {
              const isSelected = activeItem?.id === video.id;
              const watched = Boolean(completedLessons[video.id]);
              const fav = favoriteSet.has(video.id);
              return (
                <article
                  key={video.id}
                  onClick={() => selectItemAndScroll(video.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      selectItemAndScroll(video.id);
                    }
                  }}
                  className={`group cursor-pointer text-right flex flex-col rounded-xl border overflow-hidden transition-colors ${
                    isSelected
                      ? 'border-[#144535] dark:border-[#C9A45C] bg-[#FEFDF9] dark:bg-[#1B2721]'
                      : 'border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C] hover:border-[#144535]/50 dark:hover:border-[#C9A45C]/50'
                  }`}
                >
                  <YouTubeThumb
                    video={video}
                    isSelected={isSelected}
                    progressPct={getProgressPct(video.id)}
                  />
                  <div className="p-4 flex-1 flex flex-col space-y-2 w-full">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#8A6A2F] dark:text-[#C9A45C]">
                      <span className="truncate">
                        {getCategoryLabel(video.category)} · {video.durationLabel}
                      </span>
                      {watched && (
                        <span className="inline-flex items-center gap-1 text-[#144535] dark:text-[#84C9AF] font-medium shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          مكتمل
                        </span>
                      )}
                    </div>
                    <h3 className="font-serif-ar text-lg font-bold text-[#1B1E1C] dark:text-[#F2EFE9] leading-snug line-clamp-2">
                      {video.title}
                    </h3>
                    <div className="mt-auto pt-2 flex items-center justify-between gap-2 border-t border-[#E5DFD3]/70 dark:border-[#28362F]/70">
                      <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] truncate">
                        {video.instructor}
                      </p>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          aria-label={fav ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleFavorite(video.id);
                          }}
                          className={`p-1.5 rounded-lg ${
                            fav
                              ? 'text-[#8A6A2F] dark:text-[#E4C98B]'
                              : 'text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#8A6A2F]'
                          }`}
                        >
                          <Heart className={`w-3.5 h-3.5 ${fav ? 'fill-current' : ''}`} />
                        </button>
                        {onShare && (
                          <button
                            type="button"
                            aria-label={`مشاركة ${video.title}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              onShare({
                                kind: 'video',
                                tab: 'videos',
                                title: video.title,
                                subtitle: video.instructor,
                                description: video.description,
                                badge: 'درس مرئي داخل منصة مشكاة',
                                params: { video: video.id },
                              });
                            }}
                            className="p-1.5 rounded-lg text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#144535] dark:hover:text-[#E4C98B]"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="divide-y divide-[#E5DFD3] dark:divide-[#28362F] rounded-2xl border border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C] overflow-hidden">
            {visibleVideos.map((video) => {
              const isSelected = activeItem?.id === video.id;
              const fav = favoriteSet.has(video.id);
              return (
                <div
                  key={video.id}
                  onClick={() => selectItemAndScroll(video.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      selectItemAndScroll(video.id);
                    }
                  }}
                  className={`group cursor-pointer p-3.5 flex items-center gap-3.5 transition-colors ${
                    isSelected
                      ? 'bg-[#144535]/[0.06] dark:bg-[#2E7D63]/15'
                      : 'hover:bg-[#FAF7F0] dark:hover:bg-[#1C2722]'
                  }`}
                >
                  <YouTubeThumb
                    video={video}
                    isSelected={isSelected}
                    progressPct={getProgressPct(video.id)}
                    compact
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-[11px] text-[#8A6A2F] dark:text-[#C9A45C]">
                      {getCategoryLabel(video.category)} · {video.durationLabel}
                    </p>
                    <h3 className="font-serif-ar text-base sm:text-lg font-bold text-[#1B1E1C] dark:text-[#F2EFE9] line-clamp-1">
                      {video.title}
                    </h3>
                    <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] line-clamp-1">
                      {video.instructor}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={fav ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggleFavorite(video.id);
                    }}
                    className={`p-2 rounded-lg shrink-0 ${
                      fav ? 'text-[#8A6A2F] dark:text-[#E4C98B]' : 'text-[#5C615B]'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${fav ? 'fill-current' : ''}`} />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {filteredVideos.length > videoLimit && (
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setVideoLimit((prev) => prev + 24)}
              className="px-6 py-2.5 rounded-xl bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-semibold tabular-nums"
            >
              عرض المزيد من الفيديوهات ({filteredVideos.length - videoLimit} متبقٍ)
            </button>
            <button
              type="button"
              onClick={() => setVideoLimit(filteredVideos.length)}
              className="px-5 py-2.5 rounded-xl border border-[#D8D0C1] dark:border-[#2F4038] text-xs font-medium text-[#1B1E1C] dark:text-[#F2EFE9]"
            >
              عرض الكل ({filteredVideos.length})
            </button>
          </div>
        )}
      </section>

      {/* ==================== SECTION 2 (BELOW): AUDIO RECITATIONS & SHEIKHS ==================== */}
      <section
        id="audio-sheikhs-section"
        className="pt-10 border-t-2 border-[#C9A45C]/35 space-y-6"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#8A6A2F] dark:text-[#C9A45C]">
              تلاوات كاملة عالية الجودة · تعمل مباشرة في المشغّل السينمائي بالأعلى
            </p>
            <h2 className="font-serif-ar text-2xl sm:text-3xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] inline-flex items-center gap-2">
              <Headphones className="w-6 h-6 text-[#144535] dark:text-[#C9A45C]" />
              الأصوات والمشايخ ({FULL_RECITATION_CATALOG.length} سورة MP3 كاملة)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAudioFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                audioFilter === 'all'
                  ? 'bg-[#144535] dark:bg-[#2E7D63] text-white'
                  : 'bg-[#F3EFE6] dark:bg-[#1C2722] text-[#5C615B] dark:text-[#A9B1A9]'
              }`}
            >
              جميع السور (114)
            </button>
            <button
              type="button"
              onClick={() => setAudioFilter('sleep')}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                audioFilter === 'sleep'
                  ? 'bg-[#8A6A2F] dark:bg-[#C9A45C] text-white dark:text-[#101714]'
                  : 'bg-[#F3EFE6] dark:bg-[#1C2722] text-[#5C615B] dark:text-[#A9B1A9]'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              قبل النوم والسكينة
            </button>
            <button
              type="button"
              onClick={() => setAudioFilter('favorites')}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                audioFilter === 'favorites'
                  ? 'bg-[#8A6A2F] dark:bg-[#C9A45C] text-white dark:text-[#101714]'
                  : 'bg-[#F3EFE6] dark:bg-[#1C2722] text-[#5C615B] dark:text-[#A9B1A9]'
              }`}
            >
              <Heart className="w-3.5 h-3.5" />
              المفضلة
            </button>
          </div>
        </div>

        {/* 12 Verified Reciters Selector Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {FEATURED_CINEMA_RECITERS.map((reciter) => {
            const active = selectedReciterId === reciter.id;
            return (
              <button
                key={reciter.id}
                type="button"
                onClick={() => setSelectedReciterId(reciter.id)}
                className={`text-right p-3.5 rounded-xl border transition-all flex flex-col gap-1 ${
                  active
                    ? 'border-[#144535] bg-[#144535] text-white dark:border-[#C9A45C] dark:bg-[#1D352B] shadow-md'
                    : 'border-[#E5DFD3] dark:border-[#28362F] bg-[#FEFDF9] dark:bg-[#17211C] hover:border-[#144535]/50 dark:hover:border-[#C9A45C]/50 text-[#1B1E1C] dark:text-[#F2EFE9]'
                }`}
              >
                <span className="font-serif-ar text-base font-bold leading-snug line-clamp-1">
                  {reciter.shortName}
                </span>
                <span
                  className={`text-[11px] ${
                    active ? 'text-[#E4C98B]' : 'text-[#5C615B] dark:text-[#A9B1A9]'
                  }`}
                >
                  {reciter.styleLabel} · {reciter.country}
                </span>
              </button>
            );
          })}
        </div>

        {/* Audio Surah Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9]">
            سور القارئ:{' '}
            <strong className="text-[#144535] dark:text-[#E4C98B]">
              {selectedReciterMeta.fullName}
            </strong>{' '}
            <span className="tabular-nums">({filteredAudioRecitations.length} سورة)</span>
          </p>
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-[#5C615B] dark:text-[#A9B1A9] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={audioSearch}
              onChange={(e) => setAudioSearch(e.target.value)}
              placeholder="ابحث عن سورة (البقرة، الكهف، يس، الملك...)"
              className="w-full pr-9 pl-3 py-2 text-xs rounded-xl border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9] focus:outline-none focus:ring-2 focus:ring-[#144535]/40"
            />
          </div>
        </div>

        {/* Recitations Cards Grid */}
        {filteredAudioRecitations.length === 0 ? (
          <div className="border border-dashed border-[#D8D0C1] dark:border-[#2F4038] rounded-xl p-10 text-center text-sm text-[#5C615B] dark:text-[#A9B1A9]">
            لا توجد تلاوات مطابقة للتصفية الحالية.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {visibleAudioRecitations.map((rec) => {
              const active = activeItem?.id === rec.id;
              const fav = favoriteSet.has(rec.id);
              const safeMp3 = sanitizeHttpsUrl(rec.audioUrl || '');
              return (
                <div
                  key={rec.id}
                  className={`flex items-center gap-3 p-3.5 rounded-xl border transition-colors ${
                    active
                      ? 'border-[#144535] bg-[#144535]/[0.06] dark:border-[#C9A45C] dark:bg-[#1B2D25]'
                      : 'border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C] hover:border-[#144535]/50 dark:hover:border-[#C9A45C]/50'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => selectItemAndScroll(rec.id)}
                    aria-label={`تشغيل ${rec.title}`}
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform hover:scale-105 ${
                      active
                        ? 'bg-[#C9A45C] text-[#101714]'
                        : 'bg-[#144535] dark:bg-[#2E7D63] text-white'
                    }`}
                  >
                    <Play className="w-4 h-4 fill-current mr-[-2px]" />
                  </button>

                  <button
                    type="button"
                    onClick={() => selectItemAndScroll(rec.id)}
                    className="min-w-0 flex-1 text-right space-y-0.5"
                  >
                    <p className="font-serif-ar text-base font-bold text-[#1B1E1C] dark:text-[#F2EFE9] truncate">
                      {rec.title}
                    </p>
                    <p className="text-[11px] text-[#5C615B] dark:text-[#A9B1A9] truncate">
                      {rec.revelationLabel} · {rec.ayahCount} آية
                    </p>
                  </button>

                  <div className="flex items-center gap-0.5 shrink-0">
                    {rec.surahNumber && onOpenSurah && (
                      <button
                        type="button"
                        onClick={() => onOpenSurah(rec.surahNumber!)}
                        title="فتح السورة في المصحف"
                        className="p-1.5 rounded-lg text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#144535] dark:hover:text-[#E4C98B]"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {safeMp3 && (
                      <a
                        href={safeMp3}
                        download={`${rec.id}.mp3`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="تحميل MP3 مباشر"
                        className="p-1.5 rounded-lg text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#144535] dark:hover:text-[#E4C98B]"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => handleToggleFavorite(rec.id)}
                      aria-label={fav ? 'إزالة من المفضلة' : 'حفظ في المفضلة'}
                      className={`p-1.5 rounded-lg ${
                        fav ? 'text-[#8A6A2F] dark:text-[#E4C98B]' : 'text-[#5C615B] dark:text-[#A9B1A9]'
                      }`}
                    >
                      <Heart className={`w-3.5 h-3.5 ${fav ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {filteredAudioRecitations.length > audioLimit && (
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setAudioLimit((prev) => prev + 36)}
              className="px-6 py-2.5 rounded-xl bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-semibold tabular-nums"
            >
              عرض المزيد من السور ({filteredAudioRecitations.length - audioLimit} متبقٍ)
            </button>
            <button
              type="button"
              onClick={() => setAudioLimit(filteredAudioRecitations.length)}
              className="px-5 py-2.5 rounded-xl border border-[#D8D0C1] dark:border-[#2F4038] text-xs font-medium text-[#1B1E1C] dark:text-[#F2EFE9]"
            >
              عرض كل الـ 114 سورة
            </button>
          </div>
        )}
      </section>

      <VideoRequestModal open={requestModalOpen} onClose={() => setRequestModalOpen(false)} />
    </div>
  );
};
