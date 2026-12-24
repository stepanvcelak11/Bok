// Word (.docx), elektronická kniha (.epub) a import rukopisů (.docx, .md, .txt).
import { parse, sanitize, escapeHtml, plain, uid } from './util.js';
import { makeZip, readZip } from './zip.js';

const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const xml = s => escapeHtml(String(s ?? '')).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');

/* ---------- Word ---------- */
function runs(node, b = false, i = false) {
  let o = '';
  for (const c of node.childNodes) {
    if (c.nodeType === 3) o += c.data && `<w:r><w:rPr>${b ? '<w:b/>' : ''}${i ? '<w:i/>' : ''}</w:rPr><w:t xml:space="preserve">${xml(c.data)}</w:t></w:r>`;
    else if (c.nodeName === 'BR') o += c.nextSibling ? '<w:r><w:br/></w:r>' : '';
    else if (!/^(UL|OL)$/.test(c.nodeName)) o += runs(c, b || c.nodeName === 'STRONG', i || c.nodeName === 'EM');
  }
  return o;
}
const para = (style, inner, extra = '') => `<w:p><w:pPr><w:pStyle w:val="${style}"/>${extra}</w:pPr>${inner}</w:p>`;
const text = t => `<w:r><w:t xml:space="preserve">${xml(t)}</w:t></w:r>`;
let numId = 0;
function lists(el, lvl, nums) {
  const ordered = el.nodeName === 'OL', id = ordered ? (nums.push(++numId), numId) : 1; let o = '';
  for (const li of el.children) {
    if (/^(UL|OL)$/.test(li.nodeName)) { o += lists(li, lvl + 1, nums); continue; }
    o += para('Seznam', runs(li), `<w:numPr><w:ilvl w:val="${Math.min(lvl, 2)}"/><w:numId w:val="${id}"/></w:numPr>`);
    for (const s of li.querySelectorAll(':scope > ul, :scope > ol')) o += lists(s, lvl + 1, nums);
  }
  return o;
}
export function toDocx(d) {
  numId = 1; const nums = [];
  const body = html => [...parse(sanitize(html)).children].map((b, i) => ({ H2: () => para('Heading2', runs(b)), H3: () => para('Heading3', runs(b)), BLOCKQUOTE: () => para('Quote', runs(b)), UL: () => lists(b, 0, nums), OL: () => lists(b, 0, nums) }[b.nodeName] || (() => para(i ? 'BodyIndent' : 'Normal', runs(b))))()).join('');
  const doc = [d.author && para('Autor', text(d.author)), para('Title', text(d.title)), d.subtitle && para('Subtitle', text(d.subtitle)),
    ...d.parts.map((p, i) => (p.title ? para('Heading1', text(p.title), '<w:pageBreakBefore/>') : '') + p.scenes.map(body).join(para('Predel', text('* * *'))))].filter(Boolean).join('');
  const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"', F = '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>';
  const st = (id, name, p, r = '', based = 'Normal') => `<w:style w:type="paragraph" ${id === 'Normal' ? 'w:default="1" ' : ''}w:styleId="${id}"><w:name w:val="${name}"/>${id === 'Normal' ? '' : `<w:basedOn w:val="${based}"/>`}<w:qFormat/><w:pPr>${p}</w:pPr><w:rPr>${r}</w:rPr></w:style>`;
  const lvl = (i, fmt, t) => `<w:lvl w:ilvl="${i}"><w:start w:val="1"/><w:numFmt w:val="${fmt}"/><w:lvlText w:val="${t}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${720 * (i + 1)}" w:hanging="360"/></w:pPr></w:lvl>`;
  return makeZip([
    ['[Content_Types].xml', `${X}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${[['document', 'document.main'], ['styles', 'styles'], ['numbering', 'numbering'], ['footer1', 'footer']].map(([f, t]) => `<Override PartName="/word/${f}.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.${t}+xml"/>`).join('')}<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`],
    ['_rels/.rels', `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`],
    ['docProps/core.xml', `${X}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${xml(d.title)}</dc:title><dc:creator>${xml(d.author)}</dc:creator></cp:coreProperties>`],
    ['word/_rels/document.xml.rels', `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${['styles', 'numbering', 'footer'].map((t, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${t}" Target="${t === 'footer' ? 'footer1' : t}.xml"/>`).join('')}</Relationships>`],
    ['word/footer1.xml', `${X}<w:ftr ${W}><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText>PAGE</w:instrText></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`],
    ['word/numbering.xml', `${X}<w:numbering ${W}><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="multilevel"/>${[0, 1, 2].map(i => lvl(i, 'bullet', '•')).join('')}</w:abstractNum><w:abstractNum w:abstractNumId="1"><w:multiLevelType w:val="multilevel"/>${[0, 1, 2].map(i => lvl(i, 'decimal', `%${i + 1}.`)).join('')}</w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>${nums.map(n => `<w:num w:numId="${n}"><w:abstractNumId w:val="1"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="1"/></w:lvlOverride></w:num>`).join('')}</w:numbering>`],
    ['word/styles.xml', `${X}<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr>${F}<w:sz w:val="24"/><w:lang w:val="cs-CZ"/></w:rPr></w:rPrDefault></w:docDefaults>${[
      st('Normal', 'Normal', '<w:spacing w:line="360" w:lineRule="auto"/><w:jc w:val="both"/>'), st('BodyIndent', 'Body Text Indent', '<w:ind w:firstLine="567"/>'),
      st('Title', 'Title', '<w:spacing w:before="3600" w:after="240"/><w:jc w:val="center"/>', '<w:b/><w:sz w:val="52"/>'), st('Subtitle', 'Subtitle', '<w:jc w:val="center"/>', '<w:i/><w:sz w:val="28"/>'), st('Autor', 'Autor', '<w:spacing w:before="1200"/><w:jc w:val="center"/>'),
      st('Heading1', 'heading 1', '<w:keepNext/><w:spacing w:before="1200" w:after="600"/><w:jc w:val="center"/><w:outlineLvl w:val="0"/>', '<w:b/><w:sz w:val="34"/>'), st('Heading2', 'heading 2', '<w:keepNext/><w:spacing w:before="360" w:after="120"/><w:jc w:val="left"/><w:outlineLvl w:val="1"/>', '<w:b/><w:sz w:val="28"/>'), st('Heading3', 'heading 3', '<w:keepNext/><w:spacing w:before="240" w:after="80"/><w:jc w:val="left"/><w:outlineLvl w:val="2"/>', '<w:b/><w:i/>'),
      st('Quote', 'Quote', '<w:spacing w:before="120" w:after="120"/><w:ind w:left="567" w:right="567"/>', '<w:i/>'), st('Seznam', 'List Paragraph', ''), st('Predel', 'Předěl', '<w:spacing w:before="240" w:after="240"/><w:jc w:val="center"/>')].join('')}</w:styles>`],
    ['word/document.xml', `${X}<w:document ${W} xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${doc}<w:sectPr><w:footerReference w:type="default" r:id="rId3"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1418" w:right="1418" w:bottom="1418" w:left="1418" w:header="709" w:footer="709" w:gutter="0"/><w:titlePg/></w:sectPr></w:body></w:document>`],
  ]);
}

