// Malá oslava denního cíle.
import { h, wordsLabel } from './util.js';
import { toast } from './ui.js';
import { chime } from './ambient.js';
export function celebrate(goal) {
  chime(); toast(`Denní cíl je splněný: ${wordsLabel(goal)}. Skvělá práce!`);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cols = ['#ffd94a', '#2f55d4', '#c43d6b', '#1f8a5b', '#cf5a1c', '#7a4cc0'], box = h('div.party', { 'aria-hidden': 'true' }, Array.from({ length: 46 }, (_, i) => { const a = Math.random() * Math.PI * 2, d = 120 + Math.random() * 320; return h('i', { style: { background: cols[i % 6], '--x': `${Math.cos(a) * d}px`, '--y': `${Math.sin(a) * d + 160}px`, '--r': `${Math.random() * 900 - 450}deg` } }); }));
  document.body.append(box); setTimeout(() => box.remove(), 2000);
}
