// Registrace service workeru, aktualizace a instalace na plochu.
import { toast } from './ui.js';
let evt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); evt = e; });
addEventListener('appinstalled', () => { evt = null; toast('Písmák je nainstalovaný'); });

export const install = {
  state: () => matchMedia('(display-mode: standalone)').matches || navigator.standalone ? 'installed' : evt ? 'ready' : 'manual',
  prompt: async () => { await evt?.prompt(); evt = null; },
};

export async function registerSW() {
  if (!('serviceWorker' in navigator) || typeof window.claude?.use === 'function') return;
  try {
    const reg = await navigator.serviceWorker.register('sw.js');
    const offer = w => toast('Je připravená nová verze Písmáka.', { label: 'Načíst', run: () => w.postMessage('skipWaiting') }, 30000);
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); }); });
    const had = !!navigator.serviceWorker.controller; let done = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !done) { done = true; location.reload(); } });
  } catch (e) { console.warn('Service worker se nepodařilo zaregistrovat', e); }
}
