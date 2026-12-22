import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Safely register Service Worker with reload-loop protection so installed PWAs always open cleanly
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  if (import.meta.env.DEV) {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => {
        regs.forEach((reg) => {
          reg.unregister().catch(() => {});
        });
      })
      .catch(() => {});
  } else try {
    let refreshing = false;
    const bootTime = Date.now();
    const hadController = Boolean(navigator.serviceWorker.controller);
    const RELOAD_GUARD_KEY = 'mishkat_sw_last_reload_ts';

    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        // Apply updated SW quietly; reload only when safe (avoid interrupting cold standalone launch)
        void updateSW(true);
      },
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;
        const checkUpdate = () => {
          registration.update().catch(() => {
            // ignore offline update check errors
          });
        };
        window.addEventListener('focus', checkUpdate);
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') checkUpdate();
        });
        window.setInterval(checkUpdate, 10 * 60 * 1000);
      },
      onRegisterError() {
        // Keep app running normally even if a WebView or browser blocks Service Workers
      },
    });

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || refreshing) return;
      // Avoid cold-start reload loops inside installed PWAs
      if (Date.now() - bootTime < 3000) return;
      try {
        const lastReload = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || '0');
        if (Date.now() - lastReload < 60000) return;
        sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
      } catch {
        // ignore sessionStorage restrictions
      }
      refreshing = true;
      window.location.reload();
    });
  } catch {
    // Never block app startup if SW registration throws
  }
}

createRoot(document.getElementById('root')!).render(<App />);
