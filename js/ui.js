// Sdílené prvky rozhraní: dialogy, nabídky, hlášky, přetahování.
import { h, icon, add } from './util.js';

export const btn = (label, ic, onclick, cls = '') => h('button.btn', { type: 'button', onclick, class: cls }, ic && icon(ic, 17), label && h('span', label));
export const iconBtn = (ic, label, onclick, cls = '') => h('button.icon-btn', { type: 'button', title: label, 'aria-label': label, onclick, class: cls }, icon(ic));

/** Hláška dole; action = { label, run } přidá tlačítko (např. Vrátit). */
export function toast(msg, action, ms = action ? 8000 : 3500) {
  const box = document.getElementById('toasts');
  const t = h('div.toast', { role: 'status' }, h('span', msg), action && h('button', { type: 'button', onclick: () => { t.remove(); action.run(); } }, action.label));
  box.append(t);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => t.remove(), ms);
}

/** Otevře modální dialog. build(close) vrací obsah; Promise se splní hodnotou předanou do close. */
export function dialog(title, build, { wide = false, cls = '' } = {}) {
  return new Promise(resolve => {
    let result;
    const close = v => { result = v; d.close(); };
    const d = h('dialog', { class: `${wide ? 'wide' : ''} ${cls}`, 'aria-label': title },
      h('header', h('h2', title), iconBtn('x', 'Zavřít', () => close())), h('div.dlg-body'));
    add(d.lastChild, build(close));
    d.addEventListener('close', () => { d.remove(); resolve(result); });
    // zavřít klepnutím mimo – jen když stisk začal i skončil na pozadí
    let down = false;
    d.addEventListener('pointerdown', e => { down = e.target === d; });
    d.addEventListener('click', e => { if (down && e.target === d) close(); });
    document.body.append(d);
    d.showModal();
    (d.querySelector('[autofocus]') || d.querySelector('.dlg-body input, .dlg-body textarea, .dlg-body button'))?.focus();
  });
}
export const confirmBox = (title, text, yes = 'Smazat', danger = true) => dialog(title, close => [
  h('p', text), h('div.dlg-foot', btn('Zrušit', null, () => close(false)), btn(yes, null, () => close(true), danger ? 'danger' : 'primary'))]);
export const promptBox = (title, value = '', yes = 'Uložit', placeholder = '') => dialog(title, close => {
  const i = h('input', { value, placeholder, autofocus: true, 'aria-label': title });
  setTimeout(() => i.select());
  return h('form', { onsubmit: e => { e.preventDefault(); if (i.value.trim()) close(i.value.trim()); } }, i,
    h('div.dlg-foot', btn('Zrušit', null, () => close()), h('button.btn.primary', { type: 'submit' }, yes)));
});

/** Kontextová nabídka u prvku. items: [{ label, icon, run, danger } | null] */
export function menu(anchor, items) {
  document.querySelector('.menu')?.remove();
  const m = h('div.menu', { role: 'menu' }, items.filter(x => x !== undefined && x !== false).map(i => i
    ? h('button', { type: 'button', role: 'menuitem', class: i.danger ? 'danger' : '', onclick: () => { shut(); i.run(); } }, icon(i.icon, 16), i.label)
    : h('hr')));
  (anchor.closest('dialog') || document.body).append(m);
  const r = anchor.getBoundingClientRect(), w = m.offsetWidth, hh = m.offsetHeight;
  m.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px';
  m.style.top = Math.max(8, r.bottom + hh + 8 > innerHeight ? r.top - hh - 4 : r.bottom + 4) + 'px';
  const shut = () => { m.remove(); removeEventListener('pointerdown', out, true); removeEventListener('keydown', key, true); };
  const out = e => { if (!m.contains(e.target)) shut(); };
  const key = e => {
    const b = [...m.querySelectorAll('button')], i = b.indexOf(document.activeElement);
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); shut(); anchor.focus(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); b[(i + 1) % b.length].focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); b[(i - 1 + b.length) % b.length].focus(); }
  };
  setTimeout(() => { addEventListener('pointerdown', out, true); addEventListener('keydown', key, true); });
  m.querySelector('button')?.focus();
}

/** Přepínač z několika voleb. options: [[hodnota, popisek]] */
export function segmented(options, value, onpick, label) {
  const el = h('div.segmented', { role: 'group', 'aria-label': label });
  const draw = v => el.replaceChildren(...options.map(([k, t]) =>
    h('button', { type: 'button', 'aria-pressed': String(k === v), onclick: () => { draw(k); onpick(k); } }, t)));
  draw(value);
  return el;
}

