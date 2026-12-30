// Krátké příběhy: seznam a editor sprintu s odpočtem.
import { h, icon, num, wordsLabel, when, clock, textOf } from '../util.js';
import { all, get, put, del } from '../store.js';
import { storyToBook, collection, trashStory, restoreTrash, snapshot } from '../model.js';
import { btn, iconBtn, menu, toast, dialog } from '../ui.js';
import { createEditor } from '../editor.js';
import { mixer, setTop, go, focusMode, saveBadge } from '../shell.js';
import { exportDialog } from '../export.js';
import { chime } from '../ambient.js';
import { proofDialog } from './proof.js';
import { versionsDialog, lossGuard, openVersion } from './versions.js';
import { quoteDialog, selected, tail } from './quote.js';
import { sparkDialog } from './spark.js';
import { quickIdea } from './ideas.js';
import { REVISION, COURSE } from '../craft.js';
import { textStyleMenu } from './settings.js';

const name = s => s.title || s.prompt?.items?.[0]?.text || s.prompt?.text || 'Příběh bez názvu';
function toBook(s) { const b = storyToBook(s); toast('Příběh je teď první kapitolou nové knihy'); go(`kniha-${b.id}-editor`); }
function remove(s, after) { const id = trashStory(s); after(); toast('Příběh je v koši', { label: 'Vrátit', run: () => { restoreTrash(id); go('pribehy'); } }); }
const options = (s, after, sel = '') => [
  { label: 'Proměnit v knihu', icon: 'book-plus', run: () => toBook(s) }, { label: 'Exportovat', icon: 'download', run: () => exportDialog('story', s) },
  { label: 'Úryvek jako obrázek', icon: 'image', run: () => quoteDialog(sel || tail(textOf(s)) || name(s), s.title) }, null,
  { label: 'Smazat', icon: 'trash-2', danger: true, run: () => remove(s, after) }];

