// Malované obálky: jednoduché motivy v odstínech barvy knihy. Nový motiv = další položka v ART.
const W = '#fff', K = '#000', c = (x, y, r, o, f = W) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" opacity="${o}"/>`, p = (d, o, f = K) => `<path d="${d}" fill="${f}" opacity="${o}"/>`, l = (d, o, w = 2) => `<path d="${d}" fill="none" stroke="#fff" stroke-width="${w}" stroke-linecap="round" opacity="${o}"/>`;
const tree = (x, y, s) => `M${x} ${y}l${s * .42} ${s}h-${s * .24}l${s * .32} ${s * .8}h-${s}l${s * .32}-${s * .8}h-${s * .24}Z`;
export const ART = {
  hory: ['Hory', c(142, 132, 20, .85) + c(142, 132, 32, .14) + p('M0 222 46 168l24 26 40-54 38 48 20-18 32 38v80H0Z', .2) + p('M110 140l13 16-9 6-7-5-9 7-4-2Z', .75, W) + p('M0 250l58-44 36 30 44-40 62 50v44H0Z', .32)],
  hvezdy: ['Hvězdy', c(128, 186, 42, .2) + c(128, 186, 32, .85) + c(117, 178, 7, .12, K) + c(137, 198, 10, .12, K) + `<ellipse cx="128" cy="186" rx="62" ry="13" fill="none" stroke="#fff" stroke-width="3" opacity=".6" transform="rotate(-18 128 186)"/>` + [[36, 142], [58, 176], [30, 214], [70, 236], [178, 130], [176, 246], [104, 128]].map(([x, y], i) => c(x, y, i % 2 ? 1.8 : 3, .85)).join('') + l('M36 142 58 176 30 214 70 236', .35, 1.2)],
  mesto: ['Město', c(58, 146, 18, .85) + p('M0 210h28v-34h26v22h22v-52h30v38h24v-60h28v44h22v-20h20v142H0Z', .22) + p('M0 238h22v-20h34v30h20v-44h34v26h30v-36h26v24h34v72H0Z', .36) + [[34, 228], [44, 228], [86, 216], [98, 216], [86, 232], [148, 206], [156, 222], [178, 230]].map(([x, y]) => `<rect x="${x}" y="${y}" width="5" height="7" fill="#ffe08a"/>`).join('')],
  dvere: ['Dveře', p('M70 250V160a30 30 0 0 1 60 0v90Z', .9, '#ffe9b0') + p('M70 250V160a30 30 0 0 1 30-30v132Z', .5) + p('M70 250h60l46 40H26Z', .35, '#ffe9b0') + c(93, 202, 2.6, .9) + l('M58 250h-34M142 250h34', .35)],
  vlny: ['Vlny', c(140, 150, 24, .85) + [0, 1, 2, 3].map(i => p(`M0 ${188 + i * 22}q25-16 50 0t50 0 50 0 50 0V290H0Z`, .15)).join('') + p('M52 180h46c-4 12-12 14-23 14s-19-2-23-14Z', .75) + p('M76 176v-38c15 9 19 22 19 34ZM71 176v-28c-10 8-13 17-14 25Z', .9, W)],
  kvety: ['Květy', [[60, 176, 13], [112, 148, 17], [152, 188, 12]].map(([x, y, r]) => l(`M${x} ${y}Q${x + (100 - x) * .2} ${y + 60} 100 290`, .5, 2.4) + [0, 1, 2, 3, 4, 5].map(i => c(x + Math.cos(i * 1.047) * r, y + Math.sin(i * 1.047) * r, r * .62, .7)).join('') + c(x, y, r * .55, 1, '#ffd94a')).join('') + p('M92 262q-34-4-42-30 34 2 42 30ZM108 252q30-6 38-32-32 4-38 32Z', .4, W)],
  les: ['Les', c(64, 146, 17, .8) + p([[24, 172, 40], [78, 164, 46], [132, 158, 50], [178, 176, 38]].map(a => tree(...a)).join('') + 'M0 240h200v50H0Z', .2) + p([[50, 192, 44], [108, 186, 48], [160, 194, 42]].map(a => tree(...a)).join('') + 'M0 262h200v28H0Z', .34)],
  zadny: ['Bez motivu', ''],
};
const BY_GENRE = { Fantasy: 'hory', 'Sci-Fi': 'hvezdy', Detektivka: 'mesto', Horor: 'dvere', Drama: 'vlny', Romance: 'kvety', Pohádka: 'hvezdy', Humor: 'vlny' };
export const artOf = b => ART[b.art] ? b.art : BY_GENRE[b.genre] || 'les';
export function coverArt(key) {
  const t = document.createElement('template');
  t.innerHTML = `<svg class="art" viewBox="0 0 200 290" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${ART[key][1]}</svg>`;
  return t.content.firstElementChild;
}
