import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, X } from 'lucide-react';
import { ActiveTab, AdminTab, SacredMonthId } from './types/app';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider } from './contexts/AuthContext';
import { AudioProvider } from './contexts/AudioContext';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { MushafView } from './components/MushafView';
import { RecitationsView } from './components/RecitationsView';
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
  applyMinuteOffset,
  formatTime12h,
  loadPrayerAlertSettings,
  loadPrayerCalcPrefs,
  playSoftAdhanChime,
} from './lib/prayerAlerts';
import { PRAYER_CITIES, fetchPrayerTimesByCity } from './lib/quranApi';
import { PrayerTimingsData } from './types/app';
import { Footer } from './components/Footer';
import { ShareModal } from './components/ShareModal';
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

  const [reminderToast, setReminderToast] = useState<string | null>(null);
  const firedRef = useRef<Set<string>>(new Set());

  const triggerReminder = useCallback((message: string) => {
    setReminderToast(message);
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification('تذكير مشكاة', {
          body: message,
          icon: './pwa-192x192.png',
          dir: 'rtl',
          lang: 'ar',
        });
      } catch {
        // ignore browser notification errors in restricted contexts
      }
    }
  }, []);

  useEffect(() => {
    const checkPrayerCache = async () => {
      try {
        const todayKey = new Date().toISOString().slice(0, 10);
        const raw = localStorage.getItem(PRAYER_CACHE_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as { dateKey?: string };
          if (parsed.dateKey === todayKey) return;
        }
        const savedCityId = localStorage.getItem('mishkat_prayer_city');
        const city = PRAYER_CITIES.find((c) => c.id === savedCityId) || PRAYER_CITIES[0];
        const calc = loadPrayerCalcPrefs();
        const rawData = await fetchPrayerTimesByCity(city, calc.methodOverride, calc.school);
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
          JSON.stringify({ dateKey: todayKey, cityName: city.nameAr, timings: data })
        );
        window.dispatchEvent(new Event('mishkat-prayer-cache-updated'));
      } catch {
        // Ignore offline errors
      }
    };
    void checkPrayerCache();

    const checkRemindersAndPrayers = () => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const timeStr = `${hh}:${mm}`;
      const nowMins = now.getHours() * 60 + now.getMinutes();
      const dayStr = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;

      // Custom user reminders
      const items = loadReminders();
      items.forEach((item) => {
        if (!item.enabled || item.time !== timeStr) return;
        const key = `${dayStr}:${item.id}:${timeStr}`;
        if (firedRef.current.has(key)) return;
        firedRef.current.add(key);
        triggerReminder(`${item.title} (${item.category})`);
      });

      // Prayer time alerts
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
                if (!pTime || !pTime.includes(':')) return;
                const [ph, pm] = pTime.split(':').map(Number);
                if (!Number.isFinite(ph) || !Number.isFinite(pm)) return;
                const prayerMins = ph * 60 + pm;
                const label = PRAYER_AR_LABELS[pKey];

                if (nowMins === prayerMins) {
                  const key = `${dayStr}:prayer:${pKey}`;
                  if (!firedRef.current.has(key)) {
                    firedRef.current.add(key);
                    if (alertSettings.chimeEnabled) playSoftAdhanChime();
                    triggerReminder(
                      `حان الآن موعد صلاة ${label} (${formatTime12h(pTime)}) — ${parsed.cityName || ''}`
                    );
                  }
                } else if (alertSettings.preAlert10m && nowMins === prayerMins - 10) {
                  const key = `${dayStr}:pre10:${pKey}`;
                  if (!firedRef.current.has(key)) {
                    firedRef.current.add(key);
                    if (alertSettings.chimeEnabled) playSoftAdhanChime();
                    triggerReminder(
                      `باقي 10 دقائق على صلاة ${label} (${formatTime12h(pTime)}) — استعد للصلاة`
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
    };

    const timer = window.setInterval(checkRemindersAndPrayers, 20000);
    return () => window.clearInterval(timer);
  }, [triggerReminder]);

  useEffect(() => {
    if (!reminderToast) return;
    const timeout = window.setTimeout(() => setReminderToast(null), 9000);
    return () => window.clearTimeout(timeout);
  }, [reminderToast]);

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

  const handleOpenSurah = (surahNumber: number, ayahNumber?: number) => {
    const safeSurah = Math.max(1, Math.min(114, surahNumber));
    setMushafSurahNumber(safeSurah);
    setMushafAyahNumber(ayahNumber ?? null);
    setActiveTab('mushaf');
    updateBrowserDeepLink('mushaf', { surah: safeSurah, ayah: ayahNumber });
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
    <div dir="rtl" className="min-h-screen flex flex-col bg-[#FBF9F4] text-[#1B1E1C] dark:bg-[#101714] dark:text-[#F2EFE9] transition-colors">
      <Header
        activeTab={activeTab}
        onNavigate={handleNavigate}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        onShareSite={handleShareSite}
      />

      <GlobalAnnouncementsBanner onNotify={triggerReminder} />

      <main className="flex-1">
        {activeTab === 'home' && (
          <HomeView
            onNavigate={handleNavigate}
            onOpenSurah={handleOpenSurah}
            onShare={setShareTarget}
          />
        )}
        {activeTab === 'mushaf' && (
          <MushafView
            initialSurahNumber={mushafSurahNumber}
            initialAyahNumber={mushafAyahNumber}
          />
        )}
        {activeTab === 'recitations' && (
          <RecitationsView onOpenSurah={handleOpenSurah} />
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
        {activeTab === 'tasbeeh' && <TasbeehView />}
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

      <Footer onNavigate={handleNavigate} />
      <PersistentAudioBar />
      <OfflineIndicator />

      <ShareModal target={shareTarget} onClose={() => setShareTarget(null)} />

      {reminderToast && (
        <div
          role="alert"
          className="fixed top-20 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,440px)] flex items-start gap-3 rounded-xl border border-[#C9A45C]/60 bg-[#FEFDF9] dark:bg-[#17211C] shadow-lg p-4 text-right"
        >
          <Bell className="w-5 h-5 text-[#144535] dark:text-[#C9A45C] shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <div className="text-xs font-semibold text-[#8A6A2F] dark:text-[#C9A45C]">
              تذكير من مشكاة
            </div>
            <p className="text-sm text-[#1B1E1C] dark:text-[#F2EFE9] leading-relaxed mt-0.5">
              {reminderToast}
            </p>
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
