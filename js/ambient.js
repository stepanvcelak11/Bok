/**
 * Zvuky na pozadí. Vše se počítá přímo v zařízení (žádné stahování), takže fungují offline.
 * Každý zvuk je dlouhá stereo smyčka s prolnutým koncem; zvuky lze libovolně míchat.
 */
import { settings, setSetting } from './store.js';

export const SOUNDS = [
  { key: 'dest', label: 'Déšť', icon: 'cloud-rain' },
  { key: 'kavarna', label: 'Kavárna', icon: 'coffee' },
  { key: 'krb', label: 'Praskající krb', icon: 'flame' },
  { key: 'sum', label: 'Bílý šum', icon: 'audio-lines' },
  { key: 'more', label: 'Mořské vlny', icon: 'waves' },
  { key: 'vitr', label: 'Vítr', icon: 'wind' },
  { key: 'noc', label: 'Letní noc', icon: 'moon-star' },
  { key: 'vlak', label: 'Noční vlak', icon: 'train-front' },
];
const RATE = 32000, TAU = Math.PI * 2, rnd = () => Math.random() * 2 - 1;
let ctx, master;
const playing = new Map(), cache = {};
export const active = new Set();       // vybrané zvuky
export let isPlaying = false;
export const changed = new EventTarget();
const notify = () => changed.dispatchEvent(new Event('change'));

