// Kostra aplikace: postranní panel, horní lišta, přehrávač, režim soustředění a hledání.
import { h, icon, fold } from './util.js';
import { all, settings, setSetting, status, events, flush } from './store.js';
import { bookTouched, searchAll } from './model.js';
import { btn, iconBtn, dialog, toast } from './ui.js';
import * as amb from './ambient.js';

let router = null, own = 0;
export const setRouter = fn => { router = fn; };
/** Přejde do jiné sekce a hned ji vykreslí (nečeká na událost hashchange). */
export function go(hash) {
  if (location.hash.slice(1) !== hash) { own++; location.hash = hash; }
  router();
}
addEventListener('hashchange', () => own ? own-- : router());
const $ = id => document.getElementById(id);
const mobile = matchMedia('(max-width: 820px)');

/* ---------- vzhled ---------- */
const hostTheme = document.documentElement.dataset.theme;
const dark = matchMedia('(prefers-color-scheme: dark)');
export function applyTheme() {
  const s = settings(), root = document.documentElement;
  const mode = s.theme !== 'system' ? s.theme : hostTheme || (dark.matches ? 'dark' : 'light');
  root.dataset.mode = mode;
  root.dataset.font = s.font; root.dataset.width = s.width; root.dataset.accent = s.accent || 'inkoust'; root.dataset.paper = s.paper || 'bily'; root.dataset.justify = s.justify ? '1' : '';
  root.style.setProperty('--prose-size', s.size + 'px');
  document.querySelector('meta[name=theme-color]').content = mode === 'dark' ? '#1b1c21' : '#f5f5f3';
  try { localStorage['pismak:theme'] = s.theme; } catch {}
}
dark.addEventListener('change', applyTheme);
events.addEventListener('settings', applyTheme);

/* ---------- postranní panel ---------- */
export const NAV = [
  ['nastenka', 'Nástěnka', 'layout-dashboard'], ['knihy', 'Knihy', 'book-open'], ['posilovna', 'Posilovna', 'dumbbell'],
  ['pribehy', 'Příběhy', 'file-text'], ['napady', 'Trezor nápadů', 'lightbulb'], ['statistiky', 'Statistiky', 'chart-column'], ['napoveda', 'Jak na to', 'circle-help'], ['nastaveni', 'Nastavení', 'settings'],
];
export function drawSidebar(route) {
  const books = all('books').sort((a, b) => bookTouched(b) - bookTouched(a)).slice(0, 5);
  const cur = { kniha: 'knihy', cteni: 'knihy', pribeh: 'pribehy', kos: 'nastaveni', pruvodce: 'posilovna', cesta: 'posilovna' }[route[0]] || route[0];
  $('nav').replaceChildren(
    h('button.search-btn', { type: 'button', onclick: palette }, icon('search', 16), h('span', 'Hledat'), h('kbd', /Mac|iP/.test(navigator.platform) ? '⌘K' : 'Ctrl K')),
    ...NAV.flatMap(([id, t, ic]) => [
      h('a', { href: '#' + id, data: { nav: id }, title: t, 'aria-current': cur === id ? 'page' : null }, icon(ic), h('span', t)),
      id === 'knihy' && books.length ? h('div.nav-books', books.map(b => h('a', { href: `#kniha-${b.id}-editor`, 'aria-current': route[1] === b.id ? 'true' : null }, h('i', { style: { background: b.color } }), h('span', b.title)))) : '',
    ]));
  $('tabbar').replaceChildren(...[['nastenka', 'Nástěnka', 'layout-dashboard'], ['knihy', 'Knihy', 'book-open'], ['posilovna', 'Posilovna', 'dumbbell'], ['napady', 'Nápady', 'lightbulb']].map(([id, t, ic]) => h('a', { href: '#' + id, 'aria-current': cur === id ? 'page' : null }, icon(ic, 21), t)),
    h('button', { type: 'button', 'aria-current': ['pribehy', 'statistiky', 'napoveda', 'nastaveni'].includes(cur) ? 'page' : null, onclick: () => toggleSidebar(true) }, icon('menu', 21), 'Více'));
}
export function toggleSidebar(on) {
  if (mobile.matches) document.body.classList.toggle('drawer', on);
  else setSetting({ sidebar: on ?? !settings().sidebar });
  drawChrome();
}
export function drawChrome() { document.body.classList.toggle('no-side', !settings().sidebar); }

/** Horní lišta aktuální sekce. */
export function setTop({ title, extra, actions = [] }) {
  $('top').replaceChildren(
    iconBtn('panel-left', 'Postranní panel (Ctrl+B mimo text)', () => toggleSidebar(), 'side-toggle'),
    ...[typeof title === 'string' ? h('h1', title) : title, extra].filter(Boolean),
    h('div.top-actions', actions));
}

