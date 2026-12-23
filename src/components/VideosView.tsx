import React, { useEffect, useMemo, useState } from 'react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import {
  CheckCircle2,
  Clock,
  Headphones,
  Heart,
  LayoutGrid,
  List,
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
import { FULL_RECITATION_CATALOG } from '../data/surahRecitations';
import { db } from '../lib/firebase';
import { FEATURED_IMAGE_PATHS } from '../lib/quranApi';
import { sanitizeYoutubeId } from '../lib/security';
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
import { AudioCinemaPlayer } from './AudioCinemaPlayer';
import { ReligiousVideoPlayer } from './ReligiousVideoPlayer';
import { VideoRequestModal } from './VideoRequestModal';

const QUICK_SEARCH_CHIPS = [
  'قبل النوم',
  'سورة البقرة',
  'سورة الكهف',
  'سورة الملك',
  'المنشاوي',
  'الحصري',
  'عبد الباسط',
  'الشعراوي',
  'العفاسي',
  'المعيقلي',
  'تجويد',
  'أذكار',
  'قصص الأنبياء',
];

type SpecialTab = 'all' | 'favorites' | 'history' | VideoLessonItem['category'];
type SortOption = 'default' | 'unwatched' | 'completed' | 'title';
type SourceFilter = 'all' | 'youtube' | 'audio';

const AUDIO_BACKDROPS = [
  FEATURED_IMAGE_PATHS.mosqueDawn,
  FEATURED_IMAGE_PATHS.lanternNight,
  FEATURED_IMAGE_PATHS.kaabaCalm,
  FEATURED_IMAGE_PATHS.recitationAlcove,
  FEATURED_IMAGE_PATHS.calligraphyArt,
];

interface VideosViewProps {
  onOpenAdmin?: (tab: AdminTab) => void;
  initialVideoId?: string;
  onShare?: (target: MishkatShareTarget) => void;
  onOpenSurah?: (surahNumber: number) => void;
}