/* ---------- syntéza ---------- */
const lowpass = (hz) => { const a = 1 - Math.exp(-TAU * hz / RATE); let y = 0; return x => (y += a * (x - y)); };
const highpass = hz => { const l = lowpass(hz); return x => x - l(x); };
function reson(hz, q) { // jednoduchý rezonátor
  const r = Math.exp(-Math.PI * hz / q / RATE), a = 2 * r * Math.cos(TAU * hz / RATE), b = -r * r, g = 1 - r; let y1 = 0, y2 = 0;
  return x => { const y = g * x + a * y1 + b * y2; y2 = y1; y1 = y; return y; };
}
const GEN = {
  sum(out) { for (const ch of out) { const lp = lowpass(9000); for (let i = 0; i < ch.length; i++) ch[i] = lp(rnd()) * .3; } },
  dest(out) {
    for (const ch of out) {
      const hp = highpass(500), lp = lowpass(6500), low = lowpass(300), n = ch.length, p1 = Math.random() * TAU;
      for (let i = 0; i < n; i++) {
        const gust = 1 + .18 * Math.sin(p1 + TAU * 2 * i / n) + .1 * Math.sin(TAU * 5 * i / n);
        ch[i] = (lp(hp(rnd())) * .22 + low(rnd()) * .35) * gust;
      }
    }
    drops(out, 22, () => { const f = 900 + Math.random() * 3200; return { len: .012 + Math.random() * .03, amp: .03 + Math.random() ** 3 * .16, f: t => Math.sin(TAU * f * (1 + t * 6) * t) }; });
  },
  krb(out) {
    for (const ch of out) {
      const a = lowpass(110), b = lowpass(700), n = ch.length, p = Math.random() * TAU;
      for (let i = 0; i < n; i++) ch[i] = a(rnd()) * 2.1 * (1 + .35 * Math.sin(p + TAU * 7 * i / n)) + b(rnd()) * .16;
    }
    drops(out, 9, () => { const lp = lowpass(1500 + Math.random() * 6000); return { len: .004 + Math.random() * .014, amp: .15 + Math.random() ** 4 * .9, f: () => lp(rnd()) * 1.6 }; });
    drops(out, .5, () => { const f = 180 + Math.random() * 300; return { len: .05, amp: .35, f: t => Math.sin(TAU * f * t) * .5 + rnd() * .5 }; });
  },
  more(out) {
    for (const [c, ch] of out.entries()) {
      const lp = lowpass(900), hi = lowpass(5000), low = lowpass(140), n = ch.length;
      for (let i = 0; i < n; i++) { const w = (i / RATE / 8 + c * .06) % 1, swell = w < .3 ? (w / .3) ** 2 : Math.exp(-(w - .3) * 5), x = rnd(); ch[i] = lp(x) * (.25 + swell * .8) + hi(x) * swell ** 2 * .3 + low(x) * .5; }
    }
  },
  vitr(out) {
    for (const ch of out) { const n = ch.length, p = Math.random() * TAU; let y1 = 0, y2 = 0; const low = lowpass(250);
      for (let i = 0; i < n; i++) { const t = TAU * i / n, g = .5 + .28 * Math.sin(t * 2 + p) + .2 * Math.sin(t * 5 + p * 2), f = 260 + 420 * g, r = Math.exp(-Math.PI * f / 3 / RATE), x = rnd(), y = (1 - r) * x + 2 * r * Math.cos(TAU * f / RATE) * y1 - r * r * y2; y2 = y1; y1 = y; ch[i] = y * g * 1.6 + low(x) * .25; } }
  },
  noc(out) {
    for (const ch of out) { const lp = lowpass(500); for (let i = 0; i < ch.length; i++) ch[i] = lp(rnd()) * .1; }
    for (let v = 0; v < 6; v++) { const f = 3800 + Math.random() * 1100, rate = 1.4 + Math.random(), pan = Math.random(), amp = .012 + Math.random() * .03, off = Math.random();
      for (let i = 0; i < out[0].length; i++) { const t = i / RATE, c = (t * rate + off) % 1; if (c > .42) continue; const p = (c / .14) % 1, s = Math.sin(TAU * f * t) * Math.sin(Math.PI * p) ** 2 * amp; out[0][i] += s * (1 - pan); out[1][i] += s * pan; } }
  },
  vlak(out) {
    for (const ch of out) { const a = lowpass(90), b = lowpass(420); for (let i = 0; i < ch.length; i++) { const t = i / RATE; ch[i] = a(rnd()) * 2.4 * (1 + .15 * Math.sin(TAU * t * .5)) + b(rnd()) * .22; } }
    const n = out[0].length; for (let t = 0; t < n / RATE; t += 1) for (const [d, g] of [[0, 1], [.13, .8], [.5, .55], [.63, .45]]) { const at = Math.floor((t + d) * RATE), lp = lowpass(700); for (let i = 0; i < RATE * .09 && at + i < n; i++) { const s = (lp(rnd()) * 1.6 + Math.sin(TAU * 105 * i / RATE) * .5) * Math.exp(-i / RATE / .02) * g * .5; out[0][at + i] += s; out[1][at + i] += s * .85; } }
  },
  kavarna(out) {
    const n = out[0].length;
    for (const ch of out) { const lp = lowpass(420); for (let i = 0; i < n; i++) ch[i] = lp(rnd()) * .1; }
    for (let v = 0; v < 12; v++) { // hlasy: hrubý tón → formanty → slabiky a pauzy
      const f0 = v % 2 ? 105 + Math.random() * 45 : 180 + Math.random() * 60, pan = Math.random(), far = lowpass(900 + Math.random() * 1100), gain = .5 + Math.random();
      let ph = 0, i = 0, talk = Math.random() < .6, left = RATE * (1 + Math.random() * 3), env = 0, target = 0, syl = 0, f1 = reson(500, 5), f2 = reson(1400, 7), bend = 1;
      for (; i < n; i++) {
        if (--left < 0) { talk = !talk; left = RATE * (talk ? 1 + Math.random() * 3.5 : .4 + Math.random() * 2.5); }
        if (--syl < 0) { syl = RATE * (.09 + Math.random() * .16); target = talk && Math.random() > .22 ? .4 + Math.random() * .6 : 0; bend = .9 + Math.random() * .25; f1 = reson(300 + Math.random() * 500, 5); f2 = reson(900 + Math.random() * 1300, 7); }
        env += (target - env) * .0009;
        if (env < .002) continue;
        ph += f0 * bend / RATE; if (ph > 1) ph -= 1;
        const src = (ph * 2 - 1) + rnd() * .25, s = far(f1(src) + f2(src) * .7) * env * gain * .5;
        out[0][i] += s * (1 - pan * .8); out[1][i] += s * (.2 + pan * .8);
      }
    }
    drops(out, .55, () => { const f = 2100 + Math.random() * 1900; return { len: .22, amp: .02 + Math.random() * .05, f: t => Math.sin(TAU * f * t) + .6 * Math.sin(TAU * f * 1.53 * t) + .3 * Math.sin(TAU * f * 2.31 * t) }; });
  },
};
/** Náhodné krátké zvuky (kapky, praskání, cinknutí) rozeseté po smyčce. */
function drops(out, perSec, make) {
  const n = out[0].length;
  for (let k = 0; k < perSec * n / RATE; k++) {
    const d = make(), at = Math.floor(Math.random() * n), len = d.len * 5 * RATE, pan = Math.random();
    for (let i = 0; i < len; i++) { const t = i / RATE, s = d.f(t) * d.amp * Math.exp(-t / d.len), j = (at + i) % n; out[0][j] += s * (1 - pan * .7); out[1][j] += s * (.3 + pan * .7); }
  }
}
export function render(key, seconds = 24) {
  const n = seconds * RATE, fade = RATE, raw = [new Float32Array(n + fade), new Float32Array(n + fade)];
  GEN[key](raw);
  let sum = 0, peak = 0; // srovnat hlasitost všech zvuků na stejnou úroveň, bez přebuzení
  for (const ch of raw) for (const x of ch) { sum += x * x; peak = Math.max(peak, Math.abs(x)); }
  const k = Math.min(.1 / Math.sqrt(sum / (2 * (n + fade))), .7 / peak);
  for (const ch of raw) for (let i = 0; i < ch.length; i++) ch[i] *= k;
  return raw.map(ch => { // konec prolnout do začátku, aby smyčka necvakla
    for (let i = 0; i < fade; i++) { const a = i / fade; ch[i] = ch[i] * Math.sqrt(a) + ch[n + i] * Math.sqrt(1 - a); }
    return ch.subarray(0, n);
  });
}

