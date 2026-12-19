let waiting: ServiceWorker | null = null;
let listener: (() => void) | null = null;
let accepted = false;

export function onUpdate(fn: () => void) {
  listener = fn;
  if (waiting) fn();
  return () => {
    listener = null;
  };
}

export function applyUpdate() {
  accepted = true;
  // Ein anderer Tab kann die neue Version schon aktiviert haben
  if (waiting?.state !== 'installed') return location.reload();
  waiting.postMessage('skipWaiting');
}

export async function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (accepted) location.reload();
  });
  try {
    const base = import.meta.env.BASE_URL;
    const reg = await navigator.serviceWorker.register(`${base}sw.js`, { scope: base, updateViaCache: 'none' });
    const offer = (sw: ServiceWorker | null) => {
      // Nur ein echtes Update: die neue Fassung wartet neben einer bereits aktiven.
      // Beim allerersten Start gibt es keine zweite (WebKit meldet Ereignisse dabei teils verspätet).
      if (!sw || reg.waiting !== sw || !reg.active || reg.active === sw) return;
      waiting = sw;
      listener?.();
    };
    offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const sw = reg.installing;
      sw?.addEventListener('statechange', () => sw.state === 'installed' && offer(sw));
    });
    // Homescreen-Apps laden selten neu: beim Zurückkehren nach Updates sehen
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) reg.update().catch(() => {});
    });
  } catch (e) {
    console.warn('Offline-Modus nicht verfügbar', e);
  }
}