/* ---------- stav ukládání ---------- */
export function saveBadge() {
  const el = h('span.save-state', { role: 'status' });
  const draw = () => {
    if (!el.isConnected && el.dataset.on) return events.removeEventListener('status', draw);
    el.dataset.on = 1; el.dataset.state = status.state;
    el.replaceChildren(status.state === 'saved' ? icon('check', 14) : '', { saved: 'Uloženo', saving: 'Ukládám…', error: 'Neuloženo!' }[status.state]);
  };
  events.addEventListener('status', draw); draw();
  return el;
}
let warned = false;
events.addEventListener('status', () => {
  if (status.state === 'error' && !warned) { warned = true; toast('Ukládání do zařízení selhalo. Zkontroluj volné místo a raději si stáhni zálohu.', { label: 'Stáhnout zálohu', run: () => import('./export.js').then(m => m.backup()) }, 15000); }
  if (status.state === 'saved') warned = false;
});

/* ---------- režim soustředění ---------- */
export function focusMode(on = !document.body.classList.contains('focus')) {
  document.body.classList.toggle('focus', on); document.body.classList.remove('show-tree', 'show-insp');
  if (on) { document.documentElement.requestFullscreen?.().catch(() => {}); toast('Režim soustředění. Ukončíš ho klávesou Esc.'); }
  else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && document.body.classList.contains('focus')) focusMode(false); });

/* ---------- přehrávač atmosféry ---------- */
export function mountPlayer() {
  const draw = () => {
    const names = amb.SOUNDS.filter(s => amb.active.has(s.key)).map(s => s.label);
    $('player').replaceChildren(
      h('div.sounds', { role: 'group', 'aria-label': 'Zvuky na pozadí' }, amb.SOUNDS.map(s => h('button', { type: 'button', title: s.label, 'aria-label': s.label, 'aria-pressed': String(amb.active.has(s.key)), onclick: () => amb.toggleSound(s.key) }, icon(s.icon, 17)))),
      h('div.play-row',
        iconBtn(amb.isPlaying ? 'pause' : 'play', amb.isPlaying ? 'Pozastavit zvuky' : 'Přehrát zvuky', amb.playPause, 'play'),
        h('span.now', names.join(' + ') || 'Atmosféra'),
        h('input', { type: 'range', min: 0, max: 1, step: .02, value: settings().volume, 'aria-label': 'Hlasitost', title: 'Hlasitost', oninput: e => amb.setVolume(+e.target.value) }), iconBtn('sliders-horizontal', 'Hudba a zvuky', mixer, 'mix')));
    $('focus-sound').replaceChildren(icon(amb.isPlaying ? 'pause' : 'volume-2'));
  };
  amb.changed.addEventListener('change', draw); draw();
  $('focus-sound').onclick = mixer;
  $('focus-exit').onclick = () => focusMode(false);
}

/** Řádek pod mixem: uložit současnou kombinaci, nebo smazat tu, která právě hraje. */
function ownMood() {
  if (!amb.active.size) return '';
  const mine = amb.myMoods().find(([, m]) => amb.moodOn(m));
  if (mine) return h('div.own-mood', h('span', `Hraje tvoje „${mine[0]}“`), btn('Uložit hlasitosti', 'check', () => { amb.saveMood(mine[0]); toast('Uloženo'); }), btn('Smazat', 'trash-2', () => amb.dropMood(mine[0])));
  return h('form.own-mood', { onsubmit: e => { e.preventDefault(); const n = e.target.elements[0].value.trim(); if (!n) return e.target.elements[0].focus(); amb.saveMood(n); toast('Kombinace je uložená nahoře'); } }, h('input', { type: 'text', maxlength: 40, placeholder: 'Pojmenuj tuhle kombinaci', 'aria-label': 'Název kombinace' }), h('button.btn', { type: 'submit' }, icon('plus'), 'Uložit'));
}
export function mixer() {
  document.body.classList.remove('drawer');
  dialog('Hudba a zvuky', () => {
    const box = h('div'), draw = () => box.replaceChildren(
      h('p.muted', 'Zapni si, co chceš, a slaď hlasitost. Melodii samotnou, jen ptáky, nebo všechno dohromady.'),
      h('div.chips.moods', { role: 'group', 'aria-label': 'Kombinace' }, [...amb.myMoods(), ...amb.MOODS].map(([t, m], i) => h('button', { type: 'button', class: i < amb.myMoods().length ? 'mine' : '', 'aria-pressed': String(amb.isPlaying && amb.moodOn(m)), onclick: () => amb.setMood(m) }, t))),
      ...['Hudba', 'Příroda', 'Místa'].map(gr => [h('h3', gr), h('div.mix-list', amb.SOUNDS.filter(s => s.group === gr).map(s => { const on = amb.active.has(s.key); return h('div', { class: on ? 'on' : '' }, h('button', { type: 'button', 'aria-pressed': String(on), onclick: () => amb.toggleSound(s.key) }, icon(s.icon, 20), s.label), h('input', { type: 'range', min: 0, max: 1, step: .02, value: amb.level(s.key), disabled: !on, 'aria-label': `Hlasitost: ${s.label}`, oninput: e => amb.setLevel(s.key, +e.target.value) })); }))]).flat(),
      ownMood(),
      h('label.set', h('span', 'Celková hlasitost'), h('input', { type: 'range', min: 0, max: 1, step: .02, value: settings().volume, oninput: e => amb.setVolume(+e.target.value) })),
      h('label.set', h('span', 'Vypnout za'), h('select', { value: '0', onchange: e => amb.setSleep(+e.target.value) }, [[0, amb.sleepAt ? 'Zrušit časovač' : 'Nevypínat'], [15, '15 minut'], [30, '30 minut'], [60, 'hodinu']].map(([v, t]) => h('option', { value: String(v) }, t)), amb.sleepAt ? h('option', { value: 'x', selected: true, disabled: true }, `Zbývá ${Math.ceil((amb.sleepAt - Date.now()) / 6e4)} min`) : '')),
      h('div.dlg-foot', btn(amb.isPlaying ? 'Pozastavit' : 'Přehrát', amb.isPlaying ? 'pause' : 'play', amb.playPause, 'primary')));
    amb.changed.addEventListener('change', () => box.isConnected && draw()); draw();
    return box;
  });
}

