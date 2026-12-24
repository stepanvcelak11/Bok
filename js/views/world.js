// Worldbuilding: karty postav, míst, předmětů a ostatního.
import { h, icon, uid, fold, htmlText } from '../util.js';
import { get, put, del } from '../store.js';
import { bookCards, bookScenes, mentionRe } from '../model.js';
import { btn, menu, toast, dialog, tagInput } from '../ui.js';

export const TYPES = [
  { key: 'postava', label: 'Postavy', one: 'Nová postava', name: 'Postava', icon: 'user', fields: [['vzhled', 'Vzhled'], ['povaha', 'Povaha'], ['motivace', 'Motivace'], ['tajemstvi', 'Tajemství'], ['vztahy', 'Vztahy'], ['poznamky', 'Poznámky']] },
  { key: 'misto', label: 'Místa a krajina', one: 'Nové místo', name: 'Místo', icon: 'map-pin', fields: [['popis', 'Popis'], ['atmosfera', 'Atmosféra (zvuky, vůně, světlo)'], ['historie', 'Historie'], ['poznamky', 'Poznámky']] },
  { key: 'predmet', label: 'Předměty', one: 'Nový předmět', name: 'Předmět', icon: 'gem', fields: [['popis', 'Popis'], ['vyznam', 'Význam pro děj'], ['poznamky', 'Poznámky']] },
  { key: 'ostatni', label: 'Ostatní', one: 'Nová karta', name: 'Ostatní', icon: 'shapes', fields: [['poznamky', 'Podrobné poznámky']] },
];
const typeOf = c => TYPES.find(t => t.key === c.type) || TYPES[3];
const hue = s => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 360, 7);

/** Obrázek karty, nebo barevné kolečko s iniciálami. */
export function avatar(c, size = 56) {
  const box = h('span.avatar', { style: { '--s': size + 'px', '--h': hue(c.name || '?') } });
  const letters = () => c.type === 'postava' ? (c.name.trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('') || '?') : icon(typeOf(c).icon, Math.round(size * .45));
  if (c.image) box.append(h('img', { src: c.image, alt: '', loading: 'lazy', onerror: e => e.target.replaceWith(letters()) })); else box.append(letters());
  return box;
}
/** Zmenší obrázek na rozumnou velikost, aby se vešel do úložiště i zálohy. */
const shrink = src => new Promise((ok, no) => {
  const i = new Image(); i.crossOrigin = 'anonymous';
  i.onload = () => { try { const k = Math.min(1, 640 / Math.max(i.width, i.height)), c = h('canvas', { width: Math.round(i.width * k), height: Math.round(i.height * k) }); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); ok(c.toDataURL('image/webp', .82)); } catch (e) { no(e); } };
  i.onerror = no; i.src = src;
});

