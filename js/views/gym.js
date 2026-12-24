// Spisovatelská posilovna: generátor zadání a nastavení sprintu.
import { h, icon, uid, num, plural, pick, dayKey } from '../util.js';
import { all, put, del } from '../store.js';
import { newStory, GENRES } from '../model.js';
import { SLOTS, LIMITS, WARMUPS, daily, draw, promptCount } from '../prompts.js';
import { btn, iconBtn, segmented, toast, dialog } from '../ui.js';
import { TOOLS, COURSE } from '../craft.js';
import { startGuide } from './guide.js';
import { courseDone } from './course.js';
import { setTop, go } from '../shell.js';

// Stav přežije přechod do jiné sekce, zadání se neztratí.
const st = { genre: 'Mix', items: null, locked: new Set(), limit: '', goal: { type: 'time', value: 10 }, forward: false };
const GOALS = { words: [250, 500, 1000], time: [10, 15, 30] };

export default function gym(root) {
  setTop({ title: 'Posilovna pro představivost' });
  const reel = h('div.reel'), genres = h('div.chips', { role: 'group', 'aria-label': 'Žánr' }), limitBox = h('div.limit'), goalBox = h('div.goal-pick');
  st.items ||= roll(true);

  function roll(fresh) { return SLOTS.map((s, i) => !fresh && st.locked.has(s.key) ? st.items[i] : { key: s.key, label: s.label, text: draw(s.key, st.genre, st.items?.[i].text, all('prompts')) }); }
  function drawReel(spin) {
    reel.replaceChildren(...SLOTS.map((s, i) => {
      const lock = st.locked.has(s.key), it = st.items[i];
      return h('article.slot', { class: `${lock ? 'locked' : ''} ${spin === true && !lock || spin === s.key ? 'spin' : ''}`, style: { '--i': spin === true ? i : 0 } },
        h('header', icon(s.icon, 17), h('span', s.label),
          iconBtn(lock ? 'lock' : 'lock-open', lock ? 'Odemknout' : 'Zamknout, zůstane při dalším losování', () => { lock ? st.locked.delete(s.key) : st.locked.add(s.key); drawReel(); }),
          iconBtn('refresh-cw', 'Vylosovat jen tohle', () => { st.items[i] = { ...it, text: draw(s.key, st.genre, it.text, all('prompts')) }; drawReel(s.key); })),
        h('p', it.text));
    }));
  }
  const drawGenres = () => genres.replaceChildren(...[...GENRES, 'Mix'].map(g => h('button', { type: 'button', 'aria-pressed': String(g === st.genre), onclick: () => { st.genre = g; drawGenres(); st.items = roll(); drawReel(true); } }, g)));
  const drawLimit = () => limitBox.replaceChildren(st.limit ? h('span', h('b', 'Závaží navíc: '), st.limit) : h('span.muted', 'Málo? Přidej si omezení.'),
    btn(st.limit ? 'Jiné' : 'Přidat závaží', st.limit ? 'refresh-cw' : 'dumbbell', () => { st.limit = pick(LIMITS.filter(l => l !== st.limit)); drawLimit(); }), st.limit && iconBtn('x', 'Odebrat závaží', () => { st.limit = ''; drawLimit(); }) || '');
  const drawGoal = () => {
    const { type, value } = st.goal, opts = GOALS[type], custom = !opts.includes(value);
    goalBox.replaceChildren(
      segmented([['time', 'Na čas'], ['words', 'Na počet slov']], type, t => { st.goal = { type: t, value: GOALS[t][0] }; drawGoal(); }, 'Typ cíle'),
      h('div.chips', opts.map(v => h('button', { type: 'button', 'aria-pressed': String(v === value), onclick: () => { st.goal.value = v; drawGoal(); } }, type === 'time' ? `${v} minut` : `${num(v)} slov`)),
        h('label.custom', { class: custom ? 'on' : '' }, h('input', { type: 'number', min: 1, max: type === 'time' ? 240 : 50000, value: custom ? value : '', placeholder: 'Vlastní', 'aria-label': type === 'time' ? 'Vlastní počet minut' : 'Vlastní počet slov', onchange: e => { const v = Math.round(+e.target.value); if (v > 0) { st.goal.value = Math.min(v, +e.target.max); drawGoal(); } } }), type === 'time' ? 'min' : 'slov')),
      h('label.check', h('input', { type: 'checkbox', checked: st.forward, onchange: e => { st.forward = e.target.checked; } }), h('span', 'Jen dopředu', h('small', 'Mazání nefunguje, takže se nedá zaseknout na první větě.'))));
  };
  const prompt = () => ({ genre: st.genre, items: st.items.map(x => ({ ...x })), limit: st.limit });
  const start = p => go(`pribeh-${newStory({ prompt: p, goal: { ...st.goal }, forward: st.forward }).id}`);

  drawReel(); drawGenres(); drawLimit(); drawGoal();
  const today = dayKey(), ch = daily(today), met = all('stories').find(s => s.daily === today && s.words > 0);
  const challenge = h('section.daily', { class: met?.done ? 'met' : '' }, h('div', h('h2', met?.done ? 'Výzva dne je splněná' : 'Výzva dne'), h('p', ch.items.map(i => i.text).join('. ') + '.'), h('small', `Závaží: ${ch.limit}. 15 minut, zítra bude jiná.`)),
    btn(met?.done ? 'Přečíst si to' : met ? 'Dopsat výzvu' : 'Přijmout výzvu', met?.done ? 'check' : 'flag', () => go(`pribeh-${met ? met.id : newStory({ prompt: ch, goal: { type: 'time', value: 15 }, daily: today }).id}`)));
  const warm = h('section', h('h2', 'Rozcvičky'), h('p.muted', 'Krátké cviky na rozepsání. Zadání je pokaždé trochu jiné.'), h('div.warm', WARMUPS.map(w => h('button.choice', { type: 'button', onclick: () => go(`pribeh-${newStory({ prompt: { name: w.name, text: w.make() }, goal: { type: 'time', value: w.minutes }, forward: !!w.forward }).id}`) }, h('strong', w.name), h('span', w.about), h('small', `${w.minutes} minut`)))));
  function ownPrompts() {
    dialog('Vlastní prvky generátoru', () => {
      const slot = h('select', { 'aria-label': 'Prvek' }, SLOTS.map(s => h('option', { value: s.key }, s.label))), genre = h('select', { 'aria-label': 'Žánr' }, ['Mix', ...GENRES].map(g => h('option', { value: g }, g === 'Mix' ? 'Všechny žánry' : g))), text = h('input', { placeholder: 'Třeba: Kostelník s podivnou sbírkou', autofocus: true, 'aria-label': 'Text prvku' }), list = h('div.rows');
      const fill = () => { const a = all('prompts').reverse(); list.replaceChildren(...(a.length ? a.map(p => h('div.link-row', h('span.grow', h('strong', p.text), h('small', ` ${SLOTS.find(s => s.key === p.slot)?.label}, ${p.genre === 'Mix' ? 'všechny žánry' : p.genre}`)), iconBtn('trash-2', `Smazat ${p.text}`, () => { del('prompts', p.id); fill(); }))) : [h('p.muted', 'Zatím žádné. Tvoje prvky se budou losovat spolu s vestavěnými.')])); };
      fill();
      return [h('form', { onsubmit: e => { e.preventDefault(); const t = text.value.trim(); if (!t) return; put('prompts', { id: uid(), slot: slot.value, genre: genre.value, text: t }); text.value = ''; text.focus(); fill(); } }, h('div.pair', slot, genre), h('div.find-row', text, h('button.btn.primary', { type: 'submit' }, 'Přidat'))), list];
    });
  }
  const path = courseDone(), way = (cls, ic, t, sub, small, run) => h('button', { type: 'button', class: cls, onclick: run }, h('span.way-ic', icon(ic, 24)), h('strong', t), h('span', sub), h('small', small));
  const ways = h('div.ways',
    way('w1', 'sparkles', 'Postavit povídku', 'Průvodce se zeptá na šest věcí, navrhne stavbu i první větu a vede tě psaním.', 'Nejlepší, když nevíš, jak začít', () => go('pruvodce')),
    way('w2', 'map-pin', 'Naučit se to', 'Cesta k první povídce: deset krátkých lekcí, každá s jedním cvičením.', path ? `Hotovo ${path} z ${COURSE.length}` : 'Od pěti minut denně', () => go('cesta')),
    way('w3', 'timer', 'Prostě psát', 'Vylosuj zadání, nastav čas a jeď. Najdeš ho hned tady pod tím.', '10 minut a máš příběh', () => root.querySelector('.gym').scrollIntoView({ behavior: 'smooth' })));
  const out = h('div.tool-out', { 'aria-live': 'polite' }), chips = h('div.chips');
  let tool = TOOLS[0];
  const useTool = t => {
    tool = t; const v = t.make();
    chips.replaceChildren(...TOOLS.map(x => h('button', { type: 'button', 'aria-pressed': String(x === t), onclick: () => useTool(x) }, icon(x.icon, 16), x.name)));
    out.replaceChildren(h('small', t.about), h('p', v), h('div.row', btn('Další', 'refresh-cw', () => useTool(tool), 'primary'),
      btn('Rozepsat', 'feather', () => go(`pribeh-${newStory({ prompt: { name: t.name, text: v }, goal: { type: 'time', value: 10 }, ...(t.key === 'nazev' && { title: v }) }).id}`)),
      ['kdyby', 'postava', 'konflikt'].includes(t.key) && btn('Do průvodce', 'sparkles', () => startGuide(t.key === 'postava' ? { kdo: v } : { brani: v })),
      btn('Uložit', 'lightbulb', () => { put('ideas', { id: uid(), text: v, tags: [t.name.toLowerCase().replace(/[… ]+/g, ' ').trim()], createdAt: Date.now() }); toast('Uloženo do trezoru'); })));
  };
  useTool(tool);
  const workshop = h('section.workshop', h('h2', 'Dílna nápadů'), h('p.muted', 'Losuj, dokud něco nezacinká. Co se ti líbí, rozepiš nebo ulož.'), chips, out);
  const done = all('stories').filter(s => s.done).length;
  root.append(h('div.wrap.ways-wrap', h('h2', 'Jak chceš dneska začít?'), ways),
    h('section.gym', h('div.wrap',
      genres, reel,
      h('div.gym-actions', h('button.btn.big', { type: 'button', onclick: () => { st.items = roll(); drawReel(true); } }, icon('sparkles', 20), 'Vygenerovat zadání'),
        btn('Uložit do trezoru', 'lightbulb', () => { put('ideas', { id: uid(), text: st.items.map(i => i.text).join('. ') + '.', tags: ['zadání', st.genre.toLowerCase()], createdAt: Date.now() }); toast('Zadání je v trezoru nápadů'); }, 'ghost-ink'), btn('Rozvinout v průvodci', 'sparkles', () => { const a = Object.fromEntries(st.items.map(i => [i.key, i.text])); startGuide({ kdo: a.postava, kde: a.prostredi, chce: a.zapletka, brani: a.twist }); }, 'ghost-ink'), limitBox))),
    h('div.wrap',
      h('section.sprint-set', h('div', h('h2', 'Jak dlouho dnes?'), goalBox), h('button.btn.primary.big', { type: 'button', onclick: () => start(prompt()) }, icon('timer', 20), 'Začít psát')),
      challenge, workshop, warm,
      h('p.muted.gym-foot', `V databázi je ${num(promptCount())} prvků${all('prompts').length ? ` a ${num(all('prompts').length)} tvých` : ''}. `, h('button.link', { type: 'button', onclick: ownPrompts }, 'Přidat vlastní'), '. ', done ? `Máš za sebou ${num(done)} ${plural(done, 'dokončený sprint', 'dokončené sprinty', 'dokončených sprintů')}. ` : '', h('button.link', { type: 'button', onclick: () => start(null) }, 'Psát volně, bez zadání'))));
}
