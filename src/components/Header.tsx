import React, { useState } from 'react';
import { Menu, Moon, Share2, ShieldCheck, Sun, User, X } from 'lucide-react';
import { ActiveTab } from '../types/app';
import { useAuth } from '../contexts/AuthContext';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  activeTab: ActiveTab;
  onNavigate: (tab: ActiveTab) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onShareSite?: () => void;
}

const PRIMARY_NAV: { id: ActiveTab; label: string }[] = [
  { id: 'mushaf', label: 'المصحف' },
  { id: 'recitations', label: 'التلاوات' },
  { id: 'seasons', label: 'المواسم' },
  { id: 'khutbah', label: 'الخطب AI' },
  { id: 'lessons', label: 'الدروس' },
  { id: 'videos', label: 'الفيديوهات' },
  { id: 'library', label: 'المكتبة' },
  { id: 'tasbeeh', label: 'السبحة' },
];

const ALL_MOBILE_NAV: { id: ActiveTab; label: string }[] = [
  { id: 'home', label: 'الرئيسية' },
  { id: 'mushaf', label: 'المصحف الشريف' },
  { id: 'recitations', label: 'التلاوات الصوتية' },
  { id: 'seasons', label: 'فضائل رجب وشعبان ورمضان' },
  { id: 'khutbah', label: 'مُعدّ الخطب الذكي (AI)' },
  { id: 'lessons', label: 'الدروس والشروحات' },
  { id: 'videos', label: 'الفيديوهات والمرئيات' },
  { id: 'library', label: 'المكتبة والكتب والمصاحف' },
  { id: 'wellness', label: 'الصحة والمشروبات النبوية' },
  { id: 'tasbeeh', label: 'السبحة وحصن المسلم' },
  { id: 'prayers', label: 'مواقيت الصلاة والقبلة' },
  { id: 'community', label: 'الخواطر والمجتمع' },
  { id: 'account', label: 'حسابي والختمة' },
];

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onNavigate,
  darkMode,
  onToggleDarkMode,
  onShareSite,
}) => {
  const { user, isOwner, signingIn, signInWithGoogle } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (tab: ActiveTab) => {
    onNavigate(tab);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E5DFD3] dark:border-[#28362F] bg-[#FBF9F4]/95 dark:bg-[#101714]/95 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
        {/* Zone 1: Single wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="font-serif-ar text-2xl font-bold text-[#144535] dark:text-[#F2EFE9] tracking-tight whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#144535] rounded"
        >
          مشكاة
        </button>

        {/* Zone 2: Concise single-line links */}
        <nav
          aria-label="التنقل الرئيسي"
          className="hidden md:flex items-center gap-3.5 lg:gap-5 text-[13px] lg:text-sm font-medium text-[#5C615B] dark:text-[#A9B1A9]"
        >
          {PRIMARY_NAV.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#144535] rounded ${
                  isActive
                    ? 'text-[#144535] dark:text-[#F2EFE9] font-semibold'
                    : 'hover:text-[#1B1E1C] dark:hover:text-[#F2EFE9]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-[#144535] dark:bg-[#C9A45C]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Theme, Owner Control Panel icon, Account / Sign-in, Mobile toggle */}
        <div className="flex items-center gap-2.5 shrink-0">
          {onShareSite && (
            <button
              type="button"
              onClick={onShareSite}
              aria-label="مشاركة موقع مشكاة"
              title="مشاركة موقع مشكاة"
              className="hidden md:inline-flex items-center justify-center w-9 h-9 rounded-lg text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#144535] dark:hover:text-[#E4C98B] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722] transition-colors shrink-0"
            >
              <Share2 className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? 'تفعيل الوضع النهاري' : 'تفعيل الوضع الليلي'}
            title={darkMode ? 'الوضع النهاري' : 'الوضع الليلي'}
            className="hidden md:inline-flex items-center justify-center w-9 h-9 rounded-lg text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#1B1E1C] dark:hover:text-[#F2EFE9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722] transition-colors shrink-0"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {isOwner && (
            <button
              type="button"
              onClick={() => handleNav('admin')}
              aria-label="لوحة التحكم"
              title="لوحة التحكم"
              className={`inline-flex items-center justify-center gap-1.5 h-9 px-2.5 xl:px-3 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'admin'
                  ? 'bg-[#8A6A2F] border-[#8A6A2F] text-white dark:bg-[#C9A45C] dark:border-[#C9A45C] dark:text-[#101714]'
                  : 'border-[#C9A45C] bg-[#C9A45C]/12 text-[#7A5C24] dark:text-[#E0BE78] hover:bg-[#C9A45C]/25'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span className="hidden xl:inline">لوحة التحكم</span>
            </button>
          )}

          {user ? (
            <button
              type="button"
              onClick={() => handleNav('account')}
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] dark:hover:bg-[#389375] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <User className="w-3.5 h-3.5" />
              حسابي
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              disabled={signingIn}
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] dark:hover:bg-[#389375] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              {signingIn ? 'جاري الدخول...' : 'تسجيل الدخول'}
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-[#1B1E1C] dark:text-[#F2EFE9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722] transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#E5DFD3] dark:border-[#28362F] bg-[#FBF9F4] dark:bg-[#101714] px-5 py-4 space-y-1">
          {isOwner && (
            <button
              type="button"
              onClick={() => handleNav('admin')}
              className={`w-full mb-2 text-right px-3 py-2.5 rounded-lg text-sm font-semibold inline-flex items-center gap-2 border transition-colors ${
                activeTab === 'admin'
                  ? 'bg-[#8A6A2F] border-[#8A6A2F] text-white dark:bg-[#C9A45C] dark:border-[#C9A45C] dark:text-[#101714]'
                  : 'border-[#C9A45C]/60 text-[#7A5C24] dark:text-[#E0BE78] bg-[#C9A45C]/12'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              لوحة التحكم والإحصائيات
            </button>
          )}

          {ALL_MOBILE_NAV.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`w-full text-right px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#144535] text-white dark:bg-[#2E7D63]'
                    : 'text-[#1B1E1C] dark:text-[#F2EFE9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]'
                }`}
              >
                {item.label}
              </button>
            );
          })}

          <div className="pt-3 mt-2 border-t border-[#E5DFD3] dark:border-[#28362F] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleDarkMode}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9] bg-[#F3EFE6] dark:bg-[#1C2722]"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                {darkMode ? 'نهاري' : 'ليلي'}
              </button>
              {onShareSite && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onShareSite();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-[#144535] dark:text-[#E4C98B] bg-[#144535]/10 dark:bg-[#C9A45C]/15"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  مشاركة الموقع
                </button>
              )}
            </div>
            {!user && (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  void signInWithGoogle();
                }}
                className="flex-1 py-2 px-4 rounded-lg bg-[#144535] dark:bg-[#2E7D63] text-white text-xs font-medium"
              >
                تسجيل الدخول بحساب Google
              </button>
            )}
          </div>
          <div className="pt-2">
            <PWAInstallButton variant="subtle" className="w-full" />
          </div>
        </div>
      )}
    </header>
  );
};
