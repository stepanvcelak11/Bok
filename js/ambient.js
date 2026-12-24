/**
 * Zvuky na pozadí. Vše se počítá přímo v zařízení (žádné stahování), takže fungují offline.
 * Každý zvuk je dlouhá stereo smyčka s prolnutým koncem; zvuky lze libovolně míchat.
 */
import { settings, setSetting } from './store.js';
import { render, RATE } from './synth.js';

const list = (group, rows) => rows.map(([key, label, icon]) => ({ key, label, icon, group }));
export const SOUNDS = [
  ...list('Hudba', [['klavir', 'Tichý klavír', 'piano'], ['melodie', 'Jemná melodie', 'music-2'], ['plochy', 'Snové plochy', 'music'], ['kalimba', 'Kalimba', 'music-4'], ['misky', 'Zvonivé mísy', 'bell']]),
  ...list('Příroda', [['dest', 'Déšť', 'cloud-rain'], ['bourka', 'Bouřka', 'cloud-lightning'], ['more', 'Mořské vlny', 'waves'], ['potok', 'Potok', 'droplets'], ['vitr', 'Vítr', 'wind'], ['ptaci', 'Ptáci', 'bird'], ['noc', 'Letní noc', 'moon-star']]),
  ...list('Místa', [['krb', 'Praskající krb', 'flame'], ['kavarna', 'Kavárna', 'coffee'], ['vlak', 'Noční vlak', 'train-front'], ['sum', 'Bílý šum', 'audio-lines']]),
];
/** Hotové nálady: zvuk a jeho hlasitost. */
export const MOODS = [
  ['Deštivý večer', { klavir: .7, dest: .5 }], ['Jen ptáci', { ptaci: .7 }], ['Ptáci a vítr', { ptaci: .6, vitr: .5 }], ['Melodie u potoka', { melodie: .5, potok: .5 }], ['Ranní les', { ptaci: .6, potok: .6, vitr: .25 }], ['U moře', { more: .8, plochy: .5 }],
  ['Kavárna v dešti', { kavarna: .7, dest: .5 }], ['Noc u ohně', { krb: .8, noc: .5 }], ['Hluboké soustředění', { plochy: .7, sum: .2 }], ['Bouřka za oknem', { bourka: .8, krb: .45 }],
];
let ctx, master;
const playing = new Map(), cache = {};
export const active = new Set();       // vybrané zvuky
export let isPlaying = false;
export const changed = new EventTarget();
const notify = () => changed.dispatchEvent(new Event('change'));

