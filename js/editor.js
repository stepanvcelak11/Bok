// Textový editor (contenteditable) – jeden kód pro knihy i tréninkové sprinty.
import { h, icon, countWords, plain, sanitize, textToHtml, debounce } from './util.js';
import { settings, onBeforeFlush } from './store.js';
import { credit } from './model.js';
import { ranges, blocksOf } from './views/find.js';

const cmd = (c, v) => document.execCommand(c, false, v);

/**
 * onChange({ html, words, text }) se volá krátce po každé změně.
 * forwardOnly() → true zakáže mazání (režim „jen dopředu").
 */
export function createEditor({ html, placeholder, label = 'Text', onChange, forwardOnly }) {
  const el = h('div.prose', { contenteditable: 'true', role: 'textbox', 'aria-multiline': 'true', 'aria-label': label, spellcheck: 'true', lang: 'cs', data: { placeholder } });
  let words = 0, pendingPaste = false;
  try { cmd('defaultParagraphSeparator', 'p'); cmd('styleWithCSS', false); } catch {}

  const set = value => {
    el.innerHTML = sanitize(value) || '<p><br></p>';
    words = countWords(plain(el)); mark();
  };
  const mark = () => el.classList.toggle('empty', !el.textContent && el.children.length <= 1 && !el.querySelector('li, blockquote'));

  const commit = () => {
    const text = plain(el), n = countWords(text);
    if (!pendingPaste) credit(n - words); // vložený text se do denního cíle nepočítá
    pendingPaste = false; words = n;
    onChange({ html: el.textContent.trim() ? el.innerHTML : '', words, text });
  };
  const later = debounce(commit, 150);
  /** Označí n-tý nález a posune se k němu. */
  const reveal = (re, n) => {
    const list = ranges(el, re), r = list[n] || list[0]; if (r) show(r, list);
  };
  const show = (r, list = [r]) => {
    if (self.Highlight && CSS.highlights) { CSS.highlights.set('nalez', new Highlight(...list)); setTimeout(() => CSS.highlights.delete('nalez'), 6000); }
    const s = getSelection(); el.focus({ preventScroll: true }); s.removeAllRanges(); s.addRange(r);
    const box = el.closest('.page-scroll'), a = r.getBoundingClientRect(), b = box.getBoundingClientRect(); box.scrollTop += a.top - b.top - b.height / 3;
  };
  const change = foreign => { if (foreign) { later.flush(); pendingPaste = true; commit(); } else later(); mark(); };

  el.addEventListener('input', e => {
    if (!el.firstElementChild) { el.innerHTML = '<p><br></p>'; caretEnd(); }
    if (/^history/.test(e.inputType)) { pendingPaste = true; commit(); mark(); } else change(false);
    if (settings().typewriter) center();
  });
  el.addEventListener('beforeinput', e => {
    if (forwardOnly?.() && /^(delete|history)/.test(e.inputType)) { e.preventDefault(); el.classList.remove('nope'); void el.offsetWidth; el.classList.add('nope'); return; }
    if (e.inputType === 'insertText' && e.data && settings().smart && !e.isComposing) smart(e);
  });
  el.addEventListener('paste', e => {
    e.preventDefault();
    const rich = e.clipboardData.getData('text/html'), txt = e.clipboardData.getData('text/plain');
    let v = rich ? sanitize(rich) : textToHtml(txt);
    later.flush(); pendingPaste = true;
    const one = v.match(/^<p>((?:(?!<\/?p>|<h|<ul|<ol|<blockquote)[\s\S])*)<\/p>$/); // jediný odstavec vložit do řádku
    if (v) cmd('insertHTML', one ? one[1] : v);
    change(true);
  });
  el.addEventListener('drop', e => { if (!e.dataTransfer.types.includes('text/html')) return; e.preventDefault(); });
  el.addEventListener('keydown', e => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    if (e.code === 'Digit2' || e.code === 'Digit3') { e.preventDefault(); block(e.code === 'Digit2' ? 'h2' : 'h3'); }
  });

  /** České uvozovky, pomlčka, výpustka a zkratky „# “, „- “, „> “ na začátku odstavce. */
  function smart(e) {
    const sel = getSelection(); if (!sel.rangeCount || !sel.isCollapsed) { if (e.data !== '"') return; }
    const r = sel.getRangeAt(0), node = r.startContainer, before = node.nodeType === 3 ? node.data.slice(0, r.startOffset) : '';
    const type = (removeN, txt) => { e.preventDefault(); for (let i = 0; i < removeN; i++) sel.modify('extend', 'backward', 'character'); cmd('insertText', txt); };
    if (e.data === '"') return type(0, !before || /[\s(\[–—]$/.test(before) ? '„' : '“');
    if (e.data === '-' && before.endsWith('-')) return type(1, '–');
    if (e.data === '.' && before.endsWith('..')) return type(2, '…');
    if (e.data === ' ') {
      const m = { '#': 'h2', '##': 'h3', '-': 'ul', '*': 'ul', '1.': 'ol', '>': 'blockquote' }[before];
      const p = node.parentElement?.closest('p');
      if (!m || !p || p.textContent !== before) return;
      e.preventDefault();
      for (let i = 0; i < before.length; i++) cmd('delete');
      m === 'ul' ? cmd('insertUnorderedList') : m === 'ol' ? cmd('insertOrderedList') : cmd('formatBlock', m);
      change(false);
    }
  }
  const current = () => { let n = getSelection().anchorNode; n = n?.nodeType === 3 ? n.parentElement : n; return el.contains(n) ? n : null; };
  const inTag = t => { const n = current()?.closest(t); return !!n && el.contains(n); };
  function block(tag) { el.focus(); cmd('formatBlock', inTag(tag) ? 'p' : tag); change(false); }
  const run = c => () => { el.focus(); cmd(c); };
  function caretEnd() { const r = document.createRange(); r.selectNodeContents(el.lastElementChild || el); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
  function center() {
    const s = getSelection(); if (!s.rangeCount) return;
    const box = el.closest('.page-scroll'); if (!box) return;
    let r = s.getRangeAt(0).getBoundingClientRect(); if (!r.height) r = current()?.getBoundingClientRect(); if (!r) return;
    const b = box.getBoundingClientRect();
    box.scrollTop += r.top - b.top - b.height * .45;
  }

  /* ---------- panel nástrojů ---------- */
  const tools = [
    ['undo-2', 'Zpět (Ctrl+Z)', run('undo')], ['redo-2', 'Znovu (Ctrl+Shift+Z)', run('redo')], null,
    ['bold', 'Tučně (Ctrl+B)', run('bold'), () => document.queryCommandState('bold')],
    ['italic', 'Kurzíva (Ctrl+I)', run('italic'), () => document.queryCommandState('italic')], null,
    ['heading-2', 'Nadpis (Ctrl+2)', () => block('h2'), () => inTag('h2')],
    ['heading-3', 'Podnadpis (Ctrl+3)', () => block('h3'), () => inTag('h3')],
    ['list', 'Odrážky', run('insertUnorderedList'), () => inTag('ul')],
    ['list-ordered', 'Číslovaný seznam', run('insertOrderedList'), () => inTag('ol')],
    ['quote', 'Citace', () => block('blockquote'), () => inTag('blockquote')],
  ];
  const live = [];
  const toolbar = h('div.toolbar', { role: 'toolbar', 'aria-label': 'Formátování' }, tools.map(t => {
    if (!t) return h('i.sep');
    const b = h('button.icon-btn', { type: 'button', title: t[1], 'aria-label': t[1], onpointerdown: e => e.preventDefault(), onmousedown: e => e.preventDefault(), onclick: t[2] }, icon(t[0]));
    if (t[3]) live.push([b, t[3]]);
    return b;
  }));
  const refresh = () => { if (el.contains(getSelection().anchorNode)) for (const [b, f] of live) b.setAttribute('aria-pressed', String(!!f())); };
  document.addEventListener('selectionchange', refresh);
  const off = onBeforeFlush(() => later.flush());

  set(html);
  return {
    el, toolbar,
    get words() { return words; },
    get text() { return plain(el); },
    /** Vloží text jako nový odstavec na konec a nechá za ním kurzor. */
    append(t) { el.focus(); caretEnd(); if (el.lastElementChild?.textContent.trim()) cmd('insertParagraph'); cmd('insertText', t); center2(); },
    get html() { return el.innerHTML; },
    /* pro korekturu: odstavce, oprava úseku, uložení po změně mimo klávesnici */
    blocks: () => { el.normalize(); return blocksOf(el); }, show,
    replace(r, t) { const n = r.startContainer; if (n === r.endContainer && n.nodeType === 3) n.replaceData(r.startOffset, r.endOffset - r.startOffset, t); else { r.deleteContents(); r.insertNode(document.createTextNode(t)); } el.normalize(); },
    touched: () => change(true),
    set, reveal, focus(end = true) { el.focus({ preventScroll: !end }); if (end) { caretEnd(); center2(); } },
    flush: () => later.flush(),
    destroy() { later.flush(); off(); document.removeEventListener('selectionchange', refresh); },
  };
  function center2() { const box = el.closest('.page-scroll'); const last = el.lastElementChild; if (!box || !last) return; const a = last.getBoundingClientRect(), b = box.getBoundingClientRect(); box.scrollTop = Math.max(0, box.scrollTop + a.bottom - b.top - b.height * .65); }
}
