import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, Heart, Volume2, VolumeX, X } from 'lucide-react';
import { ActiveTab, AdminTab, RiwayahId, SacredMonthId } from './types/app';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider } from './contexts/AuthContext';
import { AudioProvider } from './contexts/AudioContext';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { MushafView } from './components/MushafView';
import { RecitationsView } from './components/RecitationsView';
import { SeerahProphetsView, SeerahSubTab } from './components/SeerahProphetsView';
import { SacredMonthsView } from './components/SacredMonthsView';
import { KhutbahStudioView } from './components/KhutbahStudioView';
import { LessonsView } from './components/LessonsView';
import { VideosView } from './components/VideosView';
import { LibraryView } from './components/LibraryView';
import { WellnessView } from './components/WellnessView';
import { TasbeehView } from './components/TasbeehView';
import { PrayerTimesView } from './components/PrayerTimesView';
import { CommunityView } from './components/CommunityView';
import { AccountView } from './components/AccountView';
import { AdminView } from './components/AdminView';
import { PersistentAudioBar } from './components/PersistentAudioBar';
import { OfflineIndicator } from './components/OfflineIndicator';
import { GlobalAnnouncementsBanner } from './components/GlobalAnnouncementsBanner';
import { loadReminders } from './components/AccountToolsSection';
import {
  AlertPrayerKey,
  PRAYER_AR_LABELS,
  PRAYER_CACHE_STORAGE_KEY,
  QUICK_ADHKAR_SETS,
  applyMinuteOffset,
  formatTime12h,
  getTodayKey,
  hasAlertFired,
  incrementSalawatCount,
  isAdhanPlaying,
  isDhikrSpeaking,
  isVideoPlayingNow,
  loadLastSalawatFiredAt,
  loadPrayerAlertSettings,
  loadPrayerCalcPrefs,
  loadSalawatSettings,
  markAlertFired,
  parsePrayerTimeMinutes,
  pickNextDhikrPhrase,
  playAdhanAudio,
  playSalawatChime,
  playSoftAdhanChime,
  prefetchDhikrAudio,
  saveLastSalawatFiredAt,
  sendMishkatNotification,
  speakDhikrArabic,
  stopCurrentAdhan,
  stopCurrentDhikrSpeech,
  unlockMishkatAudio,
} from './lib/prayerAlerts';
import { PRAYER_CITIES, fetchPrayerTimesByCity, fetchPrayerTimesByCoords } from './lib/quranApi';
import { PrayerTimingsData } from './types/app';
import { Footer } from './components/Footer';
import { ShareModal } from './components/ShareModal';
import { SmartAssistantWidget } from './components/SmartAssistantWidget';
import { applyRouteSeo } from './lib/seoHelper';
import {
  MishkatShareTarget,
  parseInitialDeepLink,
  updateBrowserDeepLink,
} from './lib/shareHelper';

