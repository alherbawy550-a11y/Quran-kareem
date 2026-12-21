import React, { useEffect, useMemo, useState } from 'react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { CheckCircle2, Circle, ExternalLink, Play } from 'lucide-react';
import { CURATED_VIDEOS, VIDEO_CATEGORIES } from '../data/mediaCatalog';
import { db } from '../lib/firebase';
import { VideoLessonItem } from '../types/app';
import { useAuth } from '../contexts/AuthContext';

export const VideoLessonsSection: React.FC = () => {
  const { completedLessons, toggleLessonComplete } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState<'all' | VideoLessonItem['category']>('all');
  const [dynamicVideos, setDynamicVideos] = useState<VideoLessonItem[]>([]);
  const [activeVideoId, setActiveVideoId] = useState<string>(CURATED_VIDEOS[0]?.id || '');

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const snap = await getDocs(
          query(collection(db, 'videos'), where('visibility', '==', 'public'), limit(40))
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
        // Offline or rules not yet updated — silently fall back to curated catalog
      }
    };
    void load();
    const handler = () => void load();
    window.addEventListener('mishkat-videos-updated', handler);
    return () => {
      mounted = false;
      window.removeEventListener('mishkat-videos-updated', handler);
    };
  }, []);

  const allVideos = useMemo(
    () => [...dynamicVideos, ...CURATED_VIDEOS],
    [dynamicVideos]
  );

  const filtered = useMemo(() => {
    if (selectedCategory === 'all') return allVideos;
    return allVideos.filter((v) => v.category === selectedCategory);
  }, [allVideos, selectedCategory]);

  const activeVideo =
    filtered.find((v) => v.id === activeVideoId) ||
    allVideos.find((v) => v.id === activeVideoId) ||
    filtered[0] ||
    allVideos[0];

  const isDone = activeVideo ? Boolean(completedLessons[activeVideo.id]) : false;

  return (
    <div className="space-y-8">
      {/* Category Filter */}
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Player Stage */}
        {activeVideo && (
          <section className="lg:col-span-8 border border-[#E5DFD3] dark:border-[#28362F] rounded-2xl bg-[#FEFDF9] dark:bg-[#17211C] overflow-hidden">
            <div className="relative aspect-video bg-black">
              <iframe
                key={activeVideo.youtubeId}
                src={`https://www.youtube-nocookie.com/embed/${activeVideo.youtubeId}?rel=0&cc_load_policy=0&iv_load_policy=3&hl=ar`}
                title={activeVideo.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                loading="lazy"
                className="w-full h-full border-0"
              />
            </div>

            <div className="p-6 space-y-4">
              <div>
                <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C] mb-1">
                  {activeVideo.instructor} · {activeVideo.durationLabel}
                </p>
                <h2 className="font-serif-ar text-2xl sm:text-3xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] leading-snug">
                  {activeVideo.title}
                </h2>
              </div>

              {activeVideo.description && (
                <p className="text-sm leading-relaxed text-[#5C615B] dark:text-[#A9B1A9]">
                  {activeVideo.description}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E5DFD3] dark:border-[#28362F]">
                <button
                  type="button"
                  onClick={() => void toggleLessonComplete(activeVideo.id, 'videos')}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors ${
                    isDone
                      ? 'bg-[#144535] text-white dark:bg-[#2E7D63]'
                      : 'border border-[#144535] text-[#144535] dark:border-[#C9A45C] dark:text-[#C9A45C]'
                  }`}
                >
                  {isDone ? <CheckCircle2 className="w-4 h-4" /> : <Circle className="w-4 h-4" />}
                  {isDone ? 'تمت مشاهدة الدرس' : 'تحديد كمكتمل'}
                </button>

                <a
                  href={`https://www.youtube.com/watch?v=${activeVideo.youtubeId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#144535] dark:hover:text-[#C9A45C]"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  مشاهدة على YouTube
                </a>
              </div>
            </div>
          </section>
        )}

        {/* Episode Playlist */}
        <aside className="lg:col-span-4 border border-[#E5DFD3] dark:border-[#28362F] rounded-2xl bg-white dark:bg-[#17211C] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E5DFD3] dark:border-[#28362F] flex items-center justify-between">
            <h3 className="font-serif-ar text-lg font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
              قائمة الدروس المرئية
            </h3>
            <span className="text-xs text-[#5C615B] dark:text-[#A9B1A9] tabular-nums">
              {filtered.length} درس
            </span>
          </div>
          <div className="divide-y divide-[#E5DFD3] dark:divide-[#28362F] max-h-[540px] overflow-y-auto">
            {filtered.map((video) => {
              const selected = activeVideo?.id === video.id;
              const watched = Boolean(completedLessons[video.id]);
              return (
                <button
                  key={video.id}
                  type="button"
                  onClick={() => setActiveVideoId(video.id)}
                  className={`w-full text-right p-4 flex items-start gap-3 transition-colors ${
                    selected
                      ? 'bg-[#144535]/10 dark:bg-[#2E7D63]/22'
                      : 'hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]'
                  }`}
                >
                  <span
                    className={`mt-1 w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                      selected
                        ? 'bg-[#144535] text-white dark:bg-[#2E7D63]'
                        : 'bg-[#F3EFE6] dark:bg-[#1C2722] text-[#144535] dark:text-[#C9A45C]'
                    }`}
                  >
                    {watched ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <Play className="w-3.5 h-3.5 fill-current" />
                    )}
                  </span>
                  <div className="min-w-0 space-y-1">
                    <div className="text-sm font-semibold text-[#1B1E1C] dark:text-[#F2EFE9] leading-snug">
                      {video.title}
                    </div>
                    <div className="text-[11px] text-[#5C615B] dark:text-[#A9B1A9]">
                      {video.instructor} · {video.durationLabel}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
};