export default function world(root, b, sub, refresh) {
  let type = 'vse', q = '', tag = '';
  const grid = h('div.cards'), tabs = h('div.chips', { role: 'group', 'aria-label': 'Kategorie' }), tags = h('div.chips.tags');
  const create = t => { const c = { id: uid(), bookId: b.id, type: t, name: '', tags: [], summary: '', fields: {}, image: '' }; openCard(c, true); };
  root.append(h('div.wrap',
    h('div.world-bar', tabs, h('input', { type: 'search', placeholder: 'Hledat v kartách', 'aria-label': 'Hledat v kartách', oninput: e => { q = fold(e.target.value); draw(); } }),
      btn('Nová karta', 'plus', e => type !== 'vse' ? create(type) : menu(e.currentTarget, TYPES.map(t => ({ label: t.one, icon: t.icon, run: () => create(t.key) }))), 'primary')), tags, grid));

  function draw() {
    const all = bookCards(b);
    if (tag && !all.some(c => c.tags.includes(tag))) tag = '';
    tabs.replaceChildren(...[{ key: 'vse', label: 'Vše' }, ...TYPES].map(t => h('button', { type: 'button', 'aria-pressed': String(t.key === type), onclick: () => { type = t.key; draw(); } }, t.label, h('small', String(t.key === 'vse' ? all.length : all.filter(c => c.type === t.key).length)))));
    const allTags = [...new Set(all.filter(c => type === 'vse' || c.type === type).flatMap(c => c.tags))].sort((a, z) => a.localeCompare(z, 'cs'));
    tags.replaceChildren(...allTags.map(t => h('button', { type: 'button', 'aria-pressed': String(t === tag), onclick: () => { tag = t === tag ? '' : t; draw(); } }, '#' + t)));
    const list = all.filter(c => (type === 'vse' || c.type === type) && (!tag || c.tags.includes(tag)) && (!q || fold([c.name, c.summary, ...c.tags, ...Object.values(c.fields)].join(' ')).includes(q)));
    grid.replaceChildren(...list.map(c => h('button.card', { type: 'button', onclick: () => openCard(c) }, avatar(c), h('div', h('strong', c.name || 'Bez názvu'), h('small', typeOf(c).name), c.summary && h('p', c.summary), c.tags.length > 0 && h('div.tag-row', c.tags.map(t => h('span.tag', t)))))));
    if (!list.length) grid.append(h('div.empty', h('p', q || tag ? 'Žádná karta neodpovídá.' : 'Zatím tu nic není. Začni třeba postavou, bez které by se příběh nestal.')));
  }

  function openCard(c, isNew) {
    let gone = false;
    const save = () => { if (!gone && (c.name || c.summary || get('cards', c.id))) put('cards', c); };
    dialog(isNew ? typeOf(c).one : 'Karta', close => {
      const pic = h('div.pic'), drawPic = () => pic.replaceChildren(avatar(c, 132));
      const setImg = async src => { try { c.image = await shrink(src); } catch { if (/^data:|^blob:/.test(src)) return toast('Obrázek se nepodařilo načíst'); c.image = src; toast('Obrázek zůstává jen jako odkaz, bez internetu se nezobrazí'); } save(); drawPic(); };
      const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: () => { const f = file.files[0]; if (f) { const u = URL.createObjectURL(f); setImg(u).finally(() => URL.revokeObjectURL(u)); } } });
      drawPic();
      const fields = h('div'), drawFields = () => fields.replaceChildren(...typeOf(c).fields.map(([k, t]) => h('label.field', t, h('textarea', { rows: k === 'poznamky' ? 5 : 3, oninput: e => { c.fields[k] = e.target.value; save(); } }, c.fields[k] || ''))));
      drawFields();
      const re = c.name && mentionRe(c), scenes = re ? bookScenes(b).filter(s => re.test(htmlText(s.html))) : [], evs = b.events.filter(e => e.cards?.includes(c.id));
      return h('div.card-edit',
        h('div.side', pic, file, btn('Nahrát obrázek', 'upload', () => file.click()),
          h('input', { type: 'url', placeholder: 'nebo adresa obrázku', 'aria-label': 'Adresa obrázku', onchange: e => { if (/^https?:\/\//.test(e.target.value)) setImg(e.target.value); e.target.value = ''; } }),
          c.image && btn('Odebrat obrázek', null, e => { c.image = ''; save(); drawPic(); e.currentTarget.remove(); }),
          (scenes.length || evs.length) ? h('div.uses', h('strong', 'Kde se objevuje'), scenes.map(s => h('a', { href: `#kniha-${b.id}-editor-${s.id}`, onclick: () => close() }, icon('file-text', 14), s.title)), evs.map(e => h('a', { href: `#kniha-${b.id}-osa`, onclick: () => close() }, icon('calendar-days', 14), e.title))) : ''),
        h('div.main',
          h('div.pair', h('label.field', 'Název', h('input', { value: c.name, autofocus: isNew, placeholder: c.type === 'postava' ? 'Jméno postavy' : 'Název', oninput: e => { c.name = e.target.value.trimStart(); save(); if (!c.image) drawPic(); } })),
            h('label.field', 'Kategorie', h('select', { value: c.type, onchange: e => { c.type = e.target.value; save(); drawFields(); drawPic(); } }, TYPES.map(t => h('option', { value: t.key }, t.label))))),
          h('div.field', 'Štítky', tagInput(c.tags, v => { c.tags = v; save(); })),
          h('label.field', 'Krátký souhrn', h('textarea', { rows: 2, oninput: e => { c.summary = e.target.value; save(); } }, c.summary)), fields,
          h('div.dlg-foot', get('cards', c.id) && btn('Smazat', 'trash-2', () => { gone = true; del('cards', c.id); close(); toast(`Karta „${c.name}“ je smazaná`, { label: 'Vrátit', run: () => { put('cards', c); refresh(); } }); }, 'danger-text'), btn('Hotovo', 'check', () => close(), 'primary'))));
    }, { wide: true }).then(() => { if (root.isConnected) draw(); });
  }
  draw();
  if (sub && get('cards', sub)) { history.replaceState(null, '', `#kniha-${b.id}-svet`); openCard(get('cards', sub)); }
}
