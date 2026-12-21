import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  ExternalLink,
  Gauge,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { VideoLessonItem } from '../types/app';

interface YTPlayerInstance {
  destroy: () => void;
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getVolume: () => number;
  setVolume: (vol: number) => void;
  mute: () => void;
  unMute: () => void;
  isMuted: () => boolean;
  setPlaybackRate: (rate: number) => void;
  getPlaybackRate: () => number;
  getPlayerState: () => number;
  getVideoLoadedFraction?: () => number;
  unloadModule?: (moduleName: string) => void;
  setOption?: (moduleName: string, optionName: string, value: unknown) => void;
}

interface YTNamespace {
  Player: new (
    element: HTMLElement | string,
    options: {
      height?: string;
      width?: string;
      videoId: string;
      host?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: { target: YTPlayerInstance }) => void;
        onStateChange?: (event: { data: number; target: YTPlayerInstance }) => void;
        onApiChange?: (event: { target: YTPlayerInstance }) => void;
        onError?: (event: { data: number }) => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState: {
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

export interface VideoTimestampNote {
  id: string;
  timeSec: number;
  text: string;
  createdAt: number;
}

interface ReligiousVideoPlayerProps {
  video: VideoLessonItem;
  queue: VideoLessonItem[];
  categoryLabel: string;
  isDone: boolean;
  onToggleDone: () => void;
  onSelectVideo: (id: string) => void;
  onGetCategoryLabel: (cat: VideoLessonItem['category']) => string;
  completedLessons: Record<string, boolean>;
}

const POS_STORAGE_KEY = 'mishkat_video_pos_v1';
const NOTES_STORAGE_KEY = 'mishkat_video_notes_v1';
const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 1.75, 2];
const SLEEP_OPTIONS: { label: string; value: number | 'end' | 0 }[] = [
  { label: 'إيقاف المؤقت', value: 0 },
  { label: '15 دقيقة', value: 15 },
  { label: '30 دقيقة', value: 30 },
  { label: '45 دقيقة', value: 45 },
  { label: '60 دقيقة', value: 60 },
  { label: 'عند نهاية الدرس', value: 'end' },
];

let ytApiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeApi(): Promise<YTNamespace> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('no window'));
  }
  if (window.YT && window.YT.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const prevCallback = window.onYouTubeIframeAPIReady;
    const timeout = window.setTimeout(() => {
      reject(new Error('YouTube API timeout'));
    }, 12000);

    window.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timeout);
      if (prevCallback) {
        try {
          prevCallback();
        } catch {
          // ignore
        }
      }
      if (window.YT) {
        resolve(window.YT);
      } else {
        reject(new Error('YouTube API missing'));
      }
    };

    const existingScript = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
    if (!existingScript) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        window.clearTimeout(timeout);
        ytApiPromise = null;
        reject(new Error('Failed to load YouTube API'));
      };
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

function disableYouTubeCaptions(player: YTPlayerInstance | null | undefined) {
  if (!player) return;
  try {
    player.unloadModule?.('captions');
  } catch {
    // ignore
  }
  try {
    player.unloadModule?.('cc');
  } catch {
    // ignore
  }
  try {
    player.setOption?.('captions', 'track', {});
  } catch {
    // ignore
  }
  try {
    player.setOption?.('cc', 'track', {});
  } catch {
    // ignore
  }
}

