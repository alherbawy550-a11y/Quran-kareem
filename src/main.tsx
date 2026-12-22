import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

function showUpdateAvailableBanner() {
  if (document.getElementById('mishkat-update-banner')) return;
  const bar = document.createElement('div');
  bar.id = 'mishkat-update-banner';
  bar.setAttribute('dir', 'rtl');
  bar.style.cssText =
    'position:fixed;bottom:16px;left:50%;transform:translateX(-50%);z-index:9999;background:#144535;color:#FBF9F4;border:1px solid #C9A45C;border-radius:14px;padding:10px 14px;box-shadow:0 12px 32px rgba(0,0,0,0.35);display:flex;align-items:center;gap:12px;font-family:system-ui,-apple-system,Tahoma,sans-serif;font-size:13px;max-width:92vw;';

  const text = document.createElement('span');
  text.textContent = 'يتوفر تحديث جديد لمنصة مشكاة';
  text.style.fontWeight = '600';

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = 'تحديث الآن';
  btn.style.cssText =
    'background:#C9A45C;color:#101714;border:none;border-radius:9px;padding:6px 12px;font-weight:700;font-size:12px;cursor:pointer;white-space:nowrap;';
  btn.onclick = () => {
    window.location.reload();
  };

  bar.appendChild(text);
  bar.appendChild(btn);
  document.body.appendChild(bar);
}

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
        // Apply updated SW immediately; if silent reload is deferred, offer a one-tap refresh banner
        void updateSW(true);
        showUpdateAvailableBanner();
      },
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;
        const checkUpdate = () => {
          registration.update().catch(() => {
            // ignore offline update check errors
          });
        };
        checkUpdate();
        window.addEventListener('focus', checkUpdate);
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') checkUpdate();
        });
        window.setInterval(checkUpdate, 5 * 60 * 1000);
      },
      onRegisterError() {
        // Keep app running normally even if a WebView or browser blocks Service Workers
      },
    });

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || refreshing) return;
      // Show a one-tap refresh banner if cold-start guard suppresses automatic reload
      if (Date.now() - bootTime < 3000) {
        showUpdateAvailableBanner();
        return;
      }
      try {
        const lastReload = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || '0');
        if (Date.now() - lastReload < 60000) {
          showUpdateAvailableBanner();
          return;
        }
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
