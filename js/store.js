/**
 * Úložiště: vše žije v paměti (db.*), změny se průběžně zapisují do IndexedDB.
 * Pojistky proti ztrátě textu:
 *  1) zápis nejpozději 400 ms po změně,
 *  2) při zavírání/skrytí stránky se nezapsané záznamy synchronně odloží do localStorage
 *     („žurnál“) a při dalším startu se přehrají,
 *  3) když IndexedDB není k dispozici, ukládá se rovnou do localStorage.
 */
export const STORES = ['books', 'scenes', 'cards', 'stories', 'ideas', 'days', 'snapshots', 'settings', 'trash', 'prompts'];
const DB_NAME = 'pismak', DB_VERSION = 2, JOURNAL = 'pismak:journal:', LS = 'pismak:data:';
const tab = Math.random().toString(36).slice(2);

export const db = Object.fromEntries(STORES.map(s => [s, new Map()]));
export const status = { state: 'saved', error: null };
export const events = new EventTarget();
const emit = (type, detail) => events.dispatchEvent(new CustomEvent(type, { detail }));

let idb = null, timer = 0, writing = null;
let dirty = new Map(); // "store/id" -> [store, id, objekt | null]
const beforeFlush = new Set();
/** Editor si sem zaregistruje funkci, která do úložiště předá rozepsaný text. */
export const onBeforeFlush = fn => { beforeFlush.add(fn); return () => beforeFlush.delete(fn); };

const channel = 'BroadcastChannel' in self ? new BroadcastChannel('pismak') : null;

const open = version => new Promise((ok, no) => {
  const r = indexedDB.open(DB_NAME, version);
  r.onupgradeneeded = () => STORES.forEach(s => r.result.objectStoreNames.contains(s) || r.result.createObjectStore(s, { keyPath: 'id' }));
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
  // onblocked: starší karta si databázi sama zavře (onversionchange), stačí počkat
});
const readStore = s => new Promise((ok, no) => {
  const r = idb.transaction(s).objectStore(s).getAll();
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});

const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('Úložiště neodpovídá')), ms))]);
/** Otevře databázi a sleduje, kdyby ji systém odpojil (iPhone to dělá aplikacím na pozadí). */
async function connect(ms) {
  const d = await within(open(DB_VERSION).catch(e => { if (e?.name === 'VersionError') return open(); throw e; }), ms);
  d.onversionchange = () => d.close();
  idb = d;
}
/** Vyhodí chybu, když data existují, ale nejdou přečíst. Nikdy se nesmí tvářit, že je aplikace prázdná. */
export async function load() {
  let had = false;
  try { const k = Object.keys(localStorage); had = k.includes('pismak:idb') || k.some(x => x.startsWith('pismak:')) && !k.some(x => x.startsWith(LS)); } catch {}
  for (let i = 0; ; i++) {
    try {
      await connect(8000);
      const rows = await within(Promise.all(STORES.filter(s => idb.objectStoreNames.contains(s)).map(async s => [s, await readStore(s)])), 20000);
      for (const [s, list] of rows) for (const o of list) db[s].set(o.id, o);
      try { localStorage['pismak:idb'] = '1'; } catch {}
      break;
    } catch (e) {
      idb = null; console.warn('IndexedDB se nepodařilo otevřít', e);
      if (i < 2) { await new Promise(ok => setTimeout(ok, 400 * (i + 1))); continue; }
      if (had) throw e;
      break;
    }
  }
  loadLocal();
  replayJournal();
  if (replayed.length && !dirty.size) replayed.splice(0).forEach(k => localStorage.removeItem(k));
  addEventListener('pagehide', park);
  document.addEventListener('visibilitychange', () => document.hidden && park());
  if (channel) channel.onmessage = ({ data }) => {
    for (const [s, id, o] of data) if (db[s]) { o ? db[s].set(id, o) : db[s].delete(id); }
    emit('external', data);
  };
}

/** Náhradní úložiště. Když databáze zase funguje, texty z něj se do ní převedou. */
function loadLocal() {
  try {
    const keys = Object.keys(localStorage).filter(k => k.startsWith(LS));
    for (const k of keys) { const o = JSON.parse(localStorage[k]), s = k.slice(LS.length).split('/')[0], cur = db[s]?.get(o.id); if (db[s] && !(cur && s === 'settings') && (!cur || (o.updatedAt || 0) > (cur.updatedAt || 0))) { db[s].set(o.id, o); if (idb) mark(s, o.id, o); } }
    if (idb && keys.length) flush().then(() => { if (status.state === 'saved') keys.forEach(k => localStorage.removeItem(k)); });
  } catch (e) { console.warn('Náhradní úložiště nejde přečíst', e); }
}

