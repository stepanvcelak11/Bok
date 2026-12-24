// Cesta: deset krátkých lekcí od první věty k vlastní povídce.
import { h, icon, num } from '../util.js';
import { all } from '../store.js';
import { newStory } from '../model.js';
import { btn } from '../ui.js';
import { setTop, go } from '../shell.js';
import { COURSE } from '../craft.js';
import { startGuide } from './guide.js';

const storyOf = i => all('stories').filter(s => s.course === i && s.words > (s.lead || 0)).sort((a, b) => !!b.done - !!a.done || b.updatedAt - a.updatedAt)[0];
export const courseDone = () => COURSE.filter((_, i) => storyOf(i)?.done).length;
export default function course(root) {
  setTop({ title: 'Cesta k první povídce' });
  const done = courseDone(), next = COURSE.findIndex((_, i) => !storyOf(i)?.done);
  root.append(h('div.wrap.narrow', h('header.path-head', h('h2', done === COURSE.length ? 'Celá cesta je za tebou, povídka je na světě' : done ? `Máš za sebou ${num(done)} z ${COURSE.length} kroků` : 'Deset kroků, každý na pár minut'), h('p.muted', 'V každém kroku je jedna myšlenka a jedno cvičení. Pořadí není povinné, ale navazuje na sebe.'), h('div.bar', h('i', { style: { width: done / COURSE.length * 100 + '%' } }))),
    h('ol.path', COURSE.map((c, i) => { const s = storyOf(i), ok = s?.done; return h('li', { class: ok ? 'done' : i === next ? 'cur' : '' }, h('span.num', ok ? icon('check', 18) : String(i + 1)),
      h('details', { open: i === next }, h('summary', h('strong', c.name), h('small', `${c.minutes} minut`)), h('p', c.lesson), h('p.tip', h('b', 'Tip: '), c.tip), h('p.task', c.task),
        h('div.row', btn(s && !ok ? 'Dopsat' : ok ? 'Zkusit znovu' : 'Začít', c.guide ? 'sparkles' : 'timer', () => s && !ok ? go(`pribeh-${s.id}`) : c.guide ? startGuide({}, i) : go(`pribeh-${newStory({ course: i, title: '', prompt: { name: c.name, text: c.task, limit: c.tip }, goal: { type: 'time', value: c.minutes }, forward: !!c.forward }).id}`), i === next ? 'primary' : ''), ok && h('a.link', { href: `#pribeh-${s.id}` }, 'Přečíst si, co vzniklo')))); }))));
}
