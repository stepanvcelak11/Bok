// Trezor nápadů: rychlý zápis, štítky, hledání a rozepsání do příběhu.
import { h, icon, uid, fold, when, plural, num } from '../util.js';
import { all, put } from '../store.js';
import { newStory, trashIdea, restoreTrash } from '../model.js';
import { btn, iconBtn, menu, toast, dialog, tagInput } from '../ui.js';
import { BRIDGES, any } from '../craft.js';
import { startGuide } from './guide.js';
import { setTop, go } from '../shell.js';

/** Rychlé pole; slova začínající # se stanou štítky. */
export function ideaForm(after, stay = true) {
  const t = h('textarea', { rows: 2, placeholder: 'Zapiš myšlenku, než uteče. #štítek ji zařadí.', 'aria-label': 'Nový nápad', onkeydown: e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } } });
  const submit = () => {
    const raw = t.value.trim(), tags = [...raw.matchAll(/(?:^|\s)#([\p{L}\p{N}_-]+)/gu)].map(m => m[1].toLowerCase()), text = raw.replace(/(^|\s)#[\p{L}\p{N}_-]+/gu, '$1').replace(/ {2,}/g, ' ').trim();
    if (!text) return t.focus();
    put('ideas', { id: uid(), text, tags: [...new Set(tags)], createdAt: Date.now() }); t.value = ''; toast('Nápad je v bezpečí'); after(); if (stay) document.querySelector('.idea-form textarea')?.focus();
  };
  return h('form.idea-form', { onsubmit: e => { e.preventDefault(); submit(); } }, t, h('button.btn', { type: 'submit' }, icon('plus', 17), 'Uložit nápad'));
}
/** Zápis nápadu odkudkoli, bez odchodu z rozepsaného textu. */
export const quickIdea = () => document.querySelector('dialog[open]') || dialog('Rychlý nápad', close => { const f = ideaForm(() => { close(); if (['nastenka', 'napady'].includes(document.body.dataset.view)) go(location.hash.slice(1) || 'nastenka'); }, false); setTimeout(() => f.querySelector('textarea').focus()); return [h('p.muted', 'Uloží se do trezoru a můžeš psát dál.'), f]; });
const hue = i => i.tags[0] ? ['blue', 'green', 'orange', 'rose', 'violet', 'teal'][[...i.tags[0]].reduce((n, x) => n + x.charCodeAt(0), 0) % 6] : 'gold';
export function ideaRow(i, refresh) {
  const start = () => go(`pribeh-${newStory({ prompt: { text: i.text }, goal: { type: 'time', value: 10 } }).id}`);
  return h('article.idea', { class: i.pinned ? 'pinned' : '', style: { '--c': `var(--${hue(i)})` } }, h('p', i.text), h('footer', i.pinned && icon('pin', 13), i.tags.map(t => h('span.tag', t)), h('small', when(i.createdAt)),
    iconBtn('ellipsis', 'Možnosti nápadu', e => menu(e.currentTarget, [
      { label: 'Rozepsat na 10 minut', icon: 'timer', run: start },
      { label: 'Postavit z něj povídku', icon: 'sparkles', run: () => startGuide({ kdo: i.text }) },
      { label: i.pinned ? 'Odepnout' : 'Připnout nahoru', icon: 'pin', run: () => { i.pinned = !i.pinned; put('ideas', i); refresh(); } },
      { label: 'Upravit', icon: 'pencil', run: () => edit(i, refresh) }, null,
      { label: 'Smazat', icon: 'trash-2', danger: true, run: () => { const id = trashIdea(i); refresh(); toast('Nápad je v koši', { label: 'Vrátit', run: () => { restoreTrash(id); go('napady'); } }); } }]))));
}
const edit = (i, refresh) => dialog('Upravit nápad', close => {
  let tags = i.tags; const t = h('textarea', { rows: 4, autofocus: true }, i.text);
  return [h('label.field', 'Nápad', t), h('div.field', 'Štítky', tagInput(tags, v => { tags = v; })), h('div.dlg-foot', btn('Zrušit', null, () => close()), btn('Uložit', null, () => { if (t.value.trim()) put('ideas', Object.assign(i, { text: t.value.trim(), tags })); close(); refresh(); }, 'primary'))];
});

/** Dva náhodné nápady a otázka, která je spojí. */
function pair() {
  return dialog('Spoj dva nápady', close => {
    const box = h('div.pair-ideas'); let a, b, ask;
    const roll = () => { const l = [...all('ideas')], take = () => l.splice(Math.floor(Math.random() * l.length), 1)[0]; const old = ask; a = take(); b = take(); do ask = any(BRIDGES); while (ask === old); box.replaceChildren(h('blockquote', a.text), h('blockquote', b.text), h('p.ask', ask)); };
    roll();
    return [box, h('div.dlg-foot', btn('Jiná dvojice', 'refresh-cw', roll), btn('Psát na 10 minut', 'timer', () => { close(); go(`pribeh-${newStory({ prompt: { name: 'Dva nápady', items: [{ key: 'a', label: 'První', text: a.text }, { key: 'b', label: 'Druhý', text: b.text }], limit: ask }, goal: { type: 'time', value: 10 } }).id}`); }, 'primary'))];
  });
}
let tag = '', q = '';
export default function ideas(root) {
  setTop({ title: 'Trezor nápadů' });
  const chips = h('div.chips.tags'), list = h('div.ideas.wall'), count = h('p.muted'), both = btn('Spojit dva', 'link', pair);
  const draw = () => {
    const a = all('ideas').sort((x, y) => (!!y.pinned - !!x.pinned) || y.createdAt - x.createdAt), tags = [...new Set(a.flatMap(i => i.tags))].sort((x, y) => x.localeCompare(y, 'cs'));
    if (tag && !tags.includes(tag)) tag = '';
    both.hidden = a.length < 2;
    chips.replaceChildren(...tags.map(t => h('button', { type: 'button', 'aria-pressed': String(t === tag), onclick: () => { tag = t === tag ? '' : t; draw(); } }, '#' + t)));
    const f = a.filter(i => (!tag || i.tags.includes(tag)) && (!q || fold(i.text + ' ' + i.tags.join(' ')).includes(fold(q))));
    count.textContent = `${num(f.length)} ${plural(f.length, 'nápad', 'nápady', 'nápadů')}`;
    list.replaceChildren(...f.map(i => ideaRow(i, draw)));
    if (!a.length) list.append(h('div.empty', h('p', 'Trezor je prázdný. Zaslechnutá věta z tramvaje se taky počítá.')));
  };
  root.append(h('div.wrap', ideaForm(draw), h('div.world-bar', h('input', { type: 'search', value: q, placeholder: 'Hledat v nápadech', 'aria-label': 'Hledat v nápadech', oninput: e => { q = e.target.value; draw(); } }), count,
    both,
    btn('Náhodný nápad', 'refresh-cw', () => { const a = all('ideas'); if (a.length) { const i = a[Math.floor(Math.random() * a.length)]; dialog('Co třeba tohle?', close => [h('blockquote.random', i.text), h('div.dlg-foot', btn('Zavřít', null, () => close()), btn('Rozepsat na 10 minut', 'timer', () => { close(); go(`pribeh-${newStory({ prompt: { text: i.text }, goal: { type: 'time', value: 10 } }).id}`); }, 'primary'))]); } })), chips, list));
  draw();
}
