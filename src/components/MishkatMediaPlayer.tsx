import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  CheckCircle2,
  Circle,
  Download,
  Headphones,
  Heart,
  ListMusic,
  Loader2,
  Lock,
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

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  setVolume: (vol: number) => void;
  mute: () => void;
  unMute: () => void;
  isMuted: () => boolean;
  setPlaybackRate: (rate: number) => void;
  getPlayerState: () => number;
  unloadModule?: (mod: string) => void;
  destroy: () => void;
}

interface YTNamespace {
  Player: new (
    el: HTMLElement,
    opts: {
      host?: string;
      videoId: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (e: { target: YTPlayerInstance }) => void;
        onStateChange?: (e: { target: YTPlayerInstance; data: number }) => void;
        onError?: () => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState?: {
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
  };
}

type YTWindow = Window & {
  YT?: YTNamespace;
  onYouTubeIframeAPIReady?: () => void;
};

let ytApiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeApi(): Promise<YTNamespace> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('no window'));
  }
  const win = window as YTWindow;
  if (win.YT && win.YT.Player) {
    return Promise.resolve(win.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const prevCallback = win.onYouTubeIframeAPIReady;
    const timeout = window.setTimeout(() => {
      ytApiPromise = null;
      reject(new Error('YT API timeout'));
    }, 9000);

    win.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timeout);
      if (prevCallback) {
        try {
          prevCallback();
        } catch {
          // ignore
        }
      }
      if (win.YT && win.YT.Player) resolve(win.YT);
      else reject(new Error('YT missing'));
    };

    const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
    if (!existing) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        window.clearTimeout(timeout);
        ytApiPromise = null;
        reject(new Error('YT script error'));
      };
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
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
  { delay: '280ms', height: 'h-12' },
  { delay: '390ms', height: 'h-8' },
  { delay: '110ms', height: 'h-11' },
  { delay: '250ms', height: 'h-12' },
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

function detectSurahNumber(item: VideoLessonItem): number | null {
  if (item.surahNumber && item.surahNumber >= 1 && item.surahNumber <= 114) {
    return item.surahNumber;
  }
  const normalizedTitle = normalizeArabicSearch(item.title);
  if (!normalizedTitle.includes('سوره')) return null;
  const ordered = [...ALL_114_SURAHS_META].sort((a, b) => b.name.length - a.name.length);
  for (const s of ordered) {
    if (normalizedTitle.includes(`سوره ${normalizeArabicSearch(s.name)}`)) {
      return s.number;
    }
  }
  return null;
}

