/**
 * Korektura češtiny bez internetu. Hlídá jen to, co jde poznat spolehlivě;
 * nejistá místa jen ukáže a rozhodnutí nechá na autorovi.
 * check(odstavce) → [{ group, kind, block, from, to, msg, fix }]
 */
import { STOP, FILLER } from './analysis.js';

const keepCase = (from, to) => /^\p{Lu}/u.test(from) ? to[0].toUpperCase() + to.slice(1) : to;
const B = '(?<![\\p{L}\\p{N}])', E = '(?![\\p{L}\\p{N}])';
/** Časté chyby: [výraz, správně]. Připsat další = nový řádek. */
const TYPOS = [
  ['aby jsme', 'abychom'], ['aby jste', 'abyste'], ['aby jsem', 'abych'], ['kdyby jsme', 'kdybychom'], ['kdyby jste', 'kdybyste'], ['kdyby jsem', 'kdybych'], ['by jsme', 'bychom'], ['by jste', 'byste'], ['by jsem', 'bych'],
  ['vyjímk(\\p{L}*)', 'výjimk$1'], ['výjímk(\\p{L}*)', 'výjimk$1'], ['výjmečn(\\p{L}*)', 'výjimečn$1'], ['vyjímečn(\\p{L}*)', 'výjimečn$1'], ['výjímečn(\\p{L}*)', 'výjimečn$1'],
  ['standart(\\p{L}*)', 'standard$1'], ['na?schledanou', 'na shledanou'], ['nashledanou', 'na shledanou'], ['přijmení', 'příjmení'], ['příjmout', 'přijmout'], ['ztížnost(\\p{L}*)', 'stížnost$1'], ['ztěžova(\\p{L}*) si', 'stěžova$1 si'],
  ['zčistajasna', 'zčistajasna'], ['z ničeho nic', 'zničehonic'], ['v celku', 'vcelku'], ['odjakživa', 'odjakživa'], ['napříkald', 'například'], ['protoze', 'protože'], ['kdyz', 'když'], ['bez tak', 'beztak'], ['po té co', 'poté co'], ['úplne', 'úplně'], ['tydle', 'tyhle'], ['mužů by', 'mužů by'], ['pernamentn(\\p{L}*)', 'permanentn$1'], ['rozumněj(\\p{L}*)', 'rozuměj$1'], ['zapoměl(\\p{L}*)', 'zapomněl$1'], ['zapoměn(\\p{L}*)', 'zapomen$1'], ['vzpoměl(\\p{L}*)', 'vzpomněl$1'], ['připoměl(\\p{L}*)', 'připomněl$1'], ['uvědoměl(\\p{L}*) si', 'uvědomil$1 si'], ['tchýňe', 'tchyně'], ['dyť', 'vždyť'],
].filter(([a, b]) => a !== b).map(([a, b]) => [new RegExp(B + a.replace(/ /g, '\\s+') + E, 'giu'), b]);
const ABBR = new Set('např atd apod tj tzv resp mj aj popř př tzn cca kap str čl odst sv ul nám tř č p s r l st ml dr mgr ing prof doc mudr judr phdr bc hod min sek kč tis mil mld'.split(' '));
/** Slova, po kterých se čárka před spojkou nepíše (nebo o ní rozhoduje smysl). */
const NO_COMMA = new Set('a i ani nebo či ale jen jenom hlavně zvlášť zejména právě možná snad teprve pouze jako asi už až než místo prý tak takže dokonce třeba například obzvlášť totiž jenže zrovna i že když kdyby aby protože ať co kde kdo jak proč proto přesto tím zatímco pokud s se si v ve na za po pro bez vždy vždycky pokaždé leda ledaže jenom alespoň aspoň samozřejmě jistě určitě ovšem bohužel naštěstí škoda ne ano no však dobře'.split(' '));