export function storyRow(s, refresh) {
  return h('article.story', h('a', { href: `#pribeh-${s.id}` }, h('strong', name(s)), h('small', `${wordsLabel(s.words)}, ${when(s.updatedAt)}${s.done ? '' : ', rozepsáno'}${s.bookId && get('books', s.bookId) ? ', proměněno v knihu' : ''}`)),
    iconBtn('ellipsis', `Možnosti: ${name(s)}`, e => menu(e.currentTarget, options(s, refresh))));
}
const HUES = { Fantasy: 'violet', 'Sci-Fi': 'teal', Detektivka: 'blue', Horor: 'rose', Drama: 'orange', Romance: 'rose', Pohádka: 'green', Humor: 'gold' };
function storyCard(s, refresh) {
  const t = textOf(s).trim().replace(/\s+/g, ' '), g = s.prompt?.genre && s.prompt.genre !== 'Mix' ? s.prompt.genre : '', part = s.goal?.type === 'words' && !s.done ? Math.min(100, s.words / s.goal.value * 100) : 0;
  return h('article.scard', { style: { '--c': `var(--${s.course !== undefined ? 'green' : HUES[g] || 'gold'})` } },
    h('a', { href: `#pribeh-${s.id}` }, h('small.kind', s.course !== undefined ? 'Cesta' : s.plan ? 'Průvodce' : g || 'Sprint', s.done ? h('span', icon('check', 14), 'Hotovo') : h('span', 'Rozepsáno')), h('strong', name(s)), h('p', t.slice(0, 220) || 'Zatím prázdná stránka.'), part ? h('div.bar', h('i', { style: { width: part + '%' } })) : ''),
    h('footer', h('small', `${wordsLabel(s.words)}, ${when(s.updatedAt)}${s.bookId && get('books', s.bookId) ? ', proměněno v knihu' : ''}`), iconBtn('ellipsis', `Možnosti: ${name(s)}`, e => menu(e.currentTarget, options(s, refresh)))));
}
/** Výběr příběhů do knihy povídek; pořadí podle klepnutí. */
function collect() {
  const list = all('stories').filter(s => s.words).sort((a, b) => a.createdAt - b.createdAt), picked = list.filter(s => s.done);
  return dialog('Sestavit sbírku', close => {
    const title = h('input', { value: '', placeholder: 'Třeba Povídky z tramvaje', maxlength: 120, autofocus: true }), box = h('div.pick-list'), ok = btn('Sestavit', 'book-open', make, 'primary');
    function make() { if (!picked.length) return; const b = collection(title.value.trim() || 'Sbírka povídek', picked.map(s => ({ title: name(s).slice(0, 80), html: s.html }))); close(); go(`kniha-${b.id}-osnova`); toast('Sbírka je hotová. Pořadí změníš přetažením.'); }
    const draw = () => { ok.disabled = !picked.length; box.replaceChildren(...list.map(s => { const i = picked.indexOf(s); return h('button', { type: 'button', 'aria-pressed': String(i >= 0), onclick: () => { i >= 0 ? picked.splice(i, 1) : picked.push(s); draw(); } }, h('b', i >= 0 ? String(i + 1) : ''), h('span', name(s)), h('small', wordsLabel(s.words))); })); };
    draw();
    return [h('p.muted', 'Z vybraných příběhů vznikne nová kniha, každý bude jedna kapitola. Čísla ukazují pořadí. Původní příběhy zůstanou, jak jsou.'), h('label.field', 'Název sbírky', title), box, h('div.dlg-foot', btn('Zrušit', null, () => close()), ok)];
  });
}
let show = 'vse';
export function stories(root, _, refresh) {
  setTop({ title: 'Příběhy', actions: [all('stories').filter(s => s.words).length > 1 && btn('Sestavit sbírku', 'book-open', collect), btn('Nový sprint', 'dumbbell', () => go('posilovna'), 'primary')].filter(Boolean) });
  const list = all('stories').sort((a, b) => b.updatedAt - a.updatedAt);
  root.append(h('div.wrap', list.length ? [h('div.chips.filter', { role: 'group', 'aria-label': 'Zobrazit' }, [['vse', 'Všechny', () => true], ['rozepsane', 'Rozepsané', s => !s.done], ['hotove', 'Hotové', s => s.done]].map(([k, t, f]) => h('button', { type: 'button', 'aria-pressed': String(show === k), onclick: () => { show = k; refresh(); } }, t, h('small', num(list.filter(f).length))))), h('div.scards', list.filter(s => show === 'vse' || (show === 'hotove') === !!s.done).map(s => storyCard(s, refresh))), show !== 'vse' && !list.some(s => (show === 'hotove') === !!s.done) && h('p.muted', show === 'hotove' ? 'Zatím nic hotového. Dokončený příběh se objeví tady.' : 'Nic rozepsaného, všechno máš dopsané.')] : h('div.empty', h('p', 'Každý sprint z posilovny se uloží sem. Ten první může mít klidně jen deset minut.'), btn('Do posilovny', 'dumbbell', () => go('posilovna'), 'primary'))));
}

