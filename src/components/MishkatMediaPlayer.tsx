import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  CheckCircle2,
  Circle,
  Download,
  ExternalLink,
  Headphones,
  Heart,
  ListMusic,
  Loader2,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
  Search,
  Share2,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ALL_114_SURAHS_META } from '../data/surahRecitations';
import { setVideoPlayingState } from '../lib/prayerAlerts';
import { FEATURED_IMAGE_PATHS } from '../lib/quranApi';
import { safeJsonParse, sanitizeHttpsUrl, sanitizeYoutubeId } from '../lib/security';
import { MishkatShareTarget } from '../lib/shareHelper';
import {
  normalizeArabicSearch,
  recordVideoHistory,
  saveVideoPosition,
} from '../lib/videoLibrary';
import { VideoLessonItem } from '../types/app';

export interface MediaNoteItem {
  id: string;
  timeSec: number;
  text: string;
  createdAt: number;
}

interface MishkatMediaPlayerProps {
  item: VideoLessonItem;
  queue: VideoLessonItem[];
  categoryLabel: string;
  isDone: boolean;
  isFavorite: boolean;
  onToggleDone: () => void;
  onToggleFavorite: () => void;
  onSelectItem: (id: string) => void;
  onOpenSurah?: (surahNumber: number) => void;
  onPickRandom?: () => void;
  onGetCategoryLabel: (cat: VideoLessonItem['category']) => string;
  completedLessons: Record<string, boolean>;
  onShare?: (target: MishkatShareTarget) => void;
}

const POS_STORAGE_KEY = 'mishkat_video_pos_v1';
const NOTES_STORAGE_KEY = 'mishkat_video_notes_v1';
const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 1.75, 2];
const SLEEP_OPTIONS: { label: string; value: number | 'end' | 0 }[] = [
  { label: 'مؤقت نوم', value: 0 },
  { label: '15 د', value: 15 },
  { label: '30 د', value: 30 },
  { label: '45 د', value: 45 },
  { label: '60 د', value: 60 },
  { label: '90 د', value: 90 },
  { label: 'نهاية المقطع', value: 'end' },
];

const BACKDROPS = [
  FEATURED_IMAGE_PATHS.mosqueDawn,
  FEATURED_IMAGE_PATHS.lanternNight,
  FEATURED_IMAGE_PATHS.kaabaCalm,
  FEATURED_IMAGE_PATHS.recitationAlcove,
  FEATURED_IMAGE_PATHS.calligraphyArt,
];

const EQ_BARS = [
  { delay: '0ms', height: 'h-6' },
  { delay: '160ms', height: 'h-10' },
  { delay: '310ms', height: 'h-14' },
  { delay: '80ms', height: 'h-9' },
  { delay: '400ms', height: 'h-16' },
  { delay: '220ms', height: 'h-11' },
  { delay: '50ms', height: 'h-14' },
  { delay: '340ms', height: 'h-16' },
  { delay: '140ms', height: 'h-10' },
  { delay: '280ms', height: 'h-13' },
  { delay: '390ms', height: 'h-8' },
  { delay: '110ms', height: 'h-11' },
  { delay: '250ms', height: 'h-13' },
  { delay: '370ms', height: 'h-6' },
];

