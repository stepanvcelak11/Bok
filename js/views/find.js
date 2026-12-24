// Najít a nahradit v celé knize.
import { h, parse, plain, textOf, sanitize, countWords, plural, num } from '../util.js';
import { put } from '../store.js';
import { bookScenes, snapshot } from '../model.js';
import { btn, dialog, confirmBox, toast } from '../ui.js';

let pending = '';
/** Předá hledaný text editoru, který se právě otevírá. */
export const findIn = q => { pending = q; };
export const takeFind = () => { const q = pending; pending = ''; return q; };

export const searchRe = (q, cs, whole) => { const e = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'); return new RegExp(whole ? `(?<![\\p{L}\\p{N}])${e}(?![\\p{L}\\p{N}])` : e, cs ? 'gu' : 'giu'); };
/** Odstavce s textem a převodem pozice v textu na Range. */
export function blocksOf(root) {
  const out = [], blocks = [...root.querySelectorAll('p, h2, h3, li, blockquote')].filter(x => !x.querySelector('p, li, blockquote'));
  for (const b of blocks.length ? blocks : [root]) {
    const nodes = [], w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT); let t = '';
    while (w.nextNode()) { nodes.push([t.length, w.currentNode]); t += w.currentNode.data; }
    const at = (i, end) => { let n = nodes[0]; for (const x of nodes) if (end ? x[0] < i : x[0] <= i) n = x; return [n[1], i - n[0]]; };
    if (t) out.push({ text: t, range(from, to) { const r = (root.ownerDocument || document).createRange(); r.setStart(...at(from, false)); r.setEnd(...at(to, true)); return r; } });
  }
  return out;
}
/** Vrátí Range každého nálezu. */
export const ranges = (root, re) => blocksOf(root).flatMap(b => [...b.text.matchAll(re)].filter(m => m[0]).map(m => b.range(m.index, m.index + m[0].length)));

/** onOpen(scéna, regulární výraz, pořadí nálezu), onChange() po nahrazení */
export function findDialog(b, start, { onOpen, onChange }) {
  return dialog('Najít a nahradit', close => {
    const q = h('input', { type: 'search', value: start || '', placeholder: 'Hledaný text', 'aria-label': 'Hledaný text', autofocus: true, oninput: () => draw() }), r = h('input', { placeholder: 'Nahradit za', 'aria-label': 'Nahradit za' });
    const cs = h('input', { type: 'checkbox', onchange: () => draw() }), whole = h('input', { type: 'checkbox', onchange: () => draw() }), list = h('div.results.find'), info = h('p.muted');
    let total = 0;
    const re = () => searchRe(q.value.trim(), cs.checked, whole.checked);
    function draw() {
      list.replaceChildren(); total = 0; if (q.value.trim().length < 1) { info.textContent = ''; return; }
      let shown = 0, scenes = 0;
      for (const s of bookScenes(b)) {
        const t = textOf(s), hits = [...t.matchAll(re())]; if (!hits.length) continue; total += hits.length; scenes++;
        list.append(h('h3', s.title, h('small', ` ${hits.length}×`)));
        hits.forEach((m, i) => { if (shown++ < 150) list.append(h('button', { type: 'button', onclick: () => { const x = re(); close(); onOpen(s, x, i); } }, h('span', (m.index > 45 ? '…' : '') + t.slice(Math.max(0, m.index - 45), m.index), h('mark', m[0]), t.slice(m.index + m[0].length, m.index + m[0].length + 60)))); });
      }
      info.textContent = total ? `${num(total)} ${plural(total, 'nález', 'nálezy', 'nálezů')} v ${num(scenes)} ${plural(scenes, 'scéně', 'scénách', 'scénách')}` : 'Nic se nenašlo.';
    }
    async function replaceAll() {
      if (!total) return; const x = re(), to = r.value;
      if (!await confirmBox('Nahradit všude?', `${num(total)}× „${q.value.trim()}“ → „${to || '(nic)'}“. Před změnou se uloží verze každé scény, takže se dá vrátit.`, 'Nahradit', false)) return;
      for (const s of bookScenes(b)) {
        const d = parse(s.html), rs = ranges(d, x); if (!rs.length) continue;
        snapshot(s, 'před nahrazením');
        for (const g of rs.reverse()) { g.deleteContents(); if (to) g.insertNode(document.createTextNode(to)); }
        d.normalize(); s.html = sanitize(d.innerHTML); s.words = countWords(plain(d)); put('scenes', s);
      }
      toast(`Nahrazeno ${num(total)}×`); close(); onChange();
    }
    setTimeout(() => { draw(); q.select(); });
    return [q, h('div.find-row', r, btn('Nahradit vše', null, replaceAll)), h('div.row', h('label.check', cs, 'Rozlišovat velikost'), h('label.check', whole, 'Celá slova'), info), list];
  }, { cls: 'palette' });
}