/** Pole pro štítky: Enter nebo čárka přidá, křížek odebere. */
export function tagInput(tags, onchange, placeholder = 'Přidat štítek…') {
  const list = [...tags], el = h('div.tag-input');
  const commit = () => { const v = input.value.replace(/[#,]/g, '').trim(); input.value = ''; if (v && !list.includes(v)) { list.push(v); onchange([...list]); draw(); } };
  const input = h('input', { placeholder, 'aria-label': 'Štítky', onblur: commit, onkeydown: e => {
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); commit(); input.focus(); }
    else if (e.key === 'Backspace' && !input.value && list.length) { list.pop(); onchange([...list]); draw(); input.focus(); }
  } });
  const draw = () => el.replaceChildren(...list.map(t => h('span.tag', t, h('button', { type: 'button', 'aria-label': `Odebrat ${t}`, onclick: () => { list.splice(list.indexOf(t), 1); onchange([...list]); draw(); } }, '×'))), input);
  draw();
  return el;
}

/**
 * Řazení přetažením (myš i dotyk). Myší lze táhnout celý řádek, prstem jen za úchyt .grip.
 * onDrop(id taženého, id cíle, vložit před cíl?)
 */
export function dragSort(list, { row, only = row, axis = 'y', onDrop, scroller = list }) {
  list.addEventListener('pointerdown', e => {
    const src = e.target.closest(only), grip = e.target.closest('.grip');
    if (!src || e.button || (e.pointerType !== 'mouse' && !grip) || (!grip && e.target.closest('button, input, textarea, a, [contenteditable]'))) return;
    const x0 = e.clientX, y0 = e.clientY;
    let on = false, target = null, before = false, x = x0, y = y0, raf = 0;
    const mark = () => {
      list.querySelectorAll('.drop-before, .drop-after').forEach(n => n.classList.remove('drop-before', 'drop-after'));
      target = null; let best = Infinity;
      for (const r of list.querySelectorAll(row)) {
        if (r === src) continue;
        const b = r.getBoundingClientRect();
        if (axis === 'grid') { // nejbližší kartička v ploše, rozhoduje vodorovná polovina
          const dx = Math.max(b.left - x, 0, x - b.right), dy = Math.max(b.top - y, 0, y - b.bottom), dd = Math.hypot(dx, dy * 3);
          if (dd < best) { best = dd; target = r; before = x < b.left + b.width / 2; }
          continue;
        }
        const mid = axis === 'y' ? b.top + b.height / 2 : b.left + b.width / 2, d = (axis === 'y' ? y : x) - mid;
        if (Math.abs(d) < best) { best = Math.abs(d); target = r; before = d < 0; }
      }
      target?.classList.add(before ? 'drop-before' : 'drop-after');
    };
    const tick = () => { // posouvání u okrajů
      const b = scroller.getBoundingClientRect(), [p, a, z, k] = axis !== 'x' ? [y, b.top, b.bottom, 'scrollTop'] : [x, b.left, b.right, 'scrollLeft'];
      const v = p < a + 40 ? -8 : p > z - 40 ? 8 : 0;
      if (v) { scroller[k] += v; mark(); }
      raf = requestAnimationFrame(tick);
    };
    const move = ev => {
      if (ev.pointerId !== e.pointerId) return;
      x = ev.clientX; y = ev.clientY;
      if (!on) { if (Math.hypot(x - x0, y - y0) < 6) return; on = true; src.classList.add('dragging'); document.body.classList.add('is-dragging'); tick(); }
      ev.preventDefault(); mark();
    };
    const end = ev => {
      if (ev.pointerId !== e.pointerId) return;
      removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
      cancelAnimationFrame(raf);
      if (!on) return;
      src.classList.remove('dragging'); document.body.classList.remove('is-dragging');
      list.querySelectorAll('.drop-before, .drop-after').forEach(n => n.classList.remove('drop-before', 'drop-after'));
      const swallow = c => { c.stopPropagation(); c.preventDefault(); };
      addEventListener('click', swallow, { capture: true, once: true });
      setTimeout(() => removeEventListener('click', swallow, true));
      if (ev.type === 'pointerup' && target) onDrop(src.dataset.id, target.dataset.id, before);
    };
    addEventListener('pointermove', move, { passive: false }); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  });
}
/** Přesune prvek pole s daným id před/za jiný. */
export function moveById(arr, id, targetId, before) {
  const i = arr.findIndex(x => x.id === id); if (i < 0 || id === targetId) return;
  const [x] = arr.splice(i, 1);
  arr.splice(arr.findIndex(t => t.id === targetId) + (before ? 0 : 1), 0, x);
}
