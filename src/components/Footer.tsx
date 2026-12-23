import React, { useState } from 'react';
import { ArrowUpLeft, MessageCircle, Sparkles } from 'lucide-react';
import { ActiveTab } from '../types/app';

const WHATSAPP_ORDER_NUMBER = '201500492203';
const WHATSAPP_ORDER_URL = `https://wa.me/${WHATSAPP_ORDER_NUMBER}?text=${encodeURIComponent('السلام عليكم، أرغب في طلب موقع مثل منصة مشكاة.')}`;

interface FooterProps {
  onNavigate?: (tab: ActiveTab) => void;
}

export const Footer: React.FC<FooterProps> = () => {
  const [burstKey, setBurstKey] = useState<number>(0);

  const handleSignatureClick = () => {
    setBurstKey((prev) => prev + 1);
  };

  return (
    <footer className="border-t border-[#E5DFD3] dark:border-[#28362F] bg-[#F6F2E9]/70 dark:bg-[#0D1310] mt-auto">
      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-7 sm:py-8 space-y-6">
        {/* Clean single-row notice & WhatsApp link */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-center sm:text-right">
          <div className="space-y-0.5">
            <p className="text-xs sm:text-sm font-semibold text-[#144535] dark:text-[#E4C98B]">
              المنصة غير محققة للربح المادي نهائيًا
            </p>
            <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9]">
              برعاية وتطوير: محمد رمضان الحرباوي
            </p>
          </div>
          <a
            href={WHATSAPP_ORDER_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-[#C9A45C]/60 bg-[#FEFDF9] dark:bg-[#141E19] hover:border-[#144535] dark:hover:border-[#C9A45C] text-[#144535] dark:text-[#E4C98B] text-xs font-semibold transition-all hover:-translate-y-0.5 shrink-0 self-center sm:self-auto"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>اطلب موقعك عبر واتساب</span>
            <span dir="ltr" className="tabular-nums opacity-90">
              {WHATSAPP_ORDER_NUMBER}
            </span>
          </a>
        </div>

        {/* Centerpiece Interactive Golden Signature */}
        <div className="flex items-center justify-center gap-3 sm:gap-5 pt-1">
          <span
            aria-hidden="true"
            className="h-px flex-1 max-w-[110px] bg-gradient-to-r from-transparent via-[#C9A45C]/50 to-[#C9A45C]/90"
          />

          <div className="relative flex items-center justify-center">
            {burstKey > 0 && (
              <span
                key={burstKey}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-2xl border-2 border-[#D4AF37] animate-gold-burst"
              />
            )}

            <a
              href={WHATSAPP_ORDER_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleSignatureClick}
              dir="ltr"
              aria-label="Powered by Mohamed Ramadan Alherbawy — تواصل مباشرة عبر واتساب"
              className="gold-signature-card group relative inline-flex flex-col items-center gap-1 px-7 sm:px-9 py-4 rounded-2xl border border-[#C9A45C]/70 dark:border-[#D4AF37]/60 bg-gradient-to-br from-[#FFF9EA] via-[#F4E4BC] to-[#E9CF94] dark:from-[#241E0F] dark:via-[#1B170C] dark:to-[#120F08] hover:border-[#A87A1E] dark:hover:border-[#F0D372] hover:-translate-y-1 hover:scale-[1.02] active:scale-[0.98] transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F6F2E9] dark:focus-visible:ring-offset-[#0D1310]"
            >
              {/* Twinkling corner star accents */}
              <Sparkles
                aria-hidden="true"
                className="gold-spark w-3.5 h-3.5 text-[#A87A1E] dark:text-[#F4DC8B] absolute top-2.5 right-3 pointer-events-none"
              />
              <Sparkles
                aria-hidden="true"
                className="gold-spark-delay w-3 h-3 text-[#B8892E] dark:text-[#D4AF37] absolute bottom-2.5 left-3 pointer-events-none"
              />

              <span className="relative z-10 text-[10px] font-bold uppercase tracking-[0.34em] text-[#7D5A14] dark:text-[#D8B863] group-hover:tracking-[0.4em] transition-all duration-300">
                Powered by
              </span>

              <span className="relative z-10 font-serif text-lg sm:text-2xl font-extrabold tracking-[0.03em] bg-gradient-to-r from-[#5E4109] via-[#A97B19] to-[#5E4109] dark:from-[#FFF0B8] dark:via-[#D4AF37] dark:to-[#F7DF8A] bg-clip-text text-transparent drop-shadow-[0_1px_0_rgba(255,255,255,0.45)] dark:drop-shadow-[0_2px_10px_rgba(212,175,55,0.28)]">
                Mohamed Ramadan Alherbawy
              </span>

              <span className="relative z-10 mt-1 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#6E4F12] dark:text-[#E8CB72] opacity-85 group-hover:opacity-100 transition-opacity">
                <MessageCircle className="w-3.5 h-3.5 text-[#8A6218] dark:text-[#F0D372] transition-transform duration-300 group-hover:scale-110" />
                <span dir="rtl">اضغط للتواصل مباشرة عبر واتساب</span>
                <span className="tabular-nums">· {WHATSAPP_ORDER_NUMBER}</span>
                <ArrowUpLeft className="w-3.5 h-3.5 transition-transform duration-300 group-hover:-translate-x-0.5 group-hover:-translate-y-0.5" />
              </span>
            </a>
          </div>

          <span
            aria-hidden="true"
            className="h-px flex-1 max-w-[110px] bg-gradient-to-l from-transparent via-[#C9A45C]/50 to-[#C9A45C]/90"
          />
        </div>
      </div>
    </footer>
  );
};
