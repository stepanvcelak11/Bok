// Sprint v rukopisu knihy: čas nebo počet slov. Běží dál i při přepnutí scény.
import { h, num, clock, wordsLabel, plural } from '../util.js';
import { btn, iconBtn, dialog, segmented, toast } from '../ui.js';
import { chime } from '../ambient.js';

const OPTS = { time: [10, 15, 25, 45], words: [100, 250, 500, 1000] };
let goal = { type: 'time', value: 15 }, run = null; // run: { type, value, words, at }
const time = h('b.time'), bar = h('i'), info = h('span'), meter = h('div.meter.book-sprint', { hidden: true }, time, info, h('div.bar', { role: 'progressbar', 'aria-label': 'Postup sprintu' }, bar), iconBtn('x', 'Ukončit sprint', () => end(false)));
export const sprintMeter = () => { draw(); return meter; };

function draw() {
  meter.hidden = !run; if (!run) return;
  const s = (Date.now() - run.at) / 1000, part = run.type === 'time' ? s / (run.value * 60) : run.words / run.value;
  time.textContent = clock(run.type === 'time' ? Math.max(0, run.value * 60 - s) : s);
  info.textContent = run.type === 'time' ? wordsLabel(Math.max(0, run.words)) : `${num(Math.max(0, run.words))} z ${wordsLabel(run.value)}`;
  bar.style.width = Math.max(0, Math.min(100, part * 100)) + '%';
  if (part >= 1) end(true);
}
/** Editor hlásí změnu počtu slov. */
export function sprintWords(n) { if (run) { run.words += n; draw(); } }
function end(done) {
  if (!run) return;
  const { words, at, tick } = run, min = Math.max(1, Math.round((Date.now() - at) / 6e4)); clearInterval(tick); run = null; draw();
  if (done) chime();
  if (done || words > 0) toast(`${done ? 'Sprint splněn' : 'Sprint ukončen'}: ${wordsLabel(Math.max(0, words))} za ${num(min)} ${plural(min, 'minutu', 'minuty', 'minut')}.`, done ? { label: 'Ještě jeden', run: start } : undefined);
}
function start() { clearInterval(run?.tick); run = { ...goal, words: 0, at: Date.now(), tick: setInterval(draw, 1000) }; draw(); }
/** onStart() vrátí kurzor do textu. */
export function sprintDialog(onStart) {
  if (run) return end(false);
  return dialog('Sprint', close => {
    const chips = h('div.chips.gap-t'), fill = () => chips.replaceChildren(...OPTS[goal.type].map(v => h('button', { type: 'button', 'aria-pressed': String(v === goal.value), onclick: () => { goal = { ...goal, value: v }; fill(); } }, goal.type === 'time' ? `${v} minut` : `${num(v)} slov`)));
    fill();
    return [h('p.muted', 'Krátký úsek soustředěného psaní. Přepnutí scény ho nepřeruší.'), segmented([['time', 'Na čas'], ['words', 'Na počet slov']], goal.type, t => { goal = { type: t, value: OPTS[t][1] }; fill(); }, 'Typ cíle'), chips,
      h('div.dlg-foot', btn('Zrušit', null, () => close()), btn('Začít psát', 'play', () => { start(); close(); onStart?.(); }, 'primary'))];
  });
}
