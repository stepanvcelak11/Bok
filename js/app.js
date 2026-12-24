// Vstupní bod: načtení dat, směrování podle adresy (#sekce-id-záložka).
import { load, settings, setSetting, events, all, flush } from './store.js';
import { seed } from './sample.js';
import { applyTheme, drawSidebar, drawChrome, mountPlayer, focusMode, toggleSidebar, setRouter, watchKeyboard, go } from './shell.js';
import { registerSW } from './pwa.js';
import dashboard from './views/dashboard.js';
import books, { createBook } from './views/books.js';
import book from './views/book.js';
import gym from './views/gym.js';
import { stories, story } from './views/stories.js';
import ideas, { quickIdea } from './views/ideas.js';
import { celebrate } from './celebrate.js';
import { h, icon } from './util.js';
import { menu, btn } from './ui.js';
import { backup } from './export.js';
import reader from './views/reader.js';
import stats from './views/stats.js';
import help from './views/help.js';
import trash from './views/trash.js';
import { whatsNew } from './views/news.js';
import { purgeTrash } from './model.js';
import guide from './views/guide.js';
import course from './views/course.js';
import settingsView from './views/settings.js';

// Novou sekci přidáš tady a v NAV (js/shell.js).
const ROUTES = { nastenka: dashboard, knihy: books, kniha: book, posilovna: gym, pribehy: stories, pribeh: story, napady: ideas, pruvodce: guide, cesta: course, cteni: reader, statistiky: stats, kos: trash, napoveda: help, nastaveni: settingsView };
const view = document.getElementById('view');
let cleanup = null, turn = 0;

const route = () => { const r = location.hash.slice(1).split('-'); return ROUTES[r[0]] ? r : ['nastenka']; };
function render() {
  const mine = ++turn;
  cleanup?.(); cleanup = null;
  const r = route(), top = view.scrollTop, same = view.dataset.route === r.join('-');
  view.replaceChildren(); view.className = '';
  document.body.classList.remove('drawer');
  document.querySelectorAll('dialog[open]').forEach(d => d.close());
  if (document.body.classList.contains('focus')) focusMode(false);
  document.body.dataset.view = r[0];
  drawSidebar(r);
  let done = null;
  try { done = ROUTES[r[0]](view, r.slice(1), render) || null; }
  catch (e) { // jedna rozbitá obrazovka nesmí zavřít cestu k ostatním ani k záloze
    console.error(e); view.className = '';
    view.replaceChildren(h('div.wrap', h('div.empty', h('h2', 'Tuhle obrazovku se nepodařilo otevřít'), h('p', 'Tvoje texty jsou v pořádku uložené. Zkus to znovu, nebo si pro jistotu stáhni zálohu.'), h('div.row', btn('Zkusit znovu', 'refresh-cw', () => location.reload(), 'primary'), btn('Stáhnout zálohu', 'download', () => backup()), btn('Na nástěnku', null, () => go('nastenka'))))));
  }
  if (mine !== turn) return; // sekce mezitím přesměrovala jinam
  cleanup = done;
  view.dataset.route = r.join('-'); view.scrollTop = same ? top : 0;
}

try { await load(); }
catch (e) {
  console.error(e);
  view.replaceChildren(h('div.wrap', h('div.empty', h('h2', 'Úložiště teď neodpovídá'), h('p', 'Tvoje texty se nesmazaly, jen je zařízení právě nechce vydat. Většinou pomůže aplikaci úplně zavřít a znovu otevřít.'), h('div.row', btn('Zkusit znovu', 'refresh-cw', () => location.reload(), 'primary')))));
  document.body.dataset.failed = '1';
  await new Promise(() => {}); // dál se nepokračuje, ať nic nepřepíše data
}
if (!settings().seeded && !all('books').length && !all('stories').length) seed();
const fresh = !settings().seeded;
if (fresh) setSetting({ seeded: true });
purgeTrash(); watchKeyboard();
applyTheme(); drawChrome(); mountPlayer(); setRouter(render); render();
document.getElementById('scrim').onclick = () => document.body.classList.remove('drawer');
document.getElementById('side-close').onclick = () => toggleSidebar(false);
// jiná karta prohlížeče něco uložila → převzít její verzi
events.addEventListener('external', () => { if (document.hidden) document.addEventListener('visibilitychange', render, { once: true }); else if (!document.hasFocus()) render(); });
// rychlý zápis: Ctrl+J kdekoli, na mobilu kulaté tlačítko
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'j') { e.preventDefault(); quickIdea(); } });
document.getElementById('fab').append(icon('plus', 26));
document.getElementById('fab').onclick = e => menu(e.currentTarget, [{ label: 'Zapsat nápad', icon: 'lightbulb', run: quickIdea }, { label: 'Nový příběh', icon: 'sparkles', run: () => go('pruvodce') }, { label: 'Nová kniha', icon: 'book-plus', run: createBook }]);
events.addEventListener('goal', () => celebrate(settings().goal));
addEventListener('pointerdown', () => navigator.storage?.persist?.().catch(() => {}), { once: true });
flush();
registerSW();
document.body.dataset.ready = '1';
whatsNew(fresh);