/* ---------- EPUB 3 ---------- */
export function toEpub(d) {
  const xh = html => { const b = parse(sanitize(html)); return new XMLSerializer().serializeToString(b).replace(/^<body[^>]*>|<\/body>$/g, '').replace(/^<body[^>]*\/>$/, ''); };
  const page = (t, body, type = '') => `${X}<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="cs" lang="cs"><head><title>${xml(t)}</title><link rel="stylesheet" type="text/css" href="styl.css"/></head><body${type}>${body}</body></html>`;
  const parts = d.parts.map((p, i) => ({ id: `k${i + 1}`, title: p.title || d.title, body: (p.title ? `<h1>${xml(p.title)}</h1>` : '') + p.scenes.map(xh).join('<p class="predel">* * *</p>') }));
  const img = d.cover?.match(/^data:(image\/(jpeg|png));base64,(.+)$/), id = 'urn:uuid:' + (crypto.randomUUID?.() || uid());
  const li = parts.map(p => `<li><a href="${p.id}.xhtml">${xml(p.title)}</a></li>`).join('');
  return makeZip([
    ['mimetype', 'application/epub+zip'],
    ['META-INF/container.xml', `${X}<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/obsah.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`],
    ['OEBPS/obsah.opf', `${X}<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id" xml:lang="cs"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">${id}</dc:identifier><dc:title>${xml(d.title)}</dc:title><dc:language>cs</dc:language>${d.author ? `<dc:creator>${xml(d.author)}</dc:creator>` : ''}<meta property="dcterms:modified">${new Date().toISOString().slice(0, 19)}Z</meta>${img ? '<meta name="cover" content="obalka"/>' : ''}</metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="css" href="styl.css" media-type="text/css"/><item id="titul" href="titul.xhtml" media-type="application/xhtml+xml"/>${img ? `<item id="obalka" href="obalka.${img[2]}" media-type="${img[1]}" properties="cover-image"/>` : ''}${parts.map(p => `<item id="${p.id}" href="${p.id}.xhtml" media-type="application/xhtml+xml"/>`).join('')}</manifest><spine><itemref idref="titul"/>${parts.map(p => `<itemref idref="${p.id}"/>`).join('')}</spine></package>`],
    ['OEBPS/styl.css', 'body{margin:5%;line-height:1.5}h1{text-align:center;margin:3em 0 2em;font-size:1.6em}h2,h3{margin:1.5em 0 .5em}p{margin:0;text-align:justify}p+p{text-indent:1.4em}.predel{text-align:center;text-indent:0!important;margin:1.5em 0}blockquote{margin:1em 2em;font-style:italic}.titul{text-align:center;padding-top:25%}.titul p{text-align:center;text-indent:0;margin:1em 0}.titul img{max-width:100%}'],
    ['OEBPS/nav.xhtml', page('Obsah', `<nav epub:type="toc"><h1>Obsah</h1><ol>${li}</ol></nav>`)],
    ['OEBPS/titul.xhtml', page(d.title, `<div class="titul">${img ? `<img src="obalka.${img[2]}" alt="Obálka"/>` : ''}${d.author ? `<p>${xml(d.author)}</p>` : ''}<h1>${xml(d.title)}</h1>${d.subtitle ? `<p><em>${xml(d.subtitle)}</em></p>` : ''}</div>`)],
    ...(img ? [[`OEBPS/obalka.${img[2]}`, Uint8Array.from(atob(img[3]), c => c.charCodeAt(0))]] : []),
    ...parts.map(p => [`OEBPS/${p.id}.xhtml`, page(p.title, p.body)]),
  ]);
}