function AppShell() {
  const initialLink = useRef(parseInitialDeepLink()).current;
  const [activeTab, setActiveTab] = useState<ActiveTab>(initialLink.tab || 'home');
  const [adminTab, setAdminTab] = useState<AdminTab>('overview');
  const [mushafSurahNumber, setMushafSurahNumber] = useState(initialLink.surahNumber || 1);
  const [mushafAyahNumber, setMushafAyahNumber] = useState<number | null>(
    initialLink.ayahNumber ?? null
  );
  const [mushafRiwayahId, setMushafRiwayahId] = useState<RiwayahId | undefined>(undefined);
  const [recitationsRiwayahId, setRecitationsRiwayahId] = useState<RiwayahId | 'all'>('all');
  const [seerahSubTab, setSeerahSubTab] = useState<SeerahSubTab | undefined>(undefined);
  const [deepLinkVideoId] = useState<string | undefined>(initialLink.videoId);
  const [deepLinkBookId] = useState<string | undefined>(initialLink.bookId);
  const [deepLinkFileId] = useState<string | undefined>(initialLink.fileId);
  const [shareTarget, setShareTarget] = useState<MishkatShareTarget | null>(null);
  const [khutbahDraft, setKhutbahDraft] = useState<{
    topic: string;
    month: SacredMonthId | 'general';
  }>({ topic: '', month: 'general' });
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('mishkat_theme') === 'dark';
    } catch {
      return false;
    }
  });
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('mishkat_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });

  const handleToggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('mishkat_sidebar_collapsed', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const [reminderToast, setReminderToast] = useState<string | null>(null);
  const [toastKind, setToastKind] = useState<'general' | 'adhan' | 'salawat' | 'adhkar'>('general');
  const [adhanPlaying, setAdhanPlaying] = useState<boolean>(isAdhanPlaying);
  const [adhanBlocked, setAdhanBlocked] = useState<boolean>(false);
  const [dhikrSpeaking, setDhikrSpeaking] = useState<boolean>(isDhikrSpeaking);
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });
  const [notifPromptDismissed, setNotifPromptDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('mishkat_notif_prompt_dismissed') === '1';
    } catch {
      return false;
    }
  });
  const salawatIdxRef = useRef<number>(0);

  const handleEnableNotificationsAndAudio = async () => {
    unlockMishkatAudio();
    playSalawatChime();
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifPerm('unsupported');
      return;
    }
    try {
      const res = await Notification.requestPermission();
      setNotifPerm(res);
      if (res === 'granted') {
        void sendMishkatNotification(
          'تم تفعيل إشعارات مشكاة ✓',
          'ستصلك تنبيهات الأذان والأذكار والصلاة على النبي ﷺ كل 4 دقائق بإذن الله.',
          'mishkat-welcome',
          false
        );
        triggerReminder(
          'تم تفعيل الإشعارات والصوت بنجاح — سيُذكّرك الموقع بالصلاة على النبي ﷺ والأذكار كل 4 دقائق.',
          'salawat'
        );
      }
    } catch {
      // ignore
    }
  };

  const triggerReminder = useCallback(
    (message: string, kind: 'general' | 'adhan' | 'salawat' | 'adhkar' = 'general') => {
      setToastKind(kind);
      if (kind !== 'adhan') setAdhanBlocked(false);
      setReminderToast(message);
      const title =
        kind === 'adhan'
          ? 'حان الآن موعد الأذان — مشكاة'
          : kind === 'salawat'
          ? 'صلِّ على النبي ﷺ'
          : kind === 'adhkar'
          ? 'ذِكْر الله — مشكاة'
          : 'تذكير من مشكاة';
      void sendMishkatNotification(title, message, `mishkat-${kind}`, kind === 'adhan');
    },
    []
  );

  // Unlock Web Audio & speechSynthesis voices on the very first user gesture
  useEffect(() => {
    const onFirstGesture = () => {
      unlockMishkatAudio();
    };
    window.addEventListener('pointerdown', onFirstGesture, { once: true, passive: true });
    window.addEventListener('keydown', onFirstGesture, { once: true });
    return () => {
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
    };
  }, []);

  useEffect(() => {
    const onAdhanState = (e: Event) => {
      const detail = (e as CustomEvent<{ playing?: boolean }>).detail;
      const playing = Boolean(detail?.playing);
      setAdhanPlaying(playing);
      if (playing) setAdhanBlocked(false);
    };
    const onDhikrState = (e: Event) => {
      const detail = (e as CustomEvent<{ speaking?: boolean }>).detail;
      setDhikrSpeaking(Boolean(detail?.speaking));
    };
    window.addEventListener('mishkat-adhan-state', onAdhanState);
    window.addEventListener('mishkat-dhikr-state', onDhikrState);
    return () => {
      window.removeEventListener('mishkat-adhan-state', onAdhanState);
      window.removeEventListener('mishkat-dhikr-state', onDhikrState);
    };
  }, []);

  useEffect(() => {
    const checkPrayerCache = async () => {
      try {
        const todayKey = getTodayKey();
        const raw = localStorage.getItem(PRAYER_CACHE_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as { dateKey?: string; timings?: PrayerTimingsData };
          if (parsed.dateKey === todayKey && parsed.timings?.Fajr) return;
        }
        const calc = loadPrayerCalcPrefs();
        let coords: { lat: number; lng: number } | null = null;
        try {
          const rawCoords = localStorage.getItem('mishkat_prayer_coords_v1');
          if (rawCoords) {
            const p = JSON.parse(rawCoords) as { lat?: number; lng?: number };
            if (Number.isFinite(p.lat) && Number.isFinite(p.lng)) {
              coords = { lat: Number(p.lat), lng: Number(p.lng) };
            }
          }
        } catch {
          // ignore
        }
        const savedCityId = localStorage.getItem('mishkat_prayer_city');
        const city = PRAYER_CITIES.find((c) => c.id === savedCityId) || PRAYER_CITIES[0];
        const customLabel = localStorage.getItem('mishkat_prayer_custom_label_v1');
        const rawData = coords
          ? await fetchPrayerTimesByCoords(
              coords.lat,
              coords.lng,
              calc.methodOverride === 'auto' ? 5 : calc.methodOverride,
              calc.school
            )
          : await fetchPrayerTimesByCity(city, calc.methodOverride, calc.school);
        const data: PrayerTimingsData = calc.offsetMinutes
          ? {
              ...rawData,
              Fajr: applyMinuteOffset(rawData.Fajr, calc.offsetMinutes),
              Sunrise: applyMinuteOffset(rawData.Sunrise, calc.offsetMinutes),
              Dhuhr: applyMinuteOffset(rawData.Dhuhr, calc.offsetMinutes),
              Asr: applyMinuteOffset(rawData.Asr, calc.offsetMinutes),
              Maghrib: applyMinuteOffset(rawData.Maghrib, calc.offsetMinutes),
              Isha: applyMinuteOffset(rawData.Isha, calc.offsetMinutes),
            }
          : rawData;
        localStorage.setItem(
          PRAYER_CACHE_STORAGE_KEY,
          JSON.stringify({
            dateKey: todayKey,
            cityName: customLabel || city.nameAr,
            timings: data,
          })
        );
        window.dispatchEvent(new Event('mishkat-prayer-cache-updated'));
      } catch {
        // Ignore offline errors
      }
    };

    const checkRemindersAndPrayers = () => {
      const now = new Date();
      const nowMins = now.getHours() * 60 + now.getMinutes();
      const dayStr = getTodayKey();

      // Custom user reminders (e.g. أذكار الصباح والمساء) with 3-minute catch-up window
      const items = loadReminders();
      items.forEach((item) => {
        if (!item.enabled) return;
        const rMins = parsePrayerTimeMinutes(item.time);
        if (rMins === null || nowMins < rMins || nowMins > rMins + 2) return;
        const key = `${dayStr}:custom:${item.id}:${item.time}`;
        if (hasAlertFired(key)) return;
        markAlertFired(key);
        if (item.category === 'أذكار') {
          const isEvening = item.title.includes('مساء') || rMins >= 14 * 60;
          const set = QUICK_ADHKAR_SETS.find((s) => s.id === (isEvening ? 'masa' : 'sabah'));
          playSalawatChime();
          if (set) void speakDhikrArabic(set.spokenText);
          triggerReminder(`${item.title} — ${set ? set.subtitle : item.category}`, 'adhkar');
        } else {
          playSalawatChime();
          triggerReminder(`${item.title} (${item.category})`, 'general');
        }
      });

      // Prayer time alerts + real Adhan audio (5-minute catch-up window for backgrounded tabs)
      const alertSettings = loadPrayerAlertSettings();
      if (alertSettings.enabled) {
        try {
          const raw = localStorage.getItem(PRAYER_CACHE_STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as {
              dateKey?: string;
              cityName?: string;
              timings?: PrayerTimingsData;
            };
            const timings = parsed.timings;
            if (timings) {
              (['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as AlertPrayerKey[]).forEach((pKey) => {
                if (!alertSettings.prayers[pKey]) return;
                const pTime = timings[pKey];
                const prayerMins = parsePrayerTimeMinutes(pTime);
                if (prayerMins === null) return;
                const label = PRAYER_AR_LABELS[pKey];

                if (nowMins >= prayerMins && nowMins <= prayerMins + 4) {
                  const key = `${dayStr}:prayer:${pKey}`;
                  if (!hasAlertFired(key)) {
                    markAlertFired(key);
                    triggerReminder(
                      `حان الآن موعد صلاة ${label} (${formatTime12h(pTime)})${parsed.cityName ? ` — ${parsed.cityName}` : ''}`,
                      'adhan'
                    );
                    if (alertSettings.chimeEnabled) {
                      void playAdhanAudio(alertSettings.adhanVoiceId, alertSettings.adhanVolume).then(
                        (mode) => {
                          if (mode === 'blocked') {
                            setAdhanBlocked(true);
                          }
                        }
                      );
                    }
                  }
                } else if (
                  alertSettings.preAlert10m &&
                  nowMins >= prayerMins - 10 &&
                  nowMins <= prayerMins - 8
                ) {
                  const key = `${dayStr}:pre10:${pKey}`;
                  if (!hasAlertFired(key)) {
                    markAlertFired(key);
                    if (alertSettings.chimeEnabled) playSoftAdhanChime();
                    triggerReminder(
                      `باقي 10 دقائق على صلاة ${label} (${formatTime12h(pTime)}) — استعد للصلاة`,
                      'general'
                    );
                  }
                }
              });
            }
          }
        } catch {
          // ignore cache parse errors
        }
      }

      // Periodic Salawat & Spoken Adhkar reminder (persisted across reloads/tab switches)
      const salawat = loadSalawatSettings();
      if (salawat.enabled) {
        const intervalMs = salawat.intervalMinutes * 60_000;
        const lastFired = loadLastSalawatFiredAt();
        if (Date.now() - lastFired >= intervalMs) {
          saveLastSalawatFiredAt(Date.now());
          const picked = pickNextDhikrPhrase(salawat.mode, salawatIdxRef.current);
          salawatIdxRef.current += 1;
          const suppressVoiceForVideo = salawat.pauseDuringVideo && isVideoPlayingNow();
          if (salawat.chimeEnabled && !isAdhanPlaying() && !suppressVoiceForVideo) {
            playSalawatChime();
          }
          if (salawat.voiceEnabled && !isAdhanPlaying() && !suppressVoiceForVideo) {
            // Wait cleanly until the gentle chime finishes decaying so voice never clashes or cuts
            window.setTimeout(() => {
              void speakDhikrArabic(picked.text, {
                voiceId: salawat.voiceId,
                volume: salawat.voiceVolume,
              });
            }, salawat.chimeEnabled ? 680 : 0);
          }
          triggerReminder(picked.text, picked.kind);
          // Silently pre-fetch the NEXT phrase so the upcoming reminder plays instantly with zero lag
          if (salawat.voiceEnabled) {
            const upcoming = pickNextDhikrPhrase(salawat.mode, salawatIdxRef.current);
            window.setTimeout(() => prefetchDhikrAudio(upcoming.text, salawat.voiceId), 4000);
          }
        }
      }
    };

    const init = async () => {
      await checkPrayerCache();
      checkRemindersAndPrayers();
      // Warm up the first scheduled dhikr phrase in the background for instant smooth playback
      const initialSalawat = loadSalawatSettings();
      if (initialSalawat.enabled && initialSalawat.voiceEnabled) {
        const firstPhrase = pickNextDhikrPhrase(initialSalawat.mode, salawatIdxRef.current);
        window.setTimeout(() => prefetchDhikrAudio(firstPhrase.text, initialSalawat.voiceId), 2500);
      }
    };
    void init();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkRemindersAndPrayers();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    const timer = window.setInterval(checkRemindersAndPrayers, 10000);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(timer);
    };
  }, [triggerReminder]);

  useEffect(() => {
    if (!reminderToast) return;
    const ms =
      toastKind === 'adhan'
        ? adhanBlocked
          ? 120000
          : 60000
        : toastKind === 'salawat' || toastKind === 'adhkar'
        ? 22000
        : 10000;
    const timeout = window.setTimeout(() => setReminderToast(null), ms);
    return () => window.clearTimeout(timeout);
  }, [reminderToast, toastKind, adhanBlocked]);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('mishkat_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  useEffect(() => {
    applyRouteSeo(activeTab);
  }, [activeTab]);

  const handleNavigate = (tab: ActiveTab) => {
    setActiveTab(tab);
    updateBrowserDeepLink(tab);
  };

  const handleShareSite = () => {
    setShareTarget({
      kind: 'site',
      tab: activeTab === 'admin' ? 'home' : activeTab,
      title: 'منصة مشكاة للقرآن الكريم',
      subtitle: 'مصحف · تلاوات مصرية · كتب للتحميل المباشر · خطب AI',
      description:
        'منصة إسلامية هادئة تضم المصحف الشريف، تلاوات كبار مشايخ مصر، مكتبة كتب جاهزة للتحميل المباشر، ودروساً مرئية ومواقيت الصلاة.',
      badge: 'مشكاة — رفيقك اليومي مع القرآن',
    });
  };

  const handleOpenSurah = (surahNumber: number, ayahNumber?: number, riwayahId?: RiwayahId) => {
    const safeSurah = Math.max(1, Math.min(114, surahNumber));
    setMushafSurahNumber(safeSurah);
    setMushafAyahNumber(ayahNumber ?? null);
    if (riwayahId) setMushafRiwayahId(riwayahId);
    setActiveTab('mushaf');
    updateBrowserDeepLink('mushaf', { surah: safeSurah, ayah: ayahNumber });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenRiwayahRecitations = (riwayahId: RiwayahId | 'all') => {
    setRecitationsRiwayahId(riwayahId);
    setActiveTab('recitations');
    updateBrowserDeepLink('recitations');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenSeerah = (section: SeerahSubTab = 'seerah') => {
    setSeerahSubTab(section);
    setActiveTab('seerah');
    updateBrowserDeepLink('seerah');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenAdmin = (tab: AdminTab = 'overview') => {
    setAdminTab(tab);
    setActiveTab('admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePrepareKhutbah = (topic: string, month: SacredMonthId) => {
    setKhutbahDraft({ topic, month });
    setActiveTab('khutbah');
    updateBrowserDeepLink('khutbah');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div dir="rtl" className="min-h-screen flex flex-col mishkat-sanctuary-bg bg-[#FCF8EE] text-[#14221E] dark:bg-[#091314] dark:text-[#F5F2EA] transition-colors">
      <Header
        activeTab={activeTab}
        onNavigate={handleNavigate}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        onShareSite={handleShareSite}
        collapsed={sidebarCollapsed}
        onToggleCollapse={handleToggleSidebar}
      />

      <div
        className={`flex-1 flex flex-col min-w-0 transition-[padding] duration-200 ${
          sidebarCollapsed ? 'lg:pr-[76px]' : 'lg:pr-64'
        }`}
      >
      <GlobalAnnouncementsBanner onNotify={triggerReminder} />

      {notifPerm === 'default' && !notifPromptDismissed && (
        <div className="bg-[#144535] dark:bg-[#19352B] text-white border-b border-[#C9A45C]/40">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <Bell className="w-4 h-4 text-[#E4C98B] shrink-0" />
              <span className="leading-snug">
                فعّل إشعارات الجهاز والصوت لتصلك تنبيهات الأذان والصلاة على النبي ﷺ والأذكار تلقائياً كل 4 دقائق.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleEnableNotificationsAndAudio()}
                className="px-3.5 py-1.5 rounded-lg bg-[#C9A45C] text-[#101714] font-semibold hover:bg-[#D8B46D] transition-colors"
              >
                تفعيل الإشعارات والصوت
              </button>
              <button
                type="button"
                aria-label="إخفاء الشريط"
                onClick={() => {
                  setNotifPromptDismissed(true);
                  try {
                    sessionStorage.setItem('mishkat_notif_prompt_dismissed', '1');
                  } catch {
                    // ignore
                  }
                }}
                className="p-1 rounded-md text-white/75 hover:bg-white/10"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1">
        {activeTab === 'home' && (
          <HomeView
            onNavigate={handleNavigate}
            onOpenSurah={handleOpenSurah}
            onOpenSeerah={handleOpenSeerah}
            onShare={setShareTarget}
          />
        )}
        {activeTab === 'mushaf' && (
          <MushafView
            initialSurahNumber={mushafSurahNumber}
            initialAyahNumber={mushafAyahNumber}
            initialRiwayahId={mushafRiwayahId}
            onOpenRiwayahRecitations={handleOpenRiwayahRecitations}
          />
        )}
        {activeTab === 'recitations' && (
          <RecitationsView
            onOpenSurah={handleOpenSurah}
            initialRiwayahId={recitationsRiwayahId}
          />
        )}
        {activeTab === 'seerah' && (
          <SeerahProphetsView
            initialSubTab={seerahSubTab}
            onOpenSurah={handleOpenSurah}
            onShare={setShareTarget}
          />
        )}
        {activeTab === 'seasons' && (
          <SacredMonthsView onPrepareKhutbah={handlePrepareKhutbah} />
        )}
        {activeTab === 'khutbah' && (
          <KhutbahStudioView
            initialTopic={khutbahDraft.topic}
            initialMonth={khutbahDraft.month}
          />
        )}
        {activeTab === 'lessons' && <LessonsView />}
        {activeTab === 'videos' && (
          <VideosView
            onOpenAdmin={handleOpenAdmin}
            initialVideoId={deepLinkVideoId}
            onShare={setShareTarget}
            onOpenSurah={handleOpenSurah}
          />
        )}
        {activeTab === 'library' && (
          <LibraryView
            onOpenAdmin={handleOpenAdmin}
            initialBookId={deepLinkBookId}
            initialFileId={deepLinkFileId}
            onShare={setShareTarget}
          />
        )}
        {activeTab === 'wellness' && <WellnessView />}
        {activeTab === 'tasbeeh' && <TasbeehView onShare={setShareTarget} />}
        {activeTab === 'prayers' && <PrayerTimesView />}
        {activeTab === 'community' && <CommunityView />}
        {activeTab === 'account' && (
          <AccountView
            onOpenSurah={handleOpenSurah}
            onTestReminder={triggerReminder}
            onOpenAdmin={handleOpenAdmin}
            onNavigate={handleNavigate}
          />
        )}
        {activeTab === 'admin' && (
          <AdminView
            initialTab={adminTab}
            onPreviewNotice={triggerReminder}
            onNavigate={handleNavigate}
          />
        )}
      </main>

      <Footer />
      </div>
      <PersistentAudioBar />
      <OfflineIndicator />

      <ShareModal target={shareTarget} onClose={() => setShareTarget(null)} />
      <SmartAssistantWidget activeTab={activeTab} />

      {reminderToast && (
        <div
          role="alert"
          className="fixed top-20 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,470px)] rounded-xl border border-[#C9A45C]/80 bg-[#FEFDF9] dark:bg-[#17211C] shadow-xl p-4 text-right space-y-3"
        >
          <div className="flex items-start gap-3">
            <Bell className="w-5 h-5 text-[#144535] dark:text-[#C9A45C] shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold text-[#8A6A2F] dark:text-[#C9A45C]">
                {toastKind === 'adhan'
                  ? 'حان الآن موعد الأذان'
                  : toastKind === 'salawat'
                  ? 'صلِّ على النبي ﷺ'
                  : toastKind === 'adhkar'
                  ? 'ذِكْر الله — ألا بذكر الله تطمئن القلوب'
                  : 'تذكير من مشكاة'}
              </div>
              <p className="text-sm text-[#1B1E1C] dark:text-[#F2EFE9] leading-relaxed mt-0.5">
                {reminderToast}
              </p>
              {toastKind === 'adhan' && adhanBlocked && !adhanPlaying && (
                <p className="text-[11px] text-amber-700 dark:text-amber-300 mt-1">
                  المتصفح منع التشغيل التلقائي للصوت — اضغط الزر بالأسفل لسماع الأذان فوراً.
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setReminderToast(null)}
              aria-label="إغلاق التنبيه"
              className="p-1 rounded-lg text-[#5C615B] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {(toastKind === 'adhan' ||
            adhanPlaying ||
            toastKind === 'salawat' ||
            toastKind === 'adhkar' ||
            dhikrSpeaking) && (
            <div className="flex flex-wrap items-center gap-2 pr-8">
              {toastKind === 'adhan' && !adhanPlaying && (
                <button
                  type="button"
                  onClick={() => {
                    const s = loadPrayerAlertSettings();
                    setAdhanBlocked(false);
                    void playAdhanAudio(s.adhanVoiceId, s.adhanVolume);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#144535] text-white text-xs font-semibold hover:bg-[#0F3629] transition-colors"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  تشغيل صوت الأذان الآن
                </button>
              )}
              {(toastKind === 'adhan' || adhanPlaying) && adhanPlaying && (
                <button
                  type="button"
                  onClick={() => {
                    stopCurrentAdhan();
                    if (toastKind === 'adhan') setReminderToast(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#9F2D20] text-white text-xs font-medium hover:bg-[#842419] transition-colors"
                >
                  <VolumeX className="w-3.5 h-3.5" />
                  إيقاف الأذان
                </button>
              )}
              {(toastKind === 'salawat' || toastKind === 'adhkar') && (
                <button
                  type="button"
                  onClick={() => {
                    incrementSalawatCount();
                    setReminderToast(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C9A45C] text-[#1B1E1C] text-xs font-semibold hover:bg-[#B89249] transition-colors"
                >
                  <Heart className="w-3.5 h-3.5" />
                  {toastKind === 'salawat' ? 'صلّيت عليه ﷺ' : 'تم الذِّكر ✓'}
                </button>
              )}
              {dhikrSpeaking && (
                <button
                  type="button"
                  onClick={stopCurrentDhikrSpeech}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] text-[#1B1E1C] dark:text-[#F2EFE9] text-xs font-medium hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]"
                >
                  <VolumeX className="w-3.5 h-3.5" />
                  إيقاف الصوت
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {!reminderToast && adhanPlaying && (
        <button
          type="button"
          onClick={stopCurrentAdhan}
          className="fixed top-20 left-4 z-50 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#9F2D20] text-white text-xs font-semibold shadow-lg hover:bg-[#842419] transition-colors"
        >
          <VolumeX className="w-4 h-4" />
          إيقاف الأذان
        </button>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AudioProvider>
          <AppShell />
        </AudioProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