/** Octagonal lantern mark used inside the protective Mishkat watermark */
const MishkatSealMark: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M12 2.2 18.8 5.2 21.8 12 18.8 18.8 12 21.8 5.2 18.8 2.2 12 5.2 5.2Z"
      stroke="currentColor"
      strokeWidth="1.5"
    />
    <path
      d="M12 6.8c2.2 2.5 3.1 4.4 3.1 6.1a3.1 3.1 0 1 1-6.2 0c0-1.7.9-3.6 3.1-6.1Z"
      fill="currentColor"
      opacity="0.88"
    />
  </svg>
);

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
  const stageWrapperRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ytMountRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);

  const isAudio = item.sourceType === 'audio';
  const safeYoutubeId = isAudio ? '' : sanitizeYoutubeId(item.youtubeId);
  const safeAudioUrl = isAudio ? sanitizeHttpsUrl(item.audioUrl || '') : '';
  const detectedSurah = useMemo(() => detectSurahNumber(item), [item]);

  // Shared UI state
  const [theater, setTheater] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showQueue, setShowQueue] = useState(true);
  const [queueSearch, setQueueSearch] = useState('');
  const [sleepChoice, setSleepChoice] = useState<number | 'end' | 0>(0);
  const [sleepSecsLeft, setSleepSecsLeft] = useState<number | null>(null);
  const [notes, setNotes] = useState<MediaNoteItem[]>([]);
  const [noteInput, setNoteInput] = useState('');
  const [resumeSec, setResumeSec] = useState<number | null>(null);

  // Unified transport state (drives both MP3Quran & protected YouTube IFrame API)
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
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

  // Video protection states
  const [ytReady, setYtReady] = useState(false);
  const [ytApiFailed, setYtApiFailed] = useState(false);
  const [ytStarted, setYtStarted] = useState(false);
  const [ytFallbackStart, setYtFallbackStart] = useState(0);

  const autoNextRef = useRef(autoNext);
  const repeatOneRef = useRef(repeatOne);
  const sleepChoiceRef = useRef(sleepChoice);
  autoNextRef.current = autoNext;
  repeatOneRef.current = repeatOne;
  sleepChoiceRef.current = sleepChoice;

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
  const nextItemRef = useRef(nextItem);
  nextItemRef.current = nextItem;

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

  // Listen to browser fullscreen changes
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Reset state cleanly on item switch
  useEffect(() => {
    setMediaError(null);
    setCurrentTime(0);
    setDuration(0);
    setBufferedPct(0);
    setLoopA(null);
    setLoopB(null);
    setYtReady(false);
    setYtApiFailed(false);
    setYtStarted(false);
    setYtFallbackStart(0);
    recordVideoHistory(item.id);
    setNotes(readAllNotes()[item.id] || []);
    const saved = readAllPositions()[item.id] || 0;
    setResumeSec(saved >= 15 ? saved : null);
  }, [item.id]);

  // Engine 1: Protected In-Platform Video (YouTube IFrame API with controls=0 + pointer-events-none)
  useEffect(() => {
    if (isAudio || !safeYoutubeId || !ytStarted) {
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // ignore
        }
        ytPlayerRef.current = null;
      }
      if (ytMountRef.current) ytMountRef.current.innerHTML = '';
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    setMediaError(null);
    setYtApiFailed(false);

    loadYouTubeApi()
      .then((YT) => {
        if (cancelled || !ytMountRef.current) return;
        ytMountRef.current.innerHTML = '';
        const mountNode = document.createElement('div');
        mountNode.className = 'w-full h-full';
        ytMountRef.current.appendChild(mountNode);

        const player = new YT.Player(mountNode, {
          host: 'https://www.youtube-nocookie.com',
          videoId: safeYoutubeId,
          playerVars: {
            autoplay: 1,
            controls: 0,
            disablekb: 1,
            fs: 0,
            iv_load_policy: 3,
            modestbranding: 1,
            playsinline: 1,
            rel: 0,
            cc_load_policy: 0,
            hl: 'ar',
            origin: window.location.origin,
            start: ytFallbackStart > 0 ? Math.floor(ytFallbackStart) : 0,
          },
          events: {
            onReady: (e) => {
              if (cancelled) return;
              ytPlayerRef.current = e.target;
              setYtReady(true);
              setIsLoading(false);
              try {
                e.target.unloadModule?.('captions');
                e.target.unloadModule?.('cc');
                e.target.setPlaybackRate(playbackRate);
                e.target.setVolume(Math.round(volume * 100));
                if (muted) e.target.mute();
                else e.target.unMute();
                const d = e.target.getDuration();
                if (Number.isFinite(d) && d > 0) setDuration(d);
                e.target.playVideo();
              } catch {
                // ignore
              }
            },
            onStateChange: (e) => {
              if (cancelled) return;
              const st = e.data;
              if (st === 1) {
                setIsPlaying(true);
                setIsLoading(false);
                try {
                  e.target.unloadModule?.('captions');
                  const d = e.target.getDuration();
                  if (Number.isFinite(d) && d > 0) setDuration(d);
                } catch {
                  // ignore
                }
              } else if (st === 2) {
                setIsPlaying(false);
                setIsLoading(false);
              } else if (st === 3) {
                setIsLoading(true);
              } else if (st === 0) {
                if (repeatOneRef.current) {
                  try {
                    e.target.seekTo(0, true);
                    e.target.playVideo();
                  } catch {
                    // ignore
                  }
                } else if (sleepChoiceRef.current === 'end') {
                  setIsPlaying(false);
                  setSleepChoice(0);
                } else if (autoNextRef.current && nextItemRef.current) {
                  onSelectItem(nextItemRef.current.id);
                } else {
                  setIsPlaying(false);
                }
              }
            },
            onError: () => {
              if (cancelled) return;
              setIsLoading(false);
              setIsPlaying(false);
              setMediaError('تعذّر تشغيل هذا الفيديو داخل المنصة حاليًا. يمكنك اختيار درس آخر من القائمة.');
            },
          },
        });
        ytPlayerRef.current = player;
      })
      .catch(() => {
        if (cancelled) return;
        setIsLoading(false);
        setYtApiFailed(true);
      });

    return () => {
      cancelled = true;
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // ignore
        }
        ytPlayerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAudio, safeYoutubeId, ytStarted, ytFallbackStart]);

  // Poll YouTube player time & duration smoothly
  useEffect(() => {
    if (isAudio || !ytReady || !ytStarted) return;
    const id = window.setInterval(() => {
      const p = ytPlayerRef.current;
      if (!p) return;
      try {
        const t = p.getCurrentTime();
        const d = p.getDuration();
        if (Number.isFinite(t)) {
          setCurrentTime(t);
          if (Math.floor(t) % 5 === 0 && t >= 5) {
            saveVideoPosition(item.id, t, Number.isFinite(d) && d > 0 ? d : undefined);
          }
        }
        if (Number.isFinite(d) && d > 0) setDuration(d);
      } catch {
        // ignore transient player read errors
      }
    }, 450);
    return () => window.clearInterval(id);
  }, [isAudio, ytReady, ytStarted, item.id]);

  // Engine 2: MP3Quran Audio Stream
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!isAudio || !safeAudioUrl) {
      audio.pause();
      audio.src = '';
      if (isAudio) {
        setIsPlaying(false);
        setIsLoading(false);
      }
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

  // Sync speed & volume to active engine
  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = playbackRate;
    if (ytPlayerRef.current) {
      try {
        ytPlayerRef.current.setPlaybackRate(playbackRate);
      } catch {
        // ignore
      }
    }
  }, [playbackRate]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = muted ? 0 : volume;
    if (ytPlayerRef.current) {
      try {
        ytPlayerRef.current.setVolume(Math.round(volume * 100));
        if (muted || volume === 0) ytPlayerRef.current.mute();
        else ytPlayerRef.current.unMute();
      } catch {
        // ignore
      }
    }
  }, [volume, muted]);

  useEffect(() => {
    setVideoPlayingState(isPlaying);
    return () => setVideoPlayingState(false);
  }, [isPlaying]);

  // Sleep timer countdown (works for BOTH video & audio!)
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
          try {
            ytPlayerRef.current?.pauseVideo();
          } catch {
            // ignore
          }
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
    if (isAudio) {
      const audio = audioRef.current;
      if (!audio || !safeAudioUrl) return;
      if (audio.paused) {
        setMediaError(null);
        audio.play().catch(() => setMediaError('تعذّر بدء التشغيل. اضغط تشغيل مرة أخرى.'));
      } else {
        audio.pause();
      }
      return;
    }

    if (!ytStarted) {
      setYtStarted(true);
      return;
    }
    const p = ytPlayerRef.current;
    if (!p) return;
    try {
      const st = p.getPlayerState();
      if (st === 1) p.pauseVideo();
      else p.playVideo();
    } catch {
      // ignore
    }
  }, [isAudio, safeAudioUrl, ytStarted]);

  const seekTo = useCallback(
    (sec: number) => {
      const safe = Math.max(0, Number.isFinite(sec) ? sec : 0);
      if (isAudio) {
        const audio = audioRef.current;
        if (!audio) return;
        const clamped = Math.min(safe, audio.duration || safe);
        audio.currentTime = clamped;
        setCurrentTime(clamped);
        return;
      }
      if (!ytStarted) {
        setYtFallbackStart(safe);
        setYtStarted(true);
        return;
      }
      const p = ytPlayerRef.current;
      if (!p) return;
      try {
        const clamped = duration > 0 ? Math.min(safe, duration) : safe;
        p.seekTo(clamped, true);
        setCurrentTime(clamped);
      } catch {
        // ignore
      }
    },
    [isAudio, ytStarted, duration]
  );

  const toggleFullscreen = useCallback(async () => {
    const el = stageWrapperRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
      } else {
        setTheater((t) => !t);
      }
    } catch {
      setTheater((t) => !t);
    }
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) return;
      if (e.key.toLowerCase() === 'f') {
        setTheater((t) => !t);
      } else if (e.key === ' ' && (isAudio || ytStarted)) {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowRight' && (isAudio || ytReady)) {
        seekTo(currentTime - 10);
      } else if (e.key === 'ArrowLeft' && (isAudio || ytReady)) {
        seekTo(currentTime + 10);
      } else if (e.key.toLowerCase() === 'm') {
        setMuted((m) => !m);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isAudio, ytStarted, ytReady, togglePlay, seekTo, currentTime]);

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
      timeSec: Math.floor(currentTime),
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

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const fallbackEmbedUrl =
    safeYoutubeId && ytApiFailed
      ? `https://www.youtube-nocookie.com/embed/${safeYoutubeId}?rel=0&modestbranding=1&iv_load_policy=3&playsinline=1&hl=ar&autoplay=1${
          ytFallbackStart > 0 ? `&start=${Math.floor(ytFallbackStart)}` : ''
        }`
      : '';

  return (
    <section
      aria-label="مشغل مشكاة المحمي الموحد"
      onContextMenu={(e) => e.preventDefault()}
      className={`select-none rounded-2xl border border-[#CFA95E]/45 bg-[#08100C] text-[#F3EFE7] shadow-[0_28px_70px_-24px_rgba(4,12,9,0.78)] overflow-hidden transition-all ${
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
            setMediaError('تعذّر تشغيل هذه التلاوة حاليًا. جرّب قارئًا آخر أو أعد المحاولة.');
          }
        }}
      />

      {/* Archival Illuminated Header Strip — zero outgoing external links */}
      <div className="px-4 sm:px-5 py-3 bg-[#0B1611] border-b border-[#CFA95E]/20 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#E8CF92] shrink-0">
            <Lock className="w-3.5 h-3.5 text-[#CFA95E]" />
            <span>{isAudio ? 'تلاوة محمية داخل مشكاة' : 'عرض محمي داخل مشكاة'}</span>
          </span>
          <span aria-hidden="true" className="text-white/25 hidden sm:inline">
            ·
          </span>
          <span className="text-[11px] text-white/70 truncate hidden sm:inline">
            {categoryLabel} · {item.instructor}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {detectedSurah && onOpenSurah && (
            <button
              type="button"
              onClick={() => onOpenSurah(detectedSurah)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F382B] hover:bg-[#17513F] border border-[#CFA95E]/45 text-[#F4DC94] text-[11px] font-semibold transition-colors whitespace-nowrap"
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
              title="تحميل التلاوة الصوتية"
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
            >
              <Download className="w-4 h-4" />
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
          {/* Engine 1: Protected In-Platform Video Stage */}
          {!isAudio ? (
            <div ref={stageWrapperRef} className="flex flex-col bg-black relative">
              <div className="relative w-full aspect-video bg-black overflow-hidden">
                {/* Pre-play illuminated cover (prevents any external frame before user clicks) */}
                {!ytStarted && safeYoutubeId && (
                  <button
                    type="button"
                    onClick={() => setYtStarted(true)}
                    className="group absolute inset-0 z-20 w-full h-full flex flex-col items-center justify-center overflow-hidden text-center"
                    aria-label={`تشغيل ${item.title} داخل مشكاة`}
                  >
                    <img
                      src={`https://img.youtube.com/vi/${safeYoutubeId}/hqdefault.jpg`}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover opacity-55 transition-transform duration-700 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#060C09]/92 via-[#07110D]/55 to-[#060C09]/65" />
                    <div className="relative z-10 flex flex-col items-center gap-4 px-5 max-w-xl">
                      <span className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-gradient-to-br from-[#F4DC94] via-[#CFA95E] to-[#9E772E] text-[#09120E] shadow-[0_12px_40px_rgba(207,169,94,0.45)] flex items-center justify-center transition-transform duration-300 group-hover:scale-105">
                        <Play className="w-7 h-7 sm:w-8 sm:h-8 fill-current mr-[-3px]" />
                      </span>
                      <div className="space-y-1">
                        <p className="font-serif-ar text-xl sm:text-2xl font-bold text-[#FAF6EC] leading-snug line-clamp-2">
                          {item.title}
                        </p>
                        <p className="text-xs text-[#E4C98B]">
                          {item.instructor} · تشغيل محمي داخل منصة مشكاة
                        </p>
                      </div>
                    </div>
                  </button>
                )}

                {/* Locked IFrame API container (pointer-events-none prevents ANY exit click!) */}
                {ytStarted && !ytApiFailed && (
                  <div
                    ref={ytMountRef}
                    className="w-full h-full pointer-events-none"
                    aria-hidden="true"
                  />
                )}

                {/* Fallback shielded embed if IFrame API is blocked by browser extension */}
                {ytStarted && ytApiFailed && fallbackEmbedUrl && (
                  <>
                    <iframe
                      src={fallbackEmbedUrl}
                      title={item.title}
                      allow="autoplay; encrypted-media; picture-in-picture"
                      referrerPolicy="strict-origin-when-cross-origin"
                      className="w-full h-full border-0"
                    />
                    {/* Shields top title/share strip & bottom-right external wordmark */}
                    <div
                      className="absolute inset-x-0 top-0 h-14 z-20 bg-gradient-to-b from-[#07100C]/90 via-[#07100C]/55 to-transparent pointer-events-auto"
                      aria-hidden="true"
                    />
                    <div
                      className="absolute bottom-0 left-0 w-36 h-12 z-20 bg-transparent pointer-events-auto"
                      aria-hidden="true"
                    />
                  </>
                )}

                {!safeYoutubeId && (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-6 text-center text-white/75">
                    <Video className="w-8 h-8 text-[#CFA95E]" />
                    <p className="text-sm">تعذّر تحميل هذا الفيديو داخل المنصة.</p>
                  </div>
                )}

                {/* Interactive transparent click shield over active IFrame API video */}
                {ytStarted && !ytApiFailed && (
                  <button
                    type="button"
                    onClick={togglePlay}
                    aria-label={isPlaying ? 'إيقاف مؤقت' : 'استئناف التشغيل'}
                    className="absolute inset-0 z-10 w-full h-full cursor-pointer bg-transparent focus:outline-none"
                  >
                    {isLoading && (
                      <span className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-black/60 backdrop-blur-sm border border-[#CFA95E]/40">
                        <Loader2 className="w-6 h-6 text-[#F4DC94] animate-spin" />
                      </span>
                    )}
                    {!isLoading && !isPlaying && ytReady && (
                      <span className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-[#CFA95E]/92 text-[#0A130F] shadow-xl">
                        <Play className="w-7 h-7 fill-current mr-[-2px]" />
                      </span>
                    )}
                  </button>
                )}

                {/* Archival Corner Protective Watermark (fixed) */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute top-3 right-3 z-30 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#08120E]/68 backdrop-blur-sm border border-[#CFA95E]/35 text-[#F2DC9F] text-[10.5px] font-serif-ar"
                >
                  <MishkatSealMark className="w-3.5 h-3.5 text-[#CFA95E]" />
                  <span>مشكاة · بث محمي</span>
                </div>

                {/* Drifting Subtle Protective Watermark (active during playback) */}
                {ytStarted && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none select-none absolute inset-0 z-20 flex items-center justify-center overflow-hidden"
                  >
                    <div className="mishkat-watermark-drift inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/20 text-[#F5E4B2] text-xs font-serif-ar tracking-wide">
                      <MishkatSealMark className="w-3.5 h-3.5 text-[#E4C98B]" />
                      <span>منصة مشكاة</span>
                    </div>
                  </div>
                )}

                {mediaError && (
                  <div className="absolute inset-x-4 bottom-4 z-30 rounded-lg bg-amber-950/90 border border-amber-400/40 px-3.5 py-2 text-xs text-amber-200 text-center">
                    {mediaError}
                  </div>
                )}
              </div>

              {/* Custom Protected Mishkat Controls Bar (for Video) */}
              {!ytApiFailed && safeYoutubeId && (
                <div className="bg-[#0A1510] border-t border-[#CFA95E]/20 px-4 py-2.5 space-y-2">
                  <div className="relative h-1.5 rounded-full bg-white/15 overflow-hidden">
                    <div
                      className="absolute inset-y-0 right-0 bg-gradient-to-l from-[#F6E2A2] to-[#CFA95E]"
                      style={{ width: `${progressPct}%` }}
                    />
                    <input
                      type="range"
                      min={0}
                      max={duration || 100}
                      step={0.5}
                      value={currentTime}
                      onChange={(e) => seekTo(Number(e.target.value))}
                      aria-label="شريط تقدم الفيديو"
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={!prevItem}
                        onClick={() => prevItem && onSelectItem(prevItem.id)}
                        aria-label="السابق"
                        className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 flex items-center justify-center"
                      >
                        <SkipForward className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => seekTo(currentTime - 10)}
                        aria-label="رجوع 10 ثوانٍ"
                        className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={togglePlay}
                        aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
                        className="w-9 h-9 rounded-full bg-[#CFA95E] hover:bg-[#DFBC74] text-[#0A130F] flex items-center justify-center shadow-md"
                      >
                        {isLoading ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : isPlaying ? (
                          <Pause className="w-4 h-4 fill-current" />
                        ) : (
                          <Play className="w-4 h-4 fill-current mr-[-1px]" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => seekTo(currentTime + 10)}
                        aria-label="تقديم 10 ثوانٍ"
                        className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={!nextItem}
                        onClick={() => nextItem && onSelectItem(nextItem.id)}
                        aria-label="التالي"
                        className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 flex items-center justify-center"
                      >
                        <SkipBack className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-[11px] text-white/75 tabular-nums mr-1">
                        {formatSeconds(currentTime)} / {formatSeconds(duration)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setPlaybackRate(
                            SPEED_OPTIONS[(SPEED_OPTIONS.indexOf(playbackRate) + 1) % SPEED_OPTIONS.length]
                          )
                        }
                        className="px-2 py-1 rounded-md bg-white/10 hover:bg-white/20 text-[11px] font-semibold tabular-nums"
                      >
                        {playbackRate}x
                      </button>
                      <button
                        type="button"
                        onClick={() => setRepeatOne((r) => !r)}
                        title="تكرار الفيديو"
                        className={`p-1.5 rounded-md ${
                          repeatOne ? 'bg-[#CFA95E] text-[#0A130F]' : 'bg-white/10 hover:bg-white/20'
                        }`}
                      >
                        <Repeat className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setAutoNext((a) => !a)}
                        className={`px-2 py-1 rounded-md text-[11px] font-medium ${
                          autoNext
                            ? 'bg-[#0F382B] border border-[#CFA95E]/45 text-[#F4DC94]'
                            : 'bg-white/10 text-white/70'
                        }`}
                      >
                        تلقائي
                      </button>
                      <div className="hidden sm:flex items-center gap-1 bg-white/10 rounded-md px-2 py-1">
                        <button
                          type="button"
                          onClick={() => setMuted((m) => !m)}
                          aria-label={muted ? 'إلغاء الكتم' : 'كتم الصوت'}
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
                          className="w-14 h-1 accent-[#CFA95E] cursor-pointer"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => void toggleFullscreen()}
                        title={isFullscreen ? 'إنهاء ملء الشاشة' : 'ملء الشاشة المحمي'}
                        className="p-1.5 rounded-md bg-white/10 hover:bg-white/20"
                      >
                        {isFullscreen ? (
                          <Minimize2 className="w-3.5 h-3.5" />
                        ) : (
                          <Maximize2 className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Engine 2: Atmospheric MP3Quran Cinema Stage with Protective Watermark */
            <div className="relative min-h-[300px] sm:min-h-[350px] flex flex-col justify-between p-5 sm:p-7 overflow-hidden">
              <img
                src={backdropUrl}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 w-full h-full object-cover opacity-28 scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#060E0A] via-[#0A1611]/78 to-[#0A1611]/55" />

              {/* Fixed archival watermark */}
              <div
                aria-hidden="true"
                className="pointer-events-none select-none absolute top-3.5 right-3.5 z-20 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#08120E]/68 border border-[#CFA95E]/35 text-[#F2DC9F] text-[10.5px] font-serif-ar"
              >
                <MishkatSealMark className="w-3.5 h-3.5 text-[#CFA95E]" />
                <span>مشكاة · بث محمي</span>
              </div>

              <div className="relative z-10 text-center my-auto py-4 space-y-3">
                <div aria-hidden="true" className="flex items-end justify-center gap-1.5 h-16">
                  {EQ_BARS.map((bar, idx) => (
                    <span
                      key={idx}
                      className={`w-1.5 rounded-full bg-gradient-to-t from-[#1E6D51] via-[#CFA95E] to-[#F6E2A2] transition-opacity ${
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
                {mediaError && (
                  <p className="text-xs text-amber-300 bg-amber-950/60 border border-amber-500/35 rounded-lg px-3 py-1.5 inline-block">
                    {mediaError}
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
                      className="absolute inset-y-0 right-0 bg-gradient-to-l from-[#F6E2A2] to-[#CFA95E]"
                      style={{ width: `${progressPct}%` }}
                    />
                    <input
                      type="range"
                      min={0}
                      max={duration || 100}
                      step={0.5}
                      value={currentTime}
                      onChange={(e) => seekTo(Number(e.target.value))}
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
                      onClick={() => seekTo(currentTime - 10)}
                      aria-label="رجوع 10 ثوانٍ"
                      className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
                    >
                      <RotateCw className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={togglePlay}
                      aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل التلاوة'}
                      className="w-12 h-12 rounded-full bg-[#CFA95E] hover:bg-[#DFBC74] text-[#0A130F] flex items-center justify-center shadow-lg transition-transform hover:scale-105 active:scale-95"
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
                          ? 'bg-[#CFA95E] text-[#0A130F]'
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
                        repeatOne ? 'bg-[#CFA95E] text-[#0A130F]' : 'bg-white/10 hover:bg-white/20'
                      }`}
                    >
                      <Repeat className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setAutoNext((a) => !a)}
                      className={`px-2 py-1.5 rounded-lg text-[11px] font-medium ${
                        autoNext
                          ? 'bg-[#0F382B] border border-[#CFA95E]/45 text-[#F4DC94]'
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
                          className="bg-[#0A130F] text-white"
                        >
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    {sleepSecsLeft !== null && (
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#CFA95E]/25 text-[#F4DC94] text-[11px] tabular-nums">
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
                        className="w-16 h-1 accent-[#CFA95E] cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Unified Info & Actions Strip */}
          <div className="border-t border-white/10 bg-[#0C1612] px-4 sm:px-5 py-4 space-y-3">
            {!isAudio && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-white/10">
                <div className="space-y-0.5 min-w-0 flex-1">
                  <h2 className="font-serif-ar text-xl sm:text-2xl font-bold text-white leading-snug">
                    {item.title}
                  </h2>
                  <p className="text-xs text-[#E4C98B]">{item.instructor}</p>
                </div>
                <select
                  value={String(sleepChoice)}
                  onChange={(e) =>
                    setSleepChoice(e.target.value === 'end' ? 'end' : Number(e.target.value))
                  }
                  aria-label="مؤقت النوم"
                  className="px-2.5 py-1.5 rounded-lg bg-white/10 text-[11px] text-white border border-white/10 shrink-0 self-start sm:self-center"
                >
                  {SLEEP_OPTIONS.map((opt) => (
                    <option
                      key={String(opt.value)}
                      value={String(opt.value)}
                      className="bg-[#0A130F] text-white"
                    >
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {resumeSec !== null && (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0F382B]/85 border border-[#CFA95E]/45 text-xs">
                <span>توقفت سابقًا عند {formatSeconds(resumeSec)}</span>
                <button
                  type="button"
                  onClick={() => {
                    seekTo(resumeSec);
                    setResumeSec(null);
                  }}
                  className="px-2 py-0.5 rounded bg-[#CFA95E] text-[#0A130F] font-semibold"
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
                    isDone ? 'bg-[#2C785F] text-white' : 'bg-white/10 hover:bg-white/15 text-white/90'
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
                      ? 'bg-[#CFA95E] text-[#0A130F]'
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
                    مشاركة رابط مشكاة
                  </button>
                )}
              </div>

              <form onSubmit={handleAddNote} className="flex items-center gap-1.5 flex-1 min-w-[220px] max-w-sm">
                <Bookmark className="w-3.5 h-3.5 text-[#CFA95E] shrink-0" />
                <input
                  type="text"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder={`ملاحظة عند ${formatSeconds(currentTime)}...`}
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-white/10 border border-white/10 text-xs text-white placeholder:text-white/45 focus:outline-none focus:ring-1 focus:ring-[#CFA95E]"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1.5 rounded-lg bg-[#CFA95E] text-[#0A130F] text-xs font-semibold shrink-0"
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

        {/* Unified Queue Panel */}
        {showQueue && !theater && (
          <aside className="lg:col-span-4 border-t lg:border-t-0 lg:border-r border-white/10 bg-[#08100C] flex flex-col max-h-[590px]">
            <div className="p-3 border-b border-white/10 space-y-2 shrink-0">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#F4DC94] inline-flex items-center gap-1.5">
                  {isAudio ? <Headphones className="w-3.5 h-3.5" /> : <Video className="w-3.5 h-3.5" />}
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
                  className="w-full pr-8 pl-2.5 py-1.5 rounded-lg bg-white/10 text-xs text-white placeholder:text-white/45 focus:outline-none focus:ring-1 focus:ring-[#CFA95E]"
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
                      active ? 'bg-[#0F382B]/80 text-white' : 'hover:bg-white/5 text-white/80'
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
