// Čtečka: celý rukopis plynule za sebou, s předčítáním nahlas.
import { h, icon, sanitize, num } from '../util.js';
import { get } from '../store.js';
import { btn, iconBtn, menu, toast } from '../ui.js';
import { setTop, go } from '../shell.js';
import { textStyleMenu } from './settings.js';

const speech = self.speechSynthesis; let rate = 1;
export default function reader(root, [id]) {
  const b = get('books', id); if (!b) return go('knihy');
  const text = h('div.prose.read'), scroll = h('div.page-scroll', h('div.page', h('header.read-title', h('h1', b.title), b.subtitle && h('p', b.subtitle)), text)), bar = h('i'), key = `pismak:cteni:${id}`;
  b.chapters.forEach(c => { text.append(h('h2.ch', { data: { c: c.id } }, c.title)); c.scenes.map(x => get('scenes', x)).filter(Boolean).forEach((s, i) => { if (i) text.append(h('p.break', '* * *')); const d = h('section', h('a.edit', { href: `#kniha-${id}-editor-${s.id}`, title: `Upravit scénu ${s.title}`, 'aria-label': `Upravit scénu ${s.title}` }, icon('pencil', 15))); const x = document.createElement('div'); x.innerHTML = sanitize(s.html); d.append(...x.childNodes); text.append(d); }); });
  const paras = [...text.querySelectorAll('h2, h3, p:not(.break), li, blockquote')];
  let at = -1, on = false, keep = null;
  const play = iconBtn('play', 'Předčítat nahlas', () => on ? stop() : start(visible()));
  const visible = () => { const t = scroll.getBoundingClientRect().top; return Math.max(0, paras.findIndex(p => p.getBoundingClientRect().bottom > t + 60)); };
  function stop() { on = false; speech?.cancel(); paras[at]?.classList.remove('speaking'); play.replaceChildren(icon('play')); play.title = 'Předčítat nahlas'; }
  function start(i) {
    if (!speech) return toast('Předčítání tenhle prohlížeč neumí.');
    const v = speech.getVoices(); if (v.length && !v.some(x => /^cs/i.test(x.lang))) toast('V zařízení chybí český hlas. Přidáš ho v nastavení systému u převodu textu na řeč.');
    speech.cancel(); on = true; play.replaceChildren(icon('pause')); play.title = 'Zastavit předčítání'; say(i);
  }
  function say(i) {
    paras[at]?.classList.remove('speaking'); at = i;
    if (!on || i >= paras.length) return stop();
    const p = paras[i]; p.classList.add('speaking'); const r = p.getBoundingClientRect(), s = scroll.getBoundingClientRect(); if (r.bottom > s.bottom - 80 || r.top < s.top) p.scrollIntoView({ block: 'center', behavior: 'smooth' });
    const u = keep = new SpeechSynthesisUtterance(p.textContent); u.lang = 'cs-CZ'; u.rate = rate; const v = speech.getVoices().find(x => /^cs/i.test(x.lang)); if (v) u.voice = v;
    u.onend = () => { if (on && keep === u) say(i + 1); }; u.onerror = e => { if (on && keep === u && e.error !== 'interrupted' && e.error !== 'canceled') { stop(); toast('Předčítání se nepodařilo spustit.'); } };
    speech.speak(u);
  }
  text.addEventListener('click', e => { const i = paras.indexOf(e.target.closest('h2, h3, p, li, blockquote')); if (on && i >= 0) start(i); });
  scroll.addEventListener('scroll', () => { const m = scroll.scrollHeight - scroll.clientHeight, f = m > 0 ? scroll.scrollTop / m : 0; bar.style.width = f * 100 + '%'; try { localStorage[key] = f; } catch {} }, { passive: true });
  setTop({ title: h('h1.book-title', h('i', { style: { background: b.color } }), b.title), actions: [play,
    iconBtn('timer', 'Rychlost předčítání', e => menu(e.currentTarget, [.8, 1, 1.2, 1.5].map(x => ({ label: `Rychlost ${num(x * 100)} %`, icon: x === rate ? 'check' : 'volume-2', run: () => { rate = x; if (on) start(at); } })))),
    iconBtn('list', 'Obsah', e => menu(e.currentTarget, b.chapters.map(c => ({ label: c.title, icon: 'book-open', run: () => text.querySelector(`[data-c="${c.id}"]`).scrollIntoView() })))),
    iconBtn('type', 'Vzhled textu', textStyleMenu), btn('Zpět do knihy', 'feather', () => go(`kniha-${id}-editor`))] });
  if (!text.textContent.replace(/\s/g, '') || !b.chapters.some(c => c.scenes.some(x => get('scenes', x)?.words))) text.append(h('p.muted.none', 'Zatím tu není co číst. Jakmile něco napíšeš, najdeš to tady vysázené jako v knize.'));
  root.classList.add('fill'); root.append(h('div.reader', h('div.bar.read-bar', bar), scroll));
  let f = 0; try { f = +localStorage[key] || 0; } catch {} scroll.scrollTop = f * (scroll.scrollHeight - scroll.clientHeight);
  return () => { stop(); root.classList.remove('fill'); };
}