function formatSeconds(sec: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(sec) ? sec : 0));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function readAllPositions(): Record<string, number> {
  try {
    const p = safeJsonParse<unknown>(localStorage.getItem(POS_STORAGE_KEY), {});
    return p && typeof p === 'object' && !Array.isArray(p) ? (p as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function readAllNotes(): Record<string, MediaNoteItem[]> {
  try {
    const p = safeJsonParse<unknown>(localStorage.getItem(NOTES_STORAGE_KEY), {});
    return p && typeof p === 'object' && !Array.isArray(p)
      ? (p as Record<string, MediaNoteItem[]>)
      : {};
  } catch {
    return {};
  }
}

function writeNotes(itemId: string, list: MediaNoteItem[]) {
  try {
    const all = readAllNotes();
    if (list.length === 0) delete all[itemId];
    else all[itemId] = list.slice(0, 40);
    localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // ignore storage errors
  }
}

/** Detect matching surah number from either explicit metadata or Arabic title */
function detectSurahNumber(item: VideoLessonItem): number | null {
  if (item.surahNumber && item.surahNumber >= 1 && item.surahNumber <= 114) {
    return item.surahNumber;
  }
  const normalizedTitle = normalizeArabicSearch(item.title);
  if (!normalizedTitle.includes('سوره')) return null;
  // Match longer names first to avoid partial collisions (e.g., آل عمران)
  const ordered = [...ALL_114_SURAHS_META].sort((a, b) => b.name.length - a.name.length);
  for (const s of ordered) {
    if (normalizedTitle.includes(`سوره ${normalizeArabicSearch(s.name)}`)) {
      return s.number;
    }
  }
  return null;
}

export const MishkatMediaPlayer: React.FC<MishkatMediaPlayerProps> = ({
  item,
  queue,
  categoryLabel,
  isDone,
  isFavorite,
  onToggleDone,
  onToggleFavorite,
  onSelectItem,
  onOpenSurah,
  onPickRandom,
  onGetCategoryLabel,
  completedLessons,
  onShare,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const isAudio = item.sourceType === 'audio';
  const safeYoutubeId = isAudio ? '' : sanitizeYoutubeId(item.youtubeId);
  const safeAudioUrl = isAudio ? sanitizeHttpsUrl(item.audioUrl || '') : '';
  const detectedSurah = useMemo(() => detectSurahNumber(item), [item]);

  // Shared UI state
  const [theater, setTheater] = useState(false);
  const [showQueue, setShowQueue] = useState(true);
  const [queueSearch, setQueueSearch] = useState('');
  const [sleepChoice, setSleepChoice] = useState<number | 'end' | 0>(0);
  const [sleepSecsLeft, setSleepSecsLeft] = useState<number | null>(null);
  const [notes, setNotes] = useState<MediaNoteItem[]>([]);
  const [noteInput, setNoteInput] = useState('');
  const [resumeSec, setResumeSec] = useState<number | null>(null);

  // Audio playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedPct, setBufferedPct] = useState(0);
  const [volume, setVolume] = useState(0.95);
  const [muted, setMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [repeatOne, setRepeatOne] = useState(false);
  const [autoNext, setAutoNext] = useState(true);
  const [loopA, setLoopA] = useState<number | null>(null);
  const [loopB, setLoopB] = useState<number | null>(null);
  const [ytStartAt, setYtStartAt] = useState<number>(0);

  const backdropUrl = useMemo(() => {
    if (item.category === 'sleep') return FEATURED_IMAGE_PATHS.lanternNight;
    return BACKDROPS[(detectedSurah || 1) % BACKDROPS.length];
  }, [item.category, detectedSurah]);

  const currentIdx = useMemo(
    () => queue.findIndex((qItem) => qItem.id === item.id),
    [queue, item.id]
  );
  const prevItem = currentIdx > 0 ? queue[currentIdx - 1] : null;
  const nextItem = currentIdx >= 0 && currentIdx < queue.length - 1 ? queue[currentIdx + 1] : null;

  const visibleQueue = useMemo(() => {
    const q = normalizeArabicSearch(queueSearch);
    const list = !q
      ? queue
      : queue.filter((row) =>
          normalizeArabicSearch(`${row.title} ${row.instructor} ${row.durationLabel}`).includes(q)
        );
    if (!q && currentIdx > 25) {
      return list.slice(Math.max(0, currentIdx - 10), currentIdx + 40);
    }
    return list.slice(0, 60);
  }, [queue, queueSearch, currentIdx]);

  // Reset cleanly on item change
  useEffect(() => {
    setAudioError(null);
    setCurrentTime(0);
    setDuration(0);
    setBufferedPct(0);
    setLoopA(null);
    setLoopB(null);
    setYtStartAt(0);
    recordVideoHistory(item.id);
    setNotes(readAllNotes()[item.id] || []);
    const saved = readAllPositions()[item.id] || 0;
    setResumeSec(saved >= 15 ? saved : null);
  }, [item.id]);

  // Load MP3 stream when active item is audio
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!isAudio || !safeAudioUrl) {
      audio.pause();
      audio.src = '';
      setIsPlaying(false);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    audio.src = safeAudioUrl;
    audio.playbackRate = playbackRate;
    audio.volume = muted ? 0 : volume;
    audio.load();
    audio
      .play()
      .then(() => {
        setIsPlaying(true);
        setIsLoading(false);
      })
      .catch(() => {
        setIsPlaying(false);
        setIsLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAudio, safeAudioUrl]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = playbackRate;
  }, [playbackRate]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = muted ? 0 : volume;
  }, [volume, muted]);

  useEffect(() => {
    setVideoPlayingState(isAudio ? isPlaying : true);
    return () => setVideoPlayingState(false);
  }, [isAudio, isPlaying]);

  // Sleep timer countdown
  useEffect(() => {
    if (sleepChoice === 0 || sleepChoice === 'end') {
      setSleepSecsLeft(null);
      return;
    }
    setSleepSecsLeft(sleepChoice * 60);
    const id = window.setInterval(() => {
      setSleepSecsLeft((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          audioRef.current?.pause();
          setIsPlaying(false);
          setSleepChoice(0);
          return null;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [sleepChoice]);

  const toggleAudioPlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !safeAudioUrl) return;
    if (audio.paused) {
      setAudioError(null);
      audio.play().catch(() => setAudioError('تعذّر بدء التشغيل. اضغط تشغيل مرة أخرى.'));
    } else {
      audio.pause();
    }
  }, [safeAudioUrl]);

  const seekAudio = useCallback((sec: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(sec)) return;
    const clamped = Math.max(0, Math.min(sec, audio.duration || sec));
    audio.currentTime = clamped;
    setCurrentTime(clamped);
  }, []);

  // Keyboard shortcuts for fast control
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) return;
      if (e.key.toLowerCase() === 'f') {
        setTheater((t) => !t);
      } else if (isAudio && e.key === ' ') {
        e.preventDefault();
        toggleAudioPlay();
      } else if (isAudio && e.key === 'ArrowRight') {
        seekAudio(currentTime - 10);
      } else if (isAudio && e.key === 'ArrowLeft') {
        seekAudio(currentTime + 10);
      } else if (isAudio && e.key.toLowerCase() === 'm') {
        setMuted((m) => !m);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isAudio, toggleAudioPlay, seekAudio, currentTime]);

  const handleAudioTimeUpdate = () => {
    const audio = audioRef.current;
    if (!audio) return;
    const t = audio.currentTime || 0;
    setCurrentTime(t);
    if (loopA !== null && loopB !== null && loopB > loopA + 1 && t >= loopB) {
      audio.currentTime = loopA;
      setCurrentTime(loopA);
    }
    if (audio.buffered.length > 0 && audio.duration > 0) {
      const end = audio.buffered.end(audio.buffered.length - 1);
      setBufferedPct(Math.min(100, (end / audio.duration) * 100));
    }
    if (Math.floor(t) % 5 === 0 && t >= 5) {
      saveVideoPosition(item.id, t, audio.duration || undefined);
    }
  };

  const handleAudioEnded = () => {
    if (repeatOne && audioRef.current) {
      audioRef.current.currentTime = 0;
      void audioRef.current.play();
      return;
    }
    if (sleepChoice === 'end') {
      setIsPlaying(false);
      setSleepChoice(0);
      return;
    }
    if (autoNext && nextItem) onSelectItem(nextItem.id);
    else setIsPlaying(false);
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    const txt = noteInput.trim();
    if (!txt) return;
    const nextNote: MediaNoteItem = {
      id: `note-${Date.now()}`,
      timeSec: isAudio ? Math.floor(currentTime) : ytStartAt,
      text: txt,
      createdAt: Date.now(),
    };
    const updated = [nextNote, ...notes].sort((a, b) => a.timeSec - b.timeSec);
    setNotes(updated);
    writeNotes(item.id, updated);
    setNoteInput('');
  };

  const handleDeleteNote = (noteId: string) => {
    const updated = notes.filter((n) => n.id !== noteId);
    setNotes(updated);
    writeNotes(item.id, updated);
  };

  const handleJumpNote = (sec: number) => {
    if (isAudio) {
      seekAudio(sec);
    } else {
      setYtStartAt(sec);
    }
  };

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const ytEmbedUrl = safeYoutubeId
    ? `https://www.youtube-nocookie.com/embed/${safeYoutubeId}?rel=0&modestbranding=1&hl=ar&playsinline=1${
        ytStartAt > 0 ? `&start=${Math.floor(ytStartAt)}&autoplay=1` : ''
      }`
    : '';
  const ytWatchUrl = safeYoutubeId ? `https://www.youtube.com/watch?v=${safeYoutubeId}` : '';

  return (
    <section
      aria-label="مشغل مشكاة الموحد"
      className={`rounded-2xl border border-[#C9A45C]/45 bg-[#0A130F] text-[#F2EFE9] shadow-[0_24px_60px_-20px_rgba(7,20,15,0.65)] overflow-hidden transition-all ${
        theater ? 'fixed inset-2 sm:inset-4 z-50 flex flex-col' : ''
      }`}
    >
      <audio
        ref={audioRef}
        preload="metadata"
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          setDuration(Number.isFinite(d) ? d : 0);
          setIsLoading(false);
        }}
        onWaiting={() => setIsLoading(true)}
        onCanPlay={() => setIsLoading(false)}
        onPlaying={() => {
          setIsPlaying(true);
          setIsLoading(false);
        }}
        onPause={() => setIsPlaying(false)}
        onTimeUpdate={handleAudioTimeUpdate}
        onEnded={handleAudioEnded}
        onError={() => {
          if (isAudio) {
            setIsLoading(false);
            setIsPlaying(false);
            setAudioError('تعذّر تشغيل هذه التلاوة حاليًا. جرّب قارئًا آخر أو أعد المحاولة.');
          }
        }}
      />

      {/* Unified Archival Top Chrome */}
      <div className="px-4 sm:px-5 py-3 bg-[#0D1A14] border-b border-white/10 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#C9A45C]/20 border border-[#C9A45C]/45 text-[#F4DC94] text-[11px] font-semibold shrink-0">
            {isAudio ? <Headphones className="w-3.5 h-3.5" /> : <Video className="w-3.5 h-3.5" />}
            {isAudio ? 'تلاوة MP3 مباشرة' : 'فيديو مرئي'}
          </span>
          <span className="text-[11px] text-white/75 truncate hidden sm:inline">
            {categoryLabel} · {item.instructor}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {detectedSurah && onOpenSurah && (
            <button
              type="button"
              onClick={() => onOpenSurah(detectedSurah)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#144535] hover:bg-[#1B5A45] border border-[#C9A45C]/45 text-[#F4DC94] text-[11px] font-semibold transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5" />
              اقرأ في المصحف
            </button>
          )}
          {isAudio && safeAudioUrl && (
            <a
              href={safeAudioUrl}
              download={`${item.id}.mp3`}
              target="_blank"
              rel="noopener noreferrer"
              title="تحميل التلاوة MP3"
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
            >
              <Download className="w-4 h-4" />
            </a>
          )}
          {!isAudio && ytWatchUrl && (
            <a
              href={ytWatchUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="فتح الفيديو على يوتيوب"
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
          )}
          {onPickRandom && (
            <button
              type="button"
              onClick={onPickRandom}
              title="تشغيل اختيار عشوائي"
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
            >
              <Shuffle className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowQueue((q) => !q)}
            title={showQueue ? 'إخفاء القائمة' : 'عرض القائمة'}
            className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
          >
            <ListMusic className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setTheater((t) => !t)}
            title={theater ? 'إنهاء وضع السينما' : 'وضع السينما الموسّع (F)'}
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
          >
            {theater ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Main Split Stage */}
      <div
        className={`grid ${showQueue && !theater ? 'lg:grid-cols-12' : 'grid-cols-1'} ${
          theater ? 'flex-1 min-h-0' : ''
        }`}
      >
        <div className={`${showQueue && !theater ? 'lg:col-span-8' : ''} flex flex-col min-w-0`}>
          {/* Engine 1: YouTube Clean Cinema Embed */}
          {!isAudio ? (
            <div className="relative w-full aspect-video bg-black">
              {ytEmbedUrl ? (
                <iframe
                  ref={iframeRef}
                  key={`${safeYoutubeId}-${ytStartAt}`}
                  src={ytEmbedUrl}
                  title={item.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                  className="w-full h-full border-0"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-6 text-center text-white/75">
                  <Video className="w-8 h-8 text-[#C9A45C]" />
                  <p className="text-sm">تعذّر تحميل رابط هذا الفيديو.</p>
                </div>
              )}
            </div>
          ) : (
            /* Engine 2: Atmospheric MP3Quran Cinema Stage */
            <div className="relative min-h-[300px] sm:min-h-[350px] flex flex-col justify-between p-5 sm:p-7 overflow-hidden">
              <img
                src={backdropUrl}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 w-full h-full object-cover opacity-30 scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#08100C] via-[#0B1712]/75 to-[#0B1712]/55" />

              <div className="relative z-10 text-center my-auto py-4 space-y-3">
                <div aria-hidden="true" className="flex items-end justify-center gap-1.5 h-16">
                  {EQ_BARS.map((bar, idx) => (
                    <span
                      key={idx}
                      className={`w-1.5 rounded-full bg-gradient-to-t from-[#1E6D51] via-[#C9A45C] to-[#F6E2A2] transition-opacity ${
                        bar.height
                      } ${isPlaying ? 'eq-bar opacity-95' : 'eq-bar-paused opacity-45'}`}
                      style={{ animationDelay: bar.delay }}
                    />
                  ))}
                </div>
                <h2 className="font-serif-ar text-2xl sm:text-3xl font-bold text-white leading-snug">
                  {item.title}
                </h2>
                <p className="text-xs sm:text-sm text-[#E4C98B] font-medium">
                  {item.instructor}
                  {item.revelationLabel
                    ? ` · ${item.revelationLabel}${item.ayahCount ? ` (${item.ayahCount} آية)` : ''}`
                    : ''}
                </p>
                {audioError && (
                  <p className="text-xs text-amber-300 bg-amber-950/60 border border-amber-500/35 rounded-lg px-3 py-1.5 inline-block">
                    {audioError}
                  </p>
                )}
              </div>

              {/* Audio Timeline & Transport */}
              <div className="relative z-10 space-y-3">
                <div className="space-y-1">
                  <div className="relative h-2 rounded-full bg-white/15 overflow-hidden">
                    <div
                      className="absolute inset-y-0 right-0 bg-white/25"
                      style={{ width: `${bufferedPct}%` }}
                    />
                    <div
                      className="absolute inset-y-0 right-0 bg-gradient-to-l from-[#F6E2A2] to-[#C9A45C]"
                      style={{ width: `${progressPct}%` }}
                    />
                    <input
                      type="range"
                      min={0}
                      max={duration || 100}
                      step={0.5}
                      value={currentTime}
                      onChange={(e) => seekAudio(Number(e.target.value))}
                      aria-label="التقديم والتأخير"
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-white/75 tabular-nums">
                    <span>{formatSeconds(currentTime)}</span>
                    {loopA !== null && loopB !== null && (
                      <span className="text-[#F4DC94] font-semibold">
                        تكرار A–B: {formatSeconds(loopA)} ← {formatSeconds(loopB)}
                      </span>
                    )}
                    <span>{formatSeconds(duration)}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!prevItem}
                      onClick={() => prevItem && onSelectItem(prevItem.id)}
                      aria-label="السابق"
                      className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-35 flex items-center justify-center"
                    >
                      <SkipForward className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => seekAudio(currentTime - 10)}
                      aria-label="رجوع 10 ثوانٍ"
                      className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
                    >
                      <RotateCw className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={toggleAudioPlay}
                      aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل التلاوة'}
                      className="w-12 h-12 rounded-full bg-[#C9A45C] hover:bg-[#DFB96E] text-[#101714] flex items-center justify-center shadow-lg transition-transform hover:scale-105 active:scale-95"
                    >
                      {isLoading ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : isPlaying ? (
                        <Pause className="w-5 h-5 fill-current" />
                      ) : (
                        <Play className="w-5 h-5 fill-current mr-[-2px]" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => seekAudio(currentTime + 10)}
                      aria-label="تقديم 10 ثوانٍ"
                      className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={!nextItem}
                      onClick={() => nextItem && onSelectItem(nextItem.id)}
                      aria-label="التالي"
                      className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-35 flex items-center justify-center"
                    >
                      <SkipBack className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setPlaybackRate(
                          SPEED_OPTIONS[(SPEED_OPTIONS.indexOf(playbackRate) + 1) % SPEED_OPTIONS.length]
                        )
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold tabular-nums"
                    >
                      {playbackRate}x
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (loopA === null) setLoopA(currentTime);
                        else if (loopB === null && currentTime > loopA + 1) setLoopB(currentTime);
                        else {
                          setLoopA(null);
                          setLoopB(null);
                        }
                      }}
                      title="تكرار مقطع للحفظ (أ ← ب)"
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold ${
                        loopA !== null
                          ? 'bg-[#C9A45C] text-[#101714]'
                          : 'bg-white/10 hover:bg-white/20 text-white'
                      }`}
                    >
                      {loopA === null ? 'A–B' : loopB === null ? 'حدّد ب' : 'إلغاء A–B'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setRepeatOne((r) => !r)}
                      title="تكرار السورة"
                      className={`p-1.5 rounded-lg ${
                        repeatOne ? 'bg-[#C9A45C] text-[#101714]' : 'bg-white/10 hover:bg-white/20'
                      }`}
                    >
                      <Repeat className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setAutoNext((a) => !a)}
                      className={`px-2 py-1.5 rounded-lg text-[11px] font-medium ${
                        autoNext
                          ? 'bg-[#144535] border border-[#C9A45C]/45 text-[#F4DC94]'
                          : 'bg-white/10 text-white/70'
                      }`}
                    >
                      تلقائي
                    </button>
                    <select
                      value={String(sleepChoice)}
                      onChange={(e) =>
                        setSleepChoice(e.target.value === 'end' ? 'end' : Number(e.target.value))
                      }
                      aria-label="مؤقت النوم"
                      className="px-2 py-1.5 rounded-lg bg-white/10 text-[11px] text-white border border-white/10"
                    >
                      {SLEEP_OPTIONS.map((opt) => (
                        <option
                          key={String(opt.value)}
                          value={String(opt.value)}
                          className="bg-[#101714] text-white"
                        >
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    {sleepSecsLeft !== null && (
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#C9A45C]/25 text-[#F4DC94] text-[11px] tabular-nums">
                        <Moon className="w-3 h-3" />
                        {formatSeconds(sleepSecsLeft)}
                      </span>
                    )}
                    <div className="hidden sm:flex items-center gap-1.5 bg-white/10 rounded-lg px-2 py-1">
                      <button
                        type="button"
                        onClick={() => setMuted((m) => !m)}
                        aria-label={muted ? 'إلغاء كتم الصوت' : 'كتم الصوت'}
                      >
                        {muted || volume === 0 ? (
                          <VolumeX className="w-3.5 h-3.5 text-amber-300" />
                        ) : (
                          <Volume2 className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={muted ? 0 : volume}
                        onChange={(e) => {
                          setMuted(false);
                          setVolume(Number(e.target.value));
                        }}
                        aria-label="مستوى الصوت"
                        className="w-16 h-1 accent-[#C9A45C] cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Unified Info & Actions Strip */}
          <div className="border-t border-white/10 bg-[#0D1713] px-4 sm:px-5 py-4 space-y-3">
            {!isAudio && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-white/10">
                <div className="space-y-0.5 min-w-0">
                  <h2 className="font-serif-ar text-xl sm:text-2xl font-bold text-white leading-snug">
                    {item.title}
                  </h2>
                  <p className="text-xs text-[#E4C98B]">{item.instructor}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={!prevItem}
                    onClick={() => prevItem && onSelectItem(prevItem.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 text-xs"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                    السابق
                  </button>
                  <button
                    type="button"
                    disabled={!nextItem}
                    onClick={() => nextItem && onSelectItem(nextItem.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 text-xs"
                  >
                    التالي
                    <SkipBack className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {resumeSec !== null && (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#144535]/80 border border-[#C9A45C]/45 text-xs">
                <span>توقفت سابقًا عند {formatSeconds(resumeSec)}</span>
                <button
                  type="button"
                  onClick={() => {
                    if (isAudio) seekAudio(resumeSec);
                    else setYtStartAt(resumeSec);
                    setResumeSec(null);
                  }}
                  className="px-2 py-0.5 rounded bg-[#C9A45C] text-[#101714] font-semibold"
                >
                  استئناف
                </button>
                <button
                  type="button"
                  onClick={() => setResumeSec(null)}
                  className="text-white/70 hover:text-white"
                  aria-label="تجاهل"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <p className="text-xs text-white/75 leading-relaxed">{item.description}</p>

            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleDone}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    isDone ? 'bg-[#2E7D63] text-white' : 'bg-white/10 hover:bg-white/15 text-white/90'
                  }`}
                >
                  {isDone ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Circle className="w-3.5 h-3.5" />}
                  {isDone ? 'مكتمل' : 'تحديد كمكتمل'}
                </button>
                <button
                  type="button"
                  onClick={onToggleFavorite}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    isFavorite
                      ? 'bg-[#C9A45C] text-[#101714]'
                      : 'bg-white/10 hover:bg-white/15 text-white/90'
                  }`}
                >
                  <Heart className={`w-3.5 h-3.5 ${isFavorite ? 'fill-current' : ''}`} />
                  {isFavorite ? 'في المفضلة' : 'مفضلة'}
                </button>
                {onShare && (
                  <button
                    type="button"
                    onClick={() =>
                      onShare({
                        kind: 'video',
                        tab: 'videos',
                        title: item.title,
                        subtitle: `${item.instructor} · ${categoryLabel}`,
                        description: item.description,
                        badge: isAudio
                          ? 'تلاوة كاملة داخل منصة مشكاة'
                          : 'درس مرئي داخل منصة مشكاة',
                        params: { video: item.id },
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white/90 transition-colors"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    مشاركة من مشكاة
                  </button>
                )}
              </div>

              <form onSubmit={handleAddNote} className="flex items-center gap-1.5 flex-1 min-w-[220px] max-w-sm">
                <Bookmark className="w-3.5 h-3.5 text-[#C9A45C] shrink-0" />
                <input
                  type="text"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder={
                    isAudio
                      ? `ملاحظة عند ${formatSeconds(currentTime)}...`
                      : 'أضف ملاحظة أو فائدة من الدرس...'
                  }
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-white/10 border border-white/10 text-xs text-white placeholder:text-white/45 focus:outline-none focus:ring-1 focus:ring-[#C9A45C]"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1.5 rounded-lg bg-[#C9A45C] text-[#101714] text-xs font-semibold shrink-0"
                >
                  حفظ
                </button>
              </form>
            </div>

            {notes.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {notes.map((n) => (
                  <div
                    key={n.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[11px]"
                  >
                    <button
                      type="button"
                      onClick={() => handleJumpNote(n.timeSec)}
                      className="text-[#F4DC94] font-semibold tabular-nums hover:underline"
                    >
                      {formatSeconds(n.timeSec)}
                    </button>
                    <span className="text-white/85">{n.text}</span>
                    <button
                      type="button"
                      onClick={() => handleDeleteNote(n.id)}
                      aria-label="حذف الملاحظة"
                      className="text-white/40 hover:text-red-300"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Unified Queue Panel */}
        {showQueue && !theater && (
          <aside className="lg:col-span-4 border-t lg:border-t-0 lg:border-r border-white/10 bg-[#0A130F] flex flex-col max-h-[560px]">
            <div className="p-3 border-b border-white/10 space-y-2 shrink-0">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#F4DC94]">
                  {isAudio ? 'قائمة التلاوات' : 'قائمة الفيديوهات'} ({queue.length})
                </span>
                <span className="text-white/55 tabular-nums">
                  {currentIdx >= 0 ? `${currentIdx + 1} / ${queue.length}` : ''}
                </span>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-white/45 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={queueSearch}
                  onChange={(e) => setQueueSearch(e.target.value)}
                  placeholder="ابحث داخل القائمة..."
                  className="w-full pr-8 pl-2.5 py-1.5 rounded-lg bg-white/10 text-xs text-white placeholder:text-white/45 focus:outline-none focus:ring-1 focus:ring-[#C9A45C]"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-white/5">
              {visibleQueue.map((row) => {
                const active = row.id === item.id;
                const done = Boolean(completedLessons[row.id]);
                return (
                  <button
                    key={row.id}
                    type="button"
                    onClick={() => onSelectItem(row.id)}
                    className={`w-full text-right px-3.5 py-2.5 flex items-start gap-2.5 transition-colors ${
                      active ? 'bg-[#144535]/75 text-white' : 'hover:bg-white/5 text-white/80'
                    }`}
                  >
                    <span
                      className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                        active ? 'bg-[#F4DC94]' : done ? 'bg-[#4BA886]' : 'bg-white/25'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold line-clamp-1">{row.title}</p>
                      <p className="text-[10.5px] text-white/55 truncate mt-0.5">
                        {row.instructor} · {onGetCategoryLabel(row.category)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>
        )}
      </div>
    </section>
  );
};
