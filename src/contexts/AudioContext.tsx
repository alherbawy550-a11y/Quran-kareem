import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { RECITERS, getSurahAudioUrl } from '../lib/quranApi';
import { RadioStation, Reciter } from '../types/app';

interface AudioTrack {
  surahNumber: number;
  surahName: string;
  reciter: Reciter;
  isLiveRadio?: boolean;
  radioStation?: RadioStation;
}

interface AudioContextValue {
  currentTrack: AudioTrack | null;
  isPlaying: boolean;
  isLoading: boolean;
  currentTime: number;
  duration: number;
  playbackRate: number;
  loopOne: boolean;
  autoNext: boolean;
  volume: number;
  sleepMinutesLeft: number | null;
  audioError: string | null;
  selectedReciter: Reciter;
  setSelectedReciter: (reciter: Reciter) => void;
  playSurah: (surahNumber: number, surahName: string, reciterOverride?: Reciter) => void;
  playRadio: (station: RadioStation) => void;
  togglePlayPause: () => void;
  seekTo: (seconds: number) => void;
  setRate: (rate: number) => void;
  toggleLoop: () => void;
  toggleAutoNext: () => void;
  setSleepTimer: (minutes: number | null) => void;
  setVolume: (vol: number) => void;
  stopAndClose: () => void;
}

const AudioContext = createContext<AudioContextValue | null>(null);

