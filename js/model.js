// Datový model: zakládání, mazání a výpočty nad knihami, příběhy a statistikami.
import { all, get, put, del, settings, events } from './store.js';
import { uid, countWords, htmlText, textOf, dayKey, addDays, fold, sanitize } from './util.js';

export const COLORS = ['#2440c4', '#0f6b62', '#b3261e', '#7a4b12', '#5b3a8c', '#1f2937', '#c2557a', '#c98a00'];
export const GENRES = ['Fantasy', 'Sci-Fi', 'Detektivka', 'Horor', 'Drama', 'Romance', 'Pohádka', 'Humor'];
export const SCENE_STATES = [['', 'Bez stavu'], ['napad', 'Nápad'], ['koncept', 'Koncept'], ['revize', 'Revize'], ['hotovo', 'Hotovo']];

/* ---------- knihy ---------- */
export function newScene(bookId, title = 'Nová scéna', html = '') {
  return put('scenes', { id: uid(), bookId, title, html, words: countWords(htmlText(html)), synopsis: '', state: '' });
}
export function newBook({ title, subtitle = '', genre = '', color, target = 50000, synopsis = '', cover = '', chapterTitle = 'Kapitola 1', sceneTitle = 'Scéna 1', html = '', art = '' }) {
  const id = uid(), s = newScene(id, sceneTitle, html);
  return put('books', { id, title, subtitle, genre, synopsis, target, cover, art, color: color || COLORS[all('books').length % COLORS.length], createdAt: Date.now(),
    chapters: [{ id: uid(), title: chapterTitle, scenes: [s.id] }], events: [], maps: [{ id: 'hlavni', name: 'Hlavní mapa', nodes: [], edges: [] }], lastScene: s.id });
}
export const bookScenes = b => b.chapters.flatMap(c => c.scenes.map(id => get('scenes', id)).filter(Boolean));
export const chapterWords = c => c.scenes.reduce((n, id) => n + (get('scenes', id)?.words || 0), 0);
export const bookWords = b => b.chapters.reduce((n, c) => n + chapterWords(c), 0);
export const bookTouched = b => Math.max(b.updatedAt || 0, ...bookScenes(b).map(s => s.updatedAt || 0));
export const bookCards = b => all('cards').filter(c => c.bookId === b.id).sort((a, z) => a.name.localeCompare(z.name, 'cs'));
/** Úplné smazání knihy bez koše (ukázková data). */
export function deleteBook(b) { bookRecords(b).forEach(([s, o]) => del(s, o.id)); }
const bookRecords = b => {
  const sc = all('scenes').filter(s => s.bookId === b.id), ids = new Set(sc.map(s => s.id));
  return [['books', b], ...sc.map(o => ['scenes', o]), ...all('cards').filter(c => c.bookId === b.id).map(o => ['cards', o]), ...all('snapshots').filter(s => ids.has(s.sceneId)).map(o => ['snapshots', o])];
};
/** Mapy knihy; starší knihy měly jen jednu (b.map). */
export function bookMaps(b) {
  if (!b.maps?.length) { b.maps = [{ id: 'hlavni', name: 'Hlavní mapa', nodes: [], edges: [], ...b.map }]; delete b.map; }
  return b.maps;
}

/* ---------- koš (30 dní) ---------- */
/** Přesune záznamy do koše. items: [[úložiště, objekt]], place: odkud byly. Vrací id pro obnovení. */
function trash(kind, title, items, place = {}) {
  const t = put('trash', { id: uid(), kind, title, items, place, at: Date.now() });
  items.forEach(([s, o]) => del(s, o.id));
  return t.id;
}
const withSnaps = s => [['scenes', s], ...all('snapshots').filter(v => v.sceneId === s.id).map(v => ['snapshots', v])];
export const trashBook = b => trash('Kniha', b.title, bookRecords(b));
export const trashCard = c => trash('Karta', c.name || 'Bez názvu', [['cards', c]], { bookId: c.bookId });
export const trashStory = s => trash('Příběh', s.title || 'Bez názvu', [['stories', s], ...withSnaps(s).slice(1)]);
export const trashIdea = i => trash('Nápad', i.text.slice(0, 60), [['ideas', i]]);
export function trashScene(b, s) {
  const c = b.chapters.find(x => x.scenes.includes(s.id)), at = c.scenes.indexOf(s.id);
  c.scenes.splice(at, 1); put('books', b);
  return trash('Scéna', s.title, withSnaps(s), { bookId: b.id, chapterId: c.id, chapterTitle: c.title, at });
}
export function trashChapter(b, c) {
  const at = b.chapters.indexOf(c); b.chapters.splice(at, 1); put('books', b);
  return trash('Kapitola', c.title, c.scenes.map(id => get('scenes', id)).filter(Boolean).flatMap(withSnaps), { bookId: b.id, chapter: c, at });
}
/** Vrátí věc z koše na původní místo. Vrací odkaz, kam se vrátila, nebo null, když chybí její kniha. */
export function restoreTrash(id) {
  const t = get('trash', id); if (!t) return null;
  const { bookId, chapterId, chapterTitle, chapter, at } = t.place, b = bookId && get('books', bookId);
  if (bookId && !b) return null;
  t.items.forEach(([s, o]) => put(s, o));
  if (t.kind === 'Scéna') {
    let c = b.chapters.find(x => x.id === chapterId);
    if (!c) { c = { id: chapterId, title: chapterTitle, scenes: [] }; b.chapters.push(c); }
    c.scenes.splice(at, 0, t.items[0][1].id); put('books', b);
  }
  if (t.kind === 'Kapitola') { b.chapters.splice(at, 0, chapter); put('books', b); }
  del('trash', id);
  const o = t.items[0]?.[1];
  return { Kniha: () => `kniha-${o.id}-editor`, 'Scéna': () => `kniha-${bookId}-editor-${o.id}`, Kapitola: () => `kniha-${bookId}-editor${o ? '-' + o.id : ''}`, Karta: () => `kniha-${bookId}-svet`, 'Příběh': () => 'pribehy', 'Nápad': () => 'napady' }[t.kind]();
}
export const purgeTrash = () => all('trash').filter(t => Date.now() - t.at > 30 * 864e5).forEach(t => del('trash', t.id));

