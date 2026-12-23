import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  CheckCircle2,
  Circle,
  Download,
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
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { FEATURED_IMAGE_PATHS } from '../lib/quranApi';
import { setVideoPlayingState } from '../lib/prayerAlerts';
import { safeJsonParse, sanitizeHttpsUrl } from '../lib/security';
import { MishkatShareTarget } from '../lib/shareHelper';
import {
  normalizeArabicSearch,
  recordVideoHistory,
  saveVideoPosition,
} from '../lib/videoLibrary';
import { VideoLessonItem } from '../types/app';
import { VideoTimestampNote } from './ReligiousVideoPlayer';

interface AudioCinemaPlayerProps {
  video: VideoLessonItem;
  queue: VideoLessonItem[];
  categoryLabel: string;
  isDone: boolean;
  onToggleDone: () => void;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  onSelectVideo: (id: string) => void;
  onOpenSurah?: (surahNumber: number) => void;
  onGetCategoryLabel: (cat: VideoLessonItem['category']) => string;
  completedLessons: Record<string, boolean>;
  onShare?: (target: MishkatShareTarget) => void;
}

const POS_STORAGE_KEY = 'mishkat_video_pos_v1';
const NOTES_STORAGE_KEY = 'mishkat_video_notes_v1';
const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 1.75, 2];
const SLEEP_OPTIONS: { label: string; value: number | 'end' | 0 }[] = [
  { label: 'إيقاف', value: 0 },
  { label: '15 د', value: 15 },
  { label: '30 د', value: 30 },
  { label: '45 د', value: 45 },
  { label: '60 د', value: 60 },
  { label: '90 د', value: 90 },
  { label: 'نهاية السورة', value: 'end' },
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
  { delay: '180ms', height: 'h-9' },
  { delay: '320ms', height: 'h-12' },
  { delay: '90ms', height: 'h-10' },
  { delay: '420ms', height: 'h-14' },
  { delay: '240ms', height: 'h-8' },
  { delay: '60ms', height: 'h-12' },
  { delay: '360ms', height: 'h-14' },
  { delay: '150ms', height: 'h-10' },
  { delay: '290ms', height: 'h-12' },
  { delay: '410ms', height: 'h-7' },
  { delay: '120ms', height: 'h-9' },
  { delay: '260ms', height: 'h-11' },
  { delay: '380ms', height: 'h-6' },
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

function readAllNotes(): Record<string, VideoTimestampNote[]> {
  try {
    const p = safeJsonParse<unknown>(localStorage.getItem(NOTES_STORAGE_KEY), {});
    return p && typeof p === 'object' && !Array.isArray(p)
      ? (p as Record<string, VideoTimestampNote[]>)
      : {};
  } catch {
    return {};
  }
}

function saveNotes(videoId: string, list: VideoTimestampNote[]) {
  try {
    const all = readAllNotes();
    if (list.length === 0) delete all[videoId];
    else all[videoId] = list.slice(0, 40);
    localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // ignore
  }
}

export const AudioCinemaPlayer: React.FC<AudioCinemaPlayerProps> = ({
  video,
  queue,
  categoryLabel,
  isDone,
  onToggleDone,
  isFavorite = false,
  onToggleFavorite,
  onSelectVideo,
  onOpenSurah,
  onGetCategoryLabel,
  completedLessons,
  onShare,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedPct, setBufferedPct] = useState(0);
  const [volume, setVolume] = useState(0.95);
  const [muted, setMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [repeatOne, setRepeatOne] = useState(false);
  const [autoNext, setAutoNext] = useState(true);
  const [theater, setTheater] = useState(false);
  const [showQueue, setShowQueue] = useState(true);
  const [queueSearch, setQueueSearch] = useState('');
  const [sleepChoice, setSleepChoice] = useState<number | 'end' | 0>(0);
  const [sleepSecsLeft, setSleepSecsLeft] = useState<number | null>(null);
  const [loopA, setLoopA] = useState<number | null>(null);
  const [loopB, setLoopB] = useState<number | null>(null);
  const [resumePromptSec, setResumePromptSec] = useState<number | null>(null);
  const [notes, setNotes] = useState<VideoTimestampNote[]>([]);
  const [noteInput, setNoteInput] = useState('');

  const safeAudioUrl = sanitizeHttpsUrl(video.audioUrl || '');

  const backdropUrl = useMemo(() => {
    if (video.category === 'sleep') return FEATURED_IMAGE_PATHS.lanternNight;
    const idx = (video.surahNumber || 1) % BACKDROPS.length;
    return BACKDROPS[idx];
  }, [video.category, video.surahNumber]);

  const currentIdx = useMemo(
    () => queue.findIndex((item) => item.id === video.id),
    [queue, video.id]
  );

  const prevItem = currentIdx > 0 ? queue[currentIdx - 1] : null;
  const nextItem = currentIdx >= 0 && currentIdx < queue.length - 1 ? queue[currentIdx + 1] : null;

  const filteredQueue = useMemo(() => {
    const q = normalizeArabicSearch(queueSearch);
    const list = !q
      ? queue
      : queue.filter((item) =>
          normalizeArabicSearch(`${item.title} ${item.instructor} ${item.durationLabel}`).includes(q)
        );
    // Keep queue rendering snappy for 900+ entries
    if (!q && currentIdx > 25) {
      return list.slice(Math.max(0, currentIdx - 10), currentIdx + 40);
    }
    return list.slice(0, 60);
  }, [queue, queueSearch, currentIdx]);

  // Reset per track
  useEffect(() => {
    setErrorMsg(null);
    setCurrentTime(0);
    setDuration(0);
    setBufferedPct(0);
    setLoopA(null);
    setLoopB(null);
    setIsLoading(true);
    recordVideoHistory(video.id);

    const savedPos = readAllPositions()[video.id] || 0;
    setResumePromptSec(savedPos >= 15 ? savedPos : null);
    setNotes(readAllNotes()[video.id] || []);
  }, [video.id]);

  // Load & manage native Audio element
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !safeAudioUrl) return;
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
        // Autoplay might be blocked until gesture
        setIsPlaying(false);
        setIsLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [safeAudioUrl]);

  useEffect(() => {
    setVideoPlayingState(isPlaying);
    return () => setVideoPlayingState(false);
  }, [isPlaying]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = playbackRate;
  }, [playbackRate]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = muted ? 0 : volume;
  }, [volume, muted]);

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

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !safeAudioUrl) return;
    if (audio.paused) {
      setErrorMsg(null);
      audio.play().catch(() => setErrorMsg('تعذّر بدء التشغيل. جرّب الضغط مرة أخرى.'));
    } else {
      audio.pause();
    }
  }, [safeAudioUrl]);

  const seekTo = useCallback((sec: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(sec)) return;
    const clamped = Math.max(0, Math.min(sec, audio.duration || sec));
    audio.currentTime = clamped;
    setCurrentTime(clamped);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.key === ' ') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowRight') {
        seekTo(currentTime - 10);
      } else if (e.key === 'ArrowLeft') {
        seekTo(currentTime + 10);
      } else if (e.key.toLowerCase() === 'm') {
        setMuted((m) => !m);
      } else if (e.key.toLowerCase() === 'f') {
        setTheater((t) => !t);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [togglePlay, seekTo, currentTime]);

  const handleTimeUpdate = () => {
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
      saveVideoPosition(video.id, t, audio.duration || undefined);
    }
  };

  const handleEnded = () => {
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
    if (autoNext && nextItem) {
      onSelectVideo(nextItem.id);
    } else {
      setIsPlaying(false);
    }
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    const txt = noteInput.trim();
    if (!txt) return;
    const nextNote: VideoTimestampNote = {
      id: `note-${Date.now()}`,
      timeSec: Math.floor(currentTime),
      text: txt,
      createdAt: Date.now(),
    };
    const updated = [nextNote, ...notes].sort((a, b) => a.timeSec - b.timeSec);
    setNotes(updated);
    saveNotes(video.id, updated);
    setNoteInput('');
  };

  const handleDeleteNote = (id: string) => {
    const updated = notes.filter((n) => n.id !== id);
    setNotes(updated);
    saveNotes(video.id, updated);
  };

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <section
      ref={stageRef}
      className={`rounded-2xl border border-[#C9A45C]/40 bg-[#0B1410] text-[#F2EFE9] shadow-[0_24px_60px_-20px_rgba(7,20,15,0.65)] overflow-hidden transition-all ${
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
        onTimeUpdate={handleTimeUpdate}
        onEnded={handleEnded}
        onError={() => {
          setIsLoading(false);
          setIsPlaying(false);
          setErrorMsg('تعذّر تحميل هذه التلاوة الآن. تحقق من الاتصال أو جرّب قارئاً آخر.');
        }}
      />

      <div className={`grid ${showQueue && !theater ? 'lg:grid-cols-12' : 'grid-cols-1'} ${theater ? 'flex-1 min-h-0' : ''}`}>
        {/* Main Cinema Visual Stage */}
        <div className={`${showQueue && !theater ? 'lg:col-span-8' : ''} relative flex flex-col min-w-0`}>
          {/* Atmospheric Backdrop */}
          <div className="relative flex-1 min-h-[300px] sm:min-h-[360px] flex flex-col justify-between p-5 sm:p-7 overflow-hidden">
            <img
              src={backdropUrl}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover opacity-30 scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#08100C] via-[#0B1712]/75 to-[#0B1712]/55" />

            {/* Top Stage Badges */}
            <div className="relative z-10 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 text-[11px]">
                <span className="px-2.5 py-1 rounded-md bg-[#C9A45C]/20 border border-[#C9A45C]/45 text-[#F4DC94] font-semibold">
                  {categoryLabel}
                </span>
                {video.revelationLabel && (
                  <span className="px-2.5 py-1 rounded-md bg-white/10 text-white/90">
                    {video.revelationLabel}
                    {video.ayahCount ? ` · ${video.ayahCount} آية` : ''}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {video.surahNumber && onOpenSurah && (
                  <button
                    type="button"
                    onClick={() => onOpenSurah(video.surahNumber!)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#144535]/90 hover:bg-[#1A5944] border border-[#C9A45C]/40 text-xs font-medium text-[#F4DC94] transition-colors"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    اقرأ في المصحف
                  </button>
                )}
                {safeAudioUrl && (
                  <a
                    href={safeAudioUrl}
                    download={`${video.id}.mp3`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="تحميل التلاوة MP3"
                    className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white/90 transition-colors"
                  >
                    <Download className="w-4 h-4" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setShowQueue((q) => !q)}
                  title={showQueue ? 'إخفاء القائمة' : 'عرض القائمة'}
                  className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white/90 transition-colors"
                >
                  <ListMusic className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setTheater((t) => !t)}
                  title={theater ? 'إنهاء وضع السينما' : 'وضع السينما الموسّع'}
                  className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white/90 transition-colors"
                >
                  {theater ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Center Surah Display & Animated Golden Equalizer */}
            <div className="relative z-10 my-5 text-center space-y-3">
              <div
                aria-hidden="true"
                className="flex items-end justify-center gap-1.5 h-16 mx-auto"
              >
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
              <h2 className="font-serif-ar text-2xl sm:text-4xl font-bold text-white leading-snug">
                {video.title}
              </h2>
              <p className="text-xs sm:text-sm text-[#E4C98B] font-medium">
                {video.instructor}
              </p>
              {errorMsg && (
                <p className="text-xs text-amber-300 bg-amber-950/50 border border-amber-500/35 rounded-lg px-3 py-1.5 inline-block">
                  {errorMsg}
                </p>
              )}
              {resumePromptSec !== null && (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#144535]/90 border border-[#C9A45C]/45 text-xs">
                  <span>توقفت سابقًا عند {formatSeconds(resumePromptSec)}</span>
                  <button
                    type="button"
                    onClick={() => {
                      seekTo(resumePromptSec);
                      setResumePromptSec(null);
                    }}
                    className="px-2 py-0.5 rounded bg-[#C9A45C] text-[#101714] font-semibold"
                  >
                    استئناف
                  </button>
                  <button
                    type="button"
                    onClick={() => setResumePromptSec(null)}
                    className="text-white/70 hover:text-white"
                    aria-label="تجاهل"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* Bottom Controls & Scrubber */}
            <div className="relative z-10 space-y-3">
              {/* Interactive Progress Bar */}
              <div className="space-y-1">
                <div className="relative h-2 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="absolute inset-y-0 right-0 bg-white/25 transition-all"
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
                    onChange={(e) => seekTo(Number(e.target.value))}
                    aria-label="شريط التقديم والتأخير"
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-white/75 tabular-nums">
                  <span>{formatSeconds(currentTime)}</span>
                  {loopA !== null && loopB !== null && (
                    <span className="text-[#F4DC94] font-semibold">
                      تكرار مقطع: {formatSeconds(loopA)} ← {formatSeconds(loopB)}
                    </span>
                  )}
                  <span>{formatSeconds(duration)}</span>
                </div>
              </div>

              {/* Primary Playback Transport */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!prevItem}
                    onClick={() => prevItem && onSelectVideo(prevItem.id)}
                    aria-label="التلاوة السابقة"
                    className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-35 flex items-center justify-center transition-colors"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => seekTo(currentTime - 10)}
                    aria-label="رجوع 10 ثوانٍ"
                    title="-10 ثانية"
                    className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
                  >
                    <RotateCw className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={togglePlay}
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
                    onClick={() => seekTo(currentTime + 10)}
                    aria-label="تقديم 10 ثوانٍ"
                    title="+10 ثانية"
                    className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={!nextItem}
                    onClick={() => nextItem && onSelectVideo(nextItem.id)}
                    aria-label="التلاوة التالية"
                    className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-35 flex items-center justify-center transition-colors"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>
                </div>

                {/* Secondary Features: Speed, A-B Repeat, Repeat One, Auto-next, Sleep, Volume */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const next = SPEED_OPTIONS[(SPEED_OPTIONS.indexOf(playbackRate) + 1) % SPEED_OPTIONS.length];
                      setPlaybackRate(next);
                    }}
                    title="سرعة التشغيل"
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
                    title="تكرار مقطع محدد للحفظ والمراجعة (أ ← ب)"
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                      loopA !== null
                        ? 'bg-[#C9A45C] text-[#101714]'
                        : 'bg-white/10 hover:bg-white/20 text-white/90'
                    }`}
                  >
                    {loopA === null ? 'A–B' : loopB === null ? 'حدّد ب' : 'إلغاء A–B'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setRepeatOne((r) => !r)}
                    title="تكرار السورة"
                    className={`p-1.5 rounded-lg transition-colors ${
                      repeatOne ? 'bg-[#C9A45C] text-[#101714]' : 'bg-white/10 hover:bg-white/20'
                    }`}
                  >
                    <Repeat className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setAutoNext((a) => !a)}
                    title="تشغيل التلاوة التالية تلقائيًا"
                    className={`px-2 py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
                      autoNext ? 'bg-[#144535] border border-[#C9A45C]/45 text-[#F4DC94]' : 'bg-white/10 text-white/70'
                    }`}
                  >
                    تلقائي
                  </button>

                  <select
                    value={String(sleepChoice)}
                    onChange={(e) => {
                      const v = e.target.value;
                      setSleepChoice(v === 'end' ? 'end' : Number(v));
                    }}
                    aria-label="مؤقت النوم"
                    className="px-2 py-1.5 rounded-lg bg-white/10 text-[11px] text-white border border-white/10 focus:outline-none"
                  >
                    {SLEEP_OPTIONS.map((opt) => (
                      <option key={String(opt.value)} value={String(opt.value)} className="bg-[#101714] text-white">
                        {opt.value === 0 ? 'مؤقت نوم' : opt.label}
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

          {/* Action Strip & Timestamped Notes */}
          <div className="border-t border-white/10 bg-[#0D1713] px-5 py-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleDone}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    isDone
                      ? 'bg-[#2E7D63] text-white'
                      : 'bg-white/10 hover:bg-white/15 text-white/90'
                  }`}
                >
                  {isDone ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Circle className="w-3.5 h-3.5" />}
                  {isDone ? 'تم الاستماع' : 'تحديد كمكتمل'}
                </button>
                {onToggleFavorite && (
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
                )}
                {onShare && (
                  <button
                    type="button"
                    onClick={() =>
                      onShare({
                        kind: 'video',
                        tab: 'videos',
                        title: video.title,
                        subtitle: `${video.instructor} · ${categoryLabel}`,
                        description: video.description,
                        badge: 'تلاوة عالية الجودة من منصة مشكاة',
                        params: { video: video.id },
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white/90 transition-colors"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    مشاركة
                  </button>
                )}
              </div>

              <form onSubmit={handleAddNote} className="flex items-center gap-1.5 flex-1 min-w-[220px] max-w-sm">
                <Bookmark className="w-3.5 h-3.5 text-[#C9A45C] shrink-0" />
                <input
                  type="text"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder={`أضف ملاحظة عند ${formatSeconds(currentTime)}...`}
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
                      onClick={() => seekTo(n.timeSec)}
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

        {/* Interactive Queue Panel */}
        {showQueue && !theater && (
          <aside className="lg:col-span-4 border-t lg:border-t-0 lg:border-r border-white/10 bg-[#0A130F] flex flex-col max-h-[540px]">
            <div className="p-3 border-b border-white/10 space-y-2 shrink-0">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#F4DC94]">قائمة التشغيل ({queue.length})</span>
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
              {filteredQueue.map((item) => {
                const active = item.id === video.id;
                const done = Boolean(completedLessons[item.id]);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectVideo(item.id)}
                    className={`w-full text-right px-3.5 py-2.5 flex items-start gap-2.5 transition-colors ${
                      active ? 'bg-[#144535]/70 text-white' : 'hover:bg-white/5 text-white/80'
                    }`}
                  >
                    <span
                      className={`mt-1 w-2 h-2 rounded-full shrink-0 ${
                        active ? 'bg-[#F4DC94]' : done ? 'bg-[#4BA886]' : 'bg-white/25'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold line-clamp-1">{item.title}</p>
                      <p className="text-[10.5px] text-white/55 truncate mt-0.5">
                        {item.instructor} · {onGetCategoryLabel(item.category)}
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
