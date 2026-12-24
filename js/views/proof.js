// Okno korektury: nálezy ve scéně nebo příběhu, oprava jedním klepnutím.
import { h, num, plural } from '../util.js';
import { btn, dialog, toast } from '../ui.js';
import { check } from '../proof.js';

const KEY = 'pismak:korektura';
let skip; try { skip = new Set(JSON.parse(localStorage[KEY] || '[]')); } catch { skip = new Set(); }
const GROUPS = [['chyby', 'Chyby'], ['carky', 'Čárky'], ['styl', 'Styl']];
const LEAD = { chyby: 'Tohle je skoro jistě překlep nebo typografie.', carky: 'Tady nejspíš chybí čárka. Rozhodni podle smyslu.', styl: 'Jen připomínky. Když je to schválně, nech to být.' };

/** before() se zavolá před první opravou (uložení verze). */
export function proofDialog(ed, before) {
  ed.flush();
  let tab = null, original = null, limit = 40;
  return dialog('Korektura', close => {
    const box = h('div.proof');
    const key = (x, text) => `${x.kind}|${text.slice(x.from, x.to).toLowerCase()}|${x.group === 'styl' && x.kind === 'Vata' ? '' : text.slice(Math.max(0, x.from - 12), x.to + 12)}`;
    const backup = () => { if (original === null) { original = ed.html; before?.(); } };
    function draw() {
      const blocks = ed.blocks(), texts = blocks.map(b => b.text), all = check(texts).filter(x => !skip.has(key(x, texts[x.block]))), of = g => all.filter(x => x.group === g);
      if (!tab) tab = (GROUPS.find(([g]) => of(g).length) || GROUPS[0])[0];
      const list = of(tab), fix = xs => { backup(); [...xs].sort((a, b) => b.block - a.block || b.from - a.from).forEach(x => ed.replace(blocks[x.block].range(x.from, x.to), x.fix)); ed.touched(); draw(); };
      const fixable = list.filter(x => x.fix && x.kind !== 'Slovo dvakrát'); // zdvojení může být záměr
      box.replaceChildren(
        h('div.chips', { role: 'group', 'aria-label': 'Druh nálezů' }, GROUPS.map(([g, t]) => h('button', { type: 'button', 'aria-pressed': String(g === tab), onclick: () => { tab = g; limit = 40; draw(); } }, t, h('small', num(of(g).length))))),
        h('p.muted', list.length ? LEAD[tab] : all.length ? 'Tady nic není, podívej se na ostatní.' : 'Nic jsem nenašel, text je čistý.'),
        tab === 'chyby' && fixable.length > 1 ? h('div.row', btn(`Opravit najednou (${num(fixable.length)})`, 'check', () => { fix(fixable); toast(`Opraveno: ${num(fixable.length)} ${plural(fixable.length, 'místo', 'místa', 'míst')}`); }, 'primary')) : '',
        h('div.proof-list', list.slice(0, limit).map(x => { const t = texts[x.block], a = Math.max(0, x.from - 38), long = x.to - x.from > 90; return h('article', h('small', h('b', x.kind), ` ${x.msg}`),
          h('p', a ? '…' : '', t.slice(a, x.from), h('mark', long ? t.slice(x.from, x.from + 90) + '…' : t.slice(x.from, x.to).replace(/ /g, '\u00a0')), x.fix && x.fix.trim() ? h('ins', x.fix.trim()) : '', long ? '' : t.slice(x.to, x.to + 38) + (x.to + 38 < t.length ? '…' : '')),
          h('div.row', x.fix && btn('Opravit', 'check', () => fix([x])), btn('Ukázat', 'target', () => { const r = blocks[x.block].range(x.from, x.to); close(); ed.show(r); }), btn('Nechat být', null, () => { skip.add(key(x, t)); try { localStorage[KEY] = JSON.stringify([...skip].slice(-800)); } catch {} draw(); }))); })),
        list.length > limit ? btn(`Další (${num(list.length - limit)})`, null, () => { limit += 40; draw(); }) : '',
        h('div.dlg-foot', original !== null ? btn('Vrátit opravy', 'undo-2', () => { ed.set(original); original = null; ed.touched(); draw(); }) : '', btn('Hotovo', null, () => close(), 'primary')));
    }
    draw(); return box;
  });
}