function formatSeconds(sec: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(sec) ? sec : 0));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function readPositions(): Record<string, number> {
  try {
    const raw = localStorage.getItem(POS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function savePosition(videoId: string, timeSec: number) {
  try {
    const map = readPositions();
    if (timeSec < 5) {
      delete map[videoId];
    } else {
      map[videoId] = Math.floor(timeSec);
    }
    localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

function readAllNotes(): Record<string, VideoTimestampNote[]> {
  try {
    const raw = localStorage.getItem(NOTES_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, VideoTimestampNote[]>) : {};
  } catch {
    return {};
  }
}

function saveVideoNotes(videoId: string, items: VideoTimestampNote[]) {
  try {
    const all = readAllNotes();
    if (items.length === 0) {
      delete all[videoId];
    } else {
      all[videoId] = items.slice(0, 40);
    }
    localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // ignore
  }
}

const CornerOrnament: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 36 36"
    fill="none"
    aria-hidden="true"
    className={`w-6 h-6 pointer-events-none select-none ${className}`}
  >
    <path
      d="M2 34V10C2 5.58 5.58 2 10 2H34"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
    <path
      d="M7 22V12C7 9.24 9.24 7 12 7H22"
      stroke="currentColor"
      strokeWidth="1"
      strokeOpacity="0.6"
      strokeLinecap="round"
    />
    <circle cx="11" cy="11" r="1.6" fill="currentColor" />
  </svg>
);

export const ReligiousVideoPlayer: React.FC<ReligiousVideoPlayerProps> = ({
  video,
  queue,
  categoryLabel,
  isDone,
  onToggleDone,
  onSelectVideo,
  onGetCategoryLabel,
  completedLessons,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const playerHostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const lastSavedSecRef = useRef(0);
  const sleepTimerModeRef = useRef<number | 'end' | 0>(0);

  const [hasStarted, setHasStarted] = useState(false);
  const [playerReady, setPlayerReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [embedError, setEmbedError] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [loadedFraction, setLoadedFraction] = useState(0);
  const [volume, setVolume] = useState(100);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [autoNext, setAutoNext] = useState(true);
  const [theaterMode, setTheaterMode] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const [showSleepMenu, setShowSleepMenu] = useState(false);
  const [sleepMode, setSleepMode] = useState<number | 'end' | 0>(0);
  const [sleepRemainingSec, setSleepRemainingSec] = useState(0);
  const [savedResumeSec, setSavedResumeSec] = useState(0);
  const [copiedLink, setCopiedLink] = useState(false);
  const [sideTab, setSideTab] = useState<'queue' | 'notes'>('queue');
  const [notes, setNotes] = useState<VideoTimestampNote[]>([]);
  const [noteDraft, setNoteDraft] = useState('');
  const [seekFeedback, setSeekFeedback] = useState<'back' | 'fwd' | null>(null);

  const currentIndex = useMemo(
    () => queue.findIndex((item) => item.id === video.id),
    [queue, video.id]
  );
  const prevVideo = currentIndex > 0 ? queue[currentIndex - 1] : null;
  const nextVideo =
    currentIndex >= 0 && currentIndex < queue.length - 1 ? queue[currentIndex + 1] : null;

  useEffect(() => {
    sleepTimerModeRef.current = sleepMode;
  }, [sleepMode]);

  // Reset per-video state when active video changes
  useEffect(() => {
    const pos = readPositions()[video.id] || 0;
    setSavedResumeSec(pos);
    setNotes(readAllNotes()[video.id] || []);
    setNoteDraft('');
    setEmbedError(false);
    setCurrentTime(0);
    setDuration(0);
    setLoadedFraction(0);
    setIsPlaying(false);
    setIsBuffering(false);
    setPlayerReady(false);
    setShowSpeedMenu(false);
    setShowSleepMenu(false);
    lastSavedSecRef.current = 0;
  }, [video.id]);

  // Track fullscreen changes
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Sleep countdown timer
  useEffect(() => {
    if (typeof sleepMode !== 'number' || sleepMode <= 0) {
      setSleepRemainingSec(0);
      return;
    }
    setSleepRemainingSec(sleepMode * 60);
    const interval = window.setInterval(() => {
      setSleepRemainingSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          playerRef.current?.pauseVideo();
          setSleepMode(0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [sleepMode]);

  const handleVideoEnded = useCallback(() => {
    savePosition(video.id, 0);
    setSavedResumeSec(0);
    if (!isDone) {
      onToggleDone();
    }
    if (sleepTimerModeRef.current === 'end') {
      setSleepMode(0);
      return;
    }
    if (autoNext && nextVideo) {
      setHasStarted(true);
      onSelectVideo(nextVideo.id);
    }
  }, [autoNext, isDone, nextVideo, onSelectVideo, onToggleDone, video.id]);

  const handleVideoEndedRef = useRef(handleVideoEnded);
  useEffect(() => {
    handleVideoEndedRef.current = handleVideoEnded;
  }, [handleVideoEnded]);

  // Initialize YouTube IFrame Player once user starts playback
  useEffect(() => {
    if (!hasStarted || !playerHostRef.current) return;

    let cancelled = false;
    const mountContainer = playerHostRef.current;
    mountContainer.innerHTML = '';
    const innerTarget = document.createElement('div');
    mountContainer.appendChild(innerTarget);

    loadYouTubeApi()
      .then((YT) => {
        if (cancelled) return;
        const startAt = readPositions()[video.id] || 0;
        playerRef.current = new YT.Player(innerTarget, {
          width: '100%',
          height: '100%',
          videoId: video.youtubeId,
          host: 'https://www.youtube-nocookie.com',
          playerVars: {
            autoplay: 1,
            controls: 0,
            rel: 0,
            modestbranding: 1,
            iv_load_policy: 3,
            cc_load_policy: 0,
            playsinline: 1,
            fs: 0,
            hl: 'ar',
            ...(startAt >= 5 ? { start: startAt } : {}),
            origin: window.location.origin,
          },
          events: {
            onReady: (event) => {
              if (cancelled) return;
              const p = event.target;
              disableYouTubeCaptions(p);
              setPlayerReady(true);
              setDuration(p.getDuration() || 0);
              p.setVolume(volume);
              if (muted) p.mute();
              if (speed !== 1) p.setPlaybackRate(speed);
              try {
                p.playVideo();
              } catch {
                // autoplay policy may keep paused until click
              }
            },
            onApiChange: (event) => {
              if (cancelled) return;
              disableYouTubeCaptions(event.target);
            },
            onStateChange: (event) => {
              if (cancelled) return;
              const state = event.data;
              if (state === YT.PlayerState.PLAYING) {
                disableYouTubeCaptions(event.target);
                setIsPlaying(true);
                setIsBuffering(false);
                setDuration(event.target.getDuration() || 0);
              } else if (state === YT.PlayerState.PAUSED) {
                setIsPlaying(false);
                setIsBuffering(false);
              } else if (state === YT.PlayerState.BUFFERING) {
                setIsBuffering(true);
              } else if (state === YT.PlayerState.ENDED) {
                setIsPlaying(false);
                setIsBuffering(false);
                handleVideoEndedRef.current();
              }
            },
            onError: () => {
              if (cancelled) return;
              setEmbedError(true);
              setIsPlaying(false);
              setIsBuffering(false);
            },
          },
        });
      })
      .catch(() => {
        if (!cancelled) {
          setEmbedError(true);
        }
      });

    return () => {
      cancelled = true;
      try {
        playerRef.current?.destroy();
      } catch {
        // ignore
      }
      playerRef.current = null;
    };
    // Intentionally re-create only when hasStarted or youtubeId changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasStarted, video.youtubeId, video.id]);

  // Poll current playback time cleanly while ready
  useEffect(() => {
    if (!playerReady || !hasStarted) return;
    const timer = window.setInterval(() => {
      const p = playerRef.current;
      if (!p) return;
      try {
        const t = p.getCurrentTime() || 0;
        const d = p.getDuration() || 0;
        setCurrentTime(t);
        if (d > 0) setDuration(d);
        if (typeof p.getVideoLoadedFraction === 'function') {
          setLoadedFraction(p.getVideoLoadedFraction() || 0);
        }
        if (Math.abs(t - lastSavedSecRef.current) >= 5 && d > 0 && t < d - 10) {
          lastSavedSecRef.current = t;
          savePosition(video.id, t);
        }
      } catch {
        // ignore transient player read issues
      }
    }, 500);
    return () => window.clearInterval(timer);
  }, [hasStarted, playerReady, video.id]);

  const togglePlay = useCallback(() => {
    if (!hasStarted) {
      setHasStarted(true);
      return;
    }
    const p = playerRef.current;
    if (!p) return;
    if (isPlaying) {
      p.pauseVideo();
    } else {
      p.playVideo();
    }
  }, [hasStarted, isPlaying]);

  const seekBy = useCallback(
    (delta: number) => {
      const p = playerRef.current;
      if (!p || !playerReady) return;
      const target = Math.max(0, Math.min(duration || 99999, (p.getCurrentTime() || 0) + delta));
      p.seekTo(target, true);
      setCurrentTime(target);
      setSeekFeedback(delta < 0 ? 'back' : 'fwd');
      window.setTimeout(() => setSeekFeedback(null), 550);
    },
    [duration, playerReady]
  );

  const handleSeekInput = (val: number) => {
    setCurrentTime(val);
    playerRef.current?.seekTo(val, true);
  };

  const handleVolumeChange = (val: number) => {
    setVolume(val);
    const p = playerRef.current;
    if (p) {
      p.setVolume(val);
      if (val === 0) {
        p.mute();
        setMuted(true);
      } else {
        p.unMute();
        setMuted(false);
      }
    } else {
      setMuted(val === 0);
    }
  };

  const toggleMute = useCallback(() => {
    const p = playerRef.current;
    if (!p) {
      setMuted((m) => !m);
      return;
    }
    if (muted) {
      p.unMute();
      setMuted(false);
      if (volume === 0) {
        p.setVolume(70);
        setVolume(70);
      }
    } else {
      p.mute();
      setMuted(true);
    }
  }, [muted, volume]);

  const handleSpeedSelect = (rate: number) => {
    setSpeed(rate);
    setShowSpeedMenu(false);
    playerRef.current?.setPlaybackRate(rate);
  };

  const toggleFullscreen = useCallback(() => {
    const el = stageRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      el.requestFullscreen?.().catch(() => {});
    }
  }, []);

  // Keyboard shortcuts while playing (ignore inputs/textareas)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!hasStarted) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        seekBy(10);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        seekBy(-10);
      } else if (e.key.toLowerCase() === 'm') {
        toggleMute();
      } else if (e.key.toLowerCase() === 'f') {
        toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hasStarted, seekBy, toggleFullscreen, toggleMute, togglePlay]);

  const handleCopyVideoLink = () => {
    const url = `https://www.youtube.com/watch?v=${video.youtubeId}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    const text = noteDraft.trim() || `نقطة مهمة عند الدقيقة ${formatSeconds(currentTime)}`;
    const nextItem: VideoTimestampNote = {
      id: `n_${Date.now()}`,
      timeSec: Math.floor(currentTime),
      text: text.slice(0, 240),
      createdAt: Date.now(),
    };
    const nextList = [...notes, nextItem].sort((a, b) => a.timeSec - b.timeSec);
    setNotes(nextList);
    saveVideoNotes(video.id, nextList);
    setNoteDraft('');
  };

  const handleDeleteNote = (noteId: string) => {
    const nextList = notes.filter((n) => n.id !== noteId);
    setNotes(nextList);
    saveVideoNotes(video.id, nextList);
  };

  const handleJumpToNote = (sec: number) => {
    if (!hasStarted) {
      savePosition(video.id, sec);
      setHasStarted(true);
      return;
    }
    playerRef.current?.seekTo(sec, true);
    playerRef.current?.playVideo();
    setCurrentTime(sec);
  };

  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const loadedPercent = Math.min(100, loadedFraction * 100);

  return (
    <section
      className={`rounded-2xl border border-[#C9A45C]/45 dark:border-[#C9A45C]/35 bg-[#FEFDF9] dark:bg-[#131C18] overflow-hidden transition-all ${
        theaterMode ? 'ring-2 ring-[#C9A45C]/35' : ''
      }`}
    >
      {/* Top Serene Scholarly Ribbon */}
      <div className="px-5 py-2.5 border-b border-[#E5DFD3] dark:border-[#24322B] bg-gradient-to-l from-[#144535] via-[#10382B] to-[#0D2E23] text-[#FBF9F4] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-quran text-base text-[#E2C27D] shrink-0">
            بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
          </span>
          <span className="hidden sm:inline text-[#C9A45C]/50">|</span>
          <span className="hidden sm:inline text-[11px] text-[#DCE5DF] truncate">
            {categoryLabel} · {video.durationLabel}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0 text-[11px]">
          <button
            type="button"
            onClick={() => setAutoNext((v) => !v)}
            className={`px-2.5 py-1 rounded border transition-colors ${
              autoNext
                ? 'border-[#C9A45C] bg-[#C9A45C]/20 text-[#F4DDA8]'
                : 'border-white/20 text-[#DCE5DF] hover:border-white/40'
            }`}
          >
            التالي تلقائياً: {autoNext ? 'مفعّل' : 'متوقف'}
          </button>
          <button
            type="button"
            onClick={() => setTheaterMode((v) => !v)}
            className="hidden lg:inline-flex px-2.5 py-1 rounded border border-white/20 text-[#DCE5DF] hover:border-[#C9A45C] hover:text-[#F4DDA8] transition-colors"
          >
            {theaterMode ? 'الوضع العادي' : 'وضع التركيز'}
          </button>
        </div>
      </div>

      {/* Main Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Player Column */}
        <div className={theaterMode ? 'lg:col-span-12' : 'lg:col-span-8'}>
          <div
            ref={stageRef}
            className="relative bg-[#070D0A] w-full flex flex-col justify-between select-none"
          >
            {/* Video Canvas */}
            <div className="relative aspect-video w-full overflow-hidden bg-[#09120E]">
              {/* Subtle Corner Ornaments */}
              <CornerOrnament className="absolute top-3 right-3 text-[#C9A45C]/55 z-20" />
              <CornerOrnament className="absolute top-3 left-3 -scale-x-100 text-[#C9A45C]/55 z-20" />

              {/* YouTube API Mount */}
              <div
                ref={playerHostRef}
                className={`absolute inset-0 w-full h-full [&_iframe]:w-full [&_iframe]:h-full [&_iframe]:border-0 ${
                  hasStarted && !embedError ? 'block' : 'hidden'
                }`}
              />

              {/* Clickable transparent shield to toggle play/pause cleanly */}
              {hasStarted && !embedError && (
                <button
                  type="button"
                  aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
                  onClick={togglePlay}
                  className="absolute inset-0 z-10 cursor-pointer bg-transparent focus:outline-none"
                />
              )}

              {/* Seek ±10s visual feedback */}
              {seekFeedback && (
                <div className="absolute inset-0 z-20 pointer-events-none flex items-center justify-center">
                  <div className="px-4 py-2 rounded-full bg-black/75 border border-[#C9A45C]/50 text-[#F4DDA8] text-xs font-semibold inline-flex items-center gap-1.5 tabular-nums">
                    {seekFeedback === 'back' ? (
                      <>
                        <RotateCcw className="w-4 h-4" />
                        تراجع 10 ثوانٍ
                      </>
                    ) : (
                      <>
                        <RotateCw className="w-4 h-4" />
                        تقديم 10 ثوانٍ
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Buffering spinner */}
              {hasStarted && isBuffering && !embedError && (
                <div className="absolute inset-0 z-20 pointer-events-none flex items-center justify-center bg-black/25">
                  <div className="w-11 h-11 rounded-full border-2 border-[#C9A45C]/30 border-t-[#C9A45C] animate-spin" />
                </div>
              )}

              {/* Serene Poster Cover before playback */}
              {!hasStarted && !embedError && (
                <div className="absolute inset-0 z-20">
                  <img
                    src={`https://img.youtube.com/vi/${video.youtubeId}/hqdefault.jpg`}
                    alt={video.title}
                    className="w-full h-full object-cover scale-[1.02]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#06110C]/95 via-[#0B1D16]/55 to-[#06110C]/50" />

                  <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center gap-4">
                    <button
                      type="button"
                      onClick={() => setHasStarted(true)}
                      aria-label="تشغيل الدرس"
                      className="group relative w-20 h-20 rounded-full bg-[#144535]/90 hover:bg-[#144535] border-2 border-[#C9A45C] text-[#FBF9F4] flex items-center justify-center transition-transform hover:scale-105 shadow-xl"
                    >
                      <Play className="w-8 h-8 fill-current mr-[-3px] text-[#F4DDA8]" />
                    </button>

                    <div className="max-w-lg space-y-1.5">
                      <p className="text-[11px] font-medium text-[#E2C27D]">
                        {video.instructor}
                      </p>
                      <h2 className="font-serif-ar text-xl sm:text-2xl font-bold text-white leading-snug drop-shadow">
                        {video.title}
                      </h2>
                      {savedResumeSec >= 5 && (
                        <button
                          type="button"
                          onClick={() => setHasStarted(true)}
                          className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#C9A45C] text-[#101714] text-xs font-semibold tabular-nums hover:bg-[#D9B773] transition-colors"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          استكمال المشاهدة من {formatSeconds(savedResumeSec)}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Embed Fallback Error */}
              {embedError && (
                <div className="absolute inset-0 z-30 flex flex-col items-center justify-center p-6 text-center bg-[#09120E] text-[#FBF9F4] gap-4">
                  <img
                    src={`https://img.youtube.com/vi/${video.youtubeId}/hqdefault.jpg`}
                    alt=""
                    className="absolute inset-0 w-full h-full object-cover opacity-20"
                  />
                  <div className="relative z-10 space-y-3 max-w-md">
                    <p className="font-serif-ar text-xl font-bold text-[#F4DDA8]">
                      هذا الدرس متاح للمشاهدة المباشرة على YouTube
                    </p>
                    <p className="text-xs text-[#DCE5DF] leading-relaxed">
                      قام مالك الفيديو بتعطيل التضمين الخارجي أو تعذّر تحميل المشغّل حالياً.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      <a
                        href={`https://www.youtube.com/watch?v=${video.youtubeId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#C9A45C] text-[#101714] text-xs font-semibold hover:bg-[#D9B773]"
                      >
                        <ExternalLink className="w-4 h-4" />
                        فتح الدرس على YouTube
                      </a>
                      {nextVideo && (
                        <button
                          type="button"
                          onClick={() => {
                            setEmbedError(false);
                            onSelectVideo(nextVideo.id);
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-white/25 text-xs text-white hover:bg-white/10"
                        >
                          الدرس التالي
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Custom Serene Control Deck */}
            <div className="bg-[#0B1712] border-t border-[#C9A45C]/30 px-4 py-3 space-y-2.5 text-[#F2EFE9]">
              {/* Progress Scrub Bar */}
              <div className="flex items-center gap-3" dir="ltr">
                <span className="text-[11px] tabular-nums text-[#C9A45C] w-12 text-center shrink-0">
                  {formatSeconds(currentTime)}
                </span>

                <div className="relative flex-1 h-4 flex items-center group">
                  <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
                    <div
                      className="h-full bg-white/20 transition-all"
                      style={{ width: `${loadedPercent}%` }}
                    />
                  </div>
                  <div
                    className="absolute left-0 h-1.5 rounded-full bg-gradient-to-r from-[#2E7D63] to-[#C9A45C] pointer-events-none"
                    style={{ width: `${progressPercent}%` }}
                  />
                  {/* Bookmark markers on scrub bar */}
                  {duration > 0 &&
                    notes.map((n) => {
                      const pct = Math.max(0, Math.min(100, (n.timeSec / duration) * 100));
                      return (
                        <span
                          key={n.id}
                          title={`${formatSeconds(n.timeSec)} — ${n.text}`}
                          className="absolute w-1.5 h-3 -translate-x-1/2 rounded-full bg-[#F4DDA8] pointer-events-none"
                          style={{ left: `${pct}%` }}
                        />
                      );
                    })}
                  <input
                    type="range"
                    min={0}
                    max={duration > 0 ? duration : 100}
                    step={1}
                    value={duration > 0 ? currentTime : 0}
                    disabled={!playerReady || duration <= 0}
                    onChange={(e) => handleSeekInput(Number(e.target.value))}
                    aria-label="شريط التقدم"
                    className="absolute inset-0 w-full opacity-0 cursor-pointer disabled:cursor-default"
                  />
                </div>

                <span className="text-[11px] tabular-nums text-[#A9B1A9] w-12 text-center shrink-0">
                  {duration > 0 ? formatSeconds(duration) : '--:--'}
                </span>
              </div>

              {/* Control Buttons Row */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                {/* Transport Controls */}
                <div className="flex items-center gap-1 sm:gap-1.5">
                  <button
                    type="button"
                    onClick={() => prevVideo && onSelectVideo(prevVideo.id)}
                    disabled={!prevVideo}
                    aria-label="الدرس السابق"
                    title="الدرس السابق"
                    className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#DCE5DF] hover:bg-white/10 disabled:opacity-30 transition-colors"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => seekBy(-10)}
                    disabled={!playerReady}
                    aria-label="رجوع 10 ثوانٍ"
                    title="رجوع 10 ثوانٍ"
                    className="h-8 px-2 rounded-lg inline-flex items-center gap-1 text-[11px] text-[#DCE5DF] hover:bg-white/10 disabled:opacity-35 transition-colors tabular-nums"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>10</span>
                  </button>

                  <button
                    type="button"
                    onClick={togglePlay}
                    aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
                    className="w-10 h-10 rounded-full bg-[#C9A45C] hover:bg-[#D9B773] text-[#0B1712] inline-flex items-center justify-center transition-colors shadow"
                  >
                    {isPlaying ? (
                      <Pause className="w-4 h-4 fill-current" />
                    ) : (
                      <Play className="w-4 h-4 fill-current mr-[-2px]" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => seekBy(10)}
                    disabled={!playerReady}
                    aria-label="تقديم 10 ثوانٍ"
                    title="تقديم 10 ثوانٍ"
                    className="h-8 px-2 rounded-lg inline-flex items-center gap-1 text-[11px] text-[#DCE5DF] hover:bg-white/10 disabled:opacity-35 transition-colors tabular-nums"
                  >
                    <span>10</span>
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => nextVideo && onSelectVideo(nextVideo.id)}
                    disabled={!nextVideo}
                    aria-label="الدرس التالي"
                    title="الدرس التالي"
                    className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#DCE5DF] hover:bg-white/10 disabled:opacity-30 transition-colors"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>
                </div>

                {/* Utility Controls */}
                <div className="flex items-center gap-1.5 relative">
                  {/* Volume */}
                  <div className="hidden sm:flex items-center gap-1.5 pl-1">
                    <button
                      type="button"
                      onClick={toggleMute}
                      aria-label={muted ? 'إلغاء كتم الصوت' : 'كتم الصوت'}
                      className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#DCE5DF] hover:bg-white/10 transition-colors"
                    >
                      {muted || volume === 0 ? (
                        <VolumeX className="w-4 h-4 text-[#C9A45C]" />
                      ) : (
                        <Volume2 className="w-4 h-4" />
                      )}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={muted ? 0 : volume}
                      onChange={(e) => handleVolumeChange(Number(e.target.value))}
                      aria-label="مستوى الصوت"
                      className="w-16 accent-[#C9A45C] cursor-pointer"
                    />
                  </div>

                  {/* Playback Speed */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => {
                        setShowSpeedMenu((v) => !v);
                        setShowSleepMenu(false);
                      }}
                      className="h-8 px-2.5 rounded-lg border border-white/15 hover:border-[#C9A45C]/60 inline-flex items-center gap-1 text-[11px] font-medium text-[#DCE5DF] tabular-nums"
                      title="سرعة التشغيل"
                    >
                      <Gauge className="w-3.5 h-3.5 text-[#C9A45C]" />
                      <span>{speed}×</span>
                    </button>
                    {showSpeedMenu && (
                      <div className="absolute bottom-10 left-0 z-40 w-28 rounded-xl border border-[#C9A45C]/40 bg-[#0F1F18] p-1 shadow-xl space-y-0.5">
                        {SPEED_OPTIONS.map((rate) => (
                          <button
                            key={rate}
                            type="button"
                            onClick={() => handleSpeedSelect(rate)}
                            className={`w-full text-center py-1.5 rounded-lg text-xs tabular-nums transition-colors ${
                              speed === rate
                                ? 'bg-[#C9A45C] text-[#0B1712] font-semibold'
                                : 'text-[#DCE5DF] hover:bg-white/10'
                            }`}
                          >
                            {rate}×
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Sleep Timer */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => {
                        setShowSleepMenu((v) => !v);
                        setShowSpeedMenu(false);
                      }}
                      className={`h-8 px-2.5 rounded-lg border inline-flex items-center gap-1 text-[11px] font-medium tabular-nums transition-colors ${
                        sleepMode !== 0
                          ? 'border-[#C9A45C] bg-[#C9A45C]/20 text-[#F4DDA8]'
                          : 'border-white/15 hover:border-[#C9A45C]/60 text-[#DCE5DF]'
                      }`}
                      title="مؤقت الإيقاف التلقائي"
                    >
                      <Moon className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">
                        {sleepMode === 'end'
                          ? 'آخر الدرس'
                          : sleepRemainingSec > 0
                            ? formatSeconds(sleepRemainingSec)
                            : 'مؤقت'}
                      </span>
                    </button>
                    {showSleepMenu && (
                      <div className="absolute bottom-10 left-0 z-40 w-40 rounded-xl border border-[#C9A45C]/40 bg-[#0F1F18] p-1 shadow-xl space-y-0.5">
                        <p className="px-2.5 py-1 text-[10px] text-[#C9A45C]">
                          إيقاف الدرس تلقائياً
                        </p>
                        {SLEEP_OPTIONS.map((opt) => (
                          <button
                            key={String(opt.value)}
                            type="button"
                            onClick={() => {
                              setSleepMode(opt.value);
                              setShowSleepMenu(false);
                            }}
                            className={`w-full text-right px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                              sleepMode === opt.value
                                ? 'bg-[#C9A45C] text-[#0B1712] font-semibold'
                                : 'text-[#DCE5DF] hover:bg-white/10'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Quick Bookmark Current Time */}
                  <button
                    type="button"
                    onClick={() => {
                      setSideTab('notes');
                      if (!noteDraft.trim() && currentTime >= 1) {
                        setNoteDraft(`فائدة عند ${formatSeconds(currentTime)}`);
                      }
                    }}
                    title="حفظ فائدة بالوقت الحالي"
                    className="h-8 px-2.5 rounded-lg border border-white/15 hover:border-[#C9A45C]/60 inline-flex items-center gap-1 text-[11px] text-[#DCE5DF]"
                  >
                    <Bookmark className="w-3.5 h-3.5 text-[#C9A45C]" />
                    <span className="hidden md:inline">فائدة</span>
                  </button>

                  {/* Fullscreen */}
                  <button
                    type="button"
                    onClick={toggleFullscreen}
                    aria-label={isFullscreen ? 'إنهاء ملء الشاشة' : 'ملء الشاشة'}
                    className="w-8 h-8 rounded-lg border border-white/15 hover:border-[#C9A45C]/60 inline-flex items-center justify-center text-[#DCE5DF]"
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
          </div>

          {/* Below-Player Lesson Summary & Action Strip */}
          <div className="p-5 sm:p-6 border-t lg:border-t-0 border-[#E5DFD3] dark:border-[#24322B] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                <p className="text-xs font-medium text-[#8A6A2F] dark:text-[#C9A45C]">
                  {categoryLabel} · {video.durationLabel}
                  {video.isDynamic ? ' · مضاف من الإدارة' : ''}
                </p>
                <h2 className="font-serif-ar text-2xl sm:text-3xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] leading-snug">
                  {video.title}
                </h2>
                <p className="text-xs font-semibold text-[#144535] dark:text-[#A9C9BC]">
                  {video.instructor}
                </p>
              </div>

              <button
                type="button"
                onClick={onToggleDone}
                className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-medium transition-colors shrink-0 ${
                  isDone
                    ? 'bg-[#144535] text-white dark:bg-[#2E7D63]'
                    : 'border border-[#144535] text-[#144535] hover:bg-[#144535]/5 dark:border-[#C9A45C] dark:text-[#C9A45C] dark:hover:bg-[#C9A45C]/10'
                }`}
              >
                {isDone ? <CheckCircle2 className="w-4 h-4" /> : <Circle className="w-4 h-4" />}
                {isDone ? 'تمت مشاهدة الدرس' : 'تحديد كمكتمل'}
              </button>
            </div>

            {video.description && (
              <p className="text-sm leading-relaxed text-[#5C615B] dark:text-[#A9B1A9]">
                {video.description}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E5DFD3] dark:border-[#24322B] text-xs">
              <p className="text-[11px] text-[#5C615B] dark:text-[#A9B1A9]">
                اختصارات لوحة المفاتيح: المسافة تشغيل/إيقاف · الأسهم ±10ث · M كتم · F ملء الشاشة
              </p>
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={handleCopyVideoLink}
                  className="inline-flex items-center gap-1.5 text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#144535] dark:hover:text-[#C9A45C]"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedLink ? 'تم نسخ الرابط' : 'نسخ الرابط'}
                </button>
                <a
                  href={`https://www.youtube.com/watch?v=${video.youtubeId}`}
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
        </div>

        {/* Side Panel: Up Next Queue & Timestamped Study Notes */}
        <aside
          className={`${
            theaterMode
              ? 'lg:col-span-12 border-t'
              : 'lg:col-span-4 border-t lg:border-t-0 lg:border-r'
          } border-[#E5DFD3] dark:border-[#24322B] bg-[#FAF7F0] dark:bg-[#101814] flex flex-col`}
        >
          <div className="grid grid-cols-2 border-b border-[#E5DFD3] dark:border-[#24322B]">
            <button
              type="button"
              onClick={() => setSideTab('queue')}
              className={`py-3 text-xs font-semibold transition-colors ${
                sideTab === 'queue'
                  ? 'bg-white dark:bg-[#17211C] text-[#144535] dark:text-[#E2C27D] border-b-2 border-[#144535] dark:border-[#C9A45C]'
                  : 'text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#1B1E1C] dark:hover:text-[#F2EFE9]'
              }`}
            >
              قائمة التشغيل ({queue.length})
            </button>
            <button
              type="button"
              onClick={() => setSideTab('notes')}
              className={`py-3 text-xs font-semibold transition-colors ${
                sideTab === 'notes'
                  ? 'bg-white dark:bg-[#17211C] text-[#144535] dark:text-[#E2C27D] border-b-2 border-[#144535] dark:border-[#C9A45C]'
                  : 'text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#1B1E1C] dark:hover:text-[#F2EFE9]'
              }`}
            >
              فوائد وعلامات ({notes.length})
            </button>
          </div>

          {sideTab === 'queue' ? (
            <div className="p-3 space-y-2 max-h-[470px] overflow-y-auto">
              {queue.map((item, idx) => {
                const active = item.id === video.id;
                const watched = Boolean(completedLessons[item.id]);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setHasStarted(true);
                      onSelectVideo(item.id);
                    }}
                    className={`w-full text-right flex items-start gap-2.5 p-2 rounded-xl border transition-colors ${
                      active
                        ? 'border-[#144535] dark:border-[#C9A45C] bg-white dark:bg-[#1B2721]'
                        : 'border-transparent hover:border-[#E5DFD3] dark:hover:border-[#28362F] hover:bg-white/70 dark:hover:bg-[#17211C]'
                    }`}
                  >
                    <div className="relative w-24 aspect-video rounded-lg overflow-hidden bg-[#1C2722] shrink-0">
                      <img
                        src={`https://img.youtube.com/vi/${item.youtubeId}/hqdefault.jpg`}
                        alt={item.title}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/75 text-[10px] text-white tabular-nums">
                        {idx + 1}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-[11px] text-[#8A6A2F] dark:text-[#C9A45C] flex items-center justify-between gap-1">
                        <span className="truncate">{onGetCategoryLabel(item.category)}</span>
                        {watched && <CheckCircle2 className="w-3 h-3 shrink-0 text-[#144535] dark:text-[#84C9AF]" />}
                      </p>
                      <p className="text-xs font-semibold text-[#1B1E1C] dark:text-[#F2EFE9] line-clamp-2 leading-snug">
                        {item.title}
                      </p>
                      <p className="text-[10px] text-[#5C615B] dark:text-[#A9B1A9] truncate">
                        {item.instructor}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="p-4 flex flex-col gap-4 max-h-[470px] overflow-y-auto">
              <form onSubmit={handleAddNote} className="space-y-2">
                <div className="flex items-center justify-between text-[11px] text-[#5C615B] dark:text-[#A9B1A9]">
                  <span>تدوين فائدة عند الدقيقة</span>
                  <span className="font-semibold text-[#144535] dark:text-[#C9A45C] tabular-nums">
                    {formatSeconds(currentTime)}
                  </span>
                </div>
                <textarea
                  rows={2}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  maxLength={240}
                  placeholder="اكتب الفائدة أو الآية أو القاعدة المذكورة في هذا الموضع..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#17211C] text-[#1B1E1C] dark:text-[#F2EFE9] focus:outline-none focus:ring-2 focus:ring-[#144535]/35"
                />
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-medium"
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  حفظ الفائدة مع الوقت
                </button>
              </form>

              {notes.length === 0 ? (
                <p className="text-xs text-center text-[#5C615B] dark:text-[#A9B1A9] py-6 leading-relaxed">
                  لم تحفظ فوائد لهذا الدرس بعد. أثناء المشاهدة اكتب أي ملاحظة وسيُحفظ موضعها الزمني تلقائياً للرجوع إليها بضغطة واحدة.
                </p>
              ) : (
                <div className="space-y-2">
                  {notes.map((n) => (
                    <div
                      key={n.id}
                      className="rounded-lg border border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#17211C] p-3 flex items-start justify-between gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => handleJumpToNote(n.timeSec)}
                        className="text-right space-y-1 flex-1 min-w-0"
                      >
                        <span className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded bg-[#144535]/10 dark:bg-[#C9A45C]/15 text-[#144535] dark:text-[#E2C27D] tabular-nums">
                          {formatSeconds(n.timeSec)}
                        </span>
                        <p className="text-xs text-[#1B1E1C] dark:text-[#F2EFE9] leading-relaxed">
                          {n.text}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteNote(n.id)}
                        aria-label="حذف الفائدة"
                        className="text-[#8E948E] hover:text-red-600 dark:hover:text-red-400 p-1 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </aside>
      </div>
    </section>
  );
};
