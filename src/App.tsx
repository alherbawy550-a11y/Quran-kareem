import { useEffect, useState } from 'react';
import { ActiveTab } from './types/app';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider } from './contexts/AuthContext';
import { AudioProvider } from './contexts/AudioContext';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { MushafView } from './components/MushafView';
import { RecitationsView } from './components/RecitationsView';
import { LessonsView } from './components/LessonsView';
import { LibraryView } from './components/LibraryView';
import { WellnessView } from './components/WellnessView';
import { TasbeehView } from './components/TasbeehView';
import { PrayerTimesView } from './components/PrayerTimesView';
import { CommunityView } from './components/CommunityView';
import { AccountView } from './components/AccountView';
import { PersistentAudioBar } from './components/PersistentAudioBar';
import { Footer } from './components/Footer';

function AppShell() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [mushafSurahNumber, setMushafSurahNumber] = useState(1);
  const [mushafAyahNumber, setMushafAyahNumber] = useState<number | null>(null);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('mishkat_theme') === 'dark';
    } catch {
      return false;
    }
  });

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

  const handleOpenSurah = (surahNumber: number, ayahNumber?: number) => {
    setMushafSurahNumber(Math.max(1, Math.min(114, surahNumber)));
    setMushafAyahNumber(ayahNumber ?? null);
    setActiveTab('mushaf');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div dir="rtl" className="min-h-screen flex flex-col bg-[#FBF9F4] text-[#1B1E1C] dark:bg-[#101714] dark:text-[#F2EFE9] transition-colors">
      <Header
        activeTab={activeTab}
        onNavigate={setActiveTab}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
      />

      <main className="flex-1">
        {activeTab === 'home' && (
          <HomeView onNavigate={setActiveTab} onOpenSurah={handleOpenSurah} />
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
        {activeTab === 'lessons' && <LessonsView />}
        {activeTab === 'library' && <LibraryView />}
        {activeTab === 'wellness' && <WellnessView />}
        {activeTab === 'tasbeeh' && <TasbeehView />}
        {activeTab === 'prayers' && <PrayerTimesView />}
        {activeTab === 'community' && <CommunityView />}
        {activeTab === 'account' && <AccountView onOpenSurah={handleOpenSurah} />}
      </main>

      <Footer onNavigate={setActiveTab} />
      <PersistentAudioBar />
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
