// Přehled knihy: postup k cíli, délky kapitol, výskyt postav a rozbor textu.
import { h, num, wordsLabel, plural, textOf, dayKey } from '../util.js';
import { get, put } from '../store.js';
import { bookWords, bookScenes, chapterWords, bookCards, mentionRe, pace } from '../model.js';
import { btn } from '../ui.js';
import { go } from '../shell.js';
import { analyze } from '../analysis.js';
import { findIn } from './find.js';
import { editBook } from './books.js';

const one = n => n.toLocaleString('cs-CZ', { maximumFractionDigits: 1 });
export default function overview(root, b, _, refresh) {
  const w = bookWords(b), pct = b.target ? Math.min(100, w / b.target * 100) : 0, p = pace(b), a = analyze(bookScenes(b).map(textOf).join('\n'));
  const kpi = (v, t, sub) => h('div', h('b', v), h('span', t), sub && h('small', sub));
  const find = q => { findIn(q); go(`kniha-${b.id}-editor`); };
  const max = Math.max(1, ...b.chapters.map(chapterWords));
  const people = bookCards(b).filter(c => c.type === 'postava').map(c => { const re = mentionRe(c), g = re && new RegExp(re.source, 'gu'); return { c, n: b.chapters.map(ch => g ? ch.scenes.reduce((s, id) => s + (get('scenes', id) ? (textOf(get('scenes', id)).match(g) || []).length : 0), 0) : 0) }; });
  const pm = Math.max(1, ...people.flatMap(x => x.n));
  root.append(h('div.wrap',
    h('section.progress-hero', { style: { '--c': b.color } },
      h('div', h('p.big', num(w), h('small', b.target ? ` z ${num(b.target)} slov` : ' slov')), b.target ? h('div.bar', { role: 'progressbar', 'aria-label': 'Postup knihy', 'aria-valuenow': Math.round(pct), 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('i', { style: { width: pct + '%' } })) : ''),
      h('div.deadline', p ? (p.left === 0 ? h('p', h('b', 'Cíl splněn'), 'Rukopis má plánovanou délku.') : p.days > 0 ? h('p', h('b', `${num(p.perDay)} slov denně`), `a stihneš to za ${num(p.days)} ${plural(p.days, 'den', 'dny', 'dní')}`) : h('p', h('b', 'Termín vypršel'), `Chybí ${wordsLabel(p.left)}.`)) : h('p', h('b', 'Bez termínu'), 'Nastav si datum a dopočítáme tempo.'),
        h('label', 'Termín', h('input', { type: 'date', value: b.deadline || '', min: dayKey(), onchange: e => { b.deadline = e.target.value; put('books', b); refresh(); } })))),
    b.synopsis ? h('p.synopsis', b.synopsis) : h('p', btn('Dopsat synopsi', 'pencil', () => editBook(b, refresh))),
    h('section.kpis', kpi(one(a.pages), a.pages.toFixed(1) === '1.0' ? 'normostrana' : a.pages < 5 || a.pages.toFixed(1).slice(-1) !== '0' ? 'normostrany' : 'normostran', '1 800 znaků s mezerami'), kpi(a.minutes < 60 ? `${a.words ? Math.max(1, Math.round(a.minutes)) : 0} min` : `${one(a.minutes / 60)} h`, 'čtení', '200 slov za minutu'), kpi(one(a.avg), 'slov ve větě', 'v průměru'), kpi(`${Math.round(a.dialog * 100)} %`, 'přímé řeči', 'podle uvozovek „“')),
    h('section', h('h2', 'Délka kapitol'), h('div.hbars', b.chapters.map(c => h('div', { title: `${c.title}: ${wordsLabel(chapterWords(c))}` }, h('span', c.title), h('div', h('i', { style: { width: chapterWords(c) / max * 100 + '%' } })), h('b', num(chapterWords(c))))))),
    people.length ? h('section', h('h2', 'Postavy v kapitolách'), h('p.muted', 'Kolikrát padne jméno postavy. Prázdné místo ukáže, kdo se z příběhu ztratil.'), h('div.scroll-x', h('table.presence', h('thead', h('tr', h('th', 'Postava'), b.chapters.map((c, i) => h('th', { title: c.title }, `${i + 1}.`)))), h('tbody', people.map(x => h('tr', h('th', x.c.name), x.n.map((n, i) => h('td', { title: `${b.chapters[i].title}: ${n}×`, style: { '--v': n ? 22 + n / pm * 78 + '%' : '0%' }, class: n / pm > .45 ? 'hi' : '' }, n || '')))))))) : '',
    h('section', h('h2', 'Rozbor textu'), a.words < 50 ? h('p.muted', 'Rozbor se objeví, až bude v knize aspoň 50 slov.') : h('div.two',
      h('div', h('h3', 'Nejčastější slova'), h('p.muted', 'Klepnutím najdeš všechna místa v textu.'), h('div.chips.words', a.top.length ? a.top.map(([x, n]) => h('button', { type: 'button', onclick: () => find(x) }, x, h('small', String(n)))) : h('p', 'Žádné slovo se nápadně neopakuje.')),
        h('h3', 'Vatová slova'), a.filler.length ? h('div.chips.words', a.filler.map(([x, n]) => h('button', { type: 'button', onclick: () => find(x) }, x, h('small', String(n))))) : h('p.muted', 'Žádná „prostě“, „najednou“ ani „vlastně“. Čistá práce.')),
      h('div', h('h3', 'Nejdelší věty'), a.longest.map(([n, s]) => h('blockquote.long', { onclick: () => find(s.slice(0, 40)) }, s.length > 220 ? s.slice(0, 220) + '…' : s, h('small', wordsLabel(n)))))))));
}
