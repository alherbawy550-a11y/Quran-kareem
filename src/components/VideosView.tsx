import React, { useEffect, useMemo, useState } from 'react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import {
  Check,
  CheckCircle2,
  Circle,
  Copy,
  ExternalLink,
  Play,
  Plus,
  Search,
  Video,
} from 'lucide-react';
import { CURATED_VIDEOS, VIDEO_CATEGORIES } from '../data/mediaCatalog';
import { db } from '../lib/firebase';
import { AdminTab, VideoLessonItem } from '../types/app';
import { useAuth } from '../contexts/AuthContext';

interface VideosViewProps {
  onOpenAdmin?: (tab: AdminTab) => void;
}

export const VideosView: React.FC<VideosViewProps> = ({ onOpenAdmin }) => {
  const { isOwner, completedLessons, toggleLessonComplete } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState<'all' | VideoLessonItem['category']>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [dynamicVideos, setDynamicVideos] = useState<VideoLessonItem[]>([]);
  const [activeVideoId, setActiveVideoId] = useState<string>(CURATED_VIDEOS[0]?.id || '');
  const [copiedLink, setCopiedLink] = useState(false);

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
            return {
              id: s.id,
              title: String(d.title || ''),
              instructor: String(d.instructor || ''),
              category: (d.category as VideoLessonItem['category']) || 'general',
              youtubeId: String(d.youtubeId || ''),
              durationLabel: String(d.durationLabel || 'درس مرئي'),
              description: String(d.description || ''),
              isDynamic: true,
              _ts: ts?.toMillis ? ts.toMillis() : 0,
            };
          })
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
    const q = searchQuery.trim().toLowerCase();
    return allVideos.filter((v) => {
      const catMatch = selectedCategory === 'all' || v.category === selectedCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        v.title.toLowerCase().includes(q) ||
        v.instructor.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q)
      );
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

  const handleCopyVideoLink = () => {
    if (!activeVideo) return;
    const url = `https://www.youtube.com/watch?v=${activeVideo.youtubeId}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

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
            تجويد · تفسير · سيرة نبوية · قصص الأنبياء · أذكار
          </p>
          <h1 className="font-serif-ar text-3xl sm:text-4xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
            الفيديوهات والدروس المرئية
          </h1>
          <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] tabular-nums">
            {allVideos.length} درس مرئي منتقى · أكملت منها {completedCount}
          </p>
        </div>

        {isOwner && onOpenAdmin && (
          <button
            type="button"
            onClick={() => onOpenAdmin('videos')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] dark:hover:bg-[#389375] text-white text-xs font-medium self-start transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            إضافة فيديو جديد
          </button>
        )}
      </div>

      {/* Main Player Stage */}
      {activeVideo && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start rounded-2xl border border-[#E5DFD3] dark:border-[#28362F] bg-[#FEFDF9] dark:bg-[#17211C] overflow-hidden">
          <div className="lg:col-span-8 bg-black aspect-video w-full">
            <iframe
              key={activeVideo.youtubeId}
              src={`https://www.youtube-nocookie.com/embed/${activeVideo.youtubeId}?rel=0`}
              title={activeVideo.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="w-full h-full border-0"
            />
          </div>

          <div className="lg:col-span-4 p-6 flex flex-col justify-between h-full space-y-5">
            <div className="space-y-3">
              <p className="text-xs font-medium text-[#8A6A2F] dark:text-[#C9A45C]">
                {getCategoryLabel(activeVideo.category)} · {activeVideo.durationLabel}
                {activeVideo.isDynamic ? ' · مضاف من الإدارة' : ''}
              </p>
              <h2 className="font-serif-ar text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] leading-snug">
                {activeVideo.title}
              </h2>
              <p className="text-xs font-medium text-[#144535] dark:text-[#A9C9BC]">
                {activeVideo.instructor}
              </p>
              {activeVideo.description && (
                <p className="text-sm leading-relaxed text-[#5C615B] dark:text-[#A9B1A9]">
                  {activeVideo.description}
                </p>
              )}
            </div>

            <div className="space-y-3 pt-4 border-t border-[#E5DFD3] dark:border-[#28362F]">
              <button
                type="button"
                onClick={() => void toggleLessonComplete(activeVideo.id, 'videos')}
                className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-medium transition-colors ${
                  isDone
                    ? 'bg-[#144535] text-white dark:bg-[#2E7D63]'
                    : 'border border-[#144535] text-[#144535] hover:bg-[#144535]/5 dark:border-[#C9A45C] dark:text-[#C9A45C] dark:hover:bg-[#C9A45C]/10'
                }`}
              >
                {isDone ? <CheckCircle2 className="w-4 h-4" /> : <Circle className="w-4 h-4" />}
                {isDone ? 'تمت مشاهدة الدرس' : 'تحديد كمكتمل'}
              </button>

              <div className="flex items-center justify-between gap-3 text-xs">
                <button
                  type="button"
                  onClick={handleCopyVideoLink}
                  className="inline-flex items-center gap-1.5 text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#144535] dark:hover:text-[#C9A45C]"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedLink ? 'تم نسخ الرابط' : 'نسخ رابط الدرس'}
                </button>
                <a
                  href={`https://www.youtube.com/watch?v=${activeVideo.youtubeId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#144535] dark:hover:text-[#C9A45C]"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  YouTube
                </a>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-lg bg-[#F3EFE6] dark:bg-[#1C2722] w-fit">
          {VIDEO_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                selectedCategory === cat.id
                  ? 'bg-white dark:bg-[#144535] text-[#1B1E1C] dark:text-white shadow-sm'
                  : 'text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#1B1E1C] dark:hover:text-[#F2EFE9]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#5C615B] dark:text-[#A9B1A9] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث بالعنوان أو اسم الشيخ..."
            className="w-full pr-9 pl-3 py-2 text-xs rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#17211C] text-[#1B1E1C] dark:text-[#F2EFE9] focus:outline-none focus:ring-2 focus:ring-[#144535]/40"
          />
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
              <button
                key={video.id}
                type="button"
                onClick={() => selectVideoAndScroll(video.id)}
                className={`group text-right flex flex-col rounded-xl border overflow-hidden transition-colors ${
                  isSelected
                    ? 'border-[#144535] dark:border-[#C9A45C] bg-[#FEFDF9] dark:bg-[#1B2721]'
                    : 'border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C] hover:border-[#144535]/50 dark:hover:border-[#C9A45C]/50'
                }`}
              >
                <div className="relative aspect-video w-full bg-[#1C2722] overflow-hidden">
                  <img
                    src={`https://img.youtube.com/vi/${video.youtubeId}/hqdefault.jpg`}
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
                  <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] mt-auto pt-1">
                    {video.instructor}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
