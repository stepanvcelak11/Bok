// Export knih a příběhů (.txt, .md, tisk/PDF) a záloha celé aplikace.
import { h, parse, sanitize, dayKey, fold, plain } from './util.js';
import { toDocx, toEpub } from './office.js';
import { get, exportAll, setSetting, settings } from './store.js';
import { dialog, btn, toast } from './ui.js';

/* ---------- převody ---------- */
function mdInline(node) {
  let o = '';
  for (const c of node.childNodes) {
    if (c.nodeType === 3) { o += c.data.replace(/([\\*_`\[\]])/g, '\\$1'); continue; }
    const t = c.nodeName, x = t === 'BR' ? '' : mdInline(c);
    // hvězdičky nesmí sousedit s mezerou, jinak je Markdown nepozná
    const wrap = m => x.trim() ? x.match(/^\s*/)[0] + m + x.trim() + m + x.match(/\s*$/)[0] : x;
    o += t === 'BR' ? (c.nextSibling ? '  \n' : '') : t === 'STRONG' ? wrap('**') : t === 'EM' ? wrap('*') : x;
  }
  return o;
}
const listText = (el, ind, fmt) => [...el.children].map((li, i) => {
  if (/^(UL|OL)$/.test(li.nodeName)) return listText(li, ind + '   ', fmt);
  const copy = li.cloneNode(true), subs = [...copy.querySelectorAll(':scope > ul, :scope > ol')]; subs.forEach(s => s.remove());
  return ind + (el.nodeName === 'OL' ? `${i + 1}. ` : fmt === 'md' ? '- ' : '• ') + (fmt === 'md' ? mdInline(copy) : plain(copy)).trim() + subs.map(s => '\n' + listText(s, ind + '   ', fmt)).join('');
}).join('\n');

export const toMd = (html, shift = 0) => [...parse(sanitize(html)).children].map(b => {
  const n = b.nodeName, t = () => mdInline(b).trim();
  if (n === 'H2') return '#'.repeat(2 + shift) + ' ' + t();
  if (n === 'H3') return '#'.repeat(3 + shift) + ' ' + t();
  if (n === 'UL' || n === 'OL') return listText(b, '', 'md');
  if (n === 'BLOCKQUOTE') return t().split('\n').map(l => '> ' + l).join('\n');
  return t().replace(/^(#{1,6}|[-+>]|\d+\.)(?=\s)/, '\\$1');
}).filter(Boolean).join('\n\n');

export const toTxt = html => [...parse(sanitize(html)).children].map(b =>
  /^(UL|OL)$/.test(b.nodeName) ? listText(b, '', 'txt') : plain(b).trim()).filter(Boolean).join('\n\n');

/** Sjednotí knihu i příběh do struktury { title, subtitle, author, parts: [{ title, scenes: [html] }] }. */
function documentOf(kind, o) {
  const author = settings().author;
  return kind === 'book'
    ? { title: o.title, subtitle: o.subtitle, author, cover: o.cover, parts: o.chapters.map(c => ({ title: c.title, scenes: c.scenes.map(id => get('scenes', id)?.html).filter(Boolean) })) }
    : { title: o.title || 'Příběh bez názvu', author, parts: [{ title: '', scenes: [o.html] }] };
}
export function compile(kind, o, fmt) {
  const d = documentOf(kind, o), md = fmt === 'md', sep = '\n\n* * *\n\n';
  const conv = md ? x => toMd(x, 1) : toTxt;
  const head = md ? [`# ${d.title}`, d.subtitle && `*${d.subtitle}*`, d.author] : [d.title.toUpperCase(), d.subtitle, d.author];
  return [...head.filter(Boolean), ...d.parts.map(p => [p.title && (md ? `## ${p.title}` : `\n${p.title}\n${'—'.repeat(Math.min(40, p.title.length))}`), p.scenes.map(conv).filter(Boolean).join(sep)].filter(Boolean).join('\n\n'))].join('\n\n') + '\n';
}

/* ---------- výstup ---------- */
const slug = s => fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'text';
const inClaude = () => typeof window.claude?.use === 'function';

export async function save(filename, text, type) {
  const blob = text instanceof Blob ? new Blob([text], { type }) : new Blob([text], { type: type + ';charset=utf-8' });
  if (inClaude()) { // náhled aplikace v Claude: stahování jde přes jeho rozhraní
    const d = await window.claude.use('downloads');
    if (!d) { toast('Stahování tu není dostupné, použij „Kopírovat text“.'); return false; }
    try { await d.save({ filename, data: blob }); return true; } catch { return false; }
  }
  const a = h('a', { href: URL.createObjectURL(blob), download: filename });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return true;
}
function printDoc(kind, o) {
  const d = documentOf(kind, o), root = document.getElementById('print');
  root.className = kind;
  root.replaceChildren(
    h('div.title-page', d.author && h('p.author', d.author), h('h1', d.title), d.subtitle && h('p.subtitle', d.subtitle)),
    ...d.parts.map(p => {
      const s = h('section', p.title && h('h1', p.title));
      p.scenes.forEach((html, i) => { if (i) s.append(h('p.break', '* * *')); const x = h('div'); x.innerHTML = sanitize(html); s.append(x); });
      return s;
    }));
  const old = document.title; document.title = slug(d.title);
  addEventListener('afterprint', () => { document.title = old; }, { once: true });
  document.fonts.ready.then(() => print());
}

export function exportDialog(kind, o) {
  dialog(kind === 'book' ? `Export knihy ${o.title}` : 'Export příběhu', close => {
    const file = slug(o.title || 'pribeh');
    const card = (t, sub, run) => h('button.choice', { type: 'button', onclick: run }, h('strong', t), h('span', sub));
    const saveAs = async (f, mime) => {
      const d = documentOf(kind, o), data = f === 'docx' ? toDocx(d) : f === 'epub' ? toEpub(d) : compile(kind, o, f);
      if (await save(`${file}.${f}`, data, mime)) toast(`Uloženo jako ${file}.${f}`); close();
    };
    return [
      h('div.choices',
        card('PDF', inClaude() ? 'V tomto náhledu nejde tisknout, funguje v nainstalované aplikaci' : 'Otevře tisk, zvol „Uložit jako PDF“', () => inClaude() ? toast('Tisk do PDF funguje až v nainstalované aplikaci.') : (close(), printDoc(kind, o))),
        card('Word', 'Soubor .docx se styly pro redaktora nebo nakladatele', () => saveAs('docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')),
        card('E-kniha', 'Soubor .epub do čtečky, tabletu i telefonu', () => saveAs('epub', 'application/epub+zip')),
        card('Markdown', 'Soubor .md se zachovaným formátováním', () => saveAs('md', 'text/markdown')),
        card('Prostý text', 'Soubor .txt bez formátování', () => saveAs('txt', 'text/plain'))),
      h('label.field', 'Jméno autora na titulní straně', h('input', { value: settings().author, placeholder: 'Nepovinné', oninput: e => setSetting({ author: e.target.value.trim() }) })),
      h('div.dlg-foot', btn('Kopírovat text', 'copy', () => navigator.clipboard.writeText(compile(kind, o, 'txt')).then(() => { toast('Text je ve schránce'); close(); }, () => toast('Schránka není dostupná')))),
    ];
  });
}

// Některé prohlížeče nesdílejí .json, pak záloha odejde jako .txt (obnovit jde obojí).
const shareFile = text => ['application/json', 'text/plain'].map(type => new File([text], `pismak-zaloha-${dayKey()}.json${type === 'text/plain' ? '.txt' : ''}`, { type })).find(f => navigator.canShare?.({ files: [f] }));
/** Předání zálohy jiné aplikaci (Disk, e-mail, AirDrop) na telefonu a tabletu. */
export const canShare = () => { try { return !!shareFile('{}'); } catch { return false; } };
export async function shareBackup() {
  try { await navigator.share({ files: [shareFile(JSON.stringify(exportAll()))] }); setSetting({ lastBackup: Date.now() }); return true; }
  catch (e) { if (e.name !== 'AbortError') toast('Sdílení se nepovedlo, zkus Stáhnout zálohu.'); }
}
export async function backup() {
  if (await save(`pismak-zaloha-${dayKey()}.json`, JSON.stringify(exportAll()), 'application/json')) { setSetting({ lastBackup: Date.now() }); toast('Záloha je uložená'); return true; }
}
