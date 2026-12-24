// Editor knihy: strom kapitol a scén, text, panel scény.
import { h, icon, uid, wordsLabel, num, when, htmlText, textOf, clamp } from '../util.js';
import { get, put, settings, setSetting } from '../store.js';
import { newScene, bookWords, chapterWords, bookCards, mentions, snapshot, snapshots, trashScene, trashChapter, restoreTrash, SCENE_STATES } from '../model.js';
import { iconBtn, btn, menu, toast, dialog, dragSort, moveById } from '../ui.js';
import { createEditor } from '../editor.js';
import { mixer, focusMode, saveBadge, go } from '../shell.js';
import { avatar, cardDialog } from './world.js';
import { quickIdea } from './ideas.js';
import { proofDialog } from './proof.js';
import { sparkDialog } from './spark.js';
import { findDialog, takeFind, searchRe } from './find.js';
import { analyze } from '../analysis.js';
import { textStyleMenu } from './settings.js';

const closed = new Set(); // sbalené kapitoly
const places = (() => { try { return JSON.parse(localStorage['pismak:mista'] || '{}'); } catch { return {}; } })(); // kde jsem v které scéně skončil

export default function manuscript(root, b, sub) {
  let scene = null, ed = null;
  const tree = h('div.tree-list', { role: 'tree', 'aria-label': 'Kapitoly a scény' }), center = h('div.ed-col'), insp = h('aside.inspector');
  const save = () => put('books', b);
  const order = () => b.chapters.flatMap(c => c.scenes.filter(id => get('scenes', id)));
  const chapterOf = id => b.chapters.find(c => c.scenes.includes(id));

  root.append(h('div.ms',
    h('aside.tree', h('div.tree-head', h('strong', 'Obsah'), iconBtn('plus', 'Přidat kapitolu nebo scénu', e => menu(e.currentTarget, [{ label: 'Nová scéna', icon: 'file-text', run: () => addScene() }, { label: 'Nová kapitola', icon: 'folder', run: addChapter }]))),
      tree, h('div.tree-foot', btn('Scéna', 'plus', () => addScene()), btn('Kapitola', 'plus', addChapter))),
    center, insp, h('div.scrim', { onclick: () => document.body.classList.remove('show-tree', 'show-insp') })));
  root.classList.add('fill');

  /* ---------- strom ---------- */
  function drawTree() {
    tree.replaceChildren(...b.chapters.flatMap(c => {
      const isClosed = closed.has(c.id), list = c.scenes.map(id => get('scenes', id)).filter(Boolean);
      return [
        h('div.row.chapter', { role: 'treeitem', 'aria-expanded': String(!isClosed), data: { id: c.id, kind: 'c' } },
          h('span.grip', { title: 'Přetáhnout' }, icon('grip-vertical', 14)),
          h('button.twist', { type: 'button', 'aria-label': isClosed ? 'Rozbalit' : 'Sbalit', onclick: () => { isClosed ? closed.delete(c.id) : closed.add(c.id); drawTree(); } }, icon(isClosed ? 'chevron-right' : 'chevron-down', 14)),
          h('span.name', { ondblclick: e => rename(e.target, c, save) }, c.title), h('small', num(chapterWords(c))),
          iconBtn('ellipsis', `Možnosti kapitoly ${c.title}`, e => { const row = e.currentTarget.closest('.row'); menu(e.currentTarget, [
            { label: 'Přidat scénu', icon: 'plus', run: () => addScene(c) }, { label: 'Přejmenovat', icon: 'pencil', run: () => rename(row.querySelector('.name'), c, save) },
            { label: 'Posunout nahoru', icon: 'arrow-up', run: () => shiftChapter(c, -1) }, { label: 'Posunout dolů', icon: 'arrow-down', run: () => shiftChapter(c, 1) }, null,
            { label: 'Smazat kapitolu', icon: 'trash-2', danger: true, run: () => removeChapter(c) }]); })),
        ...(isClosed ? [] : list.map(s => h('div.row.scene', { role: 'treeitem', data: { id: s.id, kind: 's' }, 'aria-selected': String(s === scene), onclick: e => { if (!e.target.closest('button, input') && s !== scene) open(s.id); } },
          h('span.grip', { title: 'Přetáhnout' }, icon('grip-vertical', 14)), h('i.dot', { data: { s: s.state || '' }, title: SCENE_STATES.find(x => x[0] === (s.state || ''))?.[1] }),
          h('span.name', { tabindex: 0, onkeydown: e => { if (e.key === 'Enter' && e.target === e.currentTarget) open(s.id); }, ondblclick: e => rename(e.target, s, () => put('scenes', s)) }, s.title), h('small', num(s.words)),
          iconBtn('ellipsis', `Možnosti scény ${s.title}`, e => { const row = e.currentTarget.closest('.row'); menu(e.currentTarget, [
            { label: 'Přejmenovat', icon: 'pencil', run: () => rename(row.querySelector('.name'), s, () => put('scenes', s)) }, { label: 'Duplikovat', icon: 'copy', run: () => duplicate(s) },
            { label: 'Posunout nahoru', icon: 'arrow-up', run: () => shiftScene(s, -1) }, { label: 'Posunout dolů', icon: 'arrow-down', run: () => shiftScene(s, 1) }, null,
            { label: 'Smazat scénu', icon: 'trash-2', danger: true, run: () => removeScene(s) }]); })))),
      ];
    }));
  }
  function rename(span, o, done) {
    if (!span) return;
    const i = h('input.rename', { value: o.title, 'aria-label': 'Název' });
    let fin = false;
    const end = ok => { if (fin) return; fin = true; if (ok && i.value.trim()) { o.title = i.value.trim(); done(); } drawTree(); if (o === scene) titleInput().value = o.title; };
    i.onblur = () => end(true);
    i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') end(true); if (e.key === 'Escape') end(false); };
    span.replaceWith(i); i.focus(); i.select();
  }
  const titleInput = () => center.querySelector('.scene-title') || {};
  function addScene(c = (scene && chapterOf(scene.id)) || b.chapters.at(-1)) {
    if (!c) { c = { id: uid(), title: 'Kapitola 1', scenes: [] }; b.chapters.push(c); }
    const s = newScene(b.id, `Scéna ${c.scenes.length + 1}`), at = scene ? c.scenes.indexOf(scene.id) : -1;
    c.scenes.splice(at < 0 ? c.scenes.length : at + 1, 0, s.id); closed.delete(c.id); save(); open(s.id);
  }
  function addChapter() {
    const s = newScene(b.id, 'Scéna 1'), c = { id: uid(), title: `Kapitola ${b.chapters.length + 1}`, scenes: [s.id] };
    b.chapters.push(c); save(); open(s.id);
    rename(tree.querySelector(`[data-id="${c.id}"] .name`), c, save);
  }
  function duplicate(s) { ed?.flush(); const n = newScene(b.id, `${s.title} (kopie)`, s.html); n.synopsis = s.synopsis; const c = chapterOf(s.id); c.scenes.splice(c.scenes.indexOf(s.id) + 1, 0, n.id); save(); open(n.id); }
  const undo = id => ({ label: 'Vrátit', run: () => go(restoreTrash(id) || 'kos') });
  function removeScene(s) {
    ed?.flush();
    const ids = order(), i = ids.indexOf(s.id), next = ids[i + 1] || ids[i - 1], mine = s === scene;
    if (mine) close();
    const id = trashScene(b, s); mine || !scene ? open(next) : drawTree();
    toast(`Scéna „${s.title}“ je v koši`, undo(id));
  }
  function removeChapter(c) {
    ed?.flush();
    const mine = scene && c.scenes.includes(scene.id);
    if (mine) close();
    const id = trashChapter(b, c); mine ? open(order()[0]) : drawTree();
    toast(`Kapitola „${c.title}“ je v koši`, undo(id));
  }
  function shiftChapter(c, d) { const i = b.chapters.indexOf(c); b.chapters.splice(i, 1); b.chapters.splice(clamp(i + d, 0, b.chapters.length), 0, c); save(); drawTree(); }
  function shiftScene(s, d) {
    const c = chapterOf(s.id), i = c.scenes.indexOf(s.id), ci = b.chapters.indexOf(c);
    if (c.scenes[i + d]) { c.scenes.splice(i, 1); c.scenes.splice(i + d, 0, s.id); }
    else { const o = b.chapters[ci + d]; if (!o) return; c.scenes.splice(i, 1); d < 0 ? o.scenes.push(s.id) : o.scenes.unshift(s.id); }
    save(); drawTree();
  }
  dragSort(tree, { row: '.row', onDrop(id, target, before) {
    const ch = b.chapters.find(c => c.id === id), tc = b.chapters.find(c => c.id === target) || chapterOf(target);
    if (ch) moveById(b.chapters, id, tc.id, before && tc.id === target);
    else {
      const from = chapterOf(id); from.scenes.splice(from.scenes.indexOf(id), 1);
      if (tc.id === target) { // puštěno na řádek kapitoly
        const prev = b.chapters[b.chapters.indexOf(tc) - 1];
        before && prev ? prev.scenes.push(id) : tc.scenes.unshift(id);
      } else tc.scenes.splice(tc.scenes.indexOf(target) + (before ? 0 : 1), 0, id);
    }
    save(); drawTree();
  } });

  /* ---------- text ---------- */
  const counts = h('span.counts');
  const sync = () => {
    const w = bookWords(b);
    counts.replaceChildren(h('b', wordsLabel(scene.words)), ' ve scéně', h('span.of-book', `, ${num(w)} v knize${b.target ? ` (${Math.round(w / b.target * 100)} % cíle)` : ''}`));
    const el = tree.querySelector(`[data-id="${scene.id}"] small`); if (el) el.textContent = num(scene.words);
    const c = chapterOf(scene.id), ce = c && tree.querySelector(`[data-id="${c.id}"] small`); if (ce) ce.textContent = num(chapterWords(c));
  };
  function remember() { const x = center.querySelector('.page-scroll'); if (scene && x) { places[scene.id] = Math.round(x.scrollTop); try { localStorage['pismak:mista'] = JSON.stringify(places); } catch {} } }
  function close() { remember(); ed?.destroy(); ed = null; scene = null; }
  function open(id) {
    close();
    document.body.classList.remove('show-tree');
    scene = get('scenes', id) || get('scenes', order()[0]);
    if (!scene) {
      center.replaceChildren(h('div.empty.mid', h('p', 'Kniha je zatím prázdná.'), btn('Přidat první scénu', 'plus', () => addScene(), 'primary'))); insp.replaceChildren(); drawTree(); return;
    }
    if (b.lastScene !== scene.id) { b.lastScene = scene.id; save(); }
    const s = scene, latest = snapshots(s.id)[0];
    if (!latest || Date.now() - latest.at > 36e5) snapshot(s, 'automaticky');
    history.replaceState(null, '', `#kniha-${b.id}-editor-${s.id}`);
    let t = 0;
    ed = createEditor({ html: s.html, label: `Text scény ${s.title}`, placeholder: 'Začni psát…', onChange: ({ html, words }) => { s.html = html; s.words = words; put('scenes', s); if (s === scene) { sync(); clearTimeout(t); t = setTimeout(drawMentions, 900); } } });
    const ids = order(), i = ids.indexOf(s.id), nav = (k, lab) => ids[k] ? h('button.link', { type: 'button', onclick: () => open(ids[k]) }, lab === 'prev' ? '← ' : '', get('scenes', ids[k]).title, lab === 'next' ? ' →' : '') : h('span');
    center.replaceChildren(
      h('div.ed-bar', iconBtn('list', 'Obsah knihy', () => { document.body.classList.toggle('show-tree'); }, 'only-narrow'), iconBtn('headphones', 'Hudba a zvuky', mixer, 'snd'), ed.toolbar,
        h('div.ed-bar-end', iconBtn('life-buoy', 'Nevím, jak dál', () => sparkDialog(t => ed.append(t))), iconBtn('lightbulb', 'Zapsat nápad bokem (Ctrl+J)', quickIdea), iconBtn('spell-check', 'Korektura (F7)', proof), iconBtn('replace', 'Najít a nahradit (Ctrl+H)', () => find()), iconBtn('type', 'Vzhled textu', textStyleMenu), iconBtn('history', 'Verze scény', versions), iconBtn('maximize-2', 'Režim soustředění (F9)', () => { focusMode(true); ed.focus(false); }), iconBtn('panel-right', 'Panel scény', toggleInsp))),
      h('div.page-scroll', { onclick: e => { if (e.target === e.currentTarget) ed.focus(); } }, h('div.page',
        h('p.crumb', chapterOf(s.id)?.title),
        h('input.scene-title', { value: s.title, 'aria-label': 'Název scény', oninput: e => { s.title = e.target.value.trim() || 'Bez názvu'; put('scenes', s); const n = tree.querySelector(`[data-id="${s.id}"] .name`); if (n) n.textContent = s.title; }, onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); ed.focus(false); } } }),
        ed.el, h('div.scene-nav', nav(i - 1, 'prev'), nav(i + 1, 'next')))),
      h('div.status', counts, saveBadge()));
    drawTree(); drawInsp(); sync();
    center.querySelector('.page-scroll').scrollTop = places[s.id] || 0;
    tree.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' });
    if (s.words === 0 && matchMedia('(pointer: fine)').matches) ed.focus();
  }

  /* ---------- panel scény ---------- */
  const narrow = matchMedia('(max-width: 1180px)');
  function toggleInsp() { if (narrow.matches) document.body.classList.toggle('show-insp'); else { setSetting({ inspector: !settings().inspector }); root.classList.toggle('no-insp', !settings().inspector); } }
  root.classList.toggle('no-insp', !settings().inspector);
  const found = h('div.mentions'), facts = h('dl.facts'), words = h('div.chips.words');
  function drawMentions() {
    if (!scene) return;
    const list = mentions(bookCards(b), textOf(scene));
    found.replaceChildren(...(list.length ? list.map(c => h('button', { type: 'button', onclick: () => cardDialog(b, c, drawMentions) }, avatar(c, 28), h('span', c.name))) : [h('p.muted', 'Jakmile v textu padne jméno z karet světa, objeví se tady.')]));
    const a = analyze(textOf(scene)), row = (t, v) => h('div', h('dt', t), h('dd', v));
    facts.replaceChildren(row('Čtení', `${Math.max(1, Math.round(a.minutes))} min`), row('Normostrany', a.pages.toLocaleString('cs-CZ', { maximumFractionDigits: 1 })), row('Slov ve větě', num(a.avg)), row('Přímá řeč', `${Math.round(a.dialog * 100)} %`));
    const rep = a.top.filter(x => x[1] > 2).slice(0, 6);
    words.replaceChildren(...(rep.length ? rep.map(([w, n]) => h('button', { type: 'button', title: 'Ukázat v textu', onclick: () => ed.reveal(searchRe(w, false, true), 0) }, w, h('small', String(n)))) : [h('p.muted', 'Nic se tu nápadně neopakuje.')]));
  }
  function drawInsp() {
    const s = scene;
    insp.replaceChildren(
      h('label.field', 'O čem scéna je', h('textarea', { rows: 4, placeholder: 'Jedna dvě věty pro orientaci', oninput: e => { s.synopsis = e.target.value; put('scenes', s); } }, s.synopsis || '')),
      h('label.field', 'Stav', h('select', { value: s.state || '', onchange: e => { s.state = e.target.value; put('scenes', s); drawTree(); } }, SCENE_STATES.map(([k, t]) => h('option', { value: k }, t)))),
      h('label.field', 'Poznámky ke scéně', h('textarea', { rows: 3, placeholder: 'Co ověřit, co přepsat. Do exportu se nedostanou.', oninput: e => { s.notes = e.target.value; put('scenes', s); } }, s.notes || '')),
      h('div.field', 'Zmínky ve scéně', found), h('div.field', 'Opakovaná slova', words), facts);
    drawMentions();
  }

  /* ---------- verze ---------- */
  function versions() {
    ed.flush(); const s = scene;
    dialog('Verze scény', close => {
      const box = h('div.versions'), draw = () => {
        const list = snapshots(s.id);
        box.replaceChildren(...(list.length ? list.map(v => h('details', h('summary', h('span', when(v.at)), h('small', `${wordsLabel(v.words)}, ${v.reason}`)), h('p.snip', htmlText(v.html).slice(0, 600)),
          btn('Obnovit tuto verzi', 'undo-2', () => { snapshot(s, 'před obnovením'); s.html = v.html; s.words = v.words; put('scenes', s); close(); open(s.id); toast('Verze je obnovená, předchozí text zůstal mezi verzemi'); }))) : [h('p.muted', 'Zatím tu žádná verze není.')]));
      };
      draw();
      return [h('p.muted', 'Verze se ukládá sama, když scénu otevřeš po delší době. Před většími škrty si ji ulož ručně.'),
        btn('Uložit verzi teď', 'plus', () => { toast(snapshot(s, 'ručně') ? 'Verze uložena' : 'Od poslední verze se nic nezměnilo'); draw(); }, 'primary'), box];
    });
  }

  /* ---------- hledání a zkratky ---------- */
  function find(q = String(getSelection()).trim().slice(0, 60)) {
    ed?.flush();
    return findDialog(b, q, { onOpen: (s, re, i) => { if (s !== scene) open(s.id); ed.reveal(re, i); }, onChange: () => { const id = scene?.id; ed?.destroy(); ed = null; scene = null; open(id); } });
  }
  function proof() { const s = scene; return proofDialog(ed, () => snapshot(s, 'před korekturou')); }
  const keys = e => {
    if (document.querySelector('dialog[open]')) return;
    const mod = e.ctrlKey || e.metaKey, ids = order(), i = scene ? ids.indexOf(scene.id) : 0;
    if (e.key === 'F7' && scene) { e.preventDefault(); proof(); }
    else if (mod && !e.altKey && e.key.toLowerCase() === 'h') { e.preventDefault(); find(); }
    else if (mod && e.altKey && e.code === 'KeyN') { e.preventDefault(); addScene(); }
    else if (e.altKey && !mod && /^Page(Up|Down)$/.test(e.key)) { e.preventDefault(); const n = ids[i + (e.key === 'PageDown' ? 1 : -1)]; if (n) open(n); }
  };
  addEventListener('keydown', keys);
  open(sub || b.lastScene);
  const q = takeFind(); if (q) setTimeout(() => find(q));
  return () => { removeEventListener('keydown', keys); close(); root.classList.remove('fill', 'no-insp'); document.body.classList.remove('show-tree', 'show-insp'); };
}
