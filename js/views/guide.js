// Průvodce povídkou: šest otázek → stavba → první věta → psaní po krocích.
import { h, num } from '../util.js';
import { newStory, GENRES } from '../model.js';
import { btn, toast } from '../ui.js';
import { setTop, go } from '../shell.js';
import { QUESTIONS, SHAPES, openings } from '../craft.js';

const KEY = 'pismak:pruvodce', blank = () => ({ step: 0, genre: 'Mix', a: {}, shape: 'klasika', first: '' });
let st; try { st = JSON.parse(localStorage[KEY]); } catch {} st = { ...blank(), ...st };
/** Předvyplní průvodce, např. z generátoru nebo z trezoru. */
export function startGuide(a = {}, course) { st = { ...blank(), a, course }; go('pruvodce'); }

export default function guide(root) {
  setTop({ title: 'Průvodce povídkou', actions: [btn('Začít znovu', 'refresh-cw', () => { st = { ...blank(), course: st.course }; draw(); })] });
  const N = QUESTIONS.length, box = h('div.guide'), save = () => { try { localStorage[KEY] = JSON.stringify(st); } catch {} };
  let opens = openings(st.a);
  const to = i => { st.step = i; if (i === N + 1) opens = openings(st.a); draw(); };
  const foot = (next, label = 'Dál') => h('div.guide-foot', st.step ? btn('Zpět', null, () => to(st.step - 1)) : h('span'), h('button.btn.primary.big', { type: 'button', onclick: next }, label));

  function question(q) {
    const t = h('textarea', { rows: 3, placeholder: q.ph, 'aria-label': q.title, oninput: e => { st.a[q.key] = e.target.value; save(); label(); }, onkeydown: e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); to(st.step + 1); } } }, st.a[q.key] || '');
    const tips = h('div.tips'), roll = () => { const s = new Set(); for (let i = 0; i < 30 && s.size < 3; i++) s.add(q.ideas(st.genre)); tips.replaceChildren(...[...s].map(x => h('button', { type: 'button', onclick: () => { t.value = st.a[q.key] = x; save(); label(); t.focus(); } }, x))); };
    const f = foot(() => to(st.step + 1)), label = () => { f.lastChild.textContent = st.a[q.key]?.trim() ? 'Dál' : 'Přeskočit'; }; roll(); label();
    return [h('h2', q.title), h('p.why', q.why), t, h('div.tips-head', h('strong', 'Nebo si půjč nápad'), btn('Jiné', 'refresh-cw', roll)), tips, f];
  }
  const shapes = () => [h('h2', 'Jak to postavíš?'), h('p.why', 'Stavba ti rozdělí psaní na malé kousky. U každého uvidíš, co má udělat.'),
    h('div.shapes', SHAPES.map(s => h('button', { type: 'button', 'aria-pressed': String(st.shape === s.key), onclick: () => { st.shape = s.key; draw(); } }, h('strong', s.name), h('span', s.about), h('div.beat-bar', s.beats.map(x => h('i', { style: { 'flex-grow': x[2] } }))), h('small', `${s.beats.length} kroky, asi ${num(s.words)} slov`)))), foot(() => to(st.step + 1))];
  const first = () => [h('h2', 'Čím začneš?'), h('p.why', 'První věta je nejtěžší, tak si ji klidně půjč. Později ji můžeš přepsat.'),
    h('div.tips.lines', opens.map(([k, t]) => h('button', { type: 'button', 'aria-pressed': String(st.first === t), onclick: () => { st.first = st.first === t ? '' : t; draw(); } }, h('small', k), t))),
    h('div.row', btn('Jiné věty', 'refresh-cw', () => { opens = openings(st.a); st.first = ''; draw(); })), foot(write, st.first ? 'Začít psát s touhle větou' : 'Začít s prázdnou stránkou')];
  function write() {
    const s = SHAPES.find(x => x.key === st.shape), items = QUESTIONS.filter(q => st.a[q.key]?.trim()).map(q => ({ key: q.key, label: { kdo: 'Kdo', kde: 'Kde', chce: 'Co chce', brani: 'Co brání', taji: 'Tajemství', konec: 'Konec' }[q.key], text: st.a[q.key].trim() }));
    const story = newStory({ prompt: items.length ? { name: 'Tvůj plán', genre: st.genre, items } : null, goal: { type: 'words', value: s.words }, course: st.course,
      plan: { a: { ...st.a }, at: 0, beats: s.beats.map(([title, hint, part]) => ({ title, hint, words: Math.round(s.words * part / 10) * 10 })) } });
    if (st.first) { const p = document.createElement('p'); p.textContent = st.first + ' '; story.html = p.outerHTML; story.words = st.first.split(/\s+/).length; story.lead = story.words; }
    try { localStorage.removeItem(KEY); } catch {} st = blank();
    toast('Kostra je hotová. Teď už jen první krok.'); go(`pribeh-${story.id}`);
  }
  function draw() {
    save();
    const done = QUESTIONS.filter((q, i) => i < st.step && st.a[q.key]?.trim());
    box.replaceChildren(h('div.guide-steps', { 'aria-label': `Krok ${st.step + 1} z ${N + 2}` }, Array.from({ length: N + 2 }, (_, i) => h('button', { type: 'button', class: i < st.step ? 'done' : i === st.step ? 'cur' : '', 'aria-label': `Krok ${i + 1}`, onclick: () => to(i) }))),
      st.step === 0 ? h('div.chips', { role: 'group', 'aria-label': 'Žánr' }, [...GENRES, 'Mix'].map(g => h('button', { type: 'button', 'aria-pressed': String(g === st.genre), onclick: () => { st.genre = g; draw(); } }, g))) : '',
      h('div.guide-main', h('section', st.step < N ? question(QUESTIONS[st.step]) : st.step === N ? shapes() : first()),
        done.length ? h('aside.so-far', h('strong', 'Zatím víš'), done.map(q => h('button', { type: 'button', title: 'Upravit', onclick: () => to(QUESTIONS.indexOf(q)) }, h('small', q.title), st.a[q.key]))) : ''));
    root.scrollTop = 0; if (matchMedia('(pointer: fine)').matches) box.querySelector('textarea')?.focus();
  }
  root.append(h('div.wrap', box)); draw();
}