/* ---------- příběhy z posilovny ---------- */
export const newStory = o => put('stories', { id: uid(), title: '', html: '', words: 0, prompt: null, goal: null, elapsed: 0, done: false, createdAt: Date.now(), ...o });
export function storyToBook(st) {
  const p = st.prompt;
  const b = newBook({ title: st.title || 'Nová kniha', genre: p?.genre && p.genre !== 'Mix' ? p.genre : '', html: st.html,
    synopsis: p?.items ? p.items.map(i => `${i.label}: ${i.text}`).join('\n') : p?.text || '' });
  const a = st.plan?.a; // plán z průvodce se stane kartami světa
  if (a?.kdo) put('cards', { id: uid(), bookId: b.id, type: 'postava', name: a.kdo.split(/[,.]/)[0].slice(0, 50), tags: ['hlavní postava'], summary: a.kdo, image: '', fields: { motivace: a.chce || '', tajemstvi: a.taji || '' } });
  if (a?.kde) put('cards', { id: uid(), bookId: b.id, type: 'misto', name: a.kde.split(/[,.]/)[0].slice(0, 50), tags: [], summary: a.kde, image: '', fields: {} });
  st.bookId = b.id; put('stories', st);
  return b;
}

/** Sbírka: každý příběh je kapitola. Původní příběhy zůstávají beze změny. */
export function collection(title, list) {
  const b = newBook({ title, chapterTitle: list[0].title, sceneTitle: list[0].title, html: list[0].html });
  list.slice(1).forEach(x => b.chapters.push({ id: uid(), title: x.title, scenes: [newScene(b.id, x.title, x.html).id] }));
  return put('books', b);
}

/* ---------- verze scén ---------- */
export function snapshot(scene, reason) {
  const list = snapshots(scene.id);
  if (!scene.html || list[0]?.html === scene.html) return false;
  put('snapshots', { id: uid(), sceneId: scene.id, html: scene.html, words: scene.words, at: Date.now(), reason });
  list.filter(v => v.reason !== 'ručně').slice(24).forEach(s => del('snapshots', s.id));
  return true;
}
export const snapshots = id => all('snapshots').filter(s => s.sceneId === id).sort((a, b) => b.at - a.at);

/* ---------- statistiky ---------- */
/** Připíše (nebo odečte) slova k dnešku; den nikdy neklesne pod nulu. */
export function credit(delta) {
  if (!delta) return;
  const id = dayKey(), d = get('days', id) || { id, words: 0 };
  d.words = Math.max(0, d.words + delta);
  if (delta > 0 && !d.hit && d.words >= goal()) { d.hit = true; queueMicrotask(() => events.dispatchEvent(new Event('goal'))); }
  put('days', d);
}
export const wordsOn = d => get('days', dayKey(d))?.words || 0;
export function streak() {
  let d = new Date(), n = 0;
  if (!wordsOn(d)) d = addDays(d, -1); // dnešek ještě není ztracený
  while (wordsOn(d) > 0) { n++; d = addDays(d, -1); }
  return n;
}
export const totalWords = () => all('books').reduce((n, b) => n + bookWords(b), 0) + all('stories').filter(s => !s.bookId).reduce((n, s) => n + s.words, 0);
export const goal = () => settings().goal || 300;
/** Nejdelší série dnů v řadě. */
export function bestStreak() {
  const days = all('days').filter(d => d.words > 0).map(d => d.id).sort(); let best = 0, run = 0, prev = null;
  for (const id of days) { const [y, m, d] = id.split('-').map(Number), t = Date.UTC(y, m - 1, d) / 864e5; run = prev !== null && t - prev === 1 ? run + 1 : 1; prev = t; best = Math.max(best, run); }
  return best;
}
/** Kolik slov denně chybí do termínu knihy. */
export function pace(b) {
  if (!b.deadline || !b.target) return null;
  const [y, m, d] = b.deadline.split('-').map(Number), now = new Date(), days = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5) + 1, left = Math.max(0, b.target - bookWords(b));
  return { days, left, perDay: days > 0 ? Math.ceil(left / days) : left };
}

