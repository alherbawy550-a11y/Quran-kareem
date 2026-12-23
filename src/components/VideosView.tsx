import React, { useEffect, useMemo, useState } from 'react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import {
  CheckCircle2,
  Play,
  Plus,
  Search,
  Send,
  Share2,
  Video,
  X,
} from 'lucide-react';
import { CURATED_VIDEOS, VIDEO_CATEGORIES } from '../data/mediaCatalog';
import { db } from '../lib/firebase';
import { sanitizeYoutubeId } from '../lib/security';
import { MishkatShareTarget } from '../lib/shareHelper';
import { AdminTab, VideoLessonItem } from '../types/app';
import { useAuth } from '../contexts/AuthContext';
import { ReligiousVideoPlayer } from './ReligiousVideoPlayer';
import { VideoRequestModal } from './VideoRequestModal';

function normalizeArabicSearch(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '') // remove tashkeel
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();
}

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

interface VideosViewProps {
  onOpenAdmin?: (tab: AdminTab) => void;
  initialVideoId?: string;
  onShare?: (target: MishkatShareTarget) => void;
}

export const VideosView: React.FC<VideosViewProps> = ({
  onOpenAdmin,
  initialVideoId,
  onShare,
}) => {
  const { isOwner, completedLessons, toggleLessonComplete } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState<'all' | VideoLessonItem['category']>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [dynamicVideos, setDynamicVideos] = useState<VideoLessonItem[]>([]);
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [activeVideoId, setActiveVideoId] = useState<string>(
    initialVideoId || CURATED_VIDEOS[0]?.id || ''
  );

  useEffect(() => {
    if (initialVideoId) {
      setActiveVideoId(initialVideoId);
    }
  }, [initialVideoId]);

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

  const allVideos = useMemo(() => [...dynamicVideos, ...CURATED_VIDEOS], [dynamicVideos]);

  const filteredVideos = useMemo(() => {
    const q = normalizeArabicSearch(searchQuery);
    return allVideos.filter((v) => {
      const catMatch = selectedCategory === 'all' || v.category === selectedCategory;
      if (!catMatch) return false;
      if (!q) return true;
      const catLabel = VIDEO_CATEGORIES.find((c) => c.id === v.category)?.label || '';
      const haystack = normalizeArabicSearch(
        `${v.title} ${v.instructor} ${v.description} ${v.durationLabel} ${catLabel}`
      );
      return haystack.includes(q);
    });
  }, [allVideos, selectedCategory, searchQuery]);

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

  const getCategoryLabel = (cat: VideoLessonItem['category']) =>
    VIDEO_CATEGORIES.find((c) => c.id === cat)?.label || 'عام';

  const selectVideoAndScroll = (id: string) => {
    setActiveVideoId(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-8 sm:py-10 pb-28 space-y-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5DFD3] dark:border-[#28362F] pb-6">
        <div className="space-y-1.5">
          <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C] inline-flex items-center gap-1.5">
            <Video className="w-3.5 h-3.5" />
            تلاوات مصرية وعالمية · قبل النوم · تجويد · تفسير · سيرة · قصص · أذكار
          </p>
          <h1 className="font-serif-ar text-3xl sm:text-4xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
            الفيديوهات والتلاوات المرئية
          </h1>
          <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] tabular-nums">
            {allVideos.length} فيديو وتلاوة منتقاة · أكملت منها {completedCount}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start shrink-0">
          <button
            type="button"
            onClick={() => setRequestModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#C9A45C] bg-[#C9A45C]/12 hover:bg-[#C9A45C]/25 text-[#7A5C24] dark:text-[#E4C98B] text-xs font-semibold transition-colors"
          >
            <Send className="w-3.5 h-3.5" />
            اطلب إضافة فيديو
          </button>
          {isOwner && onOpenAdmin && (
            <button
              type="button"
              onClick={() => onOpenAdmin('videos')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] dark:hover:bg-[#389375] text-white text-xs font-medium transition-colors"
            >
              <Plus className="w-4 h-4" />
              إضافة / إدارة
            </button>
          )}
        </div>
      </div>

      {/* Main Custom Religious Video Player Stage */}
      {activeVideo && (
        <ReligiousVideoPlayer
          video={activeVideo}
          queue={filteredVideos.length > 0 ? filteredVideos : allVideos}
          categoryLabel={getCategoryLabel(activeVideo.category)}
          isDone={isDone}
          onToggleDone={() => void toggleLessonComplete(activeVideo.id, 'videos')}
          onSelectVideo={selectVideoAndScroll}
          onGetCategoryLabel={getCategoryLabel}
          completedLessons={completedLessons}
          onShare={onShare}
        />
      )}

      {/* Search & Filter Bar */}
      <div className="space-y-4 rounded-2xl border border-[#E5DFD3] dark:border-[#28362F] bg-[#FEFDF9] dark:bg-[#17211C] p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-2xl">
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
          <span className="text-xs text-[#5C615B] dark:text-[#A9B1A9] tabular-nums shrink-0">
            النتائج: {filteredVideos.length} من {allVideos.length} فيديو
          </span>
        </div>

        {/* Quick Search Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-[#5C615B] dark:text-[#A9B1A9] ml-1">بحث سريع:</span>
          {QUICK_SEARCH_CHIPS.map((chip) => {
            const active = normalizeArabicSearch(searchQuery) === normalizeArabicSearch(chip);
            return (
              <button
                key={chip}
                type="button"
                onClick={() => setSearchQuery(active ? '' : chip)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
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

        {/* Categories */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#E5DFD3]/70 dark:border-[#28362F]/70">
          {VIDEO_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                selectedCategory === cat.id
                  ? 'bg-[#144535] dark:bg-[#2E7D63] text-white shadow-sm'
                  : 'bg-[#F3EFE6] dark:bg-[#1C2722] text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#1B1E1C] dark:hover:text-[#F2EFE9]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Thumbnail Grid */}
      {filteredVideos.length === 0 ? (
        <div className="border border-dashed border-[#D8D0C1] dark:border-[#2F4038] rounded-xl p-12 text-center text-sm text-[#5C615B] dark:text-[#A9B1A9]">
          لا توجد دروس مطابقة لبحثك حالياً. جرّب كلمة أخرى أو اختر «الكل».
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredVideos.map((video) => {
            const isSelected = activeVideo?.id === video.id;
            const watched = Boolean(completedLessons[video.id]);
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
                <div className="relative aspect-video w-full bg-[#1C2722] overflow-hidden">
                  <img
                    src={`https://img.youtube.com/vi/${sanitizeYoutubeId(video.youtubeId)}/hqdefault.jpg`}
                    alt={video.title}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-black/30 group-hover:bg-black/40 transition-colors flex items-center justify-center">
                    <span
                      className={`w-12 h-12 rounded-full flex items-center justify-center transition-transform group-hover:scale-110 ${
                        isSelected
                          ? 'bg-[#C9A45C] text-[#101714]'
                          : 'bg-white/95 text-[#144535]'
                      }`}
                    >
                      <Play className="w-5 h-5 fill-current mr-[-2px]" />
                    </span>
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col space-y-2 w-full">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#8A6A2F] dark:text-[#C9A45C]">
                    <span>
                      {getCategoryLabel(video.category)} · {video.durationLabel}
                    </span>
                    {watched && (
                      <span className="inline-flex items-center gap-1 text-[#144535] dark:text-[#84C9AF] font-medium">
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
                        className="p-1.5 rounded-lg text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#144535] dark:hover:text-[#E4C98B] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722] transition-colors shrink-0"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <VideoRequestModal open={requestModalOpen} onClose={() => setRequestModalOpen(false)} />
    </div>
  );
};
