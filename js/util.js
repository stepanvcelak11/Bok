// Drobné pomocné funkce bez závislostí na zbytku aplikace.
import { ICONS } from './icons.js';

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const pick = arr => arr[Math.floor(Math.random() * arr.length)];

/** Vytvoří DOM prvek: h('button.primary', { onclick }, 'Text', dalsiPrvek) */
export function h(sel, props, ...kids) {
  if (props instanceof Node || typeof props === 'string' || Array.isArray(props)) { kids.unshift(props); props = null; }
  const [tag, ...cls] = sel.split('.');
  const el = document.createElement(tag || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = (el.className + ' ' + v).trim();
    else if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (k === 'data') Object.assign(el.dataset, v);
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  add(el, kids);
  // hodnotu <select> lze nastavit až po vložení <option>
  if (tag === 'select' && props?.value != null) el.value = props.value;
  return el;
}
export function add(el, kids) {
  for (const k of [kids].flat(Infinity)) if (k != null && k !== false) el.append(k);
  return el;
}
export function icon(name, size = 18) {
  const t = document.createElement('template');
  t.innerHTML = `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
  return t.content.firstChild;
}

/* ---------- čeština ---------- */
const nf = new Intl.NumberFormat('cs-CZ');
export const num = n => nf.format(Math.round(n));
export const plural = (n, one, few, many) => { n = Math.abs(n); return n === 1 ? one : n >= 2 && n <= 4 ? few : many; };
export const wordsLabel = n => `${num(n)} ${plural(n, 'slovo', 'slova', 'slov')}`;
export const fold = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/* ---------- datum (vždy místní čas) ---------- */
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export function when(ts) {
  const d = new Date(ts), now = new Date();
  const time = d.toLocaleTimeString('cs-CZ', { hour: 'numeric', minute: '2-digit' });
  if (dayKey(d) === dayKey(now)) return `dnes ${time}`;
  if (dayKey(d) === dayKey(addDays(now, -1))) return `včera ${time}`;
  return d.toLocaleDateString('cs-CZ', { day: 'numeric', month: 'long', ...(d.getFullYear() !== now.getFullYear() && { year: 'numeric' }) });
}
export const clock = s => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/* ---------- text a HTML ---------- */
export const countWords = t => (t.match(/[\p{L}\p{N}]+(?:[’'.,\-][\p{L}\p{N}]+)*/gu) || []).length;

const BLOCK = /^(P|H[1-6]|UL|OL|LI|BLOCKQUOTE|DIV|HR|SECTION|ARTICLE|TABLE|TR|PRE)$/;
/** Prostý text z DOM uzlu, bloky oddělené novým řádkem. */
export function plain(node) {
  let out = '';
  for (const c of node.childNodes) {
    if (c.nodeType === 3) out += c.data;
    else if (c.nodeName === 'BR') out += c.nextSibling ? '\n' : '';
    else if (c.nodeType === 1) out += BLOCK.test(c.nodeName) ? (out && !out.endsWith('\n') ? '\n' : '') + plain(c).replace(/\n$/, '') + '\n' : plain(c);
  }
  return out;
}
export const parse = html => new DOMParser().parseFromString(`<body>${html || ''}</body>`, 'text/html').body;
export const htmlText = html => plain(parse(html)).trim();
const texts = new WeakMap();
/** Text scény nebo příběhu; převod se opakuje jen když se HTML změnilo. */
export function textOf(o) {
  const c = texts.get(o); if (c && c.html === o.html) return c.text;
  const text = htmlText(o.html); texts.set(o, { html: o.html, text }); return text;
}

const KEEP = { P: 'p', DIV: 'p', PRE: 'p', SECTION: 'p', ARTICLE: 'p', TR: 'p', H1: 'h2', H2: 'h2', H3: 'h3', H4: 'h3', H5: 'h3', H6: 'h3', UL: 'ul', OL: 'ol', LI: 'li', BLOCKQUOTE: 'blockquote', B: 'strong', STRONG: 'strong', I: 'em', EM: 'em', BR: 'br' };
const DROP = /^(SCRIPT|STYLE|TEMPLATE|IFRAME|OBJECT|HEAD|META|LINK|TITLE|SVG|MATH|NOSCRIPT)$/i;
/**
 * Vyčistí cizí HTML (vložení ze schránky, import zálohy) na povolené značky bez atributů.
 */
export function sanitize(html) {
  const out = document.createElement('div');
  const isBlock = n => n && /^(P|H2|H3|UL|OL|BLOCKQUOTE)$/.test(n.nodeName);
  const walk = (src, dst) => {
    for (const n of src.childNodes) {
      if (n.nodeType === 3) { dst.append(n.data.replace(/[\r\n\t ]+/g, ' ')); continue; }
      if (n.nodeType !== 1 || DROP.test(n.nodeName)) continue;
      const st = n.style || {};
      let tag = KEEP[n.nodeName];
      if (tag === 'strong' && /^(normal|400)$/.test(st.fontWeight)) tag = null; // obal z Google Docs
      if (tag === 'p' && [...n.children].some(c => BLOCK.test(c.nodeName))) tag = null;
      if (tag === 'p' && /^(LI|BLOCKQUOTE)$/.test(dst.nodeName)) { if (dst.childNodes.length) dst.append(document.createElement('br')); tag = null; }
      let to = dst;
      if (tag) { to = document.createElement(tag); dst.append(to); }
      if (n.nodeName === 'SPAN') {
        if (/^(bold|[6-9]00)$/.test(st.fontWeight)) { const b = document.createElement('strong'); to.append(b); to = b; }
        if (st.fontStyle === 'italic') { const i = document.createElement('em'); to.append(i); to = i; }
      }
      walk(n, to);
    }
  };
  walk(parse(html), out);
  // volný text na nejvyšší úrovni zabalit do odstavců
  let p = null;
  for (const n of [...out.childNodes]) {
    if (isBlock(n)) { p = null; continue; }
    if (n.nodeType === 3 && !n.data.trim() && !p) { n.remove(); continue; }
    if (n.nodeName === 'BR') { n.remove(); p = null; continue; }
    if (!p) { p = document.createElement('p'); n.before(p); }
    p.append(n);
  }
  return out.innerHTML;
}
export const escapeHtml = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const textToHtml = t => t.split(/\n+/).filter(x => x.trim()).map(x => `<p>${escapeHtml(x.trim())}</p>`).join('');

export function debounce(fn, ms) {
  let t; const d = (...a) => { clearTimeout(t); t = setTimeout(() => { t = 0; fn(...a); }, ms); };
  d.flush = () => { if (t) { clearTimeout(t); t = 0; fn(); } };
  return d;
}
