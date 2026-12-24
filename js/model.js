// Datový model: zakládání, mazání a výpočty nad knihami, příběhy a statistikami.
import { all, get, put, del, settings } from './store.js';
import { uid, countWords, htmlText, dayKey, addDays, fold, sanitize } from './util.js';

export const COLORS = ['#2440c4', '#0f6b62', '#b3261e', '#7a4b12', '#5b3a8c', '#1f2937', '#c2557a', '#c98a00'];
export const GENRES = ['Fantasy', 'Sci-Fi', 'Detektivka', 'Horor', 'Drama', 'Romance'];
export const SCENE_STATES = [['', 'Bez stavu'], ['napad', 'Nápad'], ['koncept', 'Koncept'], ['revize', 'Revize'], ['hotovo', 'Hotovo']];

/* ---------- knihy ---------- */
export function newScene(bookId, title = 'Nová scéna', html = '') {
  return put('scenes', { id: uid(), bookId, title, html, words: countWords(htmlText(html)), synopsis: '', state: '' });
}
export function newBook({ title, subtitle = '', genre = '', color, target = 50000, synopsis = '', chapterTitle = 'Kapitola 1', sceneTitle = 'Scéna 1', html = '' }) {
  const id = uid(), s = newScene(id, sceneTitle, html);
  return put('books', { id, title, subtitle, genre, synopsis, target, color: color || COLORS[all('books').length % COLORS.length], createdAt: Date.now(),
    chapters: [{ id: uid(), title: chapterTitle, scenes: [s.id] }], events: [], map: { nodes: [], edges: [] }, lastScene: s.id });
}
export const bookScenes = b => b.chapters.flatMap(c => c.scenes.map(id => get('scenes', id)).filter(Boolean));
export const chapterWords = c => c.scenes.reduce((n, id) => n + (get('scenes', id)?.words || 0), 0);
export const bookWords = b => b.chapters.reduce((n, c) => n + chapterWords(c), 0);
export const bookTouched = b => Math.max(b.updatedAt || 0, ...bookScenes(b).map(s => s.updatedAt || 0));
export const bookCards = b => all('cards').filter(c => c.bookId === b.id).sort((a, z) => a.name.localeCompare(z.name, 'cs'));
export function deleteBook(b) {
  for (const s of ['scenes', 'cards']) for (const o of all(s)) if (o.bookId === b.id) del(s, o.id);
  for (const o of all('snapshots')) if (!get('scenes', o.sceneId)) del('snapshots', o.id);
  del('books', b.id);
}

/* ---------- příběhy z posilovny ---------- */
export const newStory = o => put('stories', { id: uid(), title: '', html: '', words: 0, prompt: null, goal: null, elapsed: 0, done: false, createdAt: Date.now(), ...o });
export function storyToBook(st) {
  const p = st.prompt;
  const b = newBook({ title: st.title || 'Nová kniha', genre: p?.genre && p.genre !== 'Mix' ? p.genre : '', html: st.html,
    synopsis: p?.items ? p.items.map(i => `${i.label}: ${i.text}`).join('\n') : p?.text || '' });
  st.bookId = b.id; put('stories', st);
  return b;
}

/* ---------- verze scén ---------- */
export function snapshot(scene, reason) {
  const list = snapshots(scene.id);
  if (!scene.html || list[0]?.html === scene.html) return false;
  put('snapshots', { id: uid(), sceneId: scene.id, html: scene.html, words: scene.words, at: Date.now(), reason });
  list.slice(24).forEach(s => del('snapshots', s.id));
  return true;
}
export const snapshots = id => all('snapshots').filter(s => s.sceneId === id).sort((a, b) => b.at - a.at);

/* ---------- statistiky ---------- */
/** Připíše (nebo odečte) slova k dnešku; den nikdy neklesne pod nulu. */
export function credit(delta) {
  if (!delta) return;
  const id = dayKey(), d = get('days', id) || { id, words: 0 };
  d.words = Math.max(0, d.words + delta);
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
    for (const s of bookScenes(b)) hit('Scéna', s.title, htmlText(s.html), `kniha-${b.id}-editor-${s.id}`, b.title);
    for (const e of b.events) hit('Událost', e.title, e.text || '', `kniha-${b.id}-osa`, b.title);
    for (const c of bookCards(b)) hit('Karta', c.name, [c.summary, ...Object.values(c.fields || {})].join(' '), `kniha-${b.id}-svet-${c.id}`, b.title);
  }
  for (const s of all('stories')) hit('Příběh', s.title || 'Bez názvu', htmlText(s.html), `pribeh-${s.id}`);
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
    o.map = { ...o.map, nodes: o.map?.nodes || [], edges: o.map?.edges || [] };
    if (!/^#[0-9a-f]{6}$/i.test(o.color)) o.color = COLORS[0];
  }
  if (store === 'cards') { o.name = String(o.name || ''); o.tags = Array.isArray(o.tags) ? o.tags.map(String) : []; if (o.image && !/^(https?:|data:image\/)/i.test(o.image)) o.image = ''; }
  if (store === 'ideas') { o.text = String(o.text || ''); o.tags = Array.isArray(o.tags) ? o.tags.map(String) : []; }
  if (store === 'days') o.words = +o.words || 0;
  if (store === 'scenes' || store === 'stories') o.words = countWords(htmlText(o.html));
  return o;
}