export function check(blocks) {
  const out = [];
  const add = (group, kind, block, from, len, msg, fix) => out.push({ group, kind, block, from, to: from + len, msg, fix });
  blocks.forEach((raw, bi) => {
    const t = raw.replace(/\u00a0/g, ' ');
    const each = (re, fn) => { for (const m of t.matchAll(re)) fn(m); };
    /* jisté chyby */
    for (const [re, to] of TYPOS) each(re, m => add('chyby', 'Pravopis', bi, m.index, m[0].length, 'Správně se píše', keepCase(m[0], to.replace('$1', m[1] ?? ''))));
    each(/(?<![\p{L}\p{N}])(\p{L}+)( +)\1(?![\p{L}\p{N}])/giu, m => { if (!/^(ne|ano|jo|no|ha|he|ho|hm|tak|dlouho|pomalu|moc|velmi|pryč|dál|stále|já|ty|ťuk|bum|ti|hou|pá|tik|ťik|hop|cink|kap|haf|mňau)$/i.test(m[1])) add('chyby', 'Slovo dvakrát', bi, m.index, m[0].length, 'Stejné slovo dvakrát za sebou', m[1]); });
    each(/(?<=\S) {2,}(?=\S)/g, m => add('chyby', 'Mezery', bi, m.index, m[0].length, 'Dvojitá mezera', ' '));
    each(/(?<=[\p{L}\p{N}“)]) +([,;:!?]|\.(?!\.))(?!\))/gu, m => add('chyby', 'Mezery', bi, m.index, m[0].length, 'Mezera navíc před znaménkem', m[1]));
    each(/(?<=\p{L}),(?=\p{L})/gu, m => add('chyby', 'Mezery', bi, m.index, 1, 'Za čárkou chybí mezera', ', '));
    each(/(?<=\p{Ll}{2})([.!?])(?=\p{Lu}\p{Ll})/gu, m => add('chyby', 'Mezery', bi, m.index, 1, 'Mezi větami chybí mezera', m[1] + ' '));
    each(/,(?: *,)+/g, m => add('chyby', 'Interpunkce', bi, m.index, m[0].length, 'Dvě čárky za sebou', ','));
    each(/(?<!\.)\.{3}(?!\.)/g, m => add('chyby', 'Typografie', bi, m.index, 3, 'Tři tečky patří do jednoho znaku', '…'));
    each(/(?<=\S) (-|--) (?=\S)/g, m => add('chyby', 'Typografie', bi, m.index, m[0].length, 'Mezi slova patří pomlčka', ' – '));
    each(/"/g, m => add('chyby', 'Typografie', bi, m.index, 1, 'České uvozovky', !m.index || /[\s(\[–—„]/.test(t[m.index - 1]) ? '„' : '“'));
    each(/(\p{L}+)\. +(\p{Ll})(?=\p{L})/gu, m => { if (m[1].length > 2 && !ABBR.has(m[1].toLowerCase())) add('chyby', 'Velké písmeno', bi, m.index + m[0].length - 1, 1, 'Po tečce začíná věta velkým písmenem', m[2].toUpperCase()); });
    const open = (t.match(/„/g) || []).length, close = (t.match(/“/g) || []).length;
    if (open !== close && !t.includes('"')) { const at = open > close ? t.lastIndexOf('„') : t.indexOf('“'); add('chyby', 'Uvozovky', bi, at, 1, open > close ? 'Uvozovky se otevřou, ale nezavřou' : 'Uvozovky se zavřou, ale neotevřou'); }
    /* pravděpodobně chybí čárka */
    each(/(\p{L}+) (že|aby|abych|abychom|protože|přestože|ačkoli|ačkoliv|jestliže|jestli|když|kdyby|kdybych)(?!\p{L})/gu, m => { if (!NO_COMMA.has(m[1].toLowerCase())) add('carky', 'Čárka', bi, m.index + m[1].length, 1 + m[2].length, `Před „${m[2]}“ většinou bývá čárka`, `, ${m[2]}`); });
    /* styl */
    const toks = [...t.matchAll(/\p{L}+/gu)], last = new Map();
    toks.forEach((m, i) => {
      const w = m[0].toLowerCase();
      if (FILLER.includes(w)) add('styl', 'Vata', bi, m.index, w.length, 'Slovo, které se často dá vynechat');
      if (w.length < 5 || STOP.has(w) || (/^\p{Lu}/u.test(m[0]) && m.index && !/[.!?…„“]\s*$/.test(t.slice(0, m.index)))) return; // jména se opakovat smějí
      const stem = w.slice(0, Math.max(5, w.length - 2)), p = last.get(stem); last.set(stem, i);
      if (p !== undefined && i - p < 14 && i - p > 1) add('styl', 'Opakování', bi, m.index, w.length, `Podobné slovo je jen o ${i - p} ${i - p < 5 ? 'slova' : 'slov'} dřív`);
    });
    const sents = [...t.matchAll(/[^.!?…]+[.!?…]*[“”]?\s*/g)].map(m => ({ at: m.index + (m[0].length - m[0].trimStart().length), s: m[0].trim() })).filter(x => /\p{L}/u.test(x.s));
    sents.forEach((x, i) => {
      const n = (x.s.match(/\p{L}+/gu) || []).length; if (n > 40) add('styl', 'Dlouhá věta', bi, x.at, x.s.length, `Věta má ${n} slov, možná by šla rozdělit`);
      const f = s => s?.s.match(/\p{L}+/u)?.[0].toLowerCase(), w = f(x); if (i > 1 && w && w === f(sents[i - 1]) && w === f(sents[i - 2]) && w !== f(sents[i - 3])) { const q = x.s.search(/\p{L}/u); add('styl', 'Stejný začátek', bi, x.at + q, w.length, `Třetí věta po sobě začíná na „${w}“`); }
    });
  });
  // překrývající se opravy: platí první
  const seen = []; return out.filter(x => { if (!x.fix) return true; if (seen.some(y => y.block === x.block && x.from < y.to && y.from < x.to)) return false; seen.push(x); return true; }).sort((a, b) => a.block - b.block || a.from - b.from);
}