/* ---------- zmínky karet v textu ---------- */
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Regulární výraz, který najde jméno i ve skloňovaném tvaru (Johana → Johany, Johaně). */
export function mentionRe(card) {
  let parts = card.name.trim().split(/\s+/).filter(p => p.length > 1);
  if (card.type === 'postava') parts = parts.slice(0, 1);
  if (!parts.length) return null;
  const alt = { k: '[kc]', h: '[hz]', r: '[rř]' };
  const stem = w => { let s = w.length > 3 ? w.replace(/[aeiouyáéíóúůýě]$/i, '') : w; const l = s.slice(-1); return s !== w && alt[l] ? esc(s.slice(0, -1)) + alt[l] : esc(s); };
  return new RegExp(`(?<![\\p{L}])${parts.map(p => stem(p) + '\\p{L}{0,4}').join('\\s+')}(?![\\p{L}])`, 'u');
}
export const mentions = (cards, text) => cards.filter(c => mentionRe(c)?.test(text));

/* ---------- hledání ---------- */
export function searchAll(q) {
  const f = fold(q.trim()); if (f.length < 2) return [];
  const out = [], hit = (type, title, text, hash, extra) => {
    const inTitle = fold(title).includes(f), i = fold(text).indexOf(f);
    if (inTitle || i >= 0) out.push({ type, title, hash, extra, rank: inTitle ? 0 : 1, snippet: i >= 0 ? (i > 40 ? '…' : '') + text.slice(Math.max(0, i - 40), i + 80).replace(/\s+/g, ' ') : '' });
  };
  for (const b of all('books')) {
    hit('Kniha', b.title, b.synopsis || '', `kniha-${b.id}-editor`);
    for (const s of bookScenes(b)) hit('Scéna', s.title, textOf(s), `kniha-${b.id}-editor-${s.id}`, b.title);
    for (const e of b.events) hit('Událost', e.title, e.text || '', `kniha-${b.id}-osa`, b.title);
    for (const m of bookMaps(b)) for (const n of m.nodes) if (!n.cardId) hit('Mapa', n.text, n.text, `kniha-${b.id}-mapa-${m.id}`, b.title);
    for (const c of bookCards(b)) hit('Karta', c.name, [c.summary, ...Object.values(c.fields || {})].join(' '), `kniha-${b.id}-svet-${c.id}`, b.title);
  }
  for (const s of all('stories')) hit('Příběh', s.title || 'Bez názvu', textOf(s), `pribeh-${s.id}`);
  for (const i of all('ideas')) hit('Nápad', i.text.slice(0, 60), i.text, 'napady');
  return out.sort((a, b) => a.rank - b.rank).slice(0, 40);
}

/* ---------- kontrola importovaných záznamů ---------- */
export function cleanRecord(store, o) {
  o = { ...o };
  if ('html' in o) o.html = sanitize(String(o.html || ''));
  if (store === 'books') {
    o.title = String(o.title || 'Bez názvu');
    o.chapters = (Array.isArray(o.chapters) ? o.chapters : []).map(c => ({ ...c, scenes: Array.isArray(c.scenes) ? c.scenes : [] }));
    o.events = Array.isArray(o.events) ? o.events : [];
    const fix = m => ({ ...m, nodes: Array.isArray(m?.nodes) ? m.nodes : [], edges: Array.isArray(m?.edges) ? m.edges : [] });
    if (Array.isArray(o.maps)) o.maps = o.maps.map(fix); else o.map = fix(o.map);
    if (o.cover && !/^data:image\//i.test(o.cover)) o.cover = '';
    if (!/^#[0-9a-f]{6}$/i.test(o.color)) o.color = COLORS[0];
  }
  if (store === 'cards') { o.name = String(o.name || ''); o.tags = Array.isArray(o.tags) ? o.tags.map(String) : []; if (o.image && !/^(https?:|data:image\/)/i.test(o.image)) o.image = ''; o.fields = o.fields && typeof o.fields === 'object' ? o.fields : {}; o.links = Array.isArray(o.links) ? o.links : []; }
  if (store === 'ideas') { o.text = String(o.text || ''); o.tags = Array.isArray(o.tags) ? o.tags.map(String) : []; }
  if (store === 'trash') { o.items = Array.isArray(o.items) ? o.items.filter(x => ['books', 'scenes', 'cards', 'stories', 'ideas', 'snapshots'].includes(x?.[0]) && x[1]?.id).map(([s, x]) => [s, cleanRecord(s, x)]) : []; o.place ||= {}; }
  if (store === 'days') o.words = +o.words || 0;
  if (store === 'scenes' || store === 'stories') o.words = countWords(htmlText(o.html));
  return o;
}
