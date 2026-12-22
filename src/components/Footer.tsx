import React from 'react';
import { ActiveTab } from '../types/app';
import { PWAInstallButton } from './PWAInstallButton';
import { useAuth } from '../contexts/AuthContext';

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

        <div className="mt-8 pt-5 border-t border-[#E5DFD3] dark:border-[#28362F] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#5C615B] dark:text-[#A9B1A9]">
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
