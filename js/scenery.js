// Krajina na nástěnce: řeka, kopce a loďka, barvy a slunce podle denní doby.
const SKY = { rano: ['#7c3560', '#cf6a4c', '#ffd9a0', 560, 118], den: ['#1d4bb8', '#2f86cf', '#fff3c4', 610, 62], vecer: ['#33266f', '#b0446a', '#ffc27a', 520, 138], noc: ['#0c1238', '#263a93', '#f2f0dc', 600, 66] };
const HILLS = { rano: ['#a14d57', '#74345a', '#4b2350'], den: ['#2a6fb5', '#1c5596', '#143f78'], vecer: ['#7f3763', '#54295f', '#331d51'], noc: ['#22327f', '#182460', '#0f1845'] };
export function scenery(t) {
  const [a, b, sun, x, y] = SKY[t], [h1, h2, h3] = HILLS[t], T = document.createElement('template');
  const stars = t === 'noc' ? [[420, 40], [480, 96], [530, 30], [690, 28], [735, 110], [660, 130], [380, 90], [770, 60]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 1.4 : 2.2}" fill="#fff" opacity=".8"/>`).join('') : '';
  T.innerHTML = `<svg class="scenery" viewBox="0 0 800 300" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
<defs><linearGradient id="nebe" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient><linearGradient id="voda" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${sun}" stop-opacity=".55"/><stop offset="1" stop-color="${b}" stop-opacity=".25"/></linearGradient></defs>
<rect width="800" height="300" fill="url(#nebe)"/><g class="stars">${stars}</g><g class="sun"><circle cx="${x}" cy="${y}" r="52" fill="${sun}" opacity=".16"/><circle cx="${x}" cy="${y}" r="30" fill="${sun}"/>${t === 'noc' ? `<circle cx="${x + 12}" cy="${y - 8}" r="26" fill="#1b2a78"/>` : ''}</g>
<path d="M0 214C90 178 170 196 260 206S430 130 520 158s120 44 280-16V300H0Z" fill="${h1}"/><path d="M0 238c120-34 230-8 330-6s140-50 230-34 130 34 240 2V300H0Z" fill="${h2}"/>
<path d="M560 214c-40 14-10 22-52 32s-70 20-96 54h250c-30-22-24-34-62-46s0-22-40-40Z" fill="url(#voda)"/>
<path d="M0 262c140-26 270-10 380 6 36 6 30 14 20 32H0Z" fill="${h3}"/><path d="M800 230c-70 6-120 20-150 38-18 12-6 22 6 32h144Z" fill="${h3}"/>
<g class="boat" transform="translate(536 262)"><path d="M-24 0h48c-4 9-12 12-24 12S-20 9-24 0Z" fill="${h3}"/><path d="M0-2v-30" stroke="${h3}" stroke-width="2.4"/><path d="M2-31c13 6 17 16 17 26H2Z" fill="#fff" opacity=".92"/><path d="M-2-26c-8 6-11 13-12 21h12Z" fill="#fff" opacity=".65"/></g>
<g fill="${h3}"><path d="M716 236l13-46 13 46Z"/><path d="M738 238l10-34 10 34Z"/><path d="M766 232l15-54 15 54Z"/></g></svg>`;
  return T.content.firstElementChild;
}
