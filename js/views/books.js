import { h, icon, wordsLabel, when, uid, plural } from '../util.js';
import { all, put, del } from '../store.js';
import { newBook, newScene, bookWords, bookTouched, chapterWords, trashBook, restoreTrash, GENRES, COLORS } from '../model.js';
import { btn, dialog, confirmBox, toast } from '../ui.js';
import { setTop, go } from '../shell.js';
import { importFile } from '../office.js';
import { ART, artOf, coverArt } from '../covers.js';
import { shrink } from '../image.js';

/** Barevná obálka knihy s ukazatelem postupu. */
export function bookCover(b) {
  const w = bookWords(b), pct = b.target ? Math.min(100, Math.round(w / b.target * 100)) : 0;
  return h('a.book', { href: `#kniha-${b.id}-editor` },
    h('div.cover', { class: b.cover ? 'pic-cover' : '', style: { '--c': b.color, ...(b.cover && { 'background-image': `linear-gradient(#0009, #0000 45%, #0008), url("${b.cover}")` }) } }, !b.cover && coverArt(artOf(b)), h('strong', b.title), b.subtitle && h('em', b.subtitle), h('span', b.genre || '')),
    h('div.meta', h('span', wordsLabel(w)), h('span', b.target ? `${pct} %` : ''), h('div.bar', h('i', { style: { width: pct + '%', background: b.color } })), h('small', when(bookTouched(b)))));
}

export function bookForm(b = {}) {
  let cover = b.cover || '';
  let color = b.color || COLORS[all('books').length % COLORS.length];
  return dialog(b.id ? 'Upravit knihu' : 'Nová kniha', close => {
    const f = {
      title: h('input', { value: b.title || '', required: true, placeholder: 'Třeba pracovní název', autofocus: true }),
      subtitle: h('input', { value: b.subtitle || '', placeholder: 'Nepovinný' }),
      genre: h('select', { value: b.genre || '' }, h('option', { value: '' }, 'Neurčeno'), GENRES.map(g => h('option', { value: g }, g))),
      target: h('input', { type: 'number', min: 0, step: 1000, value: b.target ?? 50000 }),
      synopsis: h('textarea', { rows: 4, placeholder: 'O čem to bude?' }, b.synopsis || ''),
    };
    const sw = h('div.swatches', { role: 'radiogroup', 'aria-label': 'Barva obálky' }, COLORS.map(c => h('button', { type: 'button', role: 'radio', 'aria-label': `Barva ${c}`, 'aria-checked': String(c === color), style: { background: c }, onclick: e => { color = c; sw.querySelectorAll('button').forEach(x => x.setAttribute('aria-checked', String(x === e.target))); drawArts(); } })));
    let art = b.art || ''; // prázdné = podle žánru
    const arts = h('div.arts', { role: 'radiogroup', 'aria-label': 'Motiv obálky' }), drawArts = () => arts.replaceChildren(...Object.entries(ART).map(([k, [t]]) => h('button', { type: 'button', role: 'radio', 'aria-label': t, title: t, 'aria-checked': String(k === artOf({ art, genre: f.genre.value })), style: { background: color }, onclick: () => { art = k; drawArts(); } }, k === 'zadny' ? h('span', 'Bez') : coverArt(k))));
    f.genre.addEventListener('change', drawArts); drawArts();
    const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => { const u = URL.createObjectURL(file.files[0]); try { cover = await shrink(u, 900, 'image/jpeg'); drawPic(); } catch { toast('Obrázek se nepodařilo načíst'); } URL.revokeObjectURL(u); } });
    const pic = h('div.row'), drawPic = () => pic.replaceChildren(cover ? h('img.cover-thumb', { src: cover, alt: 'Obálka' }) : '', btn(cover ? 'Změnit obrázek' : 'Nahrát obrázek', 'image', () => file.click()), cover ? btn('Odebrat', null, () => { cover = ''; drawPic(); }) : '', file);
    drawPic();
    return h('form', { onsubmit: e => { e.preventDefault(); const title = f.title.value.trim(); if (title) close({ title, subtitle: f.subtitle.value.trim(), genre: f.genre.value, target: Math.max(0, +f.target.value || 0), synopsis: f.synopsis.value.trim(), color, cover, art }); } },
      h('label.field', 'Název', f.title), h('label.field', 'Podtitul', f.subtitle),
      h('div.pair', h('label.field', 'Žánr', f.genre), h('label.field', 'Cílový počet slov', f.target)),
      h('label.field', 'Synopse', f.synopsis), h('div.field', 'Barva obálky', sw), h('div.field', 'Motiv', arts), h('div.field', 'Nebo vlastní obrázek', pic),
      h('div.dlg-foot', btn('Zrušit', null, () => close()), h('button.btn.primary', { type: 'submit' }, b.id ? 'Uložit' : 'Založit knihu')));
  });
}
export async function createBook() { const v = await bookForm(); if (v) go(`kniha-${newBook(v).id}-editor`); }
/** Načte rukopis ze souboru jako novou knihu, nebo přidá kapitoly do knihy b. */
export function importBook(b) {
  const f = h('input', { type: 'file', accept: '.docx,.md,.markdown,.txt', onchange: async () => {
    try {
      const d = await importFile(f.files[0]), made = b || newBook({ title: d.title }), first = !b && made.chapters.splice(0)[0].scenes[0];
      if (first) del('scenes', first);
      const added = d.chapters.map(c => ({ id: uid(), title: c.title, scenes: c.scenes.map((html, i) => newScene(made.id, c.scenes.length > 1 ? `Scéna ${i + 1}` : c.title, html).id) }));
      made.chapters.push(...added); made.lastScene = added[0].scenes[0]; put('books', made);
      toast(`Načteno: ${added.length} ${plural(added.length, 'kapitola', 'kapitoly', 'kapitol')}, ${wordsLabel(added.reduce((n, c) => n + chapterWords(c), 0))}`); go(`kniha-${made.id}-editor-${made.lastScene}`);
    } catch (e) { console.warn(e); toast(e.message || 'Soubor se nepodařilo načíst'); }
  } });
  f.click();
}
export async function editBook(b, done) { const v = await bookForm(b); if (v) { put('books', Object.assign(b, v)); done?.(); } }
export async function removeBook(b) {
  if (await confirmBox('Smazat knihu?', `Kniha „${b.title}“ (${wordsLabel(bookWords(b))}) se přesune do koše i s postavami, osou a mapami. Zůstane tam 30 dní.`)) { const id = trashBook(b); go('knihy'); toast('Kniha je v koši', { label: 'Vrátit', run: () => go(restoreTrash(id)) }); }
}

export default function books(root) {
  setTop({ title: 'Knihy', actions: [btn('Načíst rukopis', 'upload', () => importBook()), btn('Nová kniha', 'plus', createBook, 'primary')] });
  const list = all('books').sort((a, b) => bookTouched(b) - bookTouched(a));
  root.append(h('div.wrap', h('div.shelf.big', list.map(bookCover), h('button.cover.add', { type: 'button', onclick: createBook }, icon('plus', 26), 'Nová kniha')), h('p.muted.gym-foot', 'Máš něco rozepsaného jinde? ', h('button.link', { type: 'button', onclick: () => importBook() }, 'Načíst rukopis'), ' převezme .docx, .md i .txt a rozdělí ho na kapitoly.')));
}
