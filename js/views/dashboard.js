import { h, icon, num, plural, wordsLabel, when, addDays, dayKey, htmlText } from '../util.js';
import { all, settings, setSetting } from '../store.js';
import { bookScenes, bookTouched, wordsOn, streak, totalWords, goal } from '../model.js';
import { btn, promptBox } from '../ui.js';
import { setTop, go } from '../shell.js';
import { bookCover, createBook } from './books.js';
import { storyRow } from './stories.js';
import { ideaForm, ideaRow } from './ideas.js';
import { scenery } from '../scenery.js';
import { backup } from '../export.js';

/** Poslední rozepsané místo: scéna knihy nebo příběh. */
function lastPlace() {
  const c = [];
  for (const b of all('books')) for (const s of bookScenes(b)) c.push({ at: s.updatedAt + (s.id === b.lastScene ? 1 : 0), html: s.html, title: s.title, where: b.title, hash: `kniha-${b.id}-editor-${s.id}` });
  for (const s of all('stories')) if (!s.done) c.push({ at: s.updatedAt, html: s.html, title: s.title || 'Rozepsaný sprint', where: 'Posilovna', hash: `pribeh-${s.id}` });
  return c.sort((a, b) => b.at - a.at)[0];
}
const lastSentence = t => { const p = t.trim().split(/\n+/).pop() || ''; const m = p.match(/[^.!?…]+[.!?…]+[“”"]?\s*|[^.!?…]+$/g) || [p]; let o = ''; while (m.length && (o + m[m.length - 1]).length < 150) o = m.pop() + o; return (o || p.slice(-150)).trim(); };

export default function dashboard(root, _, refresh) {
  const hour = new Date().getHours();
  setTop({ title: hour < 5 ? 'Dobrou noc' : hour < 9 ? 'Dobré ráno' : hour < 18 ? 'Dobrý den' : 'Dobrý večer', actions: [btn('Nová kniha', 'plus', createBook)] });
  const last = lastPlace(), today = wordsOn(new Date()), g = goal(), pct = Math.min(100, today / g * 100), st = streak();
  const sentence = last && lastSentence(htmlText(last.html));

  const part = hour < 5 || hour >= 21 ? 'noc' : hour < 9 ? 'rano' : hour < 17 ? 'den' : 'vecer';
  const hero = h('section.hero', { data: { t: part } }, scenery(part),
    h('div.resume',
      last ? [h('p.where', `${last.where}, ${last.title}`), h('blockquote', sentence || 'Prázdná stránka čeká', h('i.caret')), h('div.row', btn('Pokračovat v psaní', 'feather', () => go(last.hash), 'light'), btn('Začít něco nového', 'sparkles', () => go('posilovna'), 'ghost'))]
        : [h('blockquote', 'Tady se jednou objeví tvoje poslední věta', h('i.caret')), h('div.row', btn('Založit knihu', 'book-plus', createBook, 'light'), btn('Postavit povídku', 'sparkles', () => go('pruvodce'), 'ghost'))]),
    h('div.today',
      h('p', 'Dnes'), h('p.big', num(today), h('small', ` z ${wordsLabel(g).replace('slovo', 'slova').replace('slovaa', 'slova')}`)),
      h('div.bar', { role: 'progressbar', 'aria-valuenow': Math.round(pct), 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': 'Denní cíl' }, h('i', { style: { width: pct + '%' } })),
      h('div.row', h('span', today >= g ? 'Cíl splněn, dnes už píšeš navíc.' : `Zbývá ${num(g - today)}`),
        h('button.link', { type: 'button', onclick: async () => { const v = parseInt(await promptBox('Denní cíl slov', String(g))); if (v > 0) { setSetting({ goal: Math.min(v, 100000) }); refresh(); } } }, 'Změnit cíl'))));

  /* aktivita: posledních 5 týdnů */
  const now = new Date(), start = addDays(now, -((now.getDay() + 6) % 7) - 28);
  const cells = Array.from({ length: 35 }, (_, i) => { const d = addDays(start, i), w = wordsOn(d), fut = dayKey(d) > dayKey(now); return h('i', { data: { l: fut ? 'x' : !w ? 0 : w < g / 2 ? 1 : w < g ? 2 : 3, today: dayKey(d) === dayKey(now) ? 1 : '' }, title: fut ? '' : `${d.toLocaleDateString('cs-CZ', { day: 'numeric', month: 'numeric' })}: ${wordsLabel(w)}` }); });
  const stats = h('section.stats',
    h('div', h('b', num(st)), h('span', plural(st, 'den v řadě', 'dny v řadě', 'dní v řadě')), h('small', !st ? 'Napiš dnes aspoň slovo a série začne.' : wordsOn(now) ? 'Dnešek už se počítá.' : 'Dnes ještě nic, série čeká.')),
    h('div', h('b', num(totalWords())), h('span', 'slov celkem'), h('small', `${num(all('books').length)} ${plural(all('books').length, 'kniha', 'knihy', 'knih')}, ${num(all('stories').length)} ${plural(all('stories').length, 'příběh', 'příběhy', 'příběhů')}`)),
    h('a.heat', { href: '#statistiky', title: 'Otevřít statistiky' }, h('div.grid', { role: 'img', 'aria-label': 'Aktivita za posledních pět týdnů' }, cells), h('small', 'Posledních pět týdnů, výraznější = víc slov')));

  const books = all('books').sort((a, b) => bookTouched(b) - bookTouched(a)), stories = all('stories').sort((a, b) => b.updatedAt - a.updatedAt);
  const ideas = all('ideas').sort((a, b) => b.createdAt - a.createdAt);
  const s = settings(), stale = !all('books').every(b => b.sample) && Date.now() - (s.lastBackup || 0) > 14 * 864e5 && totalWords() > 2000;
  root.append(h('div.wrap', hero, stats,
    stale && h('p.note', icon('download'), h('span', s.lastBackup ? `Poslední záloha: ${when(s.lastBackup)}.` : 'Texty jsou zatím jen v tomto zařízení.'), h('button.link', { type: 'button', onclick: async () => { if (await backup()) refresh(); } }, 'Stáhnout zálohu')),
    h('section', h('div.sec-head', h('h2', 'Rozepsané knihy'), h('a', { href: '#knihy' }, 'Všechny knihy')),
      h('div.shelf', books.slice(0, 5).map(bookCover), h('button.cover.add', { type: 'button', onclick: createBook }, icon('plus', 26), 'Nová kniha'))),
    h('div.two',
      h('section', h('div.sec-head', h('h2', 'Trezor nápadů'), h('a', { href: '#napady' }, 'Otevřít trezor')),
        ideaForm(refresh), h('div.ideas', ideas.slice(0, 3).map(i => ideaRow(i, refresh)))),
      h('section', h('div.sec-head', h('h2', 'Krátké příběhy'), h('a', { href: '#pribehy' }, 'Všechny příběhy')),
        stories.length ? h('div.rows', stories.slice(0, 4).map(x => storyRow(x, refresh))) : h('div.empty', h('p', 'Zatím žádný příběh.'), btn('Do posilovny', 'dumbbell', () => go('posilovna')))))));
}
