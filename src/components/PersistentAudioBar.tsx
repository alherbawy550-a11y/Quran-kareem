import React from 'react';
import { Loader2, Moon, Pause, Play, Radio, Repeat, SkipForward, X } from 'lucide-react';
import { useAudio } from '../contexts/AudioContext';

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '00:00';
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const rem = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const PersistentAudioBar: React.FC = () => {
  const {
    currentTrack,
    isPlaying,
    isLoading,
    currentTime,
    duration,
    playbackRate,
    loopOne,
    autoNext,
    sleepMinutesLeft,
    audioError,
    togglePlayPause,
    seekTo,
    setRate,
    toggleLoop,
    toggleAutoNext,
    setSleepTimer,
    stopAndClose,
  } = useAudio();

  if (!currentTrack) return null;

  const isLive = Boolean(currentTrack.isLiveRadio);
  const progress = !isLive && duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const cycleSleepTimer = () => {
    const options: (number | null)[] = [null, 15, 30, 45, 60];
    const currentIdx = options.indexOf(sleepMinutesLeft);
    const next = options[(currentIdx + 1) % options.length];
    setSleepTimer(next);
  };

  return (
    <div
      dir="rtl"
      className="fixed bottom-0 inset-x-0 z-50 border-t border-[#E5DFD3] dark:border-[#28362F] bg-[#FFFFFF]/95 dark:bg-[#17211C]/95 backdrop-blur-md"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-2.5">
        <div className="flex items-center gap-3 sm:gap-5">
          {/* Play/Pause */}
          <button
            type="button"
            onClick={togglePlayPause}
            aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل التلاوة'}
            className="w-10 h-10 rounded-full bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] dark:hover:bg-[#389375] text-white flex items-center justify-center shrink-0 transition-colors"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-4 h-4" />
            ) : (
              <Play className="w-4 h-4 fill-current" />
            )}
          </button>

          {/* Info & Scrubber */}
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2 mb-1">
              <div className="min-w-0 truncate text-sm font-semibold text-[#1B1E1C] dark:text-[#F2EFE9]">
                {isLive ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Radio className="w-3.5 h-3.5 text-[#8A6A2F] dark:text-[#C9A45C] shrink-0" />
                    {currentTrack.surahName}
                  </span>
                ) : (
                  <>
                    سورة {currentTrack.surahName}
                    <span className="font-normal text-xs text-[#5C615B] dark:text-[#A9B1A9] mr-2">
                      · {currentTrack.reciter.name}
                    </span>
                  </>
                )}
              </div>
              <span className="text-xs text-[#5C615B] dark:text-[#A9B1A9] tabular-nums shrink-0">
                {isLive ? 'بث مباشر' : `${formatTime(currentTime)} / ${formatTime(duration)}`}
              </span>
            </div>

            {audioError ? (
              <p className="text-xs text-red-700 dark:text-red-300 truncate">{audioError}</p>
            ) : isLive ? (
              <div className="h-1 rounded-full bg-[#E5DFD3] dark:bg-[#28362F] overflow-hidden">
                <div className="h-full w-full bg-[#144535]/70 dark:bg-[#C9A45C]/70" />
              </div>
            ) : (
              <input
                type="range"
                min={0}
                max={duration || 100}
                value={currentTime}
                onChange={(e) => seekTo(Number(e.target.value))}
                aria-label="التحكم في موضع التلاوة"
                className="w-full h-1.5 accent-[#144535] dark:accent-[#C9A45C] cursor-pointer"
                style={{
                  background: `linear-gradient(to left, var(--accent) ${progress}%, var(--line) ${progress}%)`,
                }}
              />
            )}
          </div>

          {/* Controls: Speed, Auto-Next, Repeat, Sleep Timer */}
          <div className="hidden md:flex items-center gap-1.5 shrink-0">
            {!isLive && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const rates = [0.75, 1, 1.25, 1.5];
                    const next = rates[(rates.indexOf(playbackRate) + 1) % rates.length];
                    setRate(next);
                  }}
                  className="px-2 py-1.5 rounded-md text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722] tabular-nums"
                  title="سرعة التلاوة"
                >
                  {playbackRate}x
                </button>
                <button
                  type="button"
                  onClick={toggleAutoNext}
                  aria-label="الانتقال التلقائي للسورة التالية"
                  title="تشغيل السورة التالية تلقائياً"
                  className={`w-8 h-8 rounded-md flex items-center justify-center transition-colors ${
                    autoNext
                      ? 'bg-[#144535]/15 text-[#144535] dark:bg-[#2E7D63]/30 dark:text-[#C9A45C]'
                      : 'text-[#5C615B] dark:text-[#A9B1A9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]'
                  }`}
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={toggleLoop}
                  aria-label="تكرار السورة"
                  title="تكرار السورة"
                  className={`w-8 h-8 rounded-md flex items-center justify-center transition-colors ${
                    loopOne
                      ? 'bg-[#144535]/15 text-[#144535] dark:bg-[#2E7D63]/30 dark:text-[#C9A45C]'
                      : 'text-[#5C615B] dark:text-[#A9B1A9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]'
                  }`}
                >
                  <Repeat className="w-3.5 h-3.5" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={cycleSleepTimer}
              title="مؤقت النوم لإيقاف التلاوة تلقائياً"
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors tabular-nums ${
                sleepMinutesLeft !== null
                  ? 'bg-[#144535]/15 text-[#144535] dark:bg-[#2E7D63]/30 dark:text-[#C9A45C]'
                  : 'text-[#5C615B] dark:text-[#A9B1A9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              {sleepMinutesLeft !== null ? `${sleepMinutesLeft} د` : 'مؤقت'}
            </button>
          </div>

          {/* Close */}
          <button
            type="button"
            onClick={stopAndClose}
            aria-label="إغلاق المشغل"
            className="w-8 h-8 rounded-md flex items-center justify-center text-[#5C615B] dark:text-[#A9B1A9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
