/**
 * Syntéza zvuků a hudby. Čisté výpočty bez závislostí, běží ve vlastním vlákně (synth-worker.js).
 */
export const RATE = 32000;
const TAU = Math.PI * 2, rnd = () => Math.random() * 2 - 1;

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
  bourka(out) {
    GEN.dest(out); const n = out[0].length; for (const ch of out) for (let i = 0; i < n; i++) ch[i] *= .7;
    for (let k = 0; k < Math.max(1, Math.round(n / RATE / 13)); k++) { // hromy: dlouhé dunění, které se několikrát převalí
      const at = Math.floor(Math.random() * n), len = (4 + Math.random() * 4) * RATE, lp = lowpass(70 + Math.random() * 90), lp2 = lowpass(180), pan = .25 + Math.random() * .5, amp = 1.2 + Math.random() * 1.6; let roll = 0, target = 1;
      for (let i = 0; i < len; i++) { if (i % 5200 === 0) target = .25 + Math.random(); roll += (target - roll) * .0003; const t = i / len, s = lp2(lp(rnd()) * 3) * roll * Math.min(1, t * 14) * Math.exp(-t * 3.6) * (1 - t) * amp, j = (at + i) % n; out[0][j] += s * (1 - pan); out[1][j] += s * pan; }
    }
  },
  potok(out) {
    for (const ch of out) { const hp = highpass(350), lp = lowpass(1900), n = ch.length, p = Math.random() * TAU; for (let i = 0; i < n; i++) ch[i] = lp(hp(rnd())) * .16 * (1 + .2 * Math.sin(p + TAU * 6 * i / n)); }
    drops(out, 34, () => { const f = 320 + Math.random() ** 2 * 1500, up = 2 + Math.random() * 7; return { len: .02 + Math.random() * .035, amp: .02 + Math.random() ** 2 * .1, f: t => Math.sin(TAU * f * (1 + t * up) * t) }; });
  },
  ptaci(out) {
    const n = out[0].length;
    for (const ch of out) { const lp = lowpass(1400), hp = highpass(250), p = Math.random() * TAU; for (let i = 0; i < n; i++) ch[i] = hp(lp(rnd())) * .035 * (1 + .4 * Math.sin(p + TAU * 3 * i / n)); }
    for (let b = 0; b < 6; b++) { // každý pták má svůj popěvek, výšku a místo
      const base = 2300 + Math.random() * 2300, pan = .1 + Math.random() * .8, far = .25 + Math.random() * .75, song = Array.from({ length: 2 + Math.floor(Math.random() * 5) }, () => ({ f: base * (.8 + Math.random() * .5), to: .75 + Math.random() * .6, d: .05 + Math.random() * .13, gap: .03 + Math.random() * .1, vib: Math.random() < .3 ? 25 + Math.random() * 20 : 0 }));
      for (let t = Math.random() * 4; t < n / RATE; t += 3 + Math.random() * 6) {
        let at = t;
        for (let rep = 0, m = 1 + Math.floor(Math.random() * 2); rep < m; rep++) for (const s of song) {
          const len = s.d * RATE; let ph = 0;
          for (let i = 0; i < len; i++) { const u = i / len; ph += s.f * (1 + (s.to - 1) * u) * (1 + (s.vib ? .04 * Math.sin(TAU * s.vib * i / RATE) : 0)) / RATE; const v = (Math.sin(TAU * ph) + .12 * Math.sin(2 * TAU * ph)) * Math.sin(Math.PI * u) ** 1.5 * .16 * far, k = (Math.floor(at * RATE) + i) % n, e = (k + 5200) % n; out[0][k] += v * (1 - pan); out[1][k] += v * pan; out[0][e] += v * .16 * pan; out[1][e] += v * .16 * (1 - pan); }
          at += s.d + s.gap;
        }
      }
    }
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

/* ---------- hudba ---------- */
// Skladba vzniká pokaždé nová: náhodná tónina a sled akordů, které k sobě vždycky ladí.
const pick = a => a[Math.floor(Math.random() * a.length)];
const CHORDS = { I: [-12, 4, 7, 11, 14], ii: [-10, 0, 5, 9, 12], iii: [-8, 2, 7, 11, 14], IV: [-7, 0, 4, 9, 12], V: [-5, 2, 7, 9, 14], vi: [-15, 0, 4, 7, 12] };
const PROGS = [['I', 'vi', 'IV', 'V'], ['vi', 'IV', 'I', 'V'], ['I', 'iii', 'IV', 'ii'], ['IV', 'I', 'ii', 'vi'], ['I', 'IV', 'vi', 'IV']];
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19];
const hz = m => 440 * 2 ** ((m - 69) / 12);
/** Sled akordů přes celou smyčku: volá each(tóny, začátek, délka, pořadí). */
function chords(out, sec, each) {
  const T = out[0].length / RATE, n = Math.max(1, Math.round(T / sec / 4) * 4), d = T / n, key = pick([55, 57, 58, 60, 62]), a = pick(PROGS), b = pick(PROGS);
  for (let i = 0; i < n; i++) each(CHORDS[(Math.floor(i / 4) % 4 === 2 ? b : a)[i % 4]].map(x => x + key), i * d, d, i, key);
}
/** Tón ze součtu dozvívajících harmonických: parts = [násobek, síla, dozvuk v sekundách]. */
function tone(out, at, f, amp, pan, parts, attack = .006) {
  const n = out[0].length, start = Math.floor(at * RATE);
  for (const [mul, g, dec] of parts) {
    const w = TAU * f * mul / RATE; if (w > 2.4) continue;
    const c = 2 * Math.cos(w), len = Math.min(n, Math.floor(dec * 5 * RATE)), k = Math.exp(-1 / (dec * RATE)), up = 1 / (attack * RATE); let y1 = 0, y2 = -Math.sin(w), e = amp * g, r = 0;
    for (let i = 0, j = ((start % n) + n) % n; i < len; i++) { const y = c * y1 - y2; y2 = y1; y1 = y; e *= k; if (r < 1) r += up; const s = y1 * e * (r < 1 ? r : 1); out[0][j] += s * (1 - pan); out[1][j] += s * pan; if (++j === n) j = 0; }
  }
}
/** Prostor: čtyři zpětné vazby na kanál; dva průchody, aby dozvuk plynule přešel přes konec smyčky. */
function space(out, wet, fb = .8) {
  out.forEach((ch, c) => {
    const n = ch.length, sum = new Float32Array(n);
    for (const ms of [71.3, 83.9, 97.1, 109.7]) { const L = Math.floor((ms + c * 2.3) * RATE / 1000), buf = new Float32Array(L); let p = 0, l = 0; for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) { const y = buf[p]; l += (y - l) * .32; buf[p] = ch[i] + l * fb; if (++p === L) p = 0; if (pass) sum[i] += y; } }
    for (let i = 0; i < n; i++) ch[i] += sum[i] * wet * .25;
  });
}
const MUSIC = {
  klavir(out) {
    const piano = (at, m, v, pan) => { const f = hz(m), d = 1.5 * (220 / f) ** .45; for (const x of [1, 1.0012]) tone(out, at, f * x, v * .5, pan, [[1, 1, d], [2, .38, d * .6], [3, .14, d * .4], [4, .06, d * .25], [5, .03, d * .15]]); };
    chords(out, 7, (c, t, d, i, key) => {
      piano(t, c[0], .5, .4); if (Math.random() < .6) piano(t + d / 2, c[0] + 7, .24, .42);
      const step = d / 8, up = [1, 2, 3, 4, 3, 2, 3, 2];
      up.forEach((k, s) => { if (s && Math.random() < .28) return; piano(t + s * step + Math.random() * .035, c[k], .2 + Math.random() * .13, .35 + k * .07); });
      if (i % 2 || Math.random() < .4) for (const s of [pick([1, 2]), pick([4, 5])]) piano(t + s * step + .02, key + 12 + pick(PENTA.slice(0, 6)), .24 + Math.random() * .1, .66);
    });
    space(out, .55);
  },
  melodie(out) {
    // krátký motiv, který se vrací a jen se mírně mění, pod ním tichá harmonie
    const motif = () => Array.from({ length: 4 }, () => Math.floor(Math.random() * 3) - 1), a = motif(), b = motif(); let at = 4;
    chords(out, 8, (c, t, d, i, key) => {
      for (const m of [c[0], c[1], c[2]]) tone(out, t, hz(m), .11, .5, [[1, 1, 3.2], [2, .15, 1.6]], 1.2);
      const notes = i % 4 === 3 ? [0, 4] : pick([[0, 3, 4, 6], [0, 2, 4], [0, 3, 6]]), mv = i % 2 ? b : a;
      notes.forEach((s, k) => { at = Math.max(1, Math.min(7, at + mv[k])); const near = c.slice(1).map(x => x + 12), m = k ? key + 12 + PENTA[at] - 12 * (PENTA[at] > 12) : near[(i + 1) % near.length]; tone(out, t + s * d / 8 + Math.random() * .02, hz(m), .3, .56, [[1, 1, 1.5], [2, .22, .8], [3, .05, .4]], .06); });
    });
    space(out, .6, .83);
  },
  plochy(out) {
    const n = out[0].length;
    chords(out, 12, (c, t, d) => c.forEach((m, v) => {
      const f = hz(m), len = Math.floor(d * 1.55 * RATE), at = Math.floor(t * RATE);
      for (const [c2, det] of [[0, .9975], [1, 1.0025], [0, 1.0009], [1, .9991]]) {
        const w = TAU * f * det / RATE, k = 2 * Math.cos(w), k2 = 2 * Math.cos(2 * w), ph = Math.random() * TAU, sl = .07 + Math.random() * .1; let a1 = Math.sin(ph), a2 = Math.sin(ph - w), b1 = Math.sin(ph), b2 = Math.sin(ph - 2 * w), g = 0;
        for (let i = 0, j = at % n; i < len; i++) { if (i % 64 === 0) g = Math.sin(Math.PI * i / len) ** 1.6 * (.8 + .2 * Math.sin(TAU * sl * i / RATE + ph)) * (v ? .16 : .3); const a = k * a1 - a2, b = k2 * b1 - b2; a2 = a1; a1 = a; b2 = b1; b1 = b; out[c2][j] += (a + b * .22) * g; if (++j === n) j = 0; }
      }
    }));
    space(out, .6, .84);
  },
  kalimba(out) {
    let at = 4;
    chords(out, 6, (c, t, d, i, key) => {
      tone(out, t, hz(c[0]), .34, .5, [[1, 1, 1.4], [2, .15, .5]], .02);
      for (let s = 0; s < 8; s++) { if (Math.random() < (s % 2 ? .5 : .15)) continue; at = Math.max(0, Math.min(8, at + pick([-2, -1, -1, 1, 1, 2]))); const m = s % 4 ? key + 12 + PENTA[at] : c[1 + Math.floor(Math.random() * 4)] + 12; tone(out, t + s * d / 8 + Math.random() * .02, hz(m), .2 + Math.random() * .14, .25 + Math.random() * .5, [[1, 1, .75], [2, .12, .3], [5.4, .1, .05]], .003); }
    });
    space(out, .45, .76);
  },
  misky(out) {
    chords(out, 9, (c, t, d, i, key) => { const bowl = (at, m, v, pan) => { const f = hz(m); for (const x of [1, 1.0035]) tone(out, at, f * x, v * .5, pan, [[1, 1, 5], [2.74, .32, 2.6], [5.3, .1, 1.1]], .03); }; bowl(t + Math.random() * .5, key - 12 + pick([0, 7, 9]), .4, .4); if (Math.random() < .7) bowl(t + d * (.4 + Math.random() * .3), key + pick([0, 2, 7, 9]), .2, .65); });
    space(out, .4, .84);
  },
};

const TRIM = { ptaci: .6 }; // vysoké tóny jsou uchu hlasitější
/** Vrátí dva kanály. Smyčka navazuje sama na sebe. */
export function render(key, seconds = MUSIC[key] ? 84 : 24) {
  const n = seconds * RATE, fade = MUSIC[key] ? 0 : RATE, raw = [new Float32Array(n + fade), new Float32Array(n + fade)];
  (MUSIC[key] || GEN[key])(raw);
  let sum = 0, peak = 0; // srovnat hlasitost všech zvuků na stejnou úroveň, bez přebuzení
  for (const ch of raw) for (const x of ch) { sum += x * x; peak = Math.max(peak, Math.abs(x)); }
  const k = Math.min(.1 / Math.sqrt(sum / (2 * (n + fade))), .7 / peak) * (TRIM[key] || 1);
  for (const ch of raw) for (let i = 0; i < ch.length; i++) ch[i] *= k;
  return raw.map(ch => { // konec prolnout do začátku, aby smyčka necvakla
    for (let i = 0; i < fade; i++) { const a = i / fade; ch[i] = ch[i] * Math.sqrt(a) + ch[n + i] * Math.sqrt(1 - a); }
    return ch.subarray(0, n);
  });
}