export function story(root, [id]) {
  const s = get('stories', id);
  if (!s) return go('pribehy');
  root.classList.add('fill');
  const g = s.goal, live = !s.done && !!g;
  let running = false, base = s.elapsed || 0, since = 0, reached = live && progress() >= 1, tick = 0;
  function elapsed() { return base + (running ? (Date.now() - since) / 1000 : 0); }
  function progress() { return !g ? 0 : g.type === 'time' ? elapsed() / (g.value * 60) : s.words / g.value; }
  const bank = () => { base = elapsed(); since = Date.now(); s.elapsed = Math.round(base); };

  const guard = lossGuard(s); openVersion(s);
  const ed = createEditor({ html: s.html, label: 'Text příběhu', placeholder: live ? 'Piš. Neopravuj, jen piš…' : 'Pokračuj v příběhu…', forwardOnly: () => s.forward && live && !s.done,
    onChange: ({ html, words }) => { guard(html, words); s.html = html; s.words = words; put('stories', s); if (live && !running && !s.done && !paused) { run(true); if (innerWidth < 821) root.querySelector('.prompt')?.removeAttribute('open'); } meter(); } });
  let paused = false;
  const time = h('b.time'), bar = h('i'), info = h('span'), counts = h('span.counts'), pauseB = iconBtn('play', 'Spustit čas', () => run(!running));
  function run(on) { if (on === running) return; if (on) { since = Date.now(); running = true; paused = false; tick = setInterval(second, 1000); } else { bank(); running = false; paused = true; clearInterval(tick); put('stories', s); } pauseB.replaceChildren(icon(on ? 'pause' : 'play')); pauseB.title = on ? 'Pozastavit čas' : 'Spustit čas'; pauseB.setAttribute('aria-label', pauseB.title); meter(); }
  function second() { meter(); if (Math.round(elapsed()) % 5 === 0) { bank(); put('stories', s); } }
  function meter() {
    counts.replaceChildren(h('b', wordsLabel(s.words)), s.elapsed > 30 && s.words ? `, ${num(s.words / (elapsed() / 60))} za minutu` : '');
    if (!live) return;
    const p = progress(); bar.style.width = Math.min(100, p * 100) + '%';
    if (g.type === 'time') { const left = g.value * 60 - elapsed(); time.textContent = left >= 0 ? clock(left) : '+' + clock(-left); info.textContent = running ? 'zbývá' : paused ? 'pozastaveno' : 'čas se spustí s prvním písmenem'; if (left < 0) info.textContent = 'navíc'; }
    else { time.textContent = `${num(s.words)} / ${num(g.value)}`; info.textContent = `slov, ${clock(elapsed())}`; }
    if (p >= 1 && !reached) { reached = true; chime(); toast('Cíl splněn! Klidně dopiš myšlenku.', { label: 'Dokončit', run: finish }, 12000); }
  }
  function finish() {
    ed.flush(); if (running) run(false);
    if (!s.words) return toast('Nejdřív něco napiš, stačí jedna věta.');
    s.done = true; s.doneAt = Date.now(); put('stories', s); focusMode(false);
    const wpm = s.elapsed > 10 ? Math.round(s.words / (s.elapsed / 60)) : 0, ok = progress() >= 1;
    dialog(ok ? 'Hotovo, cíl splněn' : 'Hotovo', close => [
      h('div.result', h('div', h('b', num(s.words)), 'slov'), h('div', h('b', clock(s.elapsed)), 'minut'), wpm > 0 && h('div', h('b', num(wpm)), 'slov za minutu')),
      h('label.field', 'Pojmenuj příběh', h('input', { value: s.title, placeholder: 'Název (nepovinné)', autofocus: true, oninput: e => { s.title = e.target.value.trim(); put('stories', s); } })),
      s.course !== undefined && h('p.note', icon('check'), s.course < COURSE.length - 1 ? `Krok ${s.course + 1} je hotový. Další: ${COURSE[s.course + 1].name}.` : 'Celá cesta je za tebou.', h('button.link', { type: 'button', onclick: () => { close('cesta'); go('cesta'); } }, 'Zpět na cestu')),
      h('button.btn.primary.big.full', { type: 'button', onclick: () => { close('kniha'); toBook(s); } }, icon('book-plus', 20), 'Proměnit v knihu'),
      h('div.dlg-foot', btn('Exportovat', 'download', () => { close('export'); go('pribehy'); exportDialog('story', s); }), btn('Ještě upravit', 'pencil', () => { close('edit'); rerender(); }), btn('Další zadání', 'dumbbell', () => { close('dalsi'); go('posilovna'); }))]).then(v => { if (!v && location.hash.includes(id)) go('pribehy'); });
  }
  const rerender = () => { cleanup(); root.replaceChildren(); cleanup = story(root, [id]); };

  /* kroky z průvodce */
  const beats = h('div.beats'), drawBeats = () => {
    const pl = s.plan; if (!pl) return; const i = Math.min(pl.at || 0, pl.beats.length - 1), b = pl.beats[i], sum = pl.beats.slice(0, i + 1).reduce((n, x) => n + x.words, 0), set = n => { pl.at = n; put('stories', s); drawBeats(); ed.focus(); };
    beats.replaceChildren(h('div.beat-dots', pl.beats.map((x, k) => h('button', { type: 'button', title: x.title, 'aria-label': `Krok ${k + 1}: ${x.title}`, class: k < i ? 'done' : k === i ? 'cur' : '', style: { 'flex-grow': x.words }, onclick: () => set(k) }))),
      h('div.beat-now', h('div', h('strong', `${i + 1}. ${b.title}`), h('p', b.hint), s.done ? '' : h('small', `Na konci tohoto kroku zhruba ${num(sum)} slov`)), i < pl.beats.length - 1 ? btn('Další krok', null, () => set(i + 1)) : s.done ? '' : btn('Dokončit', 'flag', finish)));
  };
  /* co s hotovým příběhem */
  const review = () => dialog('Druhé čtení', () => { const ok = new Set(s.checks || []); return [h('p.muted', 'Nejlíp to jde s odstupem. Odškrtávej, jak chceš.'), REVISION.map((r, i) => h('label.check', h('input', { type: 'checkbox', checked: ok.has(i), onchange: e => { e.target.checked ? ok.add(i) : ok.delete(i); s.checks = [...ok]; put('stories', s); } }), h('span', r)))]; });

  setTop({ title: h('input.top-title', { value: s.title, placeholder: 'Příběh bez názvu', 'aria-label': 'Název příběhu', oninput: e => { s.title = e.target.value.trim(); put('stories', s); } }),
    actions: [s.done && iconBtn('list-checks', 'Druhé čtení', review), live ? btn('Dokončit', 'flag', finish, 'primary') : btn('Proměnit v knihu', 'book-plus', () => { ed.flush(); toBook(s); }, 'primary'), iconBtn('ellipsis', 'Další možnosti', e => { ed.flush(); menu(e.currentTarget, options(s, () => go('pribehy'), selected())); })].filter(Boolean) });
  const p = s.prompt;
  root.append(h('div.sprint',
    p && h('details.prompt', { open: !s.plan || innerWidth > 820 }, h('summary', icon('pin', 15), p.name || `Zadání${p.genre && p.genre !== 'Mix' ? `, ${p.genre}` : ''}`), h('div.prompt-items', (p.items || []).map(i => h('p', h('small', i.label), i.text)), p.text && h('p', p.text), p.limit && h('p.lim', h('small', 'Závaží'), p.limit))),
    s.plan && beats,
    live && h('div.meter', time, info, h('div.bar', { role: 'progressbar', 'aria-label': 'Postup sprintu' }, bar), pauseB),
    h('div.ed-bar', iconBtn('headphones', 'Hudba a zvuky', mixer, 'snd'), ed.toolbar, h('div.ed-bar-end', iconBtn('life-buoy', 'Nevím, jak dál', () => sparkDialog(t => ed.append(t))), iconBtn('lightbulb', 'Zapsat nápad bokem (Ctrl+J)', quickIdea), iconBtn('spell-check', 'Korektura', () => proofDialog(ed, () => snapshot(s, 'před korekturou'))), iconBtn('history', 'Verze textu', () => { ed.flush(); versionsDialog(s, html => { ed.set(html); ed.touched(); }); }), iconBtn('type', 'Vzhled textu', textStyleMenu), iconBtn('maximize-2', 'Režim soustředění (F9)', () => { focusMode(true); ed.focus(false); }))),
    h('div.page-scroll', { onclick: e => { if (e.target === e.currentTarget) ed.focus(); } }, h('div.page', ed.el)),
    h('div.status', counts, saveBadge())));
  meter(); drawBeats(); ed.focus();
  let cleanup = () => { clearInterval(tick); if (running) { bank(); running = false; } ed.destroy(); if (get('stories', id)) { if (live && s.words <= (s.lead || 0) && !s.done && !s.plan && !location.hash.includes(id)) del('stories', id); else if (live && !s.done) put('stories', s); } root.classList.remove('fill'); };
  return () => cleanup();
}