/* ---------- import ---------- */
// Mezitvar: [{ t: 'h1' | 'h2' | 'h3' | 'p' | 'li' | 'ol' | 'q' | 'break', html }]
async function docxBlocks(file) {
  const open = await readZip(file), src = await open('word/document.xml'); if (!src) throw new Error('V souboru chybí text dokumentu.');
  const dom = s => new DOMParser().parseFromString(s, 'application/xml'), at = (n, a) => n?.getAttribute('w:' + a), kid = (n, t) => [...(n?.children || [])].find(c => c.nodeName === 'w:' + t);
  const names = {}; const styles = await open('word/styles.xml');
  if (styles) for (const s of dom(styles).getElementsByTagName('w:style')) names[at(s, 'styleId')] = (at(kid(s, 'name'), 'val') || '').toLowerCase();
  const numFmt = {}, numx = await open('word/numbering.xml');
  if (numx) { const n = dom(numx), abs = {}; for (const a of n.getElementsByTagName('w:abstractNum')) abs[at(a, 'abstractNumId')] = at(a.getElementsByTagName('w:numFmt')[0], 'val'); for (const x of n.getElementsByTagName('w:num')) numFmt[at(x, 'numId')] = abs[at(kid(x, 'abstractNumId'), 'val')]; }
  const on = n => n && !/^(0|false|none)$/.test(at(n, 'val') || '');
  return [...dom(src).getElementsByTagName('w:p')].map(p => {
    let html = '';
    for (const r of p.getElementsByTagName('w:r')) {
      let t = ''; for (const c of r.children) t += c.nodeName === 'w:t' ? escapeHtml(c.textContent) : c.nodeName === 'w:tab' ? ' ' : c.nodeName === 'w:br' && at(c, 'type') !== 'page' ? '<br>' : c.nodeName === 'w:noBreakHyphen' ? '-' : '';
      const pr = kid(r, 'rPr'); if (t.trim() && on(kid(pr, 'i'))) t = `<em>${t}</em>`; if (t.trim() && on(kid(pr, 'b'))) t = `<strong>${t}</strong>`; html += t;
    }
    html = html.replace(/<\/(em|strong)><\1>/g, '');
    const pr = kid(p, 'pPr'), id = at(kid(pr, 'pStyle'), 'val') || '', name = names[id] || id.toLowerCase(), num = kid(kid(pr, 'numPr'), 'numId'), H = name.match(/^(?:heading|nadpis) ?([1-6])/);
    return { t: H ? 'h' + Math.min(3, +H[1]) : name === 'title' ? 'title' : /^(subtitle|podnadpis|podtitul|autor)$/.test(name) ? 'skip' : /quote|citace/.test(name) ? 'q' : num && at(num, 'val') !== '0' ? (numFmt[at(num, 'val')] === 'bullet' ? 'li' : 'ol') : 'p', html };
  });
}
const inline = s => escapeHtml(s).replace(/\\([\\*_`\[\]#>+.-])/g, (_, c) => `&#${c.charCodeAt(0)};`).replace(/(\*\*|__)(?=\S)(.+?)\1/g, '<strong>$2</strong>').replace(/(^|[^\w*])[*_](?=[^\s*_])(.+?)[*_](?![\w*])/g, '$1<em>$2</em>');
const mdBlocks = s => s.replace(/\r/g, '').split(/\n\s*\n/).flatMap(b => {
  if (/^\s*([*\-_] ?){3,}\s*$/.test(b)) return [{ t: 'break', html: '' }];
  const out = []; let buf = []; const push = () => { if (buf.length) out.push({ t: 'p', html: inline(buf.join(' ').trim()) }); buf = []; };
  for (const l of b.split('\n')) { const m = l.match(/^\s{0,3}(#{1,6}|[-*+]|\d+\.|>)\s+(.*)/); if (!m) { buf.push(l.trim()); continue; } push(); out.push({ t: m[1][0] === '#' ? 'h' + Math.min(3, m[1].length) : m[1] === '>' ? 'q' : /\d/.test(m[1]) ? 'ol' : 'li', html: inline(m[2]) }); }
  push(); return out;
});
const txtBlocks = s => { s = s.replace(/\r/g, ''); return (/\n\s*\n/.test(s) ? s.split(/\n\s*\n/).map(x => x.replace(/\s*\n\s*/g, ' ')) : s.split('\n')).map(x => ({ t: 'p', html: escapeHtml(x.trim()) })); };

/** Načte soubor a rozdělí ho na kapitoly (nadpisy, „Kapitola 3“) a scény (* * *). */
export async function importFile(file) {
  const ext = file.name.split('.').pop().toLowerCase(), name = file.name.replace(/\.[^.]+$/, '');
  if (!['docx', 'md', 'markdown', 'txt'].includes(ext)) throw new Error('Umím načíst .docx, .md a .txt.');
  let bl;
  if (ext === 'docx') bl = await docxBlocks(file);
  else { const buf = await file.arrayBuffer(); let s; try { s = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { s = new TextDecoder('windows-1250').decode(buf); } bl = ext === 'txt' ? txtBlocks(s) : mdBlocks(s); }
  const txt = b => plain(parse(b.html)).trim(); bl = bl.filter(b => b.t !== 'skip' && (b.t === 'break' || txt(b)));
  for (const b of bl) { const t = txt(b); if (b.t === 'p' && /^([*⁂·•#~–—-]\s*){1,5}$/.test(t)) b.t = 'break'; else if (b.t === 'p' && t.length < 80 && /^((\d+|[ivxlc]+)\.?\s*)?(kapitola|chapter|prolog|epilog|část)(\s|$|[.:])/i.test(t) && !/[,;]$/.test(t)) b.t = 'h2'; }
  let title = name; const ti = bl.findIndex(b => b.t === 'title'); if (ti >= 0) { title = txt(bl[ti]); bl.splice(ti, 1); }
  const count = t => bl.filter(b => b.t === t).length;
  // jediný h1 následovaný h2 je název díla
  if (ti < 0 && count('h1') === 1 && count('h2') && bl.findIndex(b => b.t === 'h1') < 3) { const i = bl.findIndex(b => b.t === 'h1'); title = txt(bl[i]); bl.splice(i, 1); }
  const lvl = count('h1') ? 'h1' : count('h2') ? 'h2' : null, chapters = []; let ch = null, sc = null;
  for (const b of bl) {
    if (b.t === lvl) { ch = { title: txt(b), scenes: [] }; chapters.push(ch); sc = null; continue; }
    if (!ch) { ch = { title: lvl ? 'Úvod' : 'Kapitola 1', scenes: [] }; chapters.push(ch); }
    if (b.t === 'break') { sc = null; continue; }
    if (!sc) { sc = []; ch.scenes.push(sc); }
    sc.push(b);
  }
  const join = list => list.map((b, i) => { const l = b.t === 'li' ? 'ul' : b.t === 'ol' ? 'ol' : ''; if (l) return (list[i - 1]?.t === b.t ? '' : `<${l}>`) + `<li>${b.html}</li>` + (list[i + 1]?.t === b.t ? '' : `</${l}>`); const tag = { h1: 'h2', h2: 'h2', h3: 'h3', q: 'blockquote' }[b.t] || 'p'; return `<${tag}>${b.html}</${tag}>`; }).join('');
  if (!chapters.length) throw new Error('Soubor neobsahuje žádný text.');
  return { title, chapters: chapters.map(c => ({ title: c.title, scenes: (c.scenes.length ? c.scenes : [[]]).map(s => sanitize(join(s))) })) };
}
