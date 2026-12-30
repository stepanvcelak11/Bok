// Rozhovor s postavou: otázky po jedné, odpovědi se ukládají jako vlastní pole karty.
import { h } from '../util.js';
import { btn, dialog, toast } from '../ui.js';
import { INTERVIEW } from '../craft.js';

export function interviewDialog(c, save) {
  const all = Object.values(INTERVIEW).flat(), asked = new Set((c.extra || []).filter(x => x.text).map(x => x.name));
  let group = Object.keys(INTERVIEW)[0], q = '', answers = 0, last; const skipped = new Set();
  return dialog(c.name ? `Rozhovor: ${c.name}` : 'Rozhovor s postavou', close => {
    const text = h('textarea.serif', { rows: 5, 'aria-label': 'Odpověď postavy', placeholder: 'Odpověz jejím hlasem, v první osobě. Může i lhát.' }), title = h('p.ask', { 'aria-live': 'polite' }), count = h('small'), chips = h('div.chips', { role: 'group', 'aria-label': 'Téma' });
    const keep = () => { const t = text.value.trim(); if (!t || !q) return; const x = (c.extra ||= []).find(y => y.name === q); x ? x.text = t : c.extra.push({ name: q, text: t }); if (!asked.has(q)) answers++; asked.add(q); save(); };
    const next = () => {
      const free = g => INTERVIEW[g].filter(x => !asked.has(x) && !skipped.has(x));
      let list = free(group); if (!list.length) { const g = Object.keys(INTERVIEW).find(k => free(k).length); if (g) { group = g; list = free(g); } else { skipped.clear(); list = free(group); } }
      q = list.length ? list[Math.floor(Math.random() * list.length)] : '';
      title.textContent = q || 'Zeptali jste se na všechno. Odpovědi najdeš na kartě.'; text.value = ''; text.hidden = !q;
      count.textContent = `Zodpovězeno ${asked.size && all.filter(x => asked.has(x)).length} z ${all.length}`;
      chips.replaceChildren(...Object.keys(INTERVIEW).map(k => h('button', { type: 'button', 'aria-pressed': String(k === group), onclick: () => { clearTimeout(text.t); keep(); group = k; next(); } }, k)));
      if (matchMedia('(pointer: fine)').matches) text.focus();
    };
    text.addEventListener('input', () => { clearTimeout(text.t); text.t = setTimeout(keep, 500); });
    next(); last = () => { clearTimeout(text.t); keep(); };
    return h('div.interview', chips, title, text, h('div.row', count),
      h('div.dlg-foot', btn('Přeskočit', null, () => { skipped.add(q); clearTimeout(text.t); text.value = ''; next(); }), btn('Další otázka', 'chevron-right', () => { clearTimeout(text.t); keep(); if (text.value.trim()) next(); else { skipped.add(q); next(); } }, 'primary')));
  }).then(() => { last(); if (answers) toast('Odpovědi jsou na kartě postavy'); });
}
