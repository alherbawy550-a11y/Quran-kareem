import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Circle,
  Columns2,
  Gauge,
  Headphones,
  Heart,
  ListVideo,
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
import { VideoLessonItem } from '../types/app';
import { FEATURED_IMAGE_PATHS } from '../lib/quranApi';
import { setVideoPlayingState } from '../lib/prayerAlerts';
import { safeJsonParse, sanitizeYoutubeId } from '../lib/security';
import { MishkatShareTarget } from '../lib/shareHelper';
import {
  normalizeArabicSearch,
  recordVideoHistory,
  saveVideoPosition,
} from '../lib/videoLibrary';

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
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  onSelectVideo: (id: string) => void;
  onGetCategoryLabel: (cat: VideoLessonItem['category']) => string;
  completedLessons: Record<string, boolean>;
  onShare?: (target: MishkatShareTarget) => void;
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
    const parsed = safeJsonParse<unknown>(localStorage.getItem(POS_STORAGE_KEY), {});
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, number>;
    }
    return {};
  } catch {
    return {};
  }
}

function savePosition(videoId: string, timeSec: number, durationSec?: number) {
  saveVideoPosition(videoId, timeSec, durationSec);
}

function readAllNotes(): Record<string, VideoTimestampNote[]> {
  try {
    const parsed = safeJsonParse<unknown>(localStorage.getItem(NOTES_STORAGE_KEY), {});
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, VideoTimestampNote[]>;
    }
    return {};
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

export const ReligiousVideoPlayer: React.FC<ReligiousVideoPlayerProps> = ({
  video,
  queue,
  categoryLabel,
  isDone,
  onToggleDone,
  isFavorite = false,
  onToggleFavorite,
  onSelectVideo,
  onGetCategoryLabel,
  completedLessons,
  onShare,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const playerHostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const lastSavedSecRef = useRef(0);
  const sleepTimerModeRef = useRef<number | 'end' | 0>(0);
  const hideControlsTimerRef = useRef<number | null>(null);
  const activeItemRef = useRef<HTMLButtonElement | null>(null);

  const safeVideoId = useMemo(() => sanitizeYoutubeId(video.youtubeId), [video.youtubeId]);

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
  const [loopOne, setLoopOne] = useState(false);
  const [audioOnlyDim, setAudioOnlyDim] = useState(false);
  const [theaterMode, setTheaterMode] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const [showSleepMenu, setShowSleepMenu] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [sleepMode, setSleepMode] = useState<number | 'end' | 0>(0);
  const [sleepRemainingSec, setSleepRemainingSec] = useState(0);
  const [savedResumeSec, setSavedResumeSec] = useState(0);
  const [sideTab, setSideTab] = useState<'queue' | 'notes'>('queue');
  const [queueFilter, setQueueFilter] = useState('');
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

  const queueCompletedCount = useMemo(
    () => queue.filter((item) => Boolean(completedLessons[item.id])).length,
    [queue, completedLessons]
  );
  const queueProgressPct = queue.length > 0 ? Math.round((queueCompletedCount / queue.length) * 100) : 0;

  const filteredQueue = useMemo(() => {
    const q = normalizeArabicSearch(queueFilter);
    if (!q) return queue;
    return queue.filter((item) => {
      const hay = normalizeArabicSearch(
        `${item.title} ${item.instructor} ${item.durationLabel} ${onGetCategoryLabel(item.category)}`
      );
      return hay.includes(q);
    });
  }, [queue, queueFilter, onGetCategoryLabel]);

  // Keep global video playing flag synced so Salawat reminders can honor pauseDuringVideo
  useEffect(() => {
    setVideoPlayingState(isPlaying);
    return () => setVideoPlayingState(false);
  }, [isPlaying]);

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
    setControlsVisible(true);
    lastSavedSecRef.current = 0;
  }, [video.id]);

  // Keep active episode scrolled smoothly into view inside side queue
  useEffect(() => {
    if (sideTab !== 'queue' || !activeItemRef.current) return;
    activeItemRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [video.id, sideTab]);

  // Auto-hide controls gently during active playback
  const revealControlsTemporarily = useCallback(() => {
    setControlsVisible(true);
    if (hideControlsTimerRef.current) {
      window.clearTimeout(hideControlsTimerRef.current);
    }
    if (isPlaying && !showSpeedMenu && !showSleepMenu) {
      hideControlsTimerRef.current = window.setTimeout(() => {
        setControlsVisible(false);
      }, 3200);
    }
  }, [isPlaying, showSpeedMenu, showSleepMenu]);

  useEffect(() => {
    if (!isPlaying || showSpeedMenu || showSleepMenu || !hasStarted || embedError) {
      setControlsVisible(true);
      if (hideControlsTimerRef.current) {
        window.clearTimeout(hideControlsTimerRef.current);
      }
      return;
    }
    revealControlsTemporarily();
    return () => {
      if (hideControlsTimerRef.current) {
        window.clearTimeout(hideControlsTimerRef.current);
      }
    };
  }, [isPlaying, showSpeedMenu, showSleepMenu, hasStarted, embedError, revealControlsTemporarily]);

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
    if (loopOne && playerRef.current) {
      playerRef.current.seekTo(0, true);
      playerRef.current.playVideo();
      setCurrentTime(0);
      return;
    }
    savePosition(video.id, 0);
    setSavedResumeSec(0);
    if (!isDone) {
      onToggleDone();
    }
    if (sleepTimerModeRef.current === 'end') {
      setSleepMode(0);
      setAudioOnlyDim(false);
      return;
    }
    if (autoNext && nextVideo) {
      setHasStarted(true);
      onSelectVideo(nextVideo.id);
    }
  }, [autoNext, isDone, loopOne, nextVideo, onSelectVideo, onToggleDone, video.id]);

  const handleVideoEndedRef = useRef(handleVideoEnded);
  useEffect(() => {
    handleVideoEndedRef.current = handleVideoEnded;
  }, [handleVideoEnded]);

  // Initialize YouTube IFrame Player once user starts playback
  useEffect(() => {
    if (!hasStarted || !playerHostRef.current) return;
    if (!safeVideoId) {
      setEmbedError(true);
      return;
    }

    let cancelled = false;
    const mountContainer = playerHostRef.current;
    mountContainer.replaceChildren();
    const innerTarget = document.createElement('div');
    mountContainer.appendChild(innerTarget);

    loadYouTubeApi()
      .then((YT) => {
        if (cancelled) return;
        const startAt = readPositions()[video.id] || 0;
        playerRef.current = new YT.Player(innerTarget, {
          width: '100%',
          height: '100%',
          videoId: safeVideoId,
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
                recordVideoHistory(video.id);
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
    // Intentionally re-create only when hasStarted or video ID changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasStarted, safeVideoId, video.id]);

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
          savePosition(video.id, t, d);
        }
      } catch {
        // ignore transient player read issues
      }
    }, 450);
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
    revealControlsTemporarily();
  }, [hasStarted, isPlaying, revealControlsTemporarily]);

  const seekBy = useCallback(
    (delta: number) => {
      const p = playerRef.current;
      if (!p || !playerReady) return;
      const target = Math.max(0, Math.min(duration || 99999, (p.getCurrentTime() || 0) + delta));
      p.seekTo(target, true);
      setCurrentTime(target);
      setSeekFeedback(delta < 0 ? 'back' : 'fwd');
      revealControlsTemporarily();
      window.setTimeout(() => setSeekFeedback(null), 550);
    },
    [duration, playerReady, revealControlsTemporarily]
  );

  const handleSeekInput = (val: number) => {
    setCurrentTime(val);
    playerRef.current?.seekTo(val, true);
    revealControlsTemporarily();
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

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    const text = noteDraft.trim() || `فائدة عند الدقيقة ${formatSeconds(currentTime)}`;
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
    revealControlsTemporarily();
  };

  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const loadedPercent = Math.min(100, loadedFraction * 100);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Main Cinema Player Column */}
      <div className={`${theaterMode ? 'lg:col-span-12' : 'lg:col-span-8'} space-y-4`}>
        <div
          ref={stageRef}
          onMouseMove={revealControlsTemporarily}
          onMouseLeave={() => {
            if (isPlaying && !showSpeedMenu && !showSleepMenu) setControlsVisible(false);
          }}
          className={`relative aspect-video w-full overflow-hidden rounded-2xl bg-[#070E0B] border border-[#243830] shadow-[0_24px_60px_-24px_rgba(8,26,19,0.55)] select-none group ${
            isFullscreen ? 'rounded-none border-0 h-screen aspect-auto' : ''
          }`}
        >
          {/* YouTube API Mount */}
          <div
            ref={playerHostRef}
            className={`absolute inset-0 w-full h-full [&_iframe]:w-full [&_iframe]:h-full [&_iframe]:border-0 ${
              hasStarted && !embedError ? 'block' : 'hidden'
            }`}
          />

          {/* Transparent click layer to toggle play/pause cleanly */}
          {hasStarted && !embedError && (
            <button
              type="button"
              aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
              onClick={togglePlay}
              onDoubleClick={toggleFullscreen}
              className="absolute inset-0 z-10 cursor-pointer bg-transparent focus:outline-none"
            />
          )}

          {/* Subtle center pause indicator when paused after start */}
          {hasStarted && !isPlaying && !isBuffering && !embedError && (
            <div className="absolute inset-0 z-10 pointer-events-none flex items-center justify-center bg-black/25 transition-opacity">
              <div className="w-16 h-16 rounded-full bg-[#0C1D16]/75 backdrop-blur-md border border-[#C9A45C]/60 flex items-center justify-center shadow-2xl">
                <Play className="w-7 h-7 fill-current text-[#F4DDA8] mr-[-2px]" />
              </div>
            </div>
          )}

          {/* Seek ±10s visual feedback */}
          {seekFeedback && (
            <div className="absolute inset-0 z-20 pointer-events-none flex items-center justify-center">
              <div className="px-4 py-2 rounded-full bg-black/75 backdrop-blur-md border border-[#C9A45C]/45 text-[#F4DDA8] text-xs font-semibold inline-flex items-center gap-1.5 tabular-nums">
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
              <div className="w-11 h-11 rounded-full border-2 border-white/20 border-t-[#C9A45C] animate-spin" />
            </div>
          )}

          {/* Calm Audio / Sleep Screen Overlay (keeps audio playing without bright glare) */}
          {hasStarted && audioOnlyDim && !embedError && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center p-6 text-center bg-[radial-gradient(circle_at_50%_30%,#173B2E_0%,#0A1511_65%,#050A08_100%)] text-[#F2EFE9]">
              <div className="space-y-3 max-w-md">
                <div className="w-16 h-16 mx-auto rounded-full bg-[#C9A45C]/15 border border-[#C9A45C]/45 flex items-center justify-center">
                  <Moon className="w-7 h-7 text-[#E4C98B]" />
                </div>
                <p className="text-[11px] font-medium text-[#E4C98B]">
                  وضع الاستماع الهادئ قبل النوم · {categoryLabel}
                </p>
                <h3 className="font-serif-ar text-xl sm:text-2xl font-bold text-white leading-snug">
                  {video.title}
                </h3>
                <p className="text-xs text-[#C8D4CE]">{video.instructor}</p>
                {sleepRemainingSec > 0 && (
                  <p className="text-xs text-[#E4C98B] tabular-nums">
                    إيقاف تلقائي بعد {formatSeconds(sleepRemainingSec)}
                  </p>
                )}
                <div className="flex items-center justify-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={togglePlay}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C9A45C] text-[#0B1712] text-xs font-semibold hover:bg-[#DBB976]"
                  >
                    {isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                    {isPlaying ? 'إيقاف مؤقت' : 'استكمال الاستماع'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAudioOnlyDim(false)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-white/25 text-xs text-white hover:bg-white/10"
                  >
                    إظهار الصورة
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Serene Cinema Poster Cover before start */}
          {!hasStarted && !embedError && (
            <div className="absolute inset-0 z-20 overflow-hidden">
              <img
                src={FEATURED_IMAGE_PATHS.lanternNight}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-35 scale-105 blur-[1px]"
              />
              {safeVideoId && (
                <img
                  src={`https://img.youtube.com/vi/${safeVideoId}/hqdefault.jpg`}
                  alt={video.title}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover opacity-65 mix-blend-luminosity sm:mix-blend-normal"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#06110C]/95 via-[#071510]/60 to-[#06110C]/45" />

              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center gap-4">
                <button
                  type="button"
                  onClick={() => setHasStarted(true)}
                  aria-label="تشغيل الدرس"
                  className="w-20 h-20 rounded-full bg-white/15 hover:bg-[#144535]/90 backdrop-blur-md border border-[#E2C27D]/70 text-[#FBF9F4] flex items-center justify-center transition-all duration-300 hover:scale-105 shadow-[0_14px_38px_rgba(0,0,0,0.45)]"
                >
                  <Play className="w-8 h-8 fill-current mr-[-3px] text-[#F4DDA8]" />
                </button>

                <div className="max-w-xl space-y-1.5">
                  <p className="text-[11px] font-medium text-[#E2C27D] tracking-wide">
                    {categoryLabel} · {video.instructor} · {video.durationLabel}
                  </p>
                  <h2 className="font-serif-ar text-xl sm:text-3xl font-bold text-white leading-snug drop-shadow-md">
                    {video.title}
                  </h2>
                  {savedResumeSec >= 5 && (
                    <button
                      type="button"
                      onClick={() => setHasStarted(true)}
                      className="mt-2 inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#C9A45C] text-[#0D1A14] text-xs font-semibold tabular-nums hover:bg-[#DBB976] transition-colors shadow-lg"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      استكمال من {formatSeconds(savedResumeSec)}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Embed Fallback Error — strictly inside platform */}
          {embedError && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center p-6 text-center bg-[#09120E] text-[#FBF9F4] gap-4">
              <img
                src={FEATURED_IMAGE_PATHS.lanternNight}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 w-full h-full object-cover opacity-20"
              />
              <div className="relative z-10 space-y-3 max-w-md">
                <p className="font-serif-ar text-xl font-bold text-[#F4DDA8]">
                  تعذّر تشغيل هذا الدرس حالياً داخل المنصة
                </p>
                <p className="text-xs text-[#DCE5DF] leading-relaxed">
                  يمكنك إعادة المحاولة أو الانتقال إلى الدرس التالي من قائمة التشغيل.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEmbedError(false);
                      setHasStarted(false);
                      window.setTimeout(() => setHasStarted(true), 80);
                    }}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#C9A45C] text-[#101714] text-xs font-semibold hover:bg-[#DBB976]"
                  >
                    <RotateCcw className="w-4 h-4" />
                    إعادة المحاولة
                  </button>
                  {nextVideo && (
                    <button
                      type="button"
                      onClick={() => {
                        setEmbedError(false);
                        onSelectVideo(nextVideo.id);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-white/25 text-xs text-white hover:bg-white/10"
                    >
                      الدرس التالي
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Auto-Hiding Frosted Floating Control Deck */}
          {hasStarted && !embedError && (
            <div
              className={`absolute inset-x-0 bottom-0 z-20 p-3 sm:p-4 bg-gradient-to-t from-black/90 via-black/55 to-transparent transition-opacity duration-300 ${
                controlsVisible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
              }`}
            >
              <div className="rounded-xl bg-[#0B1712]/75 backdrop-blur-md border border-white/12 px-3 sm:px-4 py-2.5 space-y-2 text-[#F2EFE9]">
                {/* Slim Gold-Emerald Scrub Bar */}
                <div className="flex items-center gap-3" dir="ltr">
                  <span className="text-[11px] tabular-nums text-[#E2C27D] w-11 text-center shrink-0">
                    {formatSeconds(currentTime)}
                  </span>

                  <div className="relative flex-1 h-4 flex items-center">
                    <div className="w-full h-1 rounded-full bg-white/20 overflow-hidden">
                      <div
                        className="h-full bg-white/30 transition-all"
                        style={{ width: `${loadedPercent}%` }}
                      />
                    </div>
                    <div
                      className="absolute left-0 h-1 rounded-full bg-gradient-to-r from-[#349473] to-[#E2C27D] pointer-events-none"
                      style={{ width: `${progressPercent}%` }}
                    />
                    <span
                      className="absolute w-3 h-3 -translate-x-1/2 rounded-full bg-[#F4DDA8] shadow pointer-events-none transition-transform group-hover:scale-110"
                      style={{ left: `${progressPercent}%` }}
                    />
                    {duration > 0 &&
                      notes.map((n) => {
                        const pct = Math.max(0, Math.min(100, (n.timeSec / duration) * 100));
                        return (
                          <span
                            key={n.id}
                            title={`${formatSeconds(n.timeSec)} — ${n.text}`}
                            className="absolute w-1 h-2.5 -translate-x-1/2 rounded-full bg-white pointer-events-none"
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

                  <span className="text-[11px] tabular-nums text-white/75 w-11 text-center shrink-0">
                    {duration > 0 ? formatSeconds(duration) : '--:--'}
                  </span>
                </div>

                {/* Controls Row */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {/* Transport Controls */}
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => prevVideo && onSelectVideo(prevVideo.id)}
                      disabled={!prevVideo}
                      aria-label="الدرس السابق"
                      title="الدرس السابق"
                      className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-white/85 hover:bg-white/10 disabled:opacity-30 transition-colors"
                    >
                      <SkipForward className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => seekBy(-10)}
                      disabled={!playerReady}
                      aria-label="رجوع 10 ثوانٍ"
                      className="h-8 px-1.5 rounded-lg inline-flex items-center gap-0.5 text-[11px] text-white/85 hover:bg-white/10 disabled:opacity-35 tabular-nums"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>10</span>
                    </button>

                    <button
                      type="button"
                      onClick={togglePlay}
                      aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
                      className="w-9 h-9 rounded-full bg-[#C9A45C] hover:bg-[#DBB976] text-[#0B1712] inline-flex items-center justify-center transition-colors shadow"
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
                      className="h-8 px-1.5 rounded-lg inline-flex items-center gap-0.5 text-[11px] text-white/85 hover:bg-white/10 disabled:opacity-35 tabular-nums"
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
                      className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-white/85 hover:bg-white/10 disabled:opacity-30 transition-colors"
                    >
                      <SkipBack className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Utility Controls */}
                  <div className="flex items-center gap-1 relative">
                    <div className="hidden sm:flex items-center gap-1.5 pl-1">
                      <button
                        type="button"
                        onClick={toggleMute}
                        aria-label={muted ? 'إلغاء كتم الصوت' : 'كتم الصوت'}
                        className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-white/85 hover:bg-white/10"
                      >
                        {muted || volume === 0 ? (
                          <VolumeX className="w-4 h-4 text-[#E2C27D]" />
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

                    {/* Speed */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => {
                          setShowSpeedMenu((v) => !v);
                          setShowSleepMenu(false);
                        }}
                        className="h-8 px-2 rounded-lg hover:bg-white/10 inline-flex items-center gap-1 text-[11px] font-medium text-white/90 tabular-nums"
                        title="سرعة التشغيل"
                      >
                        <Gauge className="w-3.5 h-3.5 text-[#E2C27D]" />
                        <span>{speed}×</span>
                      </button>
                      {showSpeedMenu && (
                        <div className="absolute bottom-10 left-0 z-40 w-24 rounded-xl border border-white/15 bg-[#0D1A14]/95 backdrop-blur-lg p-1 shadow-2xl space-y-0.5">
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
                        className={`h-8 px-2 rounded-lg inline-flex items-center gap-1 text-[11px] font-medium tabular-nums transition-colors ${
                          sleepMode !== 0
                            ? 'bg-[#C9A45C]/25 text-[#F4DDA8]'
                            : 'text-white/90 hover:bg-white/10'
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
                        <div className="absolute bottom-10 left-0 z-40 w-36 rounded-xl border border-white/15 bg-[#0D1A14]/95 backdrop-blur-lg p-1 shadow-2xl space-y-0.5">
                          <p className="px-2.5 py-1 text-[10px] text-[#E2C27D]">
                            إيقاف تلقائي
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

                    {/* Single Loop Toggle */}
                    <button
                      type="button"
                      onClick={() => setLoopOne((v) => !v)}
                      title={loopOne ? 'إيقاف تكرار المقطع' : 'تكرار هذا المقطع'}
                      aria-label={loopOne ? 'إيقاف التكرار' : 'تكرار المقطع'}
                      className={`w-8 h-8 rounded-lg inline-flex items-center justify-center transition-colors ${
                        loopOne ? 'bg-[#C9A45C]/25 text-[#F4DDA8]' : 'text-white/85 hover:bg-white/10'
                      }`}
                    >
                      <Repeat className="w-3.5 h-3.5" />
                    </button>

                    {/* Calm Audio / Sleep Screen Toggle */}
                    <button
                      type="button"
                      onClick={() => setAudioOnlyDim((v) => !v)}
                      title={audioOnlyDim ? 'إظهار الفيديو' : 'وضع الاستماع الهادئ (تعتيم الشاشة قبل النوم)'}
                      aria-label="وضع الاستماع الهادئ"
                      className={`w-8 h-8 rounded-lg inline-flex items-center justify-center transition-colors ${
                        audioOnlyDim ? 'bg-[#C9A45C]/25 text-[#F4DDA8]' : 'text-white/85 hover:bg-white/10'
                      }`}
                    >
                      <Headphones className="w-3.5 h-3.5" />
                    </button>

                    {/* Theater Toggle */}
                    <button
                      type="button"
                      onClick={() => setTheaterMode((v) => !v)}
                      title={theaterMode ? 'إظهار القائمة الجانبية' : 'وضع السينما العريض'}
                      aria-label={theaterMode ? 'الوضع العادي' : 'وضع السينما'}
                      className={`hidden lg:inline-flex w-8 h-8 rounded-lg items-center justify-center transition-colors ${
                        theaterMode ? 'bg-[#C9A45C]/25 text-[#F4DDA8]' : 'text-white/85 hover:bg-white/10'
                      }`}
                    >
                      <Columns2 className="w-3.5 h-3.5" />
                    </button>

                    {/* Fullscreen */}
                    <button
                      type="button"
                      onClick={toggleFullscreen}
                      aria-label={isFullscreen ? 'إنهاء ملء الشاشة' : 'ملء الشاشة'}
                      className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-white/85 hover:bg-white/10"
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
          )}
        </div>

        {/* Clean Info Card Below Cinema Stage */}
        <div className="rounded-2xl border border-[#E5DFD3] dark:border-[#24322B] bg-white dark:bg-[#17211C] p-5 sm:p-6 space-y-4">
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

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onToggleDone}
                className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium transition-colors ${
                  isDone
                    ? 'bg-[#144535] text-white dark:bg-[#2E7D63]'
                    : 'border border-[#144535] text-[#144535] hover:bg-[#144535]/5 dark:border-[#C9A45C] dark:text-[#C9A45C] dark:hover:bg-[#C9A45C]/10'
                }`}
              >
                {isDone ? <CheckCircle2 className="w-4 h-4" /> : <Circle className="w-4 h-4" />}
                {isDone ? 'مكتمل' : 'تحديد كمكتمل'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setSideTab('notes');
                  if (!noteDraft.trim() && currentTime >= 1) {
                    setNoteDraft(`فائدة عند ${formatSeconds(currentTime)}`);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#E5DFD3] dark:border-[#2C3E36] text-xs text-[#1B1E1C] dark:text-[#E8E4DC] hover:bg-[#F3EFE6] dark:hover:bg-[#1E2B25] transition-colors"
              >
                <Bookmark className="w-3.5 h-3.5 text-[#8A6A2F] dark:text-[#C9A45C]" />
                حفظ فائدة
              </button>

              {onToggleFavorite && (
                <button
                  type="button"
                  onClick={onToggleFavorite}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs font-medium transition-colors ${
                    isFavorite
                      ? 'border-[#C9A45C] bg-[#C9A45C]/15 text-[#7A5C24] dark:text-[#F4DDA8]'
                      : 'border-[#E5DFD3] dark:border-[#2C3E36] text-[#1B1E1C] dark:text-[#E8E4DC] hover:bg-[#F3EFE6] dark:hover:bg-[#1E2B25]'
                  }`}
                >
                  <Heart className={`w-3.5 h-3.5 ${isFavorite ? 'fill-current text-[#8A6A2F] dark:text-[#E4C98B]' : ''}`} />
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
                      badge: 'درس مرئي داخل منصة مشكاة',
                      params: { video: video.id },
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#C9A45C]/60 bg-[#C9A45C]/10 hover:bg-[#C9A45C]/20 text-xs font-medium text-[#7A5C24] dark:text-[#E4C98B] transition-colors"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  مشاركة من مشكاة
                </button>
              )}
            </div>
          </div>

          {video.description && (
            <p className="text-sm leading-relaxed text-[#5C615B] dark:text-[#A9B1A9]">
              {video.description}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E5DFD3] dark:border-[#24322B] text-[11px] text-[#5C615B] dark:text-[#A9B1A9]">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setAutoNext((v) => !v)}
                className={`font-medium transition-colors ${
                  autoNext
                    ? 'text-[#144535] dark:text-[#84C9AF]'
                    : 'text-[#5C615B] dark:text-[#A9B1A9]'
                }`}
              >
                التشغيل التلقائي للتالي: {autoNext ? 'مفعّل' : 'متوقف'}
              </button>
              <span className="hidden sm:inline opacity-40">·</span>
              <span className="hidden sm:inline">مسافة: تشغيل/إيقاف · الأسهم: ±10ث · F: ملء الشاشة</span>
            </div>
            <span className="font-medium text-[#144535] dark:text-[#A9C9BC]">
              مشاهدة داخلية آمنة عبر منصة مشكاة
            </span>
          </div>
        </div>
      </div>

      {/* Overhauled Modern Side Playlist Panel */}
      <aside
        className={`${
          theaterMode ? 'lg:col-span-12' : 'lg:col-span-4'
        } rounded-2xl border border-[#E5DFD3] dark:border-[#24322B] bg-white dark:bg-[#17211C] overflow-hidden flex flex-col`}
      >
        {/* Top Segmented Tabs + Progress Bar */}
        <div className="p-3.5 border-b border-[#E5DFD3] dark:border-[#24322B] space-y-3 bg-[#FAF7F0] dark:bg-[#131C18]">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#EFEAE0] dark:bg-[#0E1612]">
            <button
              type="button"
              onClick={() => setSideTab('queue')}
              className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                sideTab === 'queue'
                  ? 'bg-white dark:bg-[#1B2922] text-[#144535] dark:text-[#E2C27D] shadow-sm'
                  : 'text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#1B1E1C] dark:hover:text-[#F2EFE9]'
              }`}
            >
              <ListVideo className="w-3.5 h-3.5" />
              القائمة ({queue.length})
            </button>
            <button
              type="button"
              onClick={() => setSideTab('notes')}
              className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                sideTab === 'notes'
                  ? 'bg-white dark:bg-[#1B2922] text-[#144535] dark:text-[#E2C27D] shadow-sm'
                  : 'text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#1B1E1C] dark:hover:text-[#F2EFE9]'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              فوائدي ({notes.length})
            </button>
          </div>

          {sideTab === 'queue' && (
            <>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#5C615B] dark:text-[#A9B1A9]">تقدمك في القائمة</span>
                  <span className="font-semibold text-[#144535] dark:text-[#E2C27D] tabular-nums">
                    {queueCompletedCount} / {queue.length} ({queueProgressPct}%)
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#E5DFD3] dark:bg-[#24322B] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-l from-[#C9A45C] to-[#144535] dark:to-[#2E7D63] transition-all duration-500"
                    style={{ width: `${queueProgressPct}%` }}
                  />
                </div>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#5C615B] dark:text-[#A9B1A9] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={queueFilter}
                  onChange={(e) => setQueueFilter(e.target.value)}
                  placeholder="ابحث داخل القائمة..."
                  className="w-full pr-8 pl-7 py-2 text-xs rounded-lg border border-[#E5DFD3] dark:border-[#28362F] bg-white dark:bg-[#101814] text-[#1B1E1C] dark:text-[#F2EFE9] focus:outline-none focus:ring-2 focus:ring-[#144535]/35"
                />
                {queueFilter && (
                  <button
                    type="button"
                    onClick={() => setQueueFilter('')}
                    aria-label="مسح البحث"
                    className="absolute left-2 top-1/2 -translate-y-1/2 text-[#5C615B] hover:text-[#1B1E1C] dark:hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        {sideTab === 'queue' ? (
          <div className="p-2.5 space-y-1.5 max-h-[540px] overflow-y-auto">
            {filteredQueue.length === 0 ? (
              <p className="text-center text-xs text-[#5C615B] dark:text-[#A9B1A9] py-10">
                لا توجد مقاطع مطابقة للبحث داخل القائمة.
              </p>
            ) : (
              filteredQueue.map((item) => {
                const active = item.id === video.id;
                const watched = Boolean(completedLessons[item.id]);
                const thumbId = sanitizeYoutubeId(item.youtubeId);
                return (
                  <button
                    key={item.id}
                    ref={active ? activeItemRef : undefined}
                    type="button"
                    onClick={() => {
                      setHasStarted(true);
                      onSelectVideo(item.id);
                    }}
                    className={`w-full text-right flex items-center gap-3 p-2 rounded-xl border transition-all relative overflow-hidden ${
                      active
                        ? 'border-[#144535]/50 dark:border-[#C9A45C]/60 bg-[#144535]/[0.06] dark:bg-[#2E7D63]/18 shadow-sm'
                        : 'border-transparent hover:bg-[#FAF7F0] dark:hover:bg-[#1C2822]'
                    }`}
                  >
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute right-0 inset-y-2 w-1 rounded-full bg-[#144535] dark:bg-[#C9A45C]"
                      />
                    )}
                    <div className="relative w-24 aspect-video rounded-lg overflow-hidden bg-[#1C2722] shrink-0">
                      {thumbId && (
                        <img
                          src={`https://img.youtube.com/vi/${thumbId}/hqdefault.jpg`}
                          alt=""
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      )}
                      <div
                        className={`absolute inset-0 flex items-center justify-center ${
                          active ? 'bg-black/45' : 'bg-black/20'
                        }`}
                      >
                        {active ? (
                          <span className="w-7 h-7 rounded-full bg-[#C9A45C] text-[#0B1712] flex items-center justify-center shadow">
                            <Play className="w-3.5 h-3.5 fill-current mr-[-1px]" />
                          </span>
                        ) : null}
                      </div>
                      <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/75 text-[9px] text-white tabular-nums">
                        {item.durationLabel}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-[12.5px] font-semibold text-[#1B1E1C] dark:text-[#F2EFE9] leading-snug line-clamp-2">
                        {item.title}
                      </p>
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-[#5C615B] dark:text-[#A9B1A9] truncate">
                          {item.instructor}
                        </span>
                        {watched && (
                          <span className="inline-flex items-center gap-0.5 text-[#144535] dark:text-[#84C9AF] shrink-0 font-medium">
                            <CheckCircle2 className="w-3 h-3" />
                            مكتمل
                          </span>
                        )}
                      </div>
                      {active && (
                        <p className="text-[10px] font-semibold text-[#8A6A2F] dark:text-[#E2C27D]">
                          يُعرض الآن · {onGetCategoryLabel(item.category)}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        ) : (
          <div className="p-3.5 space-y-3 max-h-[540px] overflow-y-auto">
            <form onSubmit={handleAddNote} className="space-y-2">
              <div className="flex items-center justify-between text-[11px] text-[#5C615B] dark:text-[#A9B1A9]">
                <span>إضافة فائدة مرتبطة بالوقت</span>
                <span className="tabular-nums font-semibold text-[#8A6A2F] dark:text-[#E2C27D]">
                  {formatSeconds(currentTime)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={240}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="اكتب ملاحظتك أو الآية هنا..."
                  className="flex-1 px-3 py-2 text-xs rounded-lg border border-[#E5DFD3] dark:border-[#28362F] bg-[#FAF7F0] dark:bg-[#101814] text-[#1B1E1C] dark:text-[#F2EFE9] focus:outline-none focus:ring-2 focus:ring-[#144535]/35"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-medium shrink-0"
                >
                  حفظ
                </button>
              </div>
            </form>

            {notes.length === 0 ? (
              <p className="text-center text-xs text-[#5C615B] dark:text-[#A9B1A9] py-8 leading-relaxed">
                لا توجد فوائد محفوظة لهذا الدرس بعد. اضغط «حفظ» لتوثيق الدقيقة الحالية والعودة إليها لاحقاً.
              </p>
            ) : (
              <div className="space-y-2">
                {notes.map((n) => (
                  <div
                    key={n.id}
                    className="flex items-start gap-2.5 p-2.5 rounded-xl border border-[#E5DFD3] dark:border-[#28362F] bg-[#FAF7F0] dark:bg-[#121B17]"
                  >
                    <button
                      type="button"
                      onClick={() => handleJumpToNote(n.timeSec)}
                      className="px-2 py-1 rounded-lg bg-[#144535] dark:bg-[#2E7D63] text-white text-[11px] font-medium tabular-nums shrink-0 hover:opacity-90"
                    >
                      {formatSeconds(n.timeSec)}
                    </button>
                    <p className="flex-1 text-xs text-[#1B1E1C] dark:text-[#E8E4DC] leading-relaxed">
                      {n.text}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleDeleteNote(n.id)}
                      aria-label="حذف الفائدة"
                      className="p-1 text-[#5C615B] hover:text-red-600 dark:hover:text-red-400"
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
  );
};
