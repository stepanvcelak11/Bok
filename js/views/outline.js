// Osnova: celá kniha jako nástěnka s kartičkami scén.
import { h, icon, num, uid, wordsLabel } from '../util.js';
import { get, put } from '../store.js';
import { newScene, chapterWords, bookScenes, trashScene, trashChapter, restoreTrash, SCENE_STATES } from '../model.js';
import { btn, iconBtn, menu, toast, dragSort, promptBox } from '../ui.js';
import { go } from '../shell.js';

export default function outline(root, b, _, refresh) {
  const box = h('div.board'), save = () => put('books', b), bar = h('div.states');
  root.append(h('div.wrap.wide', h('div.world-bar', bar, btn('Nová kapitola', 'plus', async () => { const t = await promptBox('Nová kapitola', `Kapitola ${b.chapters.length + 1}`, 'Přidat'); if (t) { b.chapters.push({ id: uid(), title: t, scenes: [] }); save(); draw(); } }, 'primary')), box));
  const open = s => go(`kniha-${b.id}-editor-${s.id}`);

  function draw() {
    const all = bookScenes(b);
    bar.replaceChildren(...SCENE_STATES.map(([k, t]) => { const n = all.filter(s => (s.state || '') === k).length; return n ? h('span', h('i.dot', { data: { s: k } }), `${t} ${n}`) : ''; }));
    box.replaceChildren(...b.chapters.map((c, i) => h('section.lane',
      h('header.drop', { data: { id: c.id } }, h('h2', `${c.title}`), h('small', wordsLabel(chapterWords(c))), iconBtn('ellipsis', `Možnosti kapitoly ${c.title}`, e => menu(e.currentTarget, [
        { label: 'Přejmenovat', icon: 'pencil', run: async () => { const t = await promptBox('Název kapitoly', c.title); if (t) { c.title = t; save(); draw(); } } },
        i > 0 && { label: 'Posunout nahoru', icon: 'arrow-up', run: () => swap(i, i - 1) }, i < b.chapters.length - 1 && { label: 'Posunout dolů', icon: 'arrow-down', run: () => swap(i, i + 1) }, null,
        { label: 'Smazat kapitolu', icon: 'trash-2', danger: true, run: () => { const id = trashChapter(b, c); draw(); toast(`Kapitola „${c.title}“ je v koši`, { label: 'Vrátit', run: () => { restoreTrash(id); refresh(); } }); } }]))),
      h('div.scene-grid', c.scenes.map(id => get('scenes', id)).filter(Boolean).map(s => h('article.scene-card.drop', { data: { id: s.id } },
        h('header', h('span.grip', { title: 'Přetáhnout' }, icon('grip-vertical', 15)), h('a', { href: `#kniha-${b.id}-editor-${s.id}` }, s.title), iconBtn('ellipsis', `Možnosti scény ${s.title}`, e => menu(e.currentTarget, [
          { label: 'Otevřít v editoru', icon: 'feather', run: () => open(s) },
          { label: 'Přejmenovat', icon: 'pencil', run: async () => { const t = await promptBox('Název scény', s.title); if (t) { s.title = t; put('scenes', s); draw(); } } }, null,
          { label: 'Smazat scénu', icon: 'trash-2', danger: true, run: () => { const id = trashScene(b, s); draw(); toast(`Scéna „${s.title}“ je v koši`, { label: 'Vrátit', run: () => { restoreTrash(id); refresh(); } }); } }]))),
        h('textarea', { rows: 3, placeholder: 'Co se tu stane?', 'aria-label': `Shrnutí scény ${s.title}`, oninput: e => { s.synopsis = e.target.value; put('scenes', s); } }, s.synopsis || ''),
        h('footer', h('label', h('i.dot', { data: { s: s.state || '' } }), h('select', { value: s.state || '', 'aria-label': 'Stav scény', onchange: e => { s.state = e.target.value; put('scenes', s); draw(); } }, SCENE_STATES.map(([k, t]) => h('option', { value: k }, t)))), h('small', num(s.words))))),
      h('button.scene-card.add', { type: 'button', onclick: () => { const s = newScene(b.id, `Scéna ${c.scenes.length + 1}`); c.scenes.push(s.id); save(); draw(); box.querySelector(`[data-id="${s.id}"] textarea`)?.focus(); } }, icon('plus'), 'Scéna')))));
  }
  const swap = (i, j) => { [b.chapters[i], b.chapters[j]] = [b.chapters[j], b.chapters[i]]; save(); draw(); };
  dragSort(box, { row: '.drop', only: '.scene-card', axis: 'grid', scroller: root, onDrop(id, target, before) {
    const from = b.chapters.find(c => c.scenes.includes(id)), ch = b.chapters.find(c => c.id === target), to = ch || b.chapters.find(c => c.scenes.includes(target));
    from.scenes.splice(from.scenes.indexOf(id), 1);
    ch ? to.scenes.unshift(id) : to.scenes.splice(to.scenes.indexOf(target) + (before ? 0 : 1), 0, id);
    save(); draw();
  } });
  draw();
}
