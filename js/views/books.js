import { h, icon, wordsLabel, when } from '../util.js';
import { all, put } from '../store.js';
import { newBook, bookWords, bookTouched, deleteBook, GENRES, COLORS } from '../model.js';
import { btn, dialog, confirmBox, toast } from '../ui.js';
import { setTop, go } from '../shell.js';

/** Barevná obálka knihy s ukazatelem postupu. */
export function bookCover(b) {
  const w = bookWords(b), pct = b.target ? Math.min(100, Math.round(w / b.target * 100)) : 0;
  return h('a.book', { href: `#kniha-${b.id}-editor` },
    h('div.cover', { style: { '--c': b.color } }, h('strong', b.title), b.subtitle && h('em', b.subtitle), h('span', b.genre || '')),
    h('div.meta', h('span', wordsLabel(w)), h('span', b.target ? `${pct} %` : ''), h('div.bar', h('i', { style: { width: pct + '%', background: b.color } })), h('small', when(bookTouched(b)))));
}

export function bookForm(b = {}) {
  let color = b.color || COLORS[all('books').length % COLORS.length];
  return dialog(b.id ? 'Upravit knihu' : 'Nová kniha', close => {
    const f = {
      title: h('input', { value: b.title || '', required: true, placeholder: 'Třeba pracovní název', autofocus: true }),
      subtitle: h('input', { value: b.subtitle || '', placeholder: 'Nepovinný' }),
      genre: h('select', { value: b.genre || '' }, h('option', { value: '' }, 'Neurčeno'), GENRES.map(g => h('option', { value: g }, g))),
      target: h('input', { type: 'number', min: 0, step: 1000, value: b.target ?? 50000 }),
      synopsis: h('textarea', { rows: 4, placeholder: 'O čem to bude?' }, b.synopsis || ''),
    };
    const sw = h('div.swatches', { role: 'radiogroup', 'aria-label': 'Barva obálky' }, COLORS.map(c => h('button', { type: 'button', role: 'radio', 'aria-label': `Barva ${c}`, 'aria-checked': String(c === color), style: { background: c }, onclick: e => { color = c; sw.querySelectorAll('button').forEach(x => x.setAttribute('aria-checked', String(x === e.target))); } })));
    return h('form', { onsubmit: e => { e.preventDefault(); const title = f.title.value.trim(); if (title) close({ title, subtitle: f.subtitle.value.trim(), genre: f.genre.value, target: Math.max(0, +f.target.value || 0), synopsis: f.synopsis.value.trim(), color }); } },
      h('label.field', 'Název', f.title), h('label.field', 'Podtitul', f.subtitle),
      h('div.pair', h('label.field', 'Žánr', f.genre), h('label.field', 'Cílový počet slov', f.target)),
      h('label.field', 'Synopse', f.synopsis), h('div.field', 'Barva obálky', sw),
      h('div.dlg-foot', btn('Zrušit', null, () => close()), h('button.btn.primary', { type: 'submit' }, b.id ? 'Uložit' : 'Založit knihu')));
  });
}
export async function createBook() { const v = await bookForm(); if (v) go(`kniha-${newBook(v).id}-editor`); }
export async function editBook(b, done) { const v = await bookForm(b); if (v) { put('books', Object.assign(b, v)); done?.(); } }
export async function removeBook(b) {
  if (await confirmBox('Smazat knihu?', `Kniha „${b.title}“ (${wordsLabel(bookWords(b))}) se smaže i s postavami, osou a mapou. Tohle nejde vrátit.`)) { deleteBook(b); toast('Kniha je smazaná'); go('knihy'); }
}

export default function books(root) {
  setTop({ title: 'Knihy', actions: [btn('Nová kniha', 'plus', createBook, 'primary')] });
  const list = all('books').sort((a, b) => bookTouched(b) - bookTouched(a));
  root.append(h('div.wrap', h('div.shelf.big', list.map(bookCover), h('button.cover.add', { type: 'button', onclick: createBook }, icon('plus', 26), 'Nová kniha'))));
}
