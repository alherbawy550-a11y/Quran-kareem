import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, ExternalLink, Link2, Share2, X } from 'lucide-react';
import {
  MishkatShareTarget,
  buildShareMessage,
  downloadShareCardPng,
} from '../lib/shareHelper';

interface ShareModalProps {
  target: MishkatShareTarget | null;
  onClose: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({ target, onClose }) => {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedFull, setCopiedFull] = useState(false);
  const [downloadingCard, setDownloadingCard] = useState(false);

  const payload = useMemo(() => (target ? buildShareMessage(target) : null), [target]);

  if (!target || !payload) return null;

  const fullText = `${payload.caption}\n${payload.url}`;
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(payload.url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCopyFull = async () => {
    try {
      await navigator.clipboard.writeText(fullText);
      setCopiedFull(true);
      window.setTimeout(() => setCopiedFull(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleNativeShare = async () => {
    try {
      await navigator.share({
        title: target.title,
        text: payload.caption,
        url: payload.url,
      });
    } catch {
      // user cancelled or unavailable
    }
  };

  const handleDownloadCard = async () => {
    setDownloadingCard(true);
    try {
      await downloadShareCardPng(target);
    } finally {
      setDownloadingCard(false);
    }
  };

  const encodedUrl = encodeURIComponent(payload.url);
  const encodedFull = encodeURIComponent(fullText);
  const encodedCaption = encodeURIComponent(payload.caption);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="مشاركة من منصة مشكاة"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-[#C9A45C]/50 bg-[#FEFDF9] dark:bg-[#141E19] shadow-2xl overflow-hidden"
      >
        {/* Branded Preview Header */}
        <div className="bg-gradient-to-l from-[#144535] to-[#0D2E23] text-white p-5 sm:p-6 space-y-2 relative">
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق المشاركة"
            className="absolute top-4 left-4 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
          >
            <X className="w-4 h-4" />
          </button>
          <p className="text-[11px] font-medium text-[#E4C98B] inline-flex items-center gap-1.5">
            <Share2 className="w-3.5 h-3.5" />
            مشاركة مباشرة من موقع مشكاة
          </p>
          <h3 className="font-serif-ar text-xl sm:text-2xl font-bold leading-snug pl-8 line-clamp-2">
            {target.kind === 'verse' ? `﴿ ${target.title} ﴾` : target.title}
          </h3>
          {target.subtitle && (
            <p className="text-xs text-white/80 line-clamp-1">{target.subtitle}</p>
          )}
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {/* Site-only Link Field */}
          <div className="space-y-2">
            <label className="text-[11px] font-semibold text-[#5C615B] dark:text-[#A9B1A9] inline-flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5 text-[#144535] dark:text-[#C9A45C]" />
              رابط مشكاة المباشر (يفتح المحتوى داخل الموقع نفسه):
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                dir="ltr"
                value={payload.url}
                onFocus={(e) => e.currentTarget.select()}
                className="flex-1 min-w-0 px-3 py-2 text-[11px] rounded-xl border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
              />
              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-semibold shrink-0 transition-colors"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedLink ? 'تم النسخ' : 'نسخ الرابط'}
              </button>
            </div>
          </div>

          {/* Quick Share Platforms */}
          <div className="space-y-2">
            <p className="text-[11px] font-semibold text-[#5C615B] dark:text-[#A9B1A9]">
              مشاركة فورية برابط الموقع:
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <a
                href={`https://wa.me/?text=${encodedFull}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#144535]/25 bg-[#EEF6F2] dark:bg-[#12261E] text-[#144535] dark:text-[#84C9AF] text-xs font-semibold hover:border-[#144535]"
              >
                واتساب
                <ExternalLink className="w-3 h-3 opacity-70" />
              </a>
              <a
                href={`https://t.me/share/url?url=${encodedUrl}&text=${encodedCaption}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FAF7F0] dark:bg-[#17211C] text-[#1B1E1C] dark:text-[#E8E4DC] text-xs font-semibold hover:border-[#144535]"
              >
                تليجرام
                <ExternalLink className="w-3 h-3 opacity-70" />
              </a>
              <a
                href={`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FAF7F0] dark:bg-[#17211C] text-[#1B1E1C] dark:text-[#E8E4DC] text-xs font-semibold hover:border-[#144535]"
              >
                فيسبوك
                <ExternalLink className="w-3 h-3 opacity-70" />
              </a>
              <a
                href={`https://twitter.com/intent/tweet?text=${encodedCaption}&url=${encodedUrl}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FAF7F0] dark:bg-[#17211C] text-[#1B1E1C] dark:text-[#E8E4DC] text-xs font-semibold hover:border-[#144535]"
              >
                منصة X
                <ExternalLink className="w-3 h-3 opacity-70" />
              </a>
            </div>
          </div>

          {/* Utility Buttons */}
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#E5DFD3] dark:border-[#24322B]">
            <button
              type="button"
              onClick={() => void handleDownloadCard()}
              disabled={downloadingCard}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#C9A45C] hover:bg-[#D5B26E] text-[#101714] text-xs font-bold disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              {downloadingCard ? 'جاري التجهيز...' : 'تحميل كبطاقة PNG'}
            </button>
            <button
              type="button"
              onClick={() => void handleCopyFull()}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#D8D0C1] dark:border-[#2F4038] text-[#1B1E1C] dark:text-[#E8E4DC] text-xs font-medium hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]"
            >
              {copiedFull ? <Check className="w-3.5 h-3.5 text-[#144535]" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedFull ? 'نُسخت الرسالة' : 'نسخ النص + الرابط'}
            </button>
            {canNativeShare && (
              <button
                type="button"
                onClick={() => void handleNativeShare()}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#144535]/35 dark:border-[#C9A45C]/50 text-[#144535] dark:text-[#C9A45C] text-xs font-semibold"
              >
                <Share2 className="w-3.5 h-3.5" />
                المزيد
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
