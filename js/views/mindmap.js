// Myšlenková mapa: kartičky na nekonečné ploše propojené čarami.
import { h, icon, uid, clamp } from '../util.js';
import { get, put } from '../store.js';
import { bookCards, bookMaps } from '../model.js';
import { btn, iconBtn, menu, toast, promptBox, confirmBox } from '../ui.js';
import { go } from '../shell.js';
import { avatar } from './world.js';

const NS = 'http://www.w3.org/2000/svg', COLORS = 5;
const s = (t, a, ...k) => { const e = document.createElementNS(NS, t); for (const [x, v] of Object.entries(a)) e.setAttribute(x, v); e.append(...k); return e; };

export default function mindmap(root, b, sub, refresh) {
  const maps = bookMaps(b), m = maps.find(x => x.id === (sub || b.lastMap)) || maps[0], undo = [];
  let view = m.view ? { ...m.view } : null, sel = null, linkFrom = null, last = JSON.stringify([m.nodes, m.edges]);
  const save = () => { const now = JSON.stringify([m.nodes, m.edges]); if (now !== last) { undo.push(last); if (undo.length > 60) undo.shift(); last = now; } put('books', b); };
  const node = id => m.nodes.find(n => n.id === id), elOf = id => layer.querySelector(`[data-id="${id}"]`);

  const svg = s('svg', { class: 'edges' }), layer = h('div.nodes'), stage = h('div.stage', svg, layer), hint = h('p.map-hint', { role: 'status' });
  const plane = h('div.plane', { tabindex: 0, 'aria-label': 'Plátno myšlenkové mapy' }, stage);
  const bar = h('div.map-bar', { role: 'toolbar', 'aria-label': 'Nástroje mapy' });
  root.classList.add('fill');
  if (b.lastMap !== m.id) { b.lastMap = m.id; put('books', b); }
  const mapHash = x => `kniha-${b.id}-mapa-${x.id}`, addMap = (name, data = {}) => { const x = { id: uid(), name, nodes: [], edges: [], ...data }; maps.push(x); put('books', b); go(mapHash(x)); };
  const picker = h('button.btn.map-pick', { type: 'button', onclick: e => menu(e.currentTarget, [...maps.map(x => ({ label: x.name, icon: x === m ? 'check' : 'network', run: () => x !== m && go(mapHash(x)) })), null,
    { label: 'Nová mapa', icon: 'plus', run: async () => { const n = await promptBox('Nová mapa', '', 'Vytvořit', 'Zápletka, rodokmen, svět…'); if (n) addMap(n); } },
    { label: 'Mapa vztahů z karet', icon: 'git-branch', run: relations },
    { label: 'Přejmenovat', icon: 'pencil', run: async () => { const n = await promptBox('Název mapy', m.name); if (n) { m.name = n; put('books', b); refresh(); } } },
    maps.length > 1 && { label: 'Smazat mapu', icon: 'trash-2', danger: true, run: async () => { if (await confirmBox('Smazat mapu?', `Mapa „${m.name}“ zmizí natrvalo.`)) { maps.splice(maps.indexOf(m), 1); put('books', b); go(mapHash(maps[0])); } } }]) }, icon('network', 16), h('span', m.name), icon('chevron-down', 15));
  /** Nová mapa se všemi kartami, které mají vazbu; čáry nesou její popis. */
  function relations() {
    const cards = bookCards(b), edges = cards.flatMap(c => (c.links || []).filter(l => get('cards', l.to)).map(l => ({ from: c.id, to: l.to, label: l.label }))), used = cards.filter(c => edges.some(e => e.from === c.id || e.to === c.id));
    if (!used.length) return toast('Nejdřív přidej vazby v kartách postav (záložka Svět).');
    const R = Math.max(170, used.length * 48), nodes = used.map((c, i) => ({ id: uid(), cardId: c.id, text: c.name, color: 0, x: Math.round(Math.cos(i / used.length * 2 * Math.PI - Math.PI) * R * 1.25), y: Math.round(Math.sin(i / used.length * 2 * Math.PI - Math.PI) * R) })), of = id => nodes.find(n => n.cardId === id).id;
    addMap('Vztahy', { nodes, edges: edges.map(e => ({ id: uid(), a: of(e.from), b: of(e.to), label: e.label })) });
  }
  root.append(h('div.map', plane, picker, bar, hint, h('div.zoom', iconBtn('zoom-out', 'Oddálit', () => zoomBy(1 / 1.25)), iconBtn('scan', 'Zobrazit celou mapu', fit), iconBtn('zoom-in', 'Přiblížit', () => zoomBy(1.25)))));

  /* ---------- pohled ---------- */
  const apply = () => { stage.style.transform = `translate(${view.x}px,${view.y}px) scale(${view.z})`; plane.style.setProperty('--gx', view.x + 'px'); plane.style.setProperty('--gy', view.y + 'px'); plane.style.setProperty('--gs', 28 * view.z + 'px'); };
  let vt; const keepView = () => { clearTimeout(vt); vt = setTimeout(() => { m.view = { ...view }; put('books', b); }, 600); };
  const world = (x, y) => { const r = plane.getBoundingClientRect(); return { x: (x - r.left - view.x) / view.z, y: (y - r.top - view.y) / view.z }; };
  function zoomBy(k, cx, cy) { const r = plane.getBoundingClientRect(); cx = cx ?? r.left + r.width / 2; cy = cy ?? r.top + r.height / 2; const z = clamp(view.z * k, .25, 2.5), p = world(cx, cy); view = { z, x: cx - r.left - p.x * z, y: cy - r.top - p.y * z }; apply(); keepView(); }
  function fit() {
    const r = plane.getBoundingClientRect();
    if (!m.nodes.length) view = { x: r.width / 2, y: r.height / 2, z: 1 };
    else {
      const bs = m.nodes.map(n => { const e = elOf(n.id); return [n.x - e.offsetWidth / 2, n.y - e.offsetHeight / 2, n.x + e.offsetWidth / 2, n.y + e.offsetHeight / 2]; });
      const [x0, y0, x1, y1] = [Math.min(...bs.map(q => q[0])), Math.min(...bs.map(q => q[1])), Math.max(...bs.map(q => q[2])), Math.max(...bs.map(q => q[3]))];
      const z = clamp(Math.min((r.width - 48) / (x1 - x0), (r.height - 150) / (y1 - y0)), .25, 1.15);
      view = { z, x: r.width / 2 - (x0 + x1) / 2 * z, y: r.height / 2 + 20 - (y0 + y1) / 2 * z };
    }
    apply(); keepView();
  }

  /* ---------- kreslení ---------- */
  function draw() {
    const had = plane.contains(document.activeElement);
    layer.replaceChildren(...m.nodes.map(n => {
      const c = n.cardId && get('cards', n.cardId);
      return h('div.node', { data: { id: n.id, c: n.color || 0 }, tabindex: 0, class: `${sel === n.id ? 'sel' : ''} ${linkFrom === n.id ? 'from' : ''}`, style: { left: n.x + 'px', top: n.y + 'px' }, onfocus: () => { if (sel !== n.id && !linkFrom && !busy) select(n.id); } },
        c && avatar(c, 28), h('span.t', n.text || 'Nápad'), h('button.port', { type: 'button', tabindex: -1, title: 'Táhni na jinou kartičku', 'aria-label': 'Propojit' }, icon('plus', 12)));
    }));
    lines(); tools();
    if (had) (elOf(sel) || plane).focus({ preventScroll: true });
  }
  function lines(temp) {
    svg.replaceChildren();
    for (const e of m.edges) {
      const a = node(e.a), z = node(e.b); if (!a || !z) continue;
      const g = s('g', { 'data-edge': e.id, class: sel === e.id ? 'sel' : '' }), d = curve(a, z);
      g.append(s('path', { d, class: 'hit' }), s('path', { d, class: 'line' }));
      if (e.label) { const t = s('text', { x: (a.x + z.x) / 2, y: (a.y + z.y) / 2, 'text-anchor': 'middle', 'dominant-baseline': 'central' }); t.textContent = e.label; g.append(t); }
      svg.append(g);
    }
    if (temp) svg.append(s('path', { d: curve(temp[0], temp[1]), class: 'line temp' }));
  }
  const curve = (a, z) => { const dx = z.x - a.x, dy = z.y - a.y, h = Math.abs(dx) > Math.abs(dy); return h ? `M${a.x} ${a.y}C${a.x + dx / 2} ${a.y} ${a.x + dx / 2} ${z.y} ${z.x} ${z.y}` : `M${a.x} ${a.y}C${a.x} ${a.y + dy / 2} ${z.x} ${a.y + dy / 2} ${z.x} ${z.y}`; };
  function select(id) {
    sel = id;
    layer.querySelectorAll('.node').forEach(n => n.classList.toggle('sel', n.dataset.id === id));
    svg.querySelectorAll('g').forEach(g => g.classList.toggle('sel', g.dataset.edge === id));
    tools();
  }
  function tools() {
    const n = node(sel), e = m.edges.find(x => x.id === sel);
    bar.replaceChildren(
      btn('Nápad', 'plus', () => { const r = plane.getBoundingClientRect(); addAt(world(r.left + r.width / 2 + Math.random() * 60 - 30, r.top + r.height / 2 + Math.random() * 60 - 30)); }, 'primary'),
      iconBtn('user', 'Vložit kartu ze světa', ev => { const cards = bookCards(b).filter(c => !m.nodes.some(n => n.cardId === c.id)); cards.length ? menu(ev.currentTarget, cards.map(c => ({ label: c.name, icon: c.type === 'postava' ? 'user' : 'map-pin', run: () => { const r = plane.getBoundingClientRect(); addAt(world(r.left + r.width / 2, r.top + r.height / 3), { text: c.name, cardId: c.id }); } }))) : toast('Všechny karty už na mapě jsou'); }),
      iconBtn('undo-2', 'Zpět (Ctrl+Z)', back),
      ...(n ? [h('i.sep'), ...Array.from({ length: COLORS }, (_, i) => h('button.sw', { type: 'button', data: { c: i }, 'aria-label': `Barva ${i + 1}`, 'aria-pressed': String((n.color || 0) === i), onclick: () => { n.color = i; save(); draw(); } })),
        iconBtn('git-branch', 'Navázat nápad (Tab)', () => { const c = addAt(free(n)); connect(n.id, c.id); lines(); }), iconBtn('pencil', 'Upravit text (Enter)', () => editNode(n.id)), iconBtn('link', 'Propojit s jinou kartičkou', () => { linkFrom = n.id; draw(); }), iconBtn('trash-2', 'Smazat (Delete)', remove)] : []),
      ...(e ? [h('i.sep'), btn('Popsat čáru', 'pencil', () => labelEdge(e)), iconBtn('trash-2', 'Smazat čáru (Delete)', remove)] : []));
    hint.textContent = linkFrom ? 'Klepni na kartičku, se kterou ji chceš propojit.' : m.nodes.length ? '' : matchMedia('(pointer: coarse)').matches ? 'Přidej první nápad tlačítkem Nápad.' : 'Dvojklikem kamkoli na plochu přidáš první nápad.';
  }

  /* ---------- úpravy ---------- */
  function addAt(p, extra = {}) { const n = { id: uid(), x: Math.round(p.x), y: Math.round(p.y), text: '', color: 0, ...extra }; m.nodes.push(n); sel = n.id; if (extra.text) save(); draw(); if (!n.text) editNode(n.id); return n; }
  /** Volné místo vedle kartičky pro navázaný nápad. */
  function free(n) { for (let r = 200; r < 900; r += 90) for (const g of [0, .6, -.6, 1.2, -1.2, 2.2, -2.2, Math.PI]) { const p = { x: n.x + Math.cos(g) * r * 1.15, y: n.y + Math.sin(g) * r * .7 }; if (!m.nodes.some(o => Math.abs(o.x - p.x) < 190 && Math.abs(o.y - p.y) < 70)) return p; } return { x: n.x + 200, y: n.y + 80 }; }
  function connect(a, z) { if (a === z || m.edges.some(e => (e.a === a && e.b === z) || (e.a === z && e.b === a))) return; m.edges.push({ id: uid(), a, b: z, label: '' }); }
  async function labelEdge(e) { const v = await promptBox('Popis čáry', e.label, 'Uložit', 'například: miluje, dluží, zradí'); if (v !== undefined) { e.label = v; save(); draw(); } }
  function remove() {
    if (!sel) return;
    m.nodes = m.nodes.filter(n => n.id !== sel); m.edges = m.edges.filter(e => e.id !== sel && e.a !== sel && e.b !== sel); sel = null; save(); draw();
    toast('Smazáno', { label: 'Vrátit', run: () => { back(); if (!root.isConnected) refresh(); } });
  }
  function back() { const p = undo.pop(); if (!p) return; [m.nodes, m.edges] = JSON.parse(p); last = p; sel = null; put('books', b); draw(); }
  function editNode(id) {
    const n = node(id), el = elOf(id), t = el.querySelector('.t');
    t.textContent = n.text; t.contentEditable = 'plaintext-only'; if (t.contentEditable !== 'plaintext-only') t.contentEditable = 'true';
    el.classList.add('editing'); t.focus(); getSelection().selectAllChildren(t);
    t.onkeydown = e => { e.stopPropagation(); if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Escape') { e.preventDefault(); t.blur(); } };
    t.oninput = () => lines();
    t.onblur = () => { n.text = t.innerText.trim(); if (!n.text) { m.nodes = m.nodes.filter(x => x !== n); m.edges = m.edges.filter(e => e.a !== id && e.b !== id); if (sel === id) sel = null; } save(); draw(); plane.focus({ preventScroll: true }); };
  }

  /* ---------- myš a dotyk ---------- */
  const pts = new Map(); let act = null, busy = false, tap = { t: 0 };
  plane.addEventListener('pointerdown', e => {
    if (e.button || e.target.closest('.editing')) return;
    if (document.activeElement?.isContentEditable) document.activeElement.blur();
    busy = true;
    const el = e.target.closest('.node'), edge = e.target.closest('[data-edge]');
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    plane.setPointerCapture(e.pointerId);
    if (pts.size === 2) { act = { k: 'pinch', d: pinch() }; return; }
    if (el && linkFrom) { connect(linkFrom, el.dataset.id); linkFrom = null; sel = el.dataset.id; save(); draw(); act = null; return; }
    if (e.target.closest('.port')) act = { k: 'link', id: el.dataset.id };
    else if (el) { const n = node(el.dataset.id), p = world(e.clientX, e.clientY); act = { k: 'node', n, el, dx: n.x - p.x, dy: n.y - p.y, x: e.clientX, y: e.clientY }; select(n.id); }
    else { act = { k: 'pan', x: e.clientX - view.x, y: e.clientY - view.y, x0: e.clientX, y0: e.clientY }; linkFrom = null; select(edge ? edge.dataset.edge : null); }
  });
  const pinch = () => { const [a, z] = [...pts.values()]; return { l: Math.hypot(a.x - z.x, a.y - z.y), x: (a.x + z.x) / 2, y: (a.y + z.y) / 2 }; };
  plane.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!act) return;
    if (act.k === 'pinch' && pts.size === 2) { const d = pinch(); view.x += d.x - act.d.x; view.y += d.y - act.d.y; zoomBy(d.l / act.d.l, d.x, d.y); act.d = d; }
    else if (act.k === 'pan') { view.x = e.clientX - act.x; view.y = e.clientY - act.y; if (Math.hypot(e.clientX - act.x0, e.clientY - act.y0) > 4) act.moved = true; apply(); keepView(); }
    else if (act.k === 'node') { if (!act.moved && Math.hypot(e.clientX - act.x, e.clientY - act.y) < 4) return; act.moved = true; const p = world(e.clientX, e.clientY); act.n.x = Math.round(p.x + act.dx); act.n.y = Math.round(p.y + act.dy); act.el.style.left = act.n.x + 'px'; act.el.style.top = act.n.y + 'px'; lines(); }
    else if (act.k === 'link') { act.moved = true; lines([node(act.id), world(e.clientX, e.clientY)]); }
  });
  const up = e => {
    if (!pts.delete(e.pointerId)) return; busy = false;
    const a = act; act = pts.size ? { k: 'none' } : null; if (!a) return;
    if (a.k === 'node' && a.moved) save();
    if (a.k === 'link') {
      const t = document.elementsFromPoint(e.clientX, e.clientY).map(x => x.closest?.('.node')).find(x => x && x.dataset.id !== a.id);
      if (t) { connect(a.id, t.dataset.id); save(); draw(); }
      else if (a.moved) { const n = addAt(world(e.clientX, e.clientY)); connect(a.id, n.id); lines(); } // puštěno do prázdna = nový navázaný nápad
      else { linkFrom = a.id; draw(); }
      return;
    }
    if (a.moved || e.type !== 'pointerup' || (a.k !== 'node' && a.k !== 'pan')) return;
    const id = a.k === 'node' ? a.n.id : sel || '', now = Date.now(); // dvojklik řešíme sami, funguje pak i na dotyku
    if (now - tap.t < 350 && tap.id === id && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 20) { tap = { t: 0 }; a.k === 'node' ? editNode(id) : id ? labelEdge(m.edges.find(x => x.id === id)) : addAt(world(e.clientX, e.clientY)); }
    else tap = { t: now, id, x: e.clientX, y: e.clientY };
  };
  plane.addEventListener('pointerup', up); plane.addEventListener('pointercancel', up);
  plane.addEventListener('wheel', e => { e.preventDefault(); if (e.ctrlKey || e.metaKey || !e.deltaX && Math.abs(e.deltaY) >= 50) zoomBy(Math.exp(-clamp(e.deltaY, -100, 100) * (Math.abs(e.deltaY) < 50 ? .01 : .0018)), e.clientX, e.clientY); else { view.x -= e.deltaX; view.y -= e.deltaY; apply(); keepView(); } }, { passive: false });
  plane.addEventListener('keydown', e => {
    if (e.target.isContentEditable) return;
    const n = node(sel), step = e.shiftKey ? 40 : 10, d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(); }
    else if (e.key === 'Enter' && n) { e.preventDefault(); linkFrom ? (connect(linkFrom, n.id), linkFrom = null, save(), draw()) : editNode(n.id); }
    else if (e.key === 'Tab' && n && !e.shiftKey) { e.preventDefault(); const c = addAt(free(n)); connect(n.id, c.id); lines(); }
    else if (e.key === 'Escape') { e.preventDefault(); linkFrom = null; sel = null; draw(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); back(); }
    else if (d) { e.preventDefault(); if (n) { n.x += d[0]; n.y += d[1]; save(); draw(); } else { view.x -= d[0]; view.y -= d[1]; apply(); } }
  });

  view ||= { x: 0, y: 0, z: 1 };
  draw(); m.view ? apply() : fit();
  return () => { clearTimeout(vt); if (document.activeElement?.isContentEditable) document.activeElement.blur(); root.classList.remove('fill'); };
}
