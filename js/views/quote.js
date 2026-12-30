// Úryvek jako obrázek: kousek textu vysázený na barevné kartě, ke sdílení nebo uložení.
import { h } from '../util.js';
import { btn, dialog, segmented, toast } from '../ui.js';
import { save } from '../export.js';
import { settings } from '../store.js';

const W = 1080, STYLES = [['Noc', '#0c1238', '#2b3f9e', '#ffffff', '#ffd94a'], ['Papír', '#fbf6ea', '#f1e6cd', '#2a2418', '#a34a14'], ['Les', '#0b4735', '#17805f', '#ffffff', '#ffe08a'], ['Malina', '#7d1540', '#c93f72', '#ffffff', '#ffd9b8'], ['Úsvit', '#6b2f5c', '#e07a4c', '#ffffff', '#ffe3b0'], ['Inkoust', '#ffffff', '#eef1fc', '#17181c', '#2440c4']];
const SIZES = { post: 1350, square: 1080, story: 1920 };
let style = 0, shape = 'post';
/** Označený text v editoru, nebo prázdno. */
export const selected = () => { const s = getSelection(); return s.rangeCount && s.anchorNode?.parentElement?.closest('.prose') ? String(s).trim() : ''; };
/** Poslední věty textu, které se na kartu rozumně vejdou. */
export function tail(t, max = 260) { const p = t.trim().match(/[^.!?…]+[.!?…]+[“”"]?\s*|[^.!?…]+$/g) || []; let o = ''; while (p.length && (o + p.at(-1)).length <= max) o = p.pop() + o; return (o || t.trim().slice(-max)).trim(); }

function wrap(x, text, width) {
  const out = [];
  for (const para of text.split(/\n+/)) { let line = ''; for (const w of para.trim().split(/\s+/)) { const t = line ? line + ' ' + w : w; if (line && x.measureText(t).width > width) { out.push(line); line = w; } else line = t; } out.push(line); }
  // předložka nezůstane viset na konci řádku
  for (let i = 0; i < out.length - 1; i++) { const m = out[i].match(/^(.+) (\p{L})$/u); if (m && x.measureText(`${m[2]} ${out[i + 1]}`).width <= width) { out[i] = m[1]; out[i + 1] = `${m[2]} ${out[i + 1]}`; } }
  return out;
}
export function paint(cv, { text, title, author }) {
  const H = SIZES[shape], [, a, b, ink, spot] = STYLES[style], x = cv.getContext('2d'), pad = 110; cv.width = W; cv.height = H;
  const g = x.createLinearGradient(0, 0, W * .5, H); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = spot; x.font = '600 230px Lora'; x.textBaseline = 'alphabetic'; x.textAlign = 'left'; x.fillText('„', pad - 18, pad + 70);
  const foot = 190, room = H - pad * 2 - 140 - foot; let size = 76, lines;
  do { size -= 2; x.font = `500 ${size}px Lora`; lines = wrap(x, text, W - pad * 2); } while (size > 24 && (lines.length * size * 1.42 > room || lines.some(l => x.measureText(l).width > W - pad * 2)));
  const lh = size * 1.42, top = pad + 140 + Math.max(0, (room - lines.length * lh) / 2); x.fillStyle = ink; lines.forEach((l, i) => x.fillText(l, pad, top + (i + .8) * lh));
  x.fillStyle = spot; x.fillRect(pad, H - pad - 96, 84, 7);
  const fit = (t, font, y) => { x.font = font; let s = t; while (s.length > 4 && x.measureText(s).width > W - pad * 2) s = s.slice(0, -2).trimEnd() + '…'; x.fillText(s, pad, y); };
  x.fillStyle = ink; if (title) fit(title, 'italic 500 42px Lora', H - pad - 34); x.globalAlpha = .8; if (author) fit(author, '500 32px Inter', H - pad + 14); x.globalAlpha = 1;
}
export function quoteDialog(text, title) {
  let author = settings().author || '';
  return dialog('Úryvek jako obrázek', close => {
    const cv = h('canvas', { role: 'img', tabindex: -1, autofocus: true, 'aria-label': 'Náhled obrázku' }), area = h('textarea.serif', { rows: 4, maxlength: 700, oninput: draw }, text), name = h('input', { value: title, maxlength: 90, oninput: draw }), who = h('input', { value: author, maxlength: 60, placeholder: 'Nepovinné', oninput: draw });
    const dots = h('div.swatches', { role: 'radiogroup', 'aria-label': 'Barvy obrázku' });
    function draw() { paint(cv, { text: area.value.trim() || ' ', title: name.value.trim(), author: who.value.trim() }); }
    const drawDots = () => dots.replaceChildren(...STYLES.map(([n, a, b], i) => h('button', { type: 'button', role: 'radio', title: n, 'aria-label': n, 'aria-checked': String(i === style), style: { background: `linear-gradient(135deg, ${a}, ${b})` }, onclick: () => { style = i; drawDots(); draw(); } })));
    drawDots(); draw();
    Promise.all(['500 40px Lora', 'italic 500 40px Lora', '500 30px Inter'].map(f => document.fonts.load(f, 'aěř„'))).then(draw, () => {});
    const file = async () => { const b = await new Promise(ok => cv.toBlob(ok, 'image/png')); return new File([b], 'uryvek.png', { type: 'image/png' }); };
    let can = false; try { can = !!navigator.canShare?.({ files: [new File([''], 'a.png', { type: 'image/png' })] }); } catch {}
    return h('div.quote', h('div.quote-pic', cv), h('div',
      h('label.field', 'Text', area), h('div.pair', h('label.field', 'Pod textem', name), h('label.field', 'Podpis', who)),
      h('div.row', dots, segmented([['post', 'Na výšku'], ['square', 'Čtverec'], ['story', 'Story']], shape, v => { shape = v; draw(); }, 'Tvar')),
      h('div.dlg-foot', btn('Uložit obrázek', 'download', async () => { const f = await file(); save(f.name, f, 'image/png'); }, can ? '' : 'primary'), can && btn('Sdílet', 'share-2', async () => { try { await navigator.share({ files: [await file()] }); } catch (e) { if (e.name !== 'AbortError') toast('Sdílení se nepovedlo, zkus obrázek uložit.'); } }, 'primary'))));
  }, { wide: true });
}