/* ---------- klávesnice na dotyku: výška podle viditelné plochy ---------- */
export function watchKeyboard() {
  const v = self.visualViewport; if (!v || !matchMedia('(pointer: coarse)').matches) return;
  let full = v.height, w = v.width;
  const fit = () => {
    if (v.width !== w) { w = v.width; full = v.height; } full = Math.max(full, v.height);
    const kb = v.scale === 1 && full - v.height > 140;
    document.body.classList.toggle('kb', kb);
    document.documentElement.style.setProperty('--vh', kb ? v.height + 'px' : '100%');
    if (kb) scrollTo(0, 0);
  };
  v.addEventListener('resize', fit); v.addEventListener('scroll', () => document.body.classList.contains('kb') && scrollTo(0, 0));
}

/* ---------- hledání (Ctrl+K) ---------- */
export function palette() {
  if (document.querySelector('dialog.palette')) return;
  document.body.classList.remove('drawer');
  dialog('Hledat', close => {
    const list = h('div.results'), go2 = hash => { close(); go(hash); };
    const draw = () => {
      const q = input.value, res = searchAll(q);
      const nav = NAV.filter(n => fold(n[1]).includes(fold(q))).map(n => ({ type: 'Sekce', title: n[1], hash: n[0] }));
      const items = [...(q.trim() ? [] : nav), ...res, ...(q.trim() ? nav : [])];
      list.replaceChildren(...items.map((r, i) => h('button', { type: 'button', class: i ? '' : 'sel', onclick: () => go2(r.hash) },
        h('small', r.type), h('span', h('strong', r.title), r.extra && h('em', r.extra), r.snippet && h('span.snip', r.snippet)))));
      if (!items.length) list.append(h('p.muted', 'Nic takového tu není.'));
    };
    const move = d => { const b = [...list.querySelectorAll('button')]; if (!b.length) return; const i = b.findIndex(x => x.classList.contains('sel')); b[i]?.classList.remove('sel'); const n = b[(i + d + b.length) % b.length]; n.classList.add('sel'); n.scrollIntoView({ block: 'nearest' }); };
    const input = h('input', { type: 'search', placeholder: 'Scény, postavy, události, nápady…', 'aria-label': 'Hledat všude', oninput: draw, onkeydown: e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); move(1); } else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
      else if (e.key === 'Enter') { e.preventDefault(); list.querySelector('.sel')?.click(); }
    } });
    draw();
    return [input, list];
  }, { cls: 'palette' });
}

addEventListener('keydown', e => {
  const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
  if (mod && k === 'k') { e.preventDefault(); palette(); }
  else if (mod && k === 'b' && !e.target.isContentEditable) { e.preventDefault(); toggleSidebar(); }
  else if (mod && k === 's') { e.preventDefault(); flush().then(() => toast('Uloženo. Písmák ukládá sám, průběžně.')); }
  else if (e.key === 'F9' && document.querySelector('.prose')) { e.preventDefault(); focusMode(); }
  else if (e.key === 'Escape' && !document.querySelector('dialog[open]') && !e.defaultPrevented) {
    if (document.body.classList.contains('focus')) focusMode(false); else document.body.classList.remove('drawer', 'show-tree', 'show-insp');
  }
});