/* ---------- přehrávání ---------- */
function start(key) {
  if (playing.has(key)) return;
  if (!cache[key]) { const [l, r] = render(key), b = ctx.createBuffer(2, l.length, RATE); b.copyToChannel(l, 0); b.copyToChannel(r, 1); cache[key] = b; }
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = cache[key]; src.loop = true; src.connect(g).connect(master);
  g.gain.setValueAtTime(0, ctx.currentTime); g.gain.linearRampToValueAtTime(level(key), ctx.currentTime + 1.2);
  src.start(0, Math.random() * 10);
  playing.set(key, { src, g });
}
function stop(key) {
  const p = playing.get(key); if (!p) return;
  playing.delete(key);
  p.g.gain.cancelScheduledValues(ctx.currentTime); p.g.gain.setValueAtTime(p.g.gain.value, ctx.currentTime); p.g.gain.linearRampToValueAtTime(0, ctx.currentTime + .5);
  p.src.stop(ctx.currentTime + .6);
}
function ensure() {
  if (!ctx) { ctx = new (self.AudioContext || self.webkitAudioContext)(); master = ctx.createGain(); master.connect(ctx.destination); applyVolume(); }
  ctx.resume();
}
const applyVolume = () => master && master.gain.setTargetAtTime(settings().volume ** 1.6, ctx.currentTime, .05);
/** Hlasitost jednoho zvuku v mixu (0 až 1). */
export const level = key => settings().sounds?.[key] ?? .8;
export function setLevel(key, v) { setSetting({ sounds: { ...settings().sounds, [key]: v } }); playing.get(key)?.g.gain.setTargetAtTime(v, ctx.currentTime, .05); }
/** Časovač vypnutí; 0 ho zruší. */
let sleep = 0; export let sleepAt = 0;
export function setSleep(min) { clearTimeout(sleep); sleepAt = min ? Date.now() + min * 6e4 : 0; if (min) sleep = setTimeout(() => { sleepAt = 0; if (isPlaying) playPause(); }, min * 6e4); }
export function setVolume(v) { setSetting({ volume: v }); applyVolume(); }
export function toggleSound(key) {
  active.has(key) ? active.delete(key) : active.add(key);
  if (active.has(key)) { isPlaying = true; ensure(); for (const k of active) start(k); } else { stop(key); if (!active.size) isPlaying = false; }
  notify();
}
export function playPause() {
  if (!active.size) return toggleSound('dest');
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
  } catch {}
}
