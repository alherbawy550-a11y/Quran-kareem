import React from 'react';
import { MessageCircle } from 'lucide-react';
import { ActiveTab } from '../types/app';
import { PWAInstallButton } from './PWAInstallButton';
import { useAuth } from '../contexts/AuthContext';

const WHATSAPP_ORDER_NUMBER = '201500492203';
const WHATSAPP_ORDER_URL = `https://wa.me/${WHATSAPP_ORDER_NUMBER}?text=${encodeURIComponent('السلام عليكم، أرغب في طلب موقع مثل منصة مشكاة.')}`;

interface FooterProps {
  onNavigate: (tab: ActiveTab) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  const { isOwner } = useAuth();
  const go = (tab: ActiveTab) => {
    onNavigate(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="border-t border-[#E5DFD3] dark:border-[#28362F] bg-[#F3EFE6]/60 dark:bg-[#0D1310] mt-auto">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-10">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="font-serif-ar text-2xl font-bold text-[#144535] dark:text-[#F2EFE9]">
              مشكاة
            </div>
            <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] mt-1">
              منصة عربية للقرآن الكريم، التلاوات، الدروس، الفيديوهات، المكتبة، زاد الصحة، والسبحة الإلكترونية.
            </p>
          </div>

          <nav
            aria-label="روابط التذييل"
            className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9]"
          >
            <button type="button" onClick={() => go('mushaf')} className="hover:text-[#144535] dark:hover:text-[#C9A45C]">
              المصحف الشريف
            </button>
            <button type="button" onClick={() => go('recitations')} className="hover:text-[#144535] dark:hover:text-[#C9A45C]">
              التلاوات
            </button>
            <button type="button" onClick={() => go('seasons')} className="hover:text-[#144535] dark:hover:text-[#C9A45C]">
              فضائل رجب وشعبان ورمضان
            </button>
            <button type="button" onClick={() => go('khutbah')} className="hover:text-[#144535] dark:hover:text-[#C9A45C]">
              مُعدّ الخطب الذكي
            </button>
            <button type="button" onClick={() => go('lessons')} className="hover:text-[#144535] dark:hover:text-[#C9A45C]">
              الدروس
            </button>
            <button type="button" onClick={() => go('videos')} className="hover:text-[#144535] dark:hover:text-[#C9A45C]">
              الفيديوهات
            </button>
            <button type="button" onClick={() => go('library')} className="hover:text-[#144535] dark:hover:text-[#C9A45C]">
              المكتبة والكتب
            </button>
            <button type="button" onClick={() => go('wellness')} className="hover:text-[#144535] dark:hover:text-[#C9A45C]">
              زاد الصحة والمشروبات
            </button>
            <button type="button" onClick={() => go('tasbeeh')} className="hover:text-[#144535] dark:hover:text-[#C9A45C]">
              السبحة والأذكار
            </button>
            <button type="button" onClick={() => go('prayers')} className="hover:text-[#144535] dark:hover:text-[#C9A45C]">
              مواقيت الصلاة والقبلة
            </button>
            <button type="button" onClick={() => go('community')} className="hover:text-[#144535] dark:hover:text-[#C9A45C]">
              الخواطر
            </button>
            <button type="button" onClick={() => go('account')} className="hover:text-[#144535] dark:hover:text-[#C9A45C]">
              حسابي
            </button>
            {isOwner && (
              <button type="button" onClick={() => go('admin')} className="text-[#8A6A2F] dark:text-[#C9A45C] hover:underline">
                لوحة التحكم
              </button>
            )}
          </nav>
        </div>

        <div className="mt-7 rounded-xl border border-[#E5DFD3] dark:border-[#28362F] bg-[#FEFDF9] dark:bg-[#141E19] px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs sm:text-sm font-semibold text-[#144535] dark:text-[#C9A45C]">
              المنصة غير محققة للربح المادي نهائيًا.
            </p>
            <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9]">
              إذا كنت ترغب في تصميم موقع مثل هذا، اطلب الآن عبر واتساب.
            </p>
          </div>
          <a
            href={WHATSAPP_ORDER_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] dark:hover:bg-[#256750] text-white text-xs font-semibold transition-colors shrink-0 self-start sm:self-auto"
          >
            <MessageCircle className="w-4 h-4" />
            <span>اطلب الآن عبر واتساب</span>
            <span dir="ltr" className="tabular-nums opacity-95">
              {WHATSAPP_ORDER_NUMBER}
            </span>
          </a>
        </div>

        <div className="mt-6 pt-5 border-t border-[#E5DFD3] dark:border-[#28362F] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#5C615B] dark:text-[#A9B1A9]">
          <p className="font-semibold text-[#144535] dark:text-[#C9A45C]">
            برعاية وتطوير: محمد رمضان الحرباوي
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <PWAInstallButton variant="subtle" />
            <p className="text-[11px]">
              نصوص المصحف والتفسير الميسر من Al-Quran Cloud · التلاوات عبر MP3Quran · مشكاة 2026
            </p>
          </div>
        </div>

        <div className="mt-7 pt-6 border-t border-[#C9A45C]/30 dark:border-[#C9A45C]/25 flex flex-col items-center justify-center">
          <div className="w-full flex items-center justify-center gap-3 sm:gap-5">
            <span className="h-px flex-1 max-w-[120px] bg-gradient-to-r from-transparent via-[#C9A45C]/60 to-[#C9A45C]/80" />
            <a
              href={WHATSAPP_ORDER_URL}
              target="_blank"
              rel="noopener noreferrer"
              dir="ltr"
              aria-label="Powered by Mohamed Ramadan Alherbawy - تواصل عبر واتساب"
              className="group inline-flex flex-col sm:flex-row items-center gap-1 sm:gap-2.5 px-5 py-2.5 rounded-xl border border-[#C9A45C]/45 dark:border-[#D4AF37]/40 bg-gradient-to-b from-[#FAF4E6] via-[#F4E9D0] to-[#ECDCBA] dark:from-[#1B1A12] dark:via-[#18160E] dark:to-[#12110B] shadow-[0_6px_24px_-8px_rgba(166,124,46,0.35)] dark:shadow-[0_6px_28px_-8px_rgba(212,175,55,0.3)] hover:border-[#B8892E] dark:hover:border-[#E6C667] hover:shadow-[0_10px_30px_-8px_rgba(184,137,46,0.48)] hover:-translate-y-0.5 transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A45C]"
            >
              <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.26em] text-[#8A6721] dark:text-[#C9A45C]/90">
                Powered by
              </span>
              <span className="font-serif text-base sm:text-lg font-extrabold tracking-[0.04em] bg-gradient-to-r from-[#7D5A14] via-[#B58724] to-[#6E4D0F] dark:from-[#F7E39D] dark:via-[#D4AF37] dark:to-[#F3D882] bg-clip-text text-transparent">
                Mohamed Ramadan Alherbawy
              </span>
              <MessageCircle className="w-3.5 h-3.5 text-[#9B7322] dark:text-[#E2C25E] group-hover:scale-110 transition-transform hidden sm:inline-block" />
            </a>
            <span className="h-px flex-1 max-w-[120px] bg-gradient-to-l from-transparent via-[#C9A45C]/60 to-[#C9A45C]/80" />
          </div>
        </div>
      </div>
    </footer>
  );
};
