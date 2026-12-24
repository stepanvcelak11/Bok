// Statistiky psaní a odznaky.
import { h, icon, num, plural, wordsLabel, addDays, dayKey, clock } from '../util.js';
import { all } from '../store.js';
import { wordsOn, streak, bestStreak, totalWords, goal, bookScenes } from '../model.js';
import { segmented } from '../ui.js';
import { setTop } from '../shell.js';

const DAYS = ['pondělí', 'úterý', 'středa', 'čtvrtek', 'pátek', 'sobota', 'neděle'], wd = d => (d.getDay() + 6) % 7;
export function badges() {
  const written = all('days').reduce((n, d) => n + d.words, 0), best = bestStreak(), sp = all('stories').filter(s => s.done).length, day = Math.max(0, ...all('days').map(d => d.words)), scenes = all('books').flatMap(bookScenes).filter(s => s.state === 'hotovo').length;
  return [['První tisícovka', 'Napiš 1 000 slov', written, 1000], ['Povídkář', 'Napiš 10 000 slov', written, 10000], ['Románopisec', 'Napiš 50 000 slov', written, 50000], ['Rozjezd', 'Piš 3 dny v řadě', best, 3], ['Týden bez pauzy', 'Piš 7 dní v řadě', best, 7], ['Železná vůle', 'Piš 30 dní v řadě', best, 30], ['Rozcvička', 'Dokonči první sprint', sp, 1], ['Stálý host posilovny', 'Dokonči 10 sprintů', sp, 10], ['Maraton', 'Napiš 2 000 slov za den', day, 2000], ['Sběratel', 'Ulož 10 nápadů', all('ideas').length, 10], ['Stavitel světů', 'Vytvoř 10 karet', all('cards').length, 10], ['Tečka', 'Označ 5 scén jako hotové', scenes, 5]]
    .map(([name, how, v, goal]) => ({ name, how, v: Math.min(v, goal), goal, done: v >= goal }));
}
let span = 30;
export default function stats(root) {
  setTop({ title: 'Statistiky' });
  const now = new Date(), g = goal(), days = all('days'), read = h('p.readout'), chart = h('div.vbars');
  const label = d => d.toLocaleDateString('cs-CZ', { weekday: 'short', day: 'numeric', month: 'numeric' });
  function draw() {
    const list = Array.from({ length: span }, (_, i) => addDays(now, i - span + 1)), v = list.map(wordsOn), max = Math.max(g * 1.15, ...v), sum = v.reduce((a, b) => a + b, 0), act = v.filter(Boolean).length;
    const rest = () => { read.replaceChildren(h('b', wordsLabel(sum)), ` za ${span} dní, psáno ${act} ${plural(act, 'den', 'dny', 'dní')}${act ? `, průměr ${num(sum / act)} za psací den` : ''}`); };
    chart.style.setProperty('--n', span);
    chart.replaceChildren(h('div.goal-line', { style: { bottom: g / max * 100 + '%' } }, h('span', `cíl ${num(g)}`)), ...list.map((d, i) => { const show = () => read.replaceChildren(h('b', wordsLabel(v[i])), ` ${label(d)}`); return h('button', { type: 'button', 'aria-label': `${label(d)}: ${wordsLabel(v[i])}`, onpointerenter: show, onfocus: show, onclick: show }, h('i', { style: { height: v[i] / max * 100 + '%' } })); }));
    chart.onpointerleave = rest; rest(); axis.replaceChildren(h('span', label(list[0])), h('span', 'dnes'));
  }
  const axis = h('div.vaxis');
  const week = DAYS.map((_, i) => { const d = days.filter(x => { const [y, m, z] = x.id.split('-').map(Number); return wd(new Date(y, m - 1, z)) === i; }); return d.length ? d.reduce((n, x) => n + x.words, 0) / d.length : 0; }), wm = Math.max(1, ...week);
  const best = days.reduce((a, d) => d.words > (a?.words || 0) ? d : a, null), start = addDays(now, -wd(now) - 25 * 7);
  const bd = badges(), sp = all('stories').filter(s => s.done && s.elapsed > 30);
  const kpi = (v, t, sub) => h('div', h('b', v), h('span', t), sub && h('small', sub));
  root.append(h('div.wrap',
    h('section.kpis', kpi(num(totalWords()), 'slov ve všech textech'), kpi(num(streak()), plural(streak(), 'den v řadě', 'dny v řadě', 'dní v řadě'), `nejdelší série ${num(bestStreak())}`), kpi(best ? num(best.words) : '0', 'nejlepší den', best ? new Date(best.id + 'T12:00').toLocaleDateString('cs-CZ', { day: 'numeric', month: 'long' }) : ''), kpi(sp.length ? num(Math.max(...sp.map(s => s.words / (s.elapsed / 60)))) : '0', 'slov za minutu', 'nejrychlejší sprint')),
    h('section', h('div.sec-head', h('h2', 'Slova po dnech'), segmented([[14, '14 dní'], [30, '30 dní'], [90, '90 dní']], span, v => { span = v; draw(); }, 'Období')), read, chart, axis),
    h('div.two',
      h('section', h('h2', 'Kdy ti to píše'), h('p.muted', 'Průměr slov za psací den.'), h('div.hbars', DAYS.map((d, i) => h('div', h('span', d), h('div', h('i', { style: { width: week[i] / wm * 100 + '%' } })), h('b', num(week[i])))))),
      h('section', h('h2', 'Půl roku na jeden pohled'), h('p.muted', 'Výraznější políčko znamená víc slov.'), h('div.year', { role: 'img', 'aria-label': 'Aktivita za 26 týdnů' }, Array.from({ length: 182 }, (_, i) => { const d = addDays(start, i), w = wordsOn(d); return h('i', { data: { l: dayKey(d) > dayKey(now) ? 'x' : !w ? 0 : w < g / 2 ? 1 : w < g ? 2 : 3 }, title: `${label(d)}: ${wordsLabel(w)}` }); })), sp.length ? h('p.muted', `Ve sprintech máš napsáno ${wordsLabel(sp.reduce((n, s) => n + s.words, 0))} za ${clock(sp.reduce((n, s) => n + s.elapsed, 0))} minut.`) : '')),
    h('section', h('div.sec-head', h('h2', 'Odznaky'), h('small', `${bd.filter(x => x.done).length} z ${bd.length}`)), h('div.badges', bd.map(x => h('div', { class: x.done ? 'done' : '' }, h('span.medal', icon(x.done ? 'award' : 'lock', 20)), h('div', h('strong', x.name), h('small', x.how), x.done ? '' : h('div.bar', h('i', { style: { width: x.v / x.goal * 100 + '%' } })))))))));
  draw();
}