export const AudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentTrackRef = useRef<AudioTrack | null>(null);
  const autoNextRef = useRef<boolean>(false);
  const loopOneRef = useRef<boolean>(false);
  const playbackRateRef = useRef<number>(1);
  const sleepTimerRef = useRef<number | null>(null);

  const [selectedReciter, setSelectedReciterState] = useState<Reciter>(RECITERS[0]);
  const [currentTrack, setCurrentTrack] = useState<AudioTrack | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [loopOne, setLoopOne] = useState(false);
  const [autoNext, setAutoNext] = useState(true);
  const [volume, setVolumeState] = useState(0.9);
  const [sleepMinutesLeft, setSleepMinutesLeft] = useState<number | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);

  useEffect(() => {
    currentTrackRef.current = currentTrack;
  }, [currentTrack]);
  useEffect(() => {
    autoNextRef.current = autoNext;
  }, [autoNext]);
  useEffect(() => {
    loopOneRef.current = loopOne;
    if (audioRef.current) audioRef.current.loop = loopOne;
  }, [loopOne]);
  useEffect(() => {
    playbackRateRef.current = playbackRate;
    if (audioRef.current) audioRef.current.playbackRate = playbackRate;
  }, [playbackRate]);

  // Countdown tick for sleep timer
  useEffect(() => {
    if (sleepMinutesLeft === null) return;
    if (sleepTimerRef.current) window.clearTimeout(sleepTimerRef.current);
    if (sleepMinutesLeft <= 0) {
      if (audioRef.current) audioRef.current.pause();
      setIsPlaying(false);
      setSleepMinutesLeft(null);
      return;
    }
    sleepTimerRef.current = window.setTimeout(() => {
      setSleepMinutesLeft((prev) => (prev !== null ? Math.max(0, prev - 1) : null));
    }, 60_000);
    return () => {
      if (sleepTimerRef.current) window.clearTimeout(sleepTimerRef.current);
    };
  }, [sleepMinutesLeft]);

  const playSurah = useCallback(
    (surahNumber: number, surahName: string, reciterOverride?: Reciter) => {
      const audio = audioRef.current;
      if (!audio) return;
      const activeReciter = reciterOverride || selectedReciter;
      const url = getSurahAudioUrl(activeReciter, surahNumber);

      setAudioError(null);
      const track: AudioTrack = { surahNumber, surahName, reciter: activeReciter, isLiveRadio: false };
      setCurrentTrack(track);

      if (audio.src === url && !audio.paused) {
        audio.pause();
        return;
      }

      if (audio.src !== url) {
        setIsLoading(true);
        setCurrentTime(0);
        setDuration(0);
        audio.src = url;
        audio.playbackRate = playbackRateRef.current;
        audio.loop = loopOneRef.current;
      }

      audio.play().catch(() => {
        setIsLoading(false);
        setIsPlaying(false);
        setAudioError('اضغط تشغيل مرة أخرى لبدء الاستماع للتلاوة.');
      });
    },
    [selectedReciter]
  );

  const playRadio = useCallback(
    (station: RadioStation) => {
      const audio = audioRef.current;
      if (!audio) return;

      setAudioError(null);
      if (currentTrackRef.current?.radioStation?.id === station.id && !audio.paused) {
        audio.pause();
        return;
      }

      const track: AudioTrack = {
        surahNumber: 0,
        surahName: station.name,
        reciter: selectedReciter,
        isLiveRadio: true,
        radioStation: station,
      };
      setCurrentTrack(track);
      setIsLoading(true);
      setCurrentTime(0);
      setDuration(0);
      audio.src = station.streamUrl;
      audio.loop = false;
      audio.playbackRate = 1;
      audio.play().catch(() => {
        setIsLoading(false);
        setIsPlaying(false);
        setAudioError('تعذّر تشغيل البث المباشر حالياً. جرّب إذاعة أخرى.');
      });
    },
    [selectedReciter]
  );

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.volume = 0.9;
    audioRef.current = audio;

    const handleTimeUpdate = () => setCurrentTime(audio.currentTime || 0);
    const handleLoadedMetadata = () => {
      setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
      setIsLoading(false);
    };
    const handleWaiting = () => setIsLoading(true);
    const handleCanPlay = () => setIsLoading(false);
    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);
    const handleEnded = () => {
      const track = currentTrackRef.current;
      if (track && !track.isLiveRadio && autoNextRef.current && !loopOneRef.current && track.surahNumber < 114) {
        const nextNum = track.surahNumber + 1;
        const url = getSurahAudioUrl(track.reciter, nextNum);
        setCurrentTrack({
          surahNumber: nextNum,
          surahName: `السورة رقم ${nextNum}`,
          reciter: track.reciter,
          isLiveRadio: false,
        });
        audio.src = url;
        audio.play().catch(() => setIsPlaying(false));
        return;
      }
      setIsPlaying(false);
      setCurrentTime(0);
    };
    const handleError = () => {
      setIsLoading(false);
      setIsPlaying(false);
      setAudioError('تعذّر تشغيل هذا المقطع الصوتي حالياً. جرّب قارئاً أو إذاعة أخرى.');
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('waiting', handleWaiting);
    audio.addEventListener('canplay', handleCanPlay);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);

    return () => {
      audio.pause();
      audio.src = '';
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('waiting', handleWaiting);
      audio.removeEventListener('canplay', handleCanPlay);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('error', handleError);
    };
  }, []);

  const setSelectedReciter = useCallback(
    (reciter: Reciter) => {
      setSelectedReciterState(reciter);
      if (currentTrack && !currentTrack.isLiveRadio && isPlaying) {
        playSurah(currentTrack.surahNumber, currentTrack.surahName, reciter);
      }
    },
    [currentTrack, isPlaying, playSurah]
  );

  const togglePlayPause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    if (audio.paused) {
      setAudioError(null);
      audio.play().catch(() => setAudioError('تعذّر استئناف التشغيل.'));
    } else {
      audio.pause();
    }
  }, [currentTrack]);

  const seekTo = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(seconds) || currentTrackRef.current?.isLiveRadio) return;
    audio.currentTime = Math.max(0, Math.min(seconds, audio.duration || seconds));
    setCurrentTime(audio.currentTime);
  }, []);

  const setRate = useCallback((rate: number) => setPlaybackRate(rate), []);
  const toggleLoop = useCallback(() => setLoopOne((prev) => !prev), []);
  const toggleAutoNext = useCallback(() => setAutoNext((prev) => !prev), []);
  const setSleepTimer = useCallback((minutes: number | null) => {
    setSleepMinutesLeft(minutes);
  }, []);

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setVolumeState(clamped);
    if (audioRef.current) audioRef.current.volume = clamped;
  }, []);

  const stopAndClose = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
      audio.src = '';
    }
    setCurrentTrack(null);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setSleepMinutesLeft(null);
    setAudioError(null);
  }, []);

  return (
    <AudioContext.Provider
      value={{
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
        selectedReciter,
        setSelectedReciter,
        playSurah,
        playRadio,
        togglePlayPause,
        seekTo,
        setRate,
        toggleLoop,
        toggleAutoNext,
        setSleepTimer,
        setVolume,
        stopAndClose,
      }}
    >
      {children}
    </AudioContext.Provider>
  );
};

export function useAudio() {
  const ctx = useContext(AudioContext);
  if (!ctx) throw new Error('useAudio must be used inside AudioProvider');
  return ctx;
}
