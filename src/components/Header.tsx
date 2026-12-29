import React, { useState } from 'react';
import {
  BookHeart,
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Compass,
  GraduationCap,
  Headphones,
  HeartPulse,
  Home,
  Library,
  Menu,
  MessageSquareQuote,
  Moon,
  ScrollText,
  Share2,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
  Video,
  X,
} from 'lucide-react';
import { ActiveTab } from '../types/app';
import { useAuth } from '../contexts/AuthContext';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  activeTab: ActiveTab;
  onNavigate: (tab: ActiveTab) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onShareSite?: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

interface NavItem {
  id: ActiveTab;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
  accentClass: string;
}

const SIDE_NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'الرئيسية', shortLabel: 'الرئيسية', icon: Home, accentClass: 'text-[#0B6B4F] dark:text-[#5FD4B0]' },
  { id: 'mushaf', label: 'المصحف الشريف', shortLabel: 'المصحف', icon: BookOpen, accentClass: 'text-[#0B6B4F] dark:text-[#4ED2A9]' },
  { id: 'recitations', label: 'التلاوات الصوتية', shortLabel: 'التلاوات', icon: Headphones, accentClass: 'text-[#0F5C75] dark:text-[#6ECBE0]' },
  { id: 'seerah', label: 'السيرة وقصص الأنبياء والصالحين', shortLabel: 'السيرة والقصص', icon: BookHeart, accentClass: 'text-[#9B6B16] dark:text-[#F2C85B]' },
  { id: 'seasons', label: 'فضائل رجب وشعبان ورمضان', shortLabel: 'المواسم', icon: CalendarDays, accentClass: 'text-[#C28A1A] dark:text-[#F2C85B]' },
  { id: 'khutbah', label: 'مُعدّ الخطب الذكي (AI)', shortLabel: 'الخطب AI', icon: ScrollText, accentClass: 'text-[#B85A18] dark:text-[#F2A668]' },
  { id: 'lessons', label: 'الدروس والشروحات', shortLabel: 'الدروس', icon: GraduationCap, accentClass: 'text-[#1D5F8A] dark:text-[#78C2F0]' },
  { id: 'videos', label: 'الفيديوهات والمرئيات', shortLabel: 'الفيديوهات', icon: Video, accentClass: 'text-[#9E3C5C] dark:text-[#EB8FA9]' },
  { id: 'library', label: 'المكتبة والكتب والمصاحف', shortLabel: 'المكتبة', icon: Library, accentClass: 'text-[#6D417A] dark:text-[#CF9BDD]' },
  { id: 'wellness', label: 'زاد الصحة والمشروبات', shortLabel: 'الصحة', icon: HeartPulse, accentClass: 'text-[#1D7A52] dark:text-[#63D99F]' },
  { id: 'tasbeeh', label: 'السبحة وحصن المسلم', shortLabel: 'السبحة', icon: Sparkles, accentClass: 'text-[#B8861B] dark:text-[#F5CE67]' },
  { id: 'prayers', label: 'مواقيت الصلاة والقبلة', shortLabel: 'الصلاة', icon: Compass, accentClass: 'text-[#0D6E73] dark:text-[#5FD4D8]' },
  { id: 'community', label: 'الخواطر والمجتمع', shortLabel: 'الخواطر', icon: MessageSquareQuote, accentClass: 'text-[#7C4D6F] dark:text-[#DF9DCA]' },
];

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onNavigate,
  darkMode,
  onToggleDarkMode,
  onShareSite,
  collapsed = false,
  onToggleCollapse,
}) => {
  const { user, isOwner, signingIn, signInWithGoogle } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (tab: ActiveTab) => {
    onNavigate(tab);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      {/* Desktop Fixed Right Side Navigation Rail (RTL primary edge) */}
      <aside
        aria-label="التنقل الجانبي"
        className={`hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:right-0 lg:z-40 border-l border-[#E2D9C8] dark:border-[#24342C] bg-[#F7F3EA]/95 dark:bg-[#0A110E]/96 backdrop-blur-md transition-[width] duration-200 ${
          collapsed ? 'lg:w-[76px]' : 'lg:w-64'
        }`}
      >
        {/* Top Wordmark + Collapse Button */}
        <div
          className={`h-16 shrink-0 border-b border-[#E2D9C8] dark:border-[#24342C] flex items-center ${
            collapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          {!collapsed && (
            <button
              type="button"
              onClick={() => handleNav('home')}
              className="flex items-center gap-2.5 text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F382B] rounded-lg"
            >
              <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#0F382B] dark:bg-[#183328] border border-[#CFA95E]/45 text-[#E8CF92] shrink-0">
                <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4" aria-hidden="true">
                  <path d="M12 2.2 18.8 5.2 21.8 12 18.8 18.8 12 21.8 5.2 18.8 2.2 12 5.2 5.2Z" stroke="currentColor" strokeWidth="1.5" />
                  <path d="M12 6.8c2.2 2.5 3.1 4.4 3.1 6.1a3.1 3.1 0 1 1-6.2 0c0-1.7.9-3.6 3.1-6.1Z" fill="currentColor" />
                </svg>
              </span>
              <span className="font-serif-ar text-2xl font-bold text-[#0F382B] dark:text-[#F3EFE7] leading-none">
                مشكاة
              </span>
            </button>
          )}
          {onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? 'توسيع القائمة الجانبية' : 'طي القائمة الجانبية'}
              title={collapsed ? 'توسيع القائمة' : 'طي القائمة'}
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#E5DFD3] dark:border-[#28362F] text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#144535] dark:hover:text-[#E4C98B] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722] transition-colors shrink-0"
            >
              {collapsed ? (
                <ChevronLeft className="w-4 h-4" />
              ) : (
                <ChevronRight className="w-4 h-4" />
              )}
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav
          aria-label="أقسام المنصة"
          className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1"
        >
          {isOwner && (
            <button
              type="button"
              onClick={() => handleNav('admin')}
              title="لوحة التحكم والإحصائيات"
              aria-label="لوحة التحكم"
              className={`w-full mb-2 flex items-center gap-2.5 rounded-xl border text-xs font-semibold transition-colors ${
                collapsed ? 'justify-center px-2 py-2.5' : 'px-3 py-2.5 text-right'
              } ${
                activeTab === 'admin'
                  ? 'bg-[#8A6A2F] border-[#8A6A2F] text-white dark:bg-[#C9A45C] dark:border-[#C9A45C] dark:text-[#101714]'
                  : 'border-[#C9A45C]/60 bg-[#C9A45C]/12 text-[#7A5C24] dark:text-[#E0BE78] hover:bg-[#C9A45C]/22'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              {!collapsed && <span className="truncate">لوحة التحكم</span>}
            </button>
          )}

          {SIDE_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                title={item.label}
                aria-label={item.label}
                aria-current={isActive ? 'page' : undefined}
                className={`group relative w-full flex items-center gap-2.5 rounded-xl text-[13px] font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#144535] ${
                  collapsed ? 'justify-center px-2 py-2.5' : 'px-3 py-2.5 text-right'
                } ${
                  isActive
                    ? 'bg-[#144535]/10 text-[#144535] dark:bg-[#C9A45C]/14 dark:text-[#F2EFE9] font-semibold'
                    : 'text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#1B1E1C] dark:hover:text-[#F2EFE9] hover:bg-[#F3EFE6]/90 dark:hover:bg-[#1C2722]'
                }`}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute right-0 top-2 bottom-2 w-[3px] rounded-l-full bg-[#144535] dark:bg-[#C9A45C]"
                  />
                )}
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                    isActive ? 'text-[#0B6B4F] dark:text-[#F2C85B]' : item.accentClass
                  }`}
                />
                {!collapsed && <span className="truncate">{item.shortLabel}</span>}
              </button>
            );
          })}
        </nav>

        {/* Bottom Utility Zone */}
        <div className="shrink-0 border-t border-[#E5DFD3] dark:border-[#28362F] p-2.5 pb-4 space-y-2">
          <div className={`flex items-center gap-1.5 ${collapsed ? 'flex-col' : 'flex-row'}`}>
            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-label={darkMode ? 'تفعيل الوضع النهاري' : 'تفعيل الوضع الليلي'}
              title={darkMode ? 'الوضع النهاري' : 'الوضع الليلي'}
              className={`inline-flex items-center justify-center gap-2 h-9 rounded-lg text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#1B1E1C] dark:hover:text-[#F2EFE9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722] transition-colors ${
                collapsed ? 'w-9' : 'flex-1 px-2.5'
              }`}
            >
              {darkMode ? <Sun className="w-4 h-4 shrink-0" /> : <Moon className="w-4 h-4 shrink-0" />}
              {!collapsed && <span>{darkMode ? 'نهاري' : 'ليلي'}</span>}
            </button>
            {onShareSite && (
              <button
                type="button"
                onClick={onShareSite}
                aria-label="مشاركة موقع مشكاة"
                title="مشاركة موقع مشكاة"
                className={`inline-flex items-center justify-center gap-1.5 h-9 rounded-lg text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9] hover:text-[#144535] dark:hover:text-[#E4C98B] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722] transition-colors ${
                  collapsed ? 'w-9' : 'flex-1 px-2.5'
                }`}
              >
                <Share2 className="w-4 h-4 shrink-0" />
                {!collapsed && <span>مشاركة</span>}
              </button>
            )}
          </div>

          {!collapsed && <PWAInstallButton variant="subtle" className="w-full justify-center" />}

          {user ? (
            <button
              type="button"
              onClick={() => handleNav('account')}
              title="حسابي والختمة"
              aria-label="حسابي"
              className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                activeTab === 'account'
                  ? 'bg-[#0F3629] dark:bg-[#389375] text-white'
                  : 'bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] dark:hover:bg-[#389375] text-white'
              } ${collapsed ? 'px-2' : 'px-3'}`}
            >
              <User className="w-4 h-4 shrink-0" />
              {!collapsed && <span>حسابي</span>}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              disabled={signingIn}
              title="تسجيل الدخول بحساب Google"
              aria-label="تسجيل الدخول"
              className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] dark:hover:bg-[#389375] text-white text-xs font-semibold transition-colors disabled:opacity-60 ${
                collapsed ? 'px-2' : 'px-3'
              }`}
            >
              <User className="w-4 h-4 shrink-0" />
              {!collapsed && <span>{signingIn ? 'جاري الدخول...' : 'تسجيل الدخول'}</span>}
            </button>
          )}
        </div>
      </aside>

      {/* Mobile / Tablet Compact Top Bar */}
      <header className="lg:hidden sticky top-0 z-40 border-b border-[#E2D9C8] dark:border-[#24342C] bg-[#F9F6EF]/95 dark:bg-[#0B120F]/95 backdrop-blur-sm">
        <div className="px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="فتح القائمة الجانبية"
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-[#171B18] dark:text-[#F3EFE7] hover:bg-[#F1ECE1] dark:hover:bg-[#16221C] transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => handleNav('home')}
              className="inline-flex items-center gap-2"
            >
              <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#0F382B] dark:bg-[#183328] border border-[#CFA95E]/45 text-[#E8CF92] shrink-0">
                <svg viewBox="0 0 24 24" fill="none" className="w-3.5 h-3.5" aria-hidden="true">
                  <path d="M12 2.2 18.8 5.2 21.8 12 18.8 18.8 12 21.8 5.2 18.8 2.2 12 5.2 5.2Z" stroke="currentColor" strokeWidth="1.5" />
                  <path d="M12 6.8c2.2 2.5 3.1 4.4 3.1 6.1a3.1 3.1 0 1 1-6.2 0c0-1.7.9-3.6 3.1-6.1Z" fill="currentColor" />
                </svg>
              </span>
              <span className="font-serif-ar text-2xl font-bold text-[#0F382B] dark:text-[#F3EFE7] tracking-tight leading-none">
                مشكاة
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-label={darkMode ? 'تفعيل الوضع النهاري' : 'تفعيل الوضع الليلي'}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-[#5C615B] dark:text-[#A9B1A9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722] transition-colors"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            {user ? (
              <button
                type="button"
                onClick={() => handleNav('account')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-medium transition-colors"
              >
                <User className="w-3.5 h-3.5" />
                حسابي
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                disabled={signingIn}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-medium transition-colors disabled:opacity-60"
              >
                {signingIn ? 'جاري...' : 'دخول'}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile / Tablet Slide-Over Side Drawer (from Right) */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex justify-start"
          role="dialog"
          aria-modal="true"
          aria-label="القائمة الجانبية"
        >
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-[min(82vw,300px)] h-full flex flex-col bg-[#FBF9F4] dark:bg-[#0E1512] border-l border-[#E5DFD3] dark:border-[#28362F] shadow-2xl">
            <div className="h-14 shrink-0 px-4 border-b border-[#E5DFD3] dark:border-[#28362F] flex items-center justify-between">
              <button
                type="button"
                onClick={() => handleNav('home')}
                className="font-serif-ar text-2xl font-bold text-[#144535] dark:text-[#F2EFE9]"
              >
                مشكاة
              </button>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="إغلاق القائمة"
                className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-[#5C615B] dark:text-[#A9B1A9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
              {isOwner && (
                <button
                  type="button"
                  onClick={() => handleNav('admin')}
                  className={`w-full mb-2 text-right px-3 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center gap-2.5 border transition-colors ${
                    activeTab === 'admin'
                      ? 'bg-[#8A6A2F] border-[#8A6A2F] text-white dark:bg-[#C9A45C] dark:border-[#C9A45C] dark:text-[#101714]'
                      : 'border-[#C9A45C]/60 text-[#7A5C24] dark:text-[#E0BE78] bg-[#C9A45C]/12'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  لوحة التحكم والإحصائيات
                </button>
              )}

              {SIDE_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    className={`w-full flex items-center gap-2.5 text-right px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-[#144535] text-white dark:bg-[#2E7D63]'
                        : 'text-[#1B1E1C] dark:text-[#F2EFE9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => handleNav('account')}
                className={`w-full flex items-center gap-2.5 text-right px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  activeTab === 'account'
                    ? 'bg-[#144535] text-white dark:bg-[#2E7D63]'
                    : 'text-[#1B1E1C] dark:text-[#F2EFE9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]'
                }`}
              >
                <User className="w-4 h-4 shrink-0" />
                <span>حسابي والختمة</span>
              </button>
            </nav>

            <div className="shrink-0 p-3 border-t border-[#E5DFD3] dark:border-[#28362F] space-y-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleDarkMode}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9] bg-[#F3EFE6] dark:bg-[#1C2722]"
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
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-[#144535] dark:text-[#E4C98B] bg-[#144535]/10 dark:bg-[#C9A45C]/15"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    مشاركة الموقع
                  </button>
                )}
              </div>
              <PWAInstallButton variant="subtle" className="w-full justify-center" />
            </div>
          </div>
        </div>
      )}
    </>
  );
};
