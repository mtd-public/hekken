// Install prompt + offline status. The service worker itself is /sw.js.
export const pwa = { ready: false, prompt: null, installed: false, supported: 'serviceWorker' in navigator, listeners: [] };
const ping = () => pwa.listeners.forEach((f) => f());
pwa.standalone = () => matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches && !document.fullscreenElement || navigator.standalone === true;
pwa.ios = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export function initPWA() {
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); pwa.prompt = e; ping(); });
  addEventListener('appinstalled', () => { pwa.installed = true; pwa.prompt = null; ping(); });
  if (!pwa.supported) return;
  try {
    navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => { pwa.ready = true; ping(); }).catch(() => { pwa.supported = false; ping(); });
  } catch { pwa.supported = false; }
}
export async function install() { if (!pwa.prompt) return false; const p = pwa.prompt; pwa.prompt = null; p.prompt(); const r = await p.userChoice; if (r.outcome === 'accepted') pwa.installed = true; ping(); return r.outcome === 'accepted'; }
