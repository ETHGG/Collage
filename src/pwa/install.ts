import { useEffect, useState } from 'preact/hooks';

/** Chrome, Edge und Samsung Internet bieten die Installation über ein Ereignis an. */
interface PromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}

let pending: PromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());

addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  pending = e as PromptEvent;
  notify();
});
addEventListener('appinstalled', () => {
  pending = null;
  notify();
});

/** Liefert eine Funktion zum Installieren, sobald der Browser das anbietet, sonst null. */
export function useInstall() {
  const [, set] = useState(0);
  useEffect(() => {
    const fn = () => set((n) => n + 1);
    listeners.add(fn);
    fn();
    return () => void listeners.delete(fn);
  }, []);
  if (!pending) return null;
  return async () => {
    const event = pending!;
    pending = null;
    await event.prompt();
    await event.userChoice;
    notify();
  };
}
