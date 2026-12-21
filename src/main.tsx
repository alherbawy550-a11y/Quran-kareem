import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Force immediate check & seamless reload whenever a new deployment updates the Service Worker
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  let refreshing = false;

  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      void updateSW(true);
    },
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      // Check for a fresh Vercel build whenever the user returns to the app/tab
      const checkUpdate = () => {
        registration.update().catch(() => {
          // ignore offline update check errors
        });
      };
      window.addEventListener('focus', checkUpdate);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') checkUpdate();
      });
      // Also check periodically every 5 minutes
      window.setInterval(checkUpdate, 5 * 60 * 1000);
    },
  });

  const hadController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || refreshing) return;
    refreshing = true;
    window.location.reload();
  });
}

createRoot(document.getElementById('root')!).render(<App />);
