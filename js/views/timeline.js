// Časová osa: svislý seznam nebo vodorovná osa, pořadí se mění přetažením.
import { h, icon, uid, clamp } from '../util.js';
import { get, put, settings, setSetting } from '../store.js';
import { bookCards, bookScenes } from '../model.js';
import { btn, iconBtn, menu, toast, dialog, segmented, dragSort, moveById } from '../ui.js';
import { avatar, cardDialog } from './world.js';

export default function timeline(root, b, _, refresh) {
  const save = () => put('books', b), box = h('div'), filter = h('div.chips.tags'); let only = '';
  const wrap = h('div.wrap.wide', h('div.world-bar', segmented([['list', 'Seznam'], ['axis', 'Osa'], ['lanes', 'Linky postav']], settings().timeline, v => { setSetting({ timeline: v }); draw(); }, 'Zobrazení'), h('p.muted.grow', 'Pořadí změníš přetažením.'), btn('Nová událost', 'plus', () => edit(), 'primary')), filter, box);
  root.append(wrap);

  function draw() {
    const used = [...new Set(b.events.flatMap(e => e.cards || []))].map(id => get('cards', id)).filter(Boolean);
    if (only && !used.some(c => c.id === only)) only = '';
    filter.replaceChildren(...(settings().timeline === 'lanes' ? [] : used).map(c => h('button', { type: 'button', 'aria-pressed': String(only === c.id), onclick: () => { only = only === c.id ? '' : c.id; draw(); } }, c.name)));
    const axis = settings().timeline === 'axis';
    if (!b.events.length) return box.replaceChildren(h('div.empty', h('p', 'Osa je prázdná. Co se stalo jako úplně první, ještě před začátkem knihy?'), btn('Přidat událost', 'plus', () => edit())));
    if (settings().timeline === 'lanes') return lanes();
    const list = h('div', { class: axis ? 'axis' : 'tl' }, b.events.filter(e => !only || e.cards?.includes(only)).map(e => [e, b.events.indexOf(e)]).map(([e, i]) => h('article.event', { data: { id: e.id }, ondblclick: () => edit(e) },
      h('div.when', h('i.knot'), h('span', e.date || `${i + 1}.`)),
      h('div.ev-body', h('header', h('span.grip', { title: 'Přetáhnout' }, icon('grip-vertical', 16)), h('h3', e.title), iconBtn('ellipsis', `Možnosti události ${e.title}`, ev => menu(ev.currentTarget, [
        { label: 'Upravit', icon: 'pencil', run: () => edit(e) }, { label: 'Vložit událost za tuto', icon: 'plus', run: () => edit(null, i + 1) },
        { label: 'Posunout dřív', icon: 'arrow-up', run: () => shift(i, -1) }, { label: 'Posunout později', icon: 'arrow-down', run: () => shift(i, 1) }, null,
        { label: 'Smazat', icon: 'trash-2', danger: true, run: () => remove(e) }]))),
        e.text && h('p', e.text),
        h('div.people', (e.cards || []).map(id => get('cards', id)).filter(Boolean).map(c => h('button', { type: 'button', onclick: () => cardDialog(b, c, draw) }, avatar(c, 24), c.name)), e.scene && get('scenes', e.scene) ? h('a', { href: `#kniha-${b.id}-editor-${e.scene}` }, icon('file-text', 15), get('scenes', e.scene).title) : '')))));
    box.replaceChildren(list);
    dragSort(list, { row: '.event', axis: axis ? 'x' : 'y', scroller: axis ? list : root, onDrop: (id, t, before) => { moveById(b.events, id, t, before); save(); draw(); } });
  }
  /** Tabulka: řádek = postava nebo místo, sloupec = událost. Klepnutím ji k události přidáš. */
  function lanes() {
    const rows = bookCards(b).filter(c => c.type === 'postava' || c.type === 'misto');
    if (!rows.length) return box.replaceChildren(h('div.empty', h('p', 'Linky potřebují aspoň jednu postavu. Vytvoř ji v záložce Svět.')));
    box.replaceChildren(h('p.muted', 'Klepnutím do políčka postavu k události přidáš nebo ji odebereš.'), h('div.scroll-x', h('table.lanes', h('thead', h('tr', h('th'), b.events.map(e => h('th', h('button', { type: 'button', onclick: () => edit(e) }, h('small', e.date || ''), e.title))))),
      h('tbody', rows.map(c => h('tr', h('th', h('button', { type: 'button', onclick: () => cardDialog(b, c, draw) }, avatar(c, 28), c.name)), b.events.map(e => { const on = !!e.cards?.includes(c.id); return h('td', h('button', { type: 'button', 'aria-pressed': String(on), 'aria-label': `${c.name}: ${e.title}`, onclick: () => { e.cards = on ? e.cards.filter(x => x !== c.id) : [...(e.cards || []), c.id]; save(); const x = box.querySelector('.scroll-x').scrollLeft; draw(); box.querySelector('.scroll-x').scrollLeft = x; } }, h('i'))); })))))));
  }
  const shift = (i, d) => { const [e] = b.events.splice(i, 1); b.events.splice(clamp(i + d, 0, b.events.length), 0, e); save(); draw(); };
  function remove(e) { const i = b.events.indexOf(e); b.events.splice(i, 1); save(); draw(); toast(`Událost „${e.title}“ je smazaná`, { label: 'Vrátit', run: () => { b.events.splice(i, 0, e); save(); refresh(); } }); }
  async function edit(e, at = b.events.length) {
    const v = await dialog(e ? 'Upravit událost' : 'Nová událost', close => {
      const title = h('input', { value: e?.title || '', required: true, autofocus: true, placeholder: 'Co se stalo?' }), date = h('input', { value: e?.date || '', placeholder: 'Rok 1204, třetí den, před válkou…' }), text = h('textarea', { rows: 4 }, e?.text || ''), scene = h('select', { value: e?.scene || '' }, h('option', { value: '' }, 'Žádná'), bookScenes(b).map(s => h('option', { value: s.id }, s.title)));
      const sel = new Set(e?.cards || []), cards = bookCards(b).filter(c => c.type === 'postava' || c.type === 'misto' || c.type === 'predmet');
      return h('form', { onsubmit: ev => { ev.preventDefault(); if (title.value.trim()) close({ title: title.value.trim(), date: date.value.trim(), text: text.value.trim(), cards: [...sel], scene: scene.value }); } },
        h('label.field', 'Název', title), h('label.field', 'Datum nebo pořadí', date), h('label.field', 'Popis', text),
        h('div.field', 'Postavy a místa', cards.length ? h('div.pick', cards.map(c => h('button', { type: 'button', 'aria-pressed': String(sel.has(c.id)), onclick: ev => { sel.has(c.id) ? sel.delete(c.id) : sel.add(c.id); ev.currentTarget.setAttribute('aria-pressed', String(sel.has(c.id))); } }, avatar(c, 24), c.name))) : h('p.muted', 'Nejdřív vytvoř karty v záložce Svět a postavy.')),
        h('label.field', 'Scéna, kde se to odehraje', scene),
        h('div.dlg-foot', btn('Zrušit', null, () => close()), h('button.btn.primary', { type: 'submit' }, 'Uložit')));
    });
    if (!v) return;
    e ? Object.assign(e, v) : b.events.splice(at, 0, { id: uid(), ...v });
    save(); draw();
  }
  draw();
}
