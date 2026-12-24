// Spisovatelská posilovna: generátor zadání a nastavení sprintu.
import { h, icon, uid, num, plural, pick } from '../util.js';
import { all, put } from '../store.js';
import { newStory, GENRES } from '../model.js';
import { SLOTS, LIMITS, draw, promptCount } from '../prompts.js';
import { btn, iconBtn, segmented, toast } from '../ui.js';
import { setTop, go } from '../shell.js';

// Stav přežije přechod do jiné sekce, zadání se neztratí.
const st = { genre: 'Mix', items: null, locked: new Set(), limit: '', goal: { type: 'time', value: 10 }, forward: false };
const GOALS = { words: [250, 500, 1000], time: [10, 15, 30] };

export default function gym(root) {
  setTop({ title: 'Posilovna pro představivost' });
  const reel = h('div.reel'), genres = h('div.chips', { role: 'group', 'aria-label': 'Žánr' }), limitBox = h('div.limit'), goalBox = h('div.goal-pick');
  st.items ||= roll(true);

  function roll(fresh) { return SLOTS.map((s, i) => !fresh && st.locked.has(s.key) ? st.items[i] : { key: s.key, label: s.label, text: draw(s.key, st.genre, st.items?.[i].text) }); }
  function drawReel(spin) {
    reel.replaceChildren(...SLOTS.map((s, i) => {
      const lock = st.locked.has(s.key), it = st.items[i];
      return h('article.slot', { class: `${lock ? 'locked' : ''} ${spin === true && !lock || spin === s.key ? 'spin' : ''}`, style: { '--i': spin === true ? i : 0 } },
        h('header', icon(s.icon, 17), h('span', s.label),
          iconBtn(lock ? 'lock' : 'lock-open', lock ? 'Odemknout' : 'Zamknout, zůstane při dalším losování', () => { lock ? st.locked.delete(s.key) : st.locked.add(s.key); drawReel(); }),
          iconBtn('refresh-cw', 'Vylosovat jen tohle', () => { st.items[i] = { ...it, text: draw(s.key, st.genre, it.text) }; drawReel(s.key); })),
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
  const done = all('stories').filter(s => s.done).length;
  root.append(
    h('section.gym', h('div.wrap',
      genres, reel,
      h('div.gym-actions', h('button.btn.big', { type: 'button', onclick: () => { st.items = roll(); drawReel(true); } }, icon('sparkles', 20), 'Vygenerovat zadání'),
        btn('Uložit do trezoru', 'lightbulb', () => { put('ideas', { id: uid(), text: st.items.map(i => i.text).join('. ') + '.', tags: ['zadání', st.genre.toLowerCase()], createdAt: Date.now() }); toast('Zadání je v trezoru nápadů'); }, 'ghost-ink'), limitBox))),
    h('div.wrap',
      h('section.sprint-set', h('div', h('h2', 'Jak dlouho dnes?'), goalBox), h('button.btn.primary.big', { type: 'button', onclick: () => start(prompt()) }, icon('timer', 20), 'Začít psát')),
      h('p.muted.gym-foot', `V databázi je ${num(promptCount())} prvků. `, done ? `Máš za sebou ${num(done)} ${plural(done, 'dokončený sprint', 'dokončené sprinty', 'dokončených sprintů')}. ` : '', h('button.link', { type: 'button', onclick: () => start(null) }, 'Psát volně, bez zadání'))));
}
