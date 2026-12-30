// Worldbuilding: karty postav, míst, předmětů a ostatního.
import { h, icon, uid, fold, textOf } from '../util.js';
import { get, put } from '../store.js';
import { bookCards, bookScenes, mentionRe, trashCard, restoreTrash } from '../model.js';
import { btn, menu, toast, dialog, promptBox, tagInput } from '../ui.js';
import { shrink } from '../image.js';
import { go } from '../shell.js';
import { interviewDialog } from './interview.js';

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
/** Detail karty; jde otevřít i z editoru. onDone se zavolá po zavření. */
export function cardDialog(b, c, onDone, isNew) {
    let gone = false;
    const save = () => { if (!gone && (c.name || c.summary || get('cards', c.id))) put('cards', c); };
    return dialog(isNew ? typeOf(c).one : 'Karta', close => {
      const pic = h('div.pic'), drawPic = () => pic.replaceChildren(avatar(c, 132));
      const setImg = async src => { try { c.image = await shrink(src); } catch { if (/^data:|^blob:/.test(src)) return toast('Obrázek se nepodařilo načíst'); c.image = src; toast('Obrázek zůstává jen jako odkaz, bez internetu se nezobrazí'); } save(); drawPic(); };
      const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: () => { const f = file.files[0]; if (f) { const u = URL.createObjectURL(f); setImg(u).finally(() => URL.revokeObjectURL(u)); } } });
      drawPic();
      const fields = h('div'), drawFields = () => fields.replaceChildren(...typeOf(c).fields.map(([k, t]) => h('label.field', t, h('textarea', { rows: k === 'poznamky' ? 5 : 3, oninput: e => { c.fields[k] = e.target.value; save(); } }, c.fields[k] || ''))));
      drawFields();
      /* vlastní pole */
      const extra = h('div'), drawExtra = () => extra.replaceChildren(...(c.extra || []).map(x => h('label.field', h('span.split', x.name, h('button', { type: 'button', 'aria-label': `Odebrat pole ${x.name}`, onclick: e => { e.preventDefault(); c.extra = c.extra.filter(y => y !== x); save(); drawExtra(); } }, '×')), h('textarea', { rows: 2, oninput: e => { x.text = e.target.value; save(); } }, x.text || ''))),
        btn('Vlastní pole', 'plus', async () => { const n = await promptBox('Název pole', '', 'Přidat', 'Věk, řeč, slabina…'); if (n) { (c.extra ||= []).push({ name: n, text: '' }); save(); drawExtra(); } }));
      drawExtra();
      /* vazby jsou vidět z obou stran */
      const links = h('div'), others = () => bookCards(b).filter(o => o.id !== c.id && o.name), drawLinks = () => {
        const mine = (c.links || []).map(l => ({ l, o: get('cards', l.to), from: c })), back = others().flatMap(o => (o.links || []).filter(l => l.to === c.id).map(l => ({ l, o, from: o }))), list = [...mine, ...back].filter(x => x.o);
        const to = h('select', { 'aria-label': 'S kým nebo s čím' }, h('option', { value: '' }, 'Vyber kartu…'), others().map(o => h('option', { value: o.id }, o.name))), label = h('input', { placeholder: 'sestra, dluží mu, vlastní…', 'aria-label': 'Popis vazby' });
        links.replaceChildren(...list.map(x => h('div.link-row', h('button.link-card', { type: 'button', onclick: () => { onOpen(x.o); } }, avatar(x.o, 28), h('span', h('strong', x.o.name), h('small', x.from === c ? x.l.label : `${x.o.name}: ${x.l.label}`))), h('button.icon-btn', { type: 'button', 'aria-label': 'Zrušit vazbu', onclick: () => { x.from.links = x.from.links.filter(l => l !== x.l); put('cards', x.from); drawLinks(); } }, icon('x', 16)))),
          others().length ? h('div.link-add', to, label, btn('Přidat', 'link', () => { if (!to.value) return to.focus(); (c.links ||= []).push({ to: to.value, label: label.value.trim() || 'souvisí' }); save(); drawLinks(); })) : h('p.muted', 'Vazby přidáš, až budou aspoň dvě karty.'));
      };
      const onOpen = o => { close(); setTimeout(() => cardDialog(b, o, onDone)); };
      drawLinks();
      const re = c.name && mentionRe(c), scenes = re ? bookScenes(b).filter(s => re.test(textOf(s))) : [], evs = b.events.filter(e => e.cards?.includes(c.id));
      return h('div.card-edit',
        h('div.side', pic, file, btn('Nahrát obrázek', 'upload', () => file.click()),
          h('input', { type: 'url', placeholder: 'nebo adresa obrázku', 'aria-label': 'Adresa obrázku', onchange: e => { if (/^https?:\/\//.test(e.target.value)) setImg(e.target.value); e.target.value = ''; } }),
          c.image && btn('Odebrat obrázek', null, e => { c.image = ''; save(); drawPic(); e.currentTarget.remove(); }),
          (scenes.length || evs.length) ? h('div.uses', h('strong', 'Kde se objevuje'), scenes.map(s => h('a', { href: `#kniha-${b.id}-editor-${s.id}`, onclick: () => close() }, icon('file-text', 14), s.title)), evs.map(e => h('a', { href: `#kniha-${b.id}-osa`, onclick: () => close() }, icon('calendar-days', 14), e.title))) : ''),
        h('div.main',
          h('div.pair', h('label.field', 'Název', h('input', { value: c.name, autofocus: isNew, placeholder: c.type === 'postava' ? 'Jméno postavy' : 'Název', oninput: e => { c.name = e.target.value.trimStart(); save(); if (!c.image) drawPic(); } })),
            h('label.field', 'Kategorie', h('select', { value: c.type, onchange: e => { c.type = e.target.value; save(); drawFields(); drawPic(); } }, TYPES.map(t => h('option', { value: t.key }, t.label))))),
          h('div.field', 'Štítky', tagInput(c.tags, v => { c.tags = v; save(); })),
          h('label.field', 'Krátký souhrn', h('textarea', { rows: 2, oninput: e => { c.summary = e.target.value; save(); } }, c.summary)), fields, c.type === 'postava' && h('div.ask-box', h('div', h('strong', 'Zeptej se postavy'), h('small', 'Otázky na tělo. Odpovědi se uloží na kartu.')), btn('Začít rozhovor', 'message-circle', () => interviewDialog(c, save).then(drawExtra))), extra,
          h('div.field', 'Vazby na jiné karty', links),
          h('div.dlg-foot', get('cards', c.id) && btn('Smazat', 'trash-2', () => { gone = true; const id = trashCard(c); close(); toast(`Karta „${c.name}“ je v koši`, { label: 'Vrátit', run: () => go(restoreTrash(id) || 'kos') }); }, 'danger-text'), btn('Hotovo', 'check', () => close(), 'primary'))));
    }, { wide: true }).then(onDone);
  }

export default function world(root, b, sub) {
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
    const list = all.filter(c => (type === 'vse' || c.type === type) && (!tag || c.tags.includes(tag)) && (!q || fold([c.name, c.summary, ...c.tags, ...Object.values(c.fields), ...(c.extra || []).map(x => x.text)].join(' ')).includes(q)));
    grid.replaceChildren(...list.map(c => h('button.card', { type: 'button', data: { t: c.type }, onclick: () => openCard(c) }, avatar(c), h('div', h('strong', c.name || 'Bez názvu'), h('small', typeOf(c).name), c.summary && h('p', c.summary), c.tags.length > 0 && h('div.tag-row', c.tags.map(t => h('span.tag', t)))))));
    if (!list.length) grid.append(h('div.empty', h('p', q || tag ? 'Žádná karta neodpovídá.' : 'Zatím tu nic není. Začni třeba postavou, bez které by se příběh nestal.')));
  }

  const openCard = (c, isNew) => cardDialog(b, c, () => { if (root.isConnected) draw(); }, isNew);
  draw();
  if (sub && get('cards', sub)) { history.replaceState(null, '', `#kniha-${b.id}-svet`); openCard(get('cards', sub)); }
}
