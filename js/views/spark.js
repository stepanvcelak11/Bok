// „Zasekl jsem se“: karty s postrčením, dostupné v knize i v povídce.
import { h } from '../util.js';
import { btn, dialog } from '../ui.js';
import { SPARKS, STARTERS, any } from '../craft.js';
/** insert(text) vloží začátek věty na konec textu. */
export function sparkDialog(insert) {
  return dialog('Nevím, jak dál', close => {
    const box = h('div.sparks'), last = {};
    const draw = () => box.replaceChildren(...Object.entries(SPARKS).map(([k, a]) => { let t; do t = any(a); while (t === last[k]); last[k] = t; return h('div', h('strong', k), h('p', t)); }));
    const st = h('div.chips'), drawSt = () => st.replaceChildren(...[...STARTERS].sort(() => Math.random() - .5).slice(0, 4).map(t => h('button', { type: 'button', onclick: () => { close(); insert(t); } }, t.trim() + '…')));
    draw(); drawSt();
    return [h('p.muted', 'Vyber jednu kartu a napiš podle ní tři věty. Zbytek nech být.'), box, h('h3', 'Nebo jen rozjeď větu'), st,
      h('div.dlg-foot', btn('Jiné karty', 'refresh-cw', () => { draw(); drawSt(); }), btn('Zpět k psaní', null, () => close(), 'primary'))];
  });
}