const VideoThumb: React.FC<{
  video: VideoLessonItem;
  isSelected?: boolean;
  progressPct?: number;
  compact?: boolean;
}> = ({ video, isSelected = false, progressPct = 0, compact = false }) => {
  const [failed, setFailed] = useState(false);
  const isAudio = video.sourceType === 'audio';
  const safeId = isAudio ? '' : sanitizeYoutubeId(video.youtubeId);

  useEffect(() => {
    setFailed(false);
  }, [safeId]);

  const audioBackdrop =
    video.category === 'sleep'
      ? FEATURED_IMAGE_PATHS.lanternNight
      : AUDIO_BACKDROPS[(video.surahNumber || 1) % AUDIO_BACKDROPS.length];

  return (
    <div
      className={`relative bg-gradient-to-br from-[#143D2F] via-[#0F2A21] to-[#081510] overflow-hidden shrink-0 ${
        compact ? 'w-32 sm:w-40 aspect-video rounded-lg' : 'aspect-video w-full'
      }`}
    >
      {isAudio ? (
        <>
          <img
            src={audioBackdrop}
            alt={video.title}
            loading="lazy"
            className="w-full h-full object-cover opacity-55 transition-transform duration-300 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#081410]/90 via-[#0E281F]/45 to-[#081410]/30" />
          <div className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#144535]/90 border border-[#C9A45C]/55 text-[#F4DC94] text-[10px] font-semibold">
            <Headphones className="w-3 h-3" />
            تلاوة MP3
          </div>
          {!compact && video.surahNumber && (
            <span className="absolute bottom-2 right-2.5 text-[11px] font-bold text-[#F4DC94]/95 tabular-nums">
              سورة #{video.surahNumber}
            </span>
          )}
        </>
      ) : safeId && !failed ? (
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
            isSelected
              ? 'bg-[#C9A45C] text-[#101714]'
              : isAudio
              ? 'bg-[#144535]/90 border border-[#C9A45C]/75 text-[#F4DC94]'
              : 'bg-white/95 text-[#144535]'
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
  const [selectedCategory, setSelectedCategory] = useState<SpecialTab>('all');
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');
  const [activeCollectionId, setActiveCollectionId] = useState<string | null>(null);
  const [selectedInstructor, setSelectedInstructor] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortOption>('default');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(24);
  const [dynamicVideos, setDynamicVideos] = useState<VideoLessonItem[]>([]);
  const [requestModalOpen, setRequestModalOpen] = useState(false);

  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => readFavoriteVideoIds());
  const [positions, setPositions] = useState<Record<string, number>>(() => readVideoPositions());
  const [durations, setDurations] = useState<Record<string, number>>(() => readVideoDurations());
  const [history, setHistory] = useState<{ id: string; watchedAt: number }[]>(() =>
    readVideoHistory()
  );

  const [activeVideoId, setActiveVideoId] = useState<string>(
    initialVideoId || FULL_RECITATION_CATALOG[0]?.id || CURATED_VIDEOS[0]?.id || ''
  );

  useEffect(() => {
    if (initialVideoId) {
      setActiveVideoId(initialVideoId);
    }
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

  const allVideos = useMemo(
    () => [...dynamicVideos, ...CURATED_VIDEOS, ...FULL_RECITATION_CATALOG],
    [dynamicVideos]
  );

  const youtubeCount = useMemo(
    () => dynamicVideos.length + CURATED_VIDEOS.length,
    [dynamicVideos]
  );
  const audioCount = FULL_RECITATION_CATALOG.length;

  const videoMap = useMemo(() => {
    const map = new Map<string, VideoLessonItem>();
    allVideos.forEach((v) => map.set(v.id, v));
    return map;
  }, [allVideos]);

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const historyOrderMap = useMemo(() => {
    const map = new Map<string, number>();
    history.forEach((entry, idx) => map.set(entry.id, idx));
    return map;
  }, [history]);

  // Instructors sorted by count for quick dropdown filtering
  const instructorOptions = useMemo(() => {
    const counts = new Map<string, number>();
    allVideos.forEach((v) => {
      const key = v.instructor.trim();
      if (!key) return;
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ar'))
      .map(([name, count]) => ({ name, count }));
  }, [allVideos]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: allVideos.length };
    let favCount = 0;
    let histCount = 0;
    allVideos.forEach((v) => {
      counts[v.category] = (counts[v.category] || 0) + 1;
      if (favoriteSet.has(v.id)) favCount += 1;
      if (historyOrderMap.has(v.id)) histCount += 1;
    });
    counts.favorites = favCount;
    counts.history = histCount;
    return counts;
  }, [allVideos, favoriteSet, historyOrderMap]);

  const collectionCounts = useMemo(() => {
    const map: Record<string, number> = {};
    VIDEO_COLLECTIONS.forEach((col) => {
      map[col.id] = allVideos.filter(col.match).length;
    });
    return map;
  }, [allVideos]);

  const continueWatchingVideos = useMemo(() => {
    return Object.entries(positions)
      .filter(([id, sec]) => sec >= 10 && videoMap.has(id) && !completedLessons[id])
      .sort((a, b) => {
        const ha = history.find((h) => h.id === a[0])?.watchedAt || 0;
        const hb = history.find((h) => h.id === b[0])?.watchedAt || 0;
        return hb - ha || b[1] - a[1];
      })
      .slice(0, 6)
      .map(([id, sec]) => ({
        video: videoMap.get(id)!,
        sec,
        pct: durations[id] > 0 ? Math.min(99, (sec / durations[id]) * 100) : 15,
      }));
  }, [positions, durations, history, videoMap, completedLessons]);

  const filteredVideos = useMemo(() => {
    const q = normalizeArabicSearch(searchQuery);
    const activeCollection = activeCollectionId
      ? VIDEO_COLLECTIONS.find((c) => c.id === activeCollectionId) || null
      : null;

    let list = allVideos.filter((v) => {
      if (sourceFilter === 'youtube' && v.sourceType === 'audio') return false;
      if (sourceFilter === 'audio' && v.sourceType !== 'audio') return false;
      if (activeCollection && !activeCollection.match(v)) return false;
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
      const haystack = normalizeArabicSearch(
        `${v.title} ${v.instructor} ${v.description} ${v.durationLabel} ${catLabel}`
      );
      return haystack.includes(q);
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
    allVideos,
    sourceFilter,
    activeCollectionId,
    selectedCategory,
    selectedInstructor,
    searchQuery,
    sortBy,
    favoriteSet,
    historyOrderMap,
    completedLessons,
  ]);

  const visibleVideos = useMemo(
    () => filteredVideos.slice(0, visibleLimit),
    [filteredVideos, visibleLimit]
  );

  // Reset pagination cleanly when filters change
  useEffect(() => {
    setVisibleLimit(24);
  }, [selectedCategory, sourceFilter, activeCollectionId, selectedInstructor, searchQuery, sortBy]);

  const activeVideo =
    filteredVideos.find((v) => v.id === activeVideoId) ||
    allVideos.find((v) => v.id === activeVideoId) ||
    filteredVideos[0] ||
    allVideos[0];

  const completedCount = useMemo(
    () => allVideos.filter((v) => Boolean(completedLessons[v.id])).length,
    [allVideos, completedLessons]
  );

  const isDone = activeVideo ? Boolean(completedLessons[activeVideo.id]) : false;
  const isActiveFav = activeVideo ? favoriteSet.has(activeVideo.id) : false;

  const hasActiveFilters =
    selectedCategory !== 'all' ||
    sourceFilter !== 'all' ||
    activeCollectionId !== null ||
    selectedInstructor !== 'all' ||
    searchQuery.trim().length > 0 ||
    sortBy !== 'default';

  const getCategoryLabel = (cat: VideoLessonItem['category']) =>
    VIDEO_CATEGORIES.find((c) => c.id === cat)?.label || 'عام';

  const selectVideoAndScroll = (id: string) => {
    setActiveVideoId(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleFavorite = (id: string) => {
    const next = toggleFavoriteVideo(id);
    setFavoriteIds(next);
  };

  const handleSelectCollection = (colId: string) => {
    const nextId = activeCollectionId === colId ? null : colId;
    setActiveCollectionId(nextId);
    setSelectedCategory('all');
    setSelectedInstructor('all');
    setSearchQuery('');
    if (nextId) {
      const col = VIDEO_COLLECTIONS.find((c) => c.id === nextId);
      const firstMatch = col ? allVideos.find(col.match) : null;
      if (firstMatch) {
        selectVideoAndScroll(firstMatch.id);
      }
    }
  };

  const handlePickRandom = () => {
    const pool = filteredVideos.length > 0 ? filteredVideos : allVideos;
    if (pool.length === 0) return;
    const candidates = pool.length > 1 ? pool.filter((v) => v.id !== activeVideo?.id) : pool;
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    if (chosen) selectVideoAndScroll(chosen.id);
  };

  const handleResetFilters = () => {
    setSelectedCategory('all');
    setSourceFilter('all');
    setActiveCollectionId(null);
    setSelectedInstructor('all');
    setSearchQuery('');
    setSortBy('default');
  };

  const getProgressPct = (videoId: string) => {
    const sec = positions[videoId] || 0;
    const dur = durations[videoId] || 0;
    if (sec < 5) return 0;
    return dur > 0 ? Math.min(99, (sec / dur) * 100) : 12;
  };

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-8 sm:py-10 pb-28 space-y-9">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5DFD3] dark:border-[#28362F] pb-6">
        <div className="space-y-1.5">
          <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C]">
            تلاوات مصرية وعالمية · قبل النوم · تجويد · تفسير · سيرة · قصص · أذكار
          </p>
          <h1 className="font-serif-ar text-3xl sm:text-4xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
            الفيديوهات والتلاوات المرئية
          </h1>
          <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] tabular-nums">
            {allVideos.length} تلاوة وفيديو ({youtubeCount} مرئي · {audioCount} سورة MP3 كاملة) · {completedCount} مكتمل · {favoriteIds.length} في المفضلة
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start shrink-0">
          <button
            type="button"
            onClick={handlePickRandom}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#17211C] hover:border-[#144535] dark:hover:border-[#C9A45C] text-[#1B1E1C] dark:text-[#F2EFE9] text-xs font-medium transition-colors whitespace-nowrap"
          >
            <Shuffle className="w-3.5 h-3.5 text-[#8A6A2F] dark:text-[#C9A45C]" />
            اختر لي تلاوة
          </button>
          <button
            type="button"
            onClick={() => setRequestModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#C9A45C] bg-[#C9A45C]/12 hover:bg-[#C9A45C]/25 text-[#7A5C24] dark:text-[#E4C98B] text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5" />
            اطلب إضافة فيديو
          </button>
          {isOwner && onOpenAdmin && (
            <button
              type="button"
              onClick={() => onOpenAdmin('videos')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] dark:hover:bg-[#389375] text-white text-xs font-medium transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              إضافة / إدارة
            </button>
          )}
        </div>
      </div>

      {/* Main Custom Player Stage: Switches cleanly between Cinema MP3 Player & Religious Video Player */}
      {activeVideo &&
        (activeVideo.sourceType === 'audio' ? (
          <AudioCinemaPlayer
            video={activeVideo}
            queue={filteredVideos.length > 0 ? filteredVideos : allVideos}
            categoryLabel={getCategoryLabel(activeVideo.category)}
            isDone={isDone}
            onToggleDone={() => void toggleLessonComplete(activeVideo.id, 'videos')}
            isFavorite={isActiveFav}
            onToggleFavorite={() => handleToggleFavorite(activeVideo.id)}
            onSelectVideo={selectVideoAndScroll}
            onOpenSurah={onOpenSurah}
            onGetCategoryLabel={getCategoryLabel}
            completedLessons={completedLessons}
            onShare={onShare}
          />
        ) : (
          <ReligiousVideoPlayer
            video={activeVideo}
            queue={filteredVideos.length > 0 ? filteredVideos : allVideos}
            categoryLabel={getCategoryLabel(activeVideo.category)}
            isDone={isDone}
            onToggleDone={() => void toggleLessonComplete(activeVideo.id, 'videos')}
            isFavorite={isActiveFav}
            onToggleFavorite={() => handleToggleFavorite(activeVideo.id)}
            onSelectVideo={selectVideoAndScroll}
            onGetCategoryLabel={getCategoryLabel}
            completedLessons={completedLessons}
            onShare={onShare}
          />
        ))}

      {/* Continue Watching Strip */}
      {continueWatchingVideos.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif-ar text-xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] inline-flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#8A6A2F] dark:text-[#C9A45C]" />
              أكمل المشاهدة والاستماع
            </h2>
            <span className="text-[11px] text-[#5C615B] dark:text-[#A9B1A9] tabular-nums">
              {continueWatchingVideos.length} مقاطع محفوظة
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {continueWatchingVideos.map(({ video, sec, pct }) => (
              <button
                key={video.id}
                type="button"
                onClick={() => selectVideoAndScroll(video.id)}
                className="group text-right flex items-center gap-3 p-2.5 rounded-xl border border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C] hover:border-[#144535]/60 dark:hover:border-[#C9A45C]/60 transition-colors"
              >
                <VideoThumb
                  video={video}
                  isSelected={activeVideo?.id === video.id}
                  progressPct={pct}
                  compact
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-xs font-semibold text-[#1B1E1C] dark:text-[#F2EFE9] line-clamp-2 leading-snug">
                    {video.title}
                  </p>
                  <p className="text-[11px] text-[#5C615B] dark:text-[#A9B1A9] truncate">
                    {video.instructor}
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

      {/* Curated Thematic Playlists */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-serif-ar text-xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
            قوائم مختارة جاهزة للتشغيل
          </h2>
          {activeCollectionId && (
            <button
              type="button"
              onClick={() => setActiveCollectionId(null)}
              className="text-xs text-[#8A6A2F] dark:text-[#C9A45C] hover:underline"
            >
              إلغاء القائمة النشطة
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {VIDEO_COLLECTIONS.map((col) => {
            const active = activeCollectionId === col.id;
            return (
              <button
                key={col.id}
                type="button"
                onClick={() => handleSelectCollection(col.id)}
                className={`text-right p-4 rounded-xl border transition-colors flex flex-col gap-1 ${
                  active
                    ? 'border-[#144535] bg-[#144535] text-white dark:border-[#C9A45C] dark:bg-[#1E3B30]'
                    : 'border-[#E5DFD3] dark:border-[#28362F] bg-[#FEFDF9] dark:bg-[#17211C] hover:border-[#144535]/50 dark:hover:border-[#C9A45C]/50 text-[#1B1E1C] dark:text-[#F2EFE9]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-serif-ar text-lg font-bold">{col.title}</span>
                  <span
                    className={`text-[11px] tabular-nums shrink-0 ${
                      active ? 'text-[#E4C98B]' : 'text-[#8A6A2F] dark:text-[#C9A45C]'
                    }`}
                  >
                    {collectionCounts[col.id] || 0} مقطع
                  </span>
                </div>
                <p
                  className={`text-xs leading-relaxed ${
                    active ? 'text-white/80' : 'text-[#5C615B] dark:text-[#A9B1A9]'
                  }`}
                >
                  {col.subtitle}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Search & Advanced Filters */}
      <div className="space-y-4 rounded-2xl border border-[#E5DFD3] dark:border-[#28362F] bg-[#FEFDF9] dark:bg-[#17211C] p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#5C615B] dark:text-[#A9B1A9] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث عن سورة، قارئ، شيخ، قبل النوم، تجويد، أذكار..."
              aria-label="ابحث في الفيديوهات"
              className="w-full pr-10 pl-9 py-2.5 text-sm rounded-xl border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9] focus:outline-none focus:ring-2 focus:ring-[#144535]/40"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="مسح البحث"
                onClick={() => setSearchQuery('')}
                className="p-1 rounded-md text-[#5C615B] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722] absolute left-2 top-1/2 -translate-y-1/2"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center p-1 rounded-xl bg-[#EFEAE0] dark:bg-[#101714] border border-[#E5DFD3] dark:border-[#28362F] text-[11px] font-medium">
              <button
                type="button"
                onClick={() => setSourceFilter('all')}
                className={`px-2.5 py-1.5 rounded-lg transition-colors whitespace-nowrap tabular-nums ${
                  sourceFilter === 'all'
                    ? 'bg-white dark:bg-[#1E2B25] text-[#144535] dark:text-[#E4C98B] shadow-sm font-semibold'
                    : 'text-[#5C615B] dark:text-[#A9B1A9]'
                }`}
              >
                الكل ({allVideos.length})
              </button>
              <button
                type="button"
                onClick={() => setSourceFilter('audio')}
                className={`px-2.5 py-1.5 rounded-lg transition-colors whitespace-nowrap inline-flex items-center gap-1 tabular-nums ${
                  sourceFilter === 'audio'
                    ? 'bg-white dark:bg-[#1E2B25] text-[#144535] dark:text-[#E4C98B] shadow-sm font-semibold'
                    : 'text-[#5C615B] dark:text-[#A9B1A9]'
                }`}
              >
                <Headphones className="w-3 h-3" />
                MP3 ({audioCount})
              </button>
              <button
                type="button"
                onClick={() => setSourceFilter('youtube')}
                className={`px-2.5 py-1.5 rounded-lg transition-colors whitespace-nowrap inline-flex items-center gap-1 tabular-nums ${
                  sourceFilter === 'youtube'
                    ? 'bg-white dark:bg-[#1E2B25] text-[#144535] dark:text-[#E4C98B] shadow-sm font-semibold'
                    : 'text-[#5C615B] dark:text-[#A9B1A9]'
                }`}
              >
                <Video className="w-3 h-3" />
                مرئي ({youtubeCount})
              </button>
            </div>

            <select
              value={selectedInstructor}
              onChange={(e) => setSelectedInstructor(e.target.value)}
              aria-label="تصفية حسب القارئ أو الشيخ"
              className="px-3 py-2.5 text-xs rounded-xl border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9] max-w-[220px]"
            >
              <option value="all">جميع القراء والشيوخ</option>
              {instructorOptions.map((opt) => (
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
              <option value="title">حسب العنوان (أ-ي)</option>
            </select>

            <div className="inline-flex items-center p-1 rounded-xl bg-[#EFEAE0] dark:bg-[#101714] border border-[#E5DFD3] dark:border-[#28362F]">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="عرض شبكة"
                title="عرض شبكة"
                className={`p-1.5 rounded-lg transition-colors ${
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
                title="عرض قائمة"
                className={`p-1.5 rounded-lg transition-colors ${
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

        {/* Quick Search Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <span className="text-[11px] text-[#5C615B] dark:text-[#A9B1A9] ml-1 whitespace-nowrap shrink-0">
            بحث سريع:
          </span>
          {QUICK_SEARCH_CHIPS.map((chip) => {
            const active = normalizeArabicSearch(searchQuery) === normalizeArabicSearch(chip);
            return (
              <button
                key={chip}
                type="button"
                onClick={() => setSearchQuery(active ? '' : chip)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#144535] border-[#144535] text-white dark:bg-[#C9A45C] dark:border-[#C9A45C] dark:text-[#101714]'
                    : 'border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#101714] text-[#5C615B] dark:text-[#A9B1A9] hover:border-[#144535]/50'
                }`}
              >
                {chip}
              </button>
            );
          })}
        </div>

        {/* Categories + Favorites + History */}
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
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  selectedCategory === cat.id && !activeCollectionId
                    ? 'bg-[#144535] dark:bg-[#2E7D63] text-white shadow-sm'
                    : 'bg-[#F3EFE6] dark:bg-[#1C2722] text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#1B1E1C] dark:hover:text-[#F2EFE9]'
                }`}
              >
                {cat.label} ({categoryCounts[cat.id] || 0})
              </button>
            ))}

            <button
              type="button"
              onClick={() => {
                setSelectedCategory('favorites');
                setActiveCollectionId(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1 tabular-nums ${
                selectedCategory === 'favorites'
                  ? 'bg-[#8A6A2F] dark:bg-[#C9A45C] text-white dark:text-[#101714]'
                  : 'bg-[#F3EFE6] dark:bg-[#1C2722] text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#1B1E1C] dark:hover:text-[#F2EFE9]'
              }`}
            >
              <Heart className="w-3.5 h-3.5" />
              المفضلة ({categoryCounts.favorites || 0})
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedCategory('history');
                setActiveCollectionId(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1 tabular-nums ${
                selectedCategory === 'history'
                  ? 'bg-[#144535] dark:bg-[#2E7D63] text-white'
                  : 'bg-[#F3EFE6] dark:bg-[#1C2722] text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#1B1E1C] dark:hover:text-[#F2EFE9]'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              شوهد مؤخراً ({categoryCounts.history || 0})
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs text-[#5C615B] dark:text-[#A9B1A9] shrink-0">
            <span className="tabular-nums">
              النتائج: {filteredVideos.length} من {allVideos.length}
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-[#8A6A2F] dark:text-[#C9A45C] hover:underline font-medium"
              >
                مسح الفلاتر
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Results: Grid or Compact List */}
      {filteredVideos.length === 0 ? (
        <div className="border border-dashed border-[#D8D0C1] dark:border-[#2F4038] rounded-2xl p-12 text-center space-y-4">
          <p className="text-sm text-[#5C615B] dark:text-[#A9B1A9]">
            {selectedCategory === 'favorites'
              ? 'لم تُضف أي فيديو إلى المفضلة بعد. اضغط رمز القلب على أي تلاوة أو درس لحفظه هنا.'
              : selectedCategory === 'history'
              ? 'لم تشاهد أي فيديو بعد في هذا الجهاز.'
              : 'لا توجد فيديوهات مطابقة لبحثك حالياً.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-4 py-2 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] text-xs font-medium text-[#1B1E1C] dark:text-[#F2EFE9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]"
              >
                عرض جميع الفيديوهات
              </button>
            )}
            <button
              type="button"
              onClick={() => setRequestModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#144535] dark:bg-[#2E7D63] text-white text-xs font-semibold hover:opacity-95"
            >
              <Send className="w-3.5 h-3.5" />
              اطلب إضافة هذا الفيديو
            </button>
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleVideos.map((video) => {
            const isSelected = activeVideo?.id === video.id;
            const watched = Boolean(completedLessons[video.id]);
            const fav = favoriteSet.has(video.id);
            const progPct = getProgressPct(video.id);
            return (
              <article
                key={video.id}
                onClick={() => selectVideoAndScroll(video.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    selectVideoAndScroll(video.id);
                  }
                }}
                className={`group cursor-pointer text-right flex flex-col rounded-xl border overflow-hidden transition-colors ${
                  isSelected
                    ? 'border-[#144535] dark:border-[#C9A45C] bg-[#FEFDF9] dark:bg-[#1B2721]'
                    : 'border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C] hover:border-[#144535]/50 dark:hover:border-[#C9A45C]/50'
                }`}
              >
                <VideoThumb
                  video={video}
                  isSelected={isSelected}
                  progressPct={progPct}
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
                        title={fav ? 'في المفضلة' : 'حفظ في المفضلة'}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleFavorite(video.id);
                        }}
                        className={`p-1.5 rounded-lg transition-colors ${
                          fav
                            ? 'text-[#8A6A2F] dark:text-[#E4C98B]'
                            : 'text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#8A6A2F] dark:hover:text-[#E4C98B]'
                        } hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${fav ? 'fill-current' : ''}`} />
                      </button>
                      {onShare && (
                        <button
                          type="button"
                          aria-label={`مشاركة ${video.title} من مشكاة`}
                          title="مشاركة من داخل مشكاة"
                          onClick={(e) => {
                            e.stopPropagation();
                            onShare({
                              kind: 'video',
                              tab: 'videos',
                              title: video.title,
                              subtitle: `${video.instructor} · ${getCategoryLabel(video.category)}`,
                              description: video.description,
                              badge: 'درس مرئي داخل منصة مشكاة',
                              params: { video: video.id },
                            });
                          }}
                          className="p-1.5 rounded-lg text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#144535] dark:hover:text-[#E4C98B] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722] transition-colors"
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
            const isSelected = activeVideo?.id === video.id;
            const watched = Boolean(completedLessons[video.id]);
            const fav = favoriteSet.has(video.id);
            const progPct = getProgressPct(video.id);
            return (
              <div
                key={video.id}
                onClick={() => selectVideoAndScroll(video.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    selectVideoAndScroll(video.id);
                  }
                }}
                className={`group cursor-pointer p-3 sm:p-4 flex items-center gap-3.5 transition-colors ${
                  isSelected
                    ? 'bg-[#144535]/[0.06] dark:bg-[#2E7D63]/15'
                    : 'hover:bg-[#FAF7F0] dark:hover:bg-[#1C2722]'
                }`}
              >
                <VideoThumb
                  video={video}
                  isSelected={isSelected}
                  progressPct={progPct}
                  compact
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-[11px] text-[#8A6A2F] dark:text-[#C9A45C]">
                    {getCategoryLabel(video.category)} · {video.durationLabel}
                    {watched ? ' · مكتمل' : ''}
                  </p>
                  <h3 className="font-serif-ar text-base sm:text-lg font-bold text-[#1B1E1C] dark:text-[#F2EFE9] line-clamp-1">
                    {video.title}
                  </h3>
                  <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] line-clamp-1">
                    {video.instructor} — {video.description}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label={fav ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggleFavorite(video.id);
                    }}
                    className={`p-2 rounded-lg transition-colors ${
                      fav
                        ? 'text-[#8A6A2F] dark:text-[#E4C98B]'
                        : 'text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#8A6A2F]'
                    } hover:bg-[#F3EFE6] dark:hover:bg-[#1E2B25]`}
                  >
                    <Heart className={`w-4 h-4 ${fav ? 'fill-current' : ''}`} />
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
                          subtitle: `${video.instructor} · ${getCategoryLabel(video.category)}`,
                          description: video.description,
                          badge: 'درس مرئي داخل منصة مشكاة',
                          params: { video: video.id },
                        });
                      }}
                      className="p-2 rounded-lg text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#144535] dark:hover:text-[#E4C98B] hover:bg-[#F3EFE6] dark:hover:bg-[#1E2B25]"
                    >
                      <Share2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Load More Controls */}
      {filteredVideos.length > visibleLimit && (
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => setVisibleLimit((prev) => prev + 36)}
            className="px-6 py-2.5 rounded-xl bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-semibold transition-colors tabular-nums"
          >
            عرض المزيد (+36 · {filteredVideos.length - visibleLimit} متبقٍ)
          </button>
          <button
            type="button"
            onClick={() => setVisibleLimit((prev) => Math.min(filteredVideos.length, prev + 120))}
            className="px-5 py-2.5 rounded-xl border border-[#D8D0C1] dark:border-[#2F4038] text-xs font-medium text-[#1B1E1C] dark:text-[#F2EFE9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722] tabular-nums"
          >
            تحميل +120
          </button>
        </div>
      )}

      <VideoRequestModal open={requestModalOpen} onClose={() => setRequestModalOpen(false)} />
    </div>
  );
};