/* ---------- přehrávání ---------- */
/* Zvuk se počítá ve vedlejším vlákně, ať se psaní nezasekne. Kde to nejde, spočítá se tady. */
let worker; const waiting = {};
function compute(key) {
  try {
    if (worker === undefined) { worker = new Worker(new URL('./synth-worker.js', import.meta.url), { type: 'module' }); worker.onmessage = e => { const [k, l, r] = e.data; waiting[k]?.([l, r]); delete waiting[k]; }; worker.onerror = () => { worker = null; for (const k in waiting) { waiting[k](render(k)); delete waiting[k]; } }; }
    if (worker) return new Promise(ok => { waiting[key] = ok; worker.postMessage(key); });
  } catch { worker = null; }
  return Promise.resolve(render(key));
}
const load = key => {
  const c = cache[key] ??= compute(key).then(([l, r]) => { const b = ctx.createBuffer(2, l.length, RATE); b.copyToChannel(l, 0); b.copyToChannel(r, 1); return b; });
  delete cache[key]; cache[key] = c; // naposledy použité na konec
  const idle = Object.keys(cache).filter(k => !active.has(k)); idle.slice(0, -3).forEach(k => delete cache[k]); // hotové zvuky berou desítky MB, v paměti zůstanou jen tři nehrající
  return c;
};
const isMusic = key => SOUNDS.find(s => s.key === key)?.group === 'Hudba';
async function start(key) {
  if (playing.has(key)) return;
  const me = {}; playing.set(key, me);
  const buffer = await load(key); if (playing.get(key) !== me) return; // mezitím vypnuto
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = buffer; src.loop = true; src.connect(g).connect(master);
  g.gain.setValueAtTime(0, ctx.currentTime); g.gain.linearRampToValueAtTime(level(key), ctx.currentTime + 1.2);
  src.start(0, isMusic(key) ? 0 : Math.random() * 10);
  me.src = src; me.g = g;
}
function stop(key) {
  const p = playing.get(key); if (!p) return;
  playing.delete(key); if (!p.src) return;
  if (isMusic(key) && !active.has(key)) delete cache[key]; // příště zazní nová skladba
  p.g.gain.cancelScheduledValues(ctx.currentTime); p.g.gain.setValueAtTime(p.g.gain.value, ctx.currentTime); p.g.gain.linearRampToValueAtTime(0, ctx.currentTime + .5);
  p.src.stop(ctx.currentTime + .6); rest();
}
/** Když nic nehraje, zvukový výstup se uspí, ať nebere baterii. */
let resting = 0;
function rest(ms = 900) { clearTimeout(resting); resting = setTimeout(() => { if (!playing.size) ctx.suspend(); }, ms); }
function ensure() {
  if (!ctx) {
    ctx = new (self.AudioContext || self.webkitAudioContext)(); master = ctx.createGain(); master.connect(ctx.destination); applyVolume();
    const wake = () => { if (isPlaying && ctx.state !== 'running') ctx.resume().catch(() => {}); }; // po hovoru nebo odpojení sluchátek
    document.addEventListener('visibilitychange', () => document.hidden || wake()); addEventListener('pointerdown', wake, { passive: true });
  }
  if (isPlaying) try { navigator.audioSession.type = 'playback'; } catch {} // iPhone: hrát i s vypnutým vyzváněním
  ctx.resume();
}
const applyVolume = () => master && master.gain.setTargetAtTime(settings().volume ** 1.6, ctx.currentTime, .05);
/** Hlasitost jednoho zvuku v mixu (0 až 1). */
export const level = key => settings().sounds?.[key] ?? (isMusic(key) ? .5 : .8);
export function setLevel(key, v) { setSetting({ sounds: { ...settings().sounds, [key]: v } }); playing.get(key)?.g?.gain.setTargetAtTime(v, ctx.currentTime, .05); }
/** Časovač vypnutí; 0 ho zruší. */
let sleep = 0; export let sleepAt = 0;
export function setSleep(min) { clearTimeout(sleep); sleepAt = min ? Date.now() + min * 6e4 : 0; if (min) sleep = setTimeout(() => {
  sleepAt = 0; if (!isPlaying) return;
  master.gain.setTargetAtTime(0, ctx.currentTime, 2.5); // usínání: pomalu ztichne
  setTimeout(() => { if (isPlaying) playPause(); setTimeout(applyVolume, 700); }, 9000);
}, min * 6e4); }
export function setVolume(v) { setSetting({ volume: v }); applyVolume(); }
const remember = () => active.size && setSetting({ mix: [...active] });
/** Vlastní kombinace: uloží, co právě hraje, i s hlasitostmi. */
export const myMoods = () => settings().moods || [];
export function saveMood(name) { setSetting({ moods: [...myMoods().filter(x => x[0] !== name), [name, Object.fromEntries([...active].map(k => [k, level(k)]))]] }); notify(); }
export function dropMood(name) { setSetting({ moods: myMoods().filter(x => x[0] !== name) }); notify(); }
/** Přepne na hotovou náladu; druhé klepnutí ji vypne. */
export const moodOn = m => active.size === Object.keys(m).length && Object.keys(m).every(k => active.has(k));
export function setMood(m) {
  const off = moodOn(m) && isPlaying; [...active].forEach(k => { active.delete(k); stop(k); });
  if (!off) { Object.entries(m).forEach(([k, v]) => { active.add(k); setLevel(k, v); }); }
  isPlaying = !off; if (isPlaying) { ensure(); active.forEach(start); remember(); } notify();
}
export function toggleSound(key) {
  active.has(key) ? active.delete(key) : active.add(key);
  if (active.has(key)) { isPlaying = true; ensure(); for (const k of active) start(k); } else { stop(key); if (!active.size) isPlaying = false; }
  remember();
  notify();
}
export function playPause() {
  if (!active.size) (settings().mix || ['klavir', 'dest']).forEach(k => SOUNDS.some(s => s.key === k) && active.add(k)); // naposledy hraná směs
  isPlaying = !isPlaying;
  if (isPlaying) { ensure(); active.forEach(start); } else [...playing.keys()].forEach(stop);
  notify();
}
/** Krátké cinknutí při splnění cíle. */
export function chime() {
  try {
    ensure();
    [660, 880, 1320].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * .13;
      o.frequency.value = f; o.connect(g).connect(ctx.destination);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.09, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + 1.1);
      o.start(t); o.stop(t + 1.2);
    });
    rest(2500);
  } catch {}
}
/** Kolik zvuků právě opravdu hraje (pro testy). */
export const sounding = () => [...playing.values()].filter(p => p.src).length;
