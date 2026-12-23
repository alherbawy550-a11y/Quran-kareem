import React from 'react';
import {
  Loader2,
  Moon,
  Pause,
  Play,
  Radio,
  Repeat,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ALL_114_SURAHS_META } from '../data/surahRecitations';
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
    volume,
    sleepMinutesLeft,
    audioError,
    playSurah,
    togglePlayPause,
    seekTo,
    setRate,
    toggleLoop,
    toggleAutoNext,
    setSleepTimer,
    setVolume,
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

  const jumpSurah = (delta: number) => {
    if (isLive) return;
    const nextNum = Math.max(1, Math.min(114, currentTrack.surahNumber + delta));
    if (nextNum === currentTrack.surahNumber) return;
    const meta = ALL_114_SURAHS_META[nextNum - 1];
    playSurah(nextNum, meta ? meta.name : `السورة ${nextNum}`, currentTrack.reciter);
  };

  return (
    <div
      dir="rtl"
      className="fixed bottom-0 inset-x-0 z-50 border-t border-[#C9A45C]/35 dark:border-[#2C3F37] bg-[#FFFFFF]/95 dark:bg-[#121B17]/95 backdrop-blur-md shadow-[0_-8px_28px_-12px_rgba(10,30,22,0.22)]"
    >
      {/* Crisp top progress accent bar */}
      {!isLive && (
        <div className="h-[3px] w-full bg-[#E5DFD3] dark:bg-[#23322B] relative overflow-hidden">
          <div
            className="h-full bg-gradient-to-l from-[#C9A45C] to-[#144535] dark:from-[#F2D99B] dark:to-[#2E7D63] transition-[width] duration-150"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-2.5">
        <div className="flex items-center gap-2.5 sm:gap-4">
          {/* Transport: Prev / -10 / Play / +10 / Next */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {!isLive && (
              <button
                type="button"
                onClick={() => jumpSurah(-1)}
                disabled={currentTrack.surahNumber <= 1}
                aria-label="السورة السابقة"
                className="hidden sm:inline-flex w-8 h-8 rounded-full items-center justify-center text-[#5C615B] dark:text-[#A9B1A9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722] disabled:opacity-30 transition-colors"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>
            )}
            {!isLive && (
              <button
                type="button"
                onClick={() => seekTo(Math.max(0, currentTime - 10))}
                aria-label="رجوع 10 ثوانٍ"
                className="hidden md:inline-flex w-7 h-7 rounded-full items-center justify-center text-[#5C615B] dark:text-[#A9B1A9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722] transition-colors"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={togglePlayPause}
              aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل التلاوة'}
              className="w-10 h-10 rounded-full bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] dark:hover:bg-[#389375] text-white flex items-center justify-center shrink-0 transition-transform hover:scale-105 active:scale-95"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-4 h-4" />
              ) : (
                <Play className="w-4 h-4 fill-current mr-[-1px]" />
              )}
            </button>
            {!isLive && (
              <button
                type="button"
                onClick={() => seekTo(currentTime + 10)}
                aria-label="تقديم 10 ثوانٍ"
                className="hidden md:inline-flex w-7 h-7 rounded-full items-center justify-center text-[#5C615B] dark:text-[#A9B1A9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722] transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
            {!isLive && (
              <button
                type="button"
                onClick={() => jumpSurah(1)}
                disabled={currentTrack.surahNumber >= 114}
                aria-label="السورة التالية"
                className="hidden sm:inline-flex w-8 h-8 rounded-full items-center justify-center text-[#5C615B] dark:text-[#A9B1A9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722] disabled:opacity-30 transition-colors"
              >
                <SkipBack className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Info & Scrubber */}
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2 mb-1">
              <div className="min-w-0 flex items-center gap-2 truncate text-sm font-semibold text-[#1B1E1C] dark:text-[#F2EFE9]">
                {/* Mini Equalizer */}
                <span aria-hidden="true" className="inline-flex items-end gap-0.5 h-3.5 shrink-0">
                  <span className={`w-0.5 h-3 rounded-full bg-[#144535] dark:bg-[#C9A45C] ${isPlaying ? 'eq-bar' : 'eq-bar-paused'}`} style={{ animationDelay: '0ms' }} />
                  <span className={`w-0.5 h-3.5 rounded-full bg-[#C9A45C] dark:bg-[#F2D99B] ${isPlaying ? 'eq-bar' : 'eq-bar-paused'}`} style={{ animationDelay: '180ms' }} />
                  <span className={`w-0.5 h-2.5 rounded-full bg-[#144535] dark:bg-[#C9A45C] ${isPlaying ? 'eq-bar' : 'eq-bar-paused'}`} style={{ animationDelay: '320ms' }} />
                </span>
                {isLive ? (
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Radio className="w-3.5 h-3.5 text-[#8A6A2F] dark:text-[#C9A45C] shrink-0" />
                    <span className="truncate">{currentTrack.surahName}</span>
                  </span>
                ) : (
                  <span className="truncate">
                    سورة {currentTrack.surahName}
                    <span className="font-normal text-xs text-[#5C615B] dark:text-[#A9B1A9] mr-2">
                      · {currentTrack.reciter.name}
                    </span>
                  </span>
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
              />
            )}
          </div>

          {/* Controls: Speed, Auto-Next, Repeat, Sleep Timer, Volume */}
          <div className="hidden lg:flex items-center gap-1 shrink-0">
            {!isLive && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const rates = [0.75, 1, 1.25, 1.5, 2];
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
                  className={`px-2 py-1.5 rounded-md text-[11px] font-medium transition-colors ${
                    autoNext
                      ? 'bg-[#144535]/15 text-[#144535] dark:bg-[#2E7D63]/30 dark:text-[#C9A45C]'
                      : 'text-[#5C615B] dark:text-[#A9B1A9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]'
                  }`}
                >
                  تلقائي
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

            <button
              type="button"
              onClick={() => setVolume(volume > 0 ? 0 : 0.9)}
              aria-label={volume > 0 ? 'كتم الصوت' : 'إلغاء كتم الصوت'}
              className="w-8 h-8 rounded-md flex items-center justify-center text-[#5C615B] dark:text-[#A9B1A9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]"
            >
              {volume === 0 ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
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