const replayed = []; // odložené texty se smažou, až jsou bezpečně zapsané
function replayJournal() {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(JOURNAL)) {
      for (const [s, id, o] of JSON.parse(localStorage[k])) {
        const cur = db[s]?.get(id);
        if (o && (!cur || (o.updatedAt || 0) >= (cur.updatedAt || 0))) { db[s].set(id, o); mark(s, id, o); }
        else if (!o) { db[s].delete(id); mark(s, id, null); }
      }
      replayed.push(k);
    }
  } catch (e) { console.warn('Žurnál se nepodařilo přehrát', e); }
}
/** Synchronní odložení nezapsaných změn (při skrytí stránky a když zápis selže). */
function park() {
  beforeFlush.forEach(f => f());
  journal(); flush();
}
function journal() {
  const pending = [...(writing || new Map()).values(), ...dirty.values()];
  if (pending.length) try { localStorage[JOURNAL + tab] = JSON.stringify(pending); } catch {}
}

function mark(s, id, o) {
  dirty.set(`${s}/${id}`, [s, id, o]);
  if (status.state !== 'saving') { status.state = 'saving'; emit('status'); }
  timer ||= setTimeout(flush, 400);
}
export function put(s, o) {
  o.updatedAt = Date.now();
  db[s].set(o.id, o);
  mark(s, o.id, o);
  return o;
}
export function del(s, id) { db[s].delete(id); mark(s, id, null); }

export async function flush() {
  clearTimeout(timer); timer = 0;
  if (writing || !dirty.size) return;
  const batch = writing = dirty; dirty = new Map();
  try {
    await (idb ? writeIdb(batch) : writeLs(batch));
    channel?.postMessage([...batch.values()]);
    writing = null; status.error = null;
    if (!dirty.size) { status.state = 'saved'; try { [JOURNAL + tab, ...replayed.splice(0)].forEach(k => localStorage.removeItem(k)); } catch {} }
  } catch (e) {
    console.error('Uložení selhalo', e);
    writing = null; dirty = new Map([...batch, ...dirty]);
    status.state = 'error'; status.error = e; journal();
    timer ||= setTimeout(flush, 3000);
  }
  emit('status');
  if (dirty.size) timer ||= setTimeout(flush, 400);
}
async function writeIdb(batch) {
  try { await within(tx(batch), 15000); }
  catch (e) { if (e?.name === 'QuotaExceededError') throw e; await connect(5000); await within(tx(batch), 15000); } // spojení spadlo: otevřít znovu
}
function tx(batch) {
  return new Promise((ok, no) => {
    const known = STORES.filter(s => idb.objectStoreNames.contains(s)), t = idb.transaction(known, 'readwrite');
    for (const [s, id, o] of batch.values()) if (known.includes(s)) { o ? t.objectStore(s).put(o) : t.objectStore(s).delete(id); }
    t.oncomplete = ok; t.onerror = () => no(t.error); t.onabort = () => no(t.error || new Error('abort'));
  });
}
function writeLs(batch) {
  for (const [s, id, o] of batch.values()) o ? localStorage.setItem(`${LS}${s}/${id}`, JSON.stringify(o)) : localStorage.removeItem(`${LS}${s}/${id}`);
}

export const all = s => [...db[s].values()];
export const get = (s, id) => db[s].get(id);

/* ---------- nastavení ---------- */
const DEFAULTS = { id: 'app', theme: 'system', font: 'lora', size: 19, width: 'normal', goal: 300, smart: true, typewriter: false, author: '', sidebar: true, inspector: true, volume: 0.5, timeline: 'list', lastBackup: 0, sounds: {}, justify: false, accent: 'inkoust', paper: 'bily' };
export const settings = () => db.settings.get('app') || { ...DEFAULTS };
export function setSetting(patch) { put('settings', { ...DEFAULTS, ...settings(), ...patch }); emit('settings'); }

/* ---------- záloha ---------- */
export function exportAll() {
  beforeFlush.forEach(f => f());
  return { app: 'pismak', version: 1, exportedAt: new Date().toISOString(), data: Object.fromEntries(STORES.map(s => [s, all(s)])) };
}
/** mode 'replace' = nahradit vše, 'merge' = přidat a u shodných záznamů nechat novější. */
export async function importAll(backup, mode, clean) {
  if (backup?.app !== 'pismak' || !backup.data || typeof backup.data !== 'object') throw new Error('Soubor není záloha z Písmáka.');
  const incoming = {};
  for (const s of STORES) {
    const list = backup.data[s] ?? [];
    if (!Array.isArray(list) || list.some(o => !o || typeof o.id !== 'string' || !/^[\w-]+$/.test(o.id))) throw new Error('Záloha je poškozená.');
    incoming[s] = list.map(o => clean(s, o));
  }
  if (mode === 'replace') wipe();
  for (const s of STORES) for (const o of incoming[s]) {
    const cur = db[s].get(o.id);
    if (cur && (s === 'settings' || (cur.updatedAt || 0) >= (o.updatedAt || 0))) continue;
    db[s].set(o.id, o); mark(s, o.id, o);
  }
  await flush();
}
export function wipe() { for (const s of STORES) for (const id of [...db[s].keys()]) del(s, id); }
