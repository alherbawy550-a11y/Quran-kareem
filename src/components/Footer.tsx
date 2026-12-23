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
      </div>
    </footer>
  );
};
