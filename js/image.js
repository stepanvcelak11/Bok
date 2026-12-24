import { h } from './util.js';
/** Zmenší obrázek na rozumnou velikost, aby se vešel do úložiště i zálohy. */
export const shrink = (src, max = 640, type = 'image/webp') => new Promise((ok, no) => {
  const i = new Image(); i.crossOrigin = 'anonymous';
  i.onload = () => { try { const k = Math.min(1, max / Math.max(i.width, i.height)), c = h('canvas', { width: Math.round(i.width * k), height: Math.round(i.height * k) }), x = c.getContext('2d'); if (type === 'image/jpeg') { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); } x.drawImage(i, 0, 0, c.width, c.height); ok(c.toDataURL(type, .82)); } catch (e) { no(e); } };
  i.onerror = no; i.src = src;
});
