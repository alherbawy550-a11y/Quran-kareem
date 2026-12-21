import React, { useEffect, useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface PWAInstallButtonProps {
  variant?: 'primary' | 'subtle';
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'subtle',
  className = '',
}) => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(standalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setIsInstalled(true);
        setDeferredPrompt(null);
      }
      return;
    }
    setShowGuide(true);
  };

  const buttonClasses =
    variant === 'primary'
      ? `inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] dark:hover:bg-[#389375] text-white text-sm font-medium transition-colors whitespace-nowrap ${className}`
      : `inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] text-[#1B1E1C] dark:text-[#F2EFE9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722] text-xs font-medium transition-colors whitespace-nowrap ${className}`;

  return (
    <>
      <button type="button" onClick={() => void handleClick()} className={buttonClasses}>
        {deferredPrompt ? <Download className="w-4 h-4" /> : <Smartphone className="w-4 h-4" />}
        تثبيت التطبيق
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
        >
          <div className="max-w-sm w-full rounded-2xl bg-[#FEFDF9] dark:bg-[#17211C] border border-[#E5DFD3] dark:border-[#28362F] p-6 space-y-4 text-right">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-serif-ar text-xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
                تثبيت مشكاة على جهازك
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="إغلاق"
                className="p-1 rounded-lg text-[#5C615B] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {isIOS ? (
              <ol className="space-y-2 text-sm text-[#5C615B] dark:text-[#A9B1A9] list-decimal pr-5 leading-relaxed">
                <li>اضغط على زر <strong>المشاركة (Share)</strong> أسفل متصفح Safari.</li>
                <li>اختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.</li>
                <li>اضغط <strong>إضافة (Add)</strong> ليظهر كتطبيق مستقل.</li>
              </ol>
            ) : (
              <ol className="space-y-2 text-sm text-[#5C615B] dark:text-[#A9B1A9] list-decimal pr-5 leading-relaxed">
                <li>افتح قائمة المتصفح (الثلاث نقاط أعلى المتصفح).</li>
                <li>اختر <strong>تثبيت التطبيق (Install app)</strong> أو <strong>إضافة إلى الشاشة الرئيسية</strong>.</li>
                <li>سيعمل التطبيق مباشرة بملء الشاشة وبدون شريط المتصفح.</li>
              </ol>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-lg bg-[#144535] text-white text-xs font-medium"
            >
              فهمت
            </button>
          </div>
        </div>
      )}
    </>
  );
};
