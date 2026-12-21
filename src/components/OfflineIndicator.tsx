import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export const OfflineIndicator: React.FC = () => {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 right-4 z-50 inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#8A6A2F] text-white text-xs font-medium shadow-md"
    >
      <WifiOff className="w-3.5 h-3.5" />
      وضع عدم الاتصال — يتم عرض البيانات المحفوظة
    </div>
  );
};
