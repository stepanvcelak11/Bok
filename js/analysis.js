// Rozbor českého textu: věty, dialogy, opakovaná a vatová slova.
import { countWords } from './util.js';
export const STOP = new Set(('a aby aj ale ani ano asi až bez bude budou by byl byla byli bylo byly být co což či další do ho i já jak jako je jeho jej její jejich jen ještě ji jí jim jinak již jsem jsi jsme jsou jste k kam kde kdo kdy když ke která které který kteří ku ma má máš mé mě mezi mi mít mně mnou mohl mu můj může my na nad nám nás náš ne nebo něco nej není než ní nic nich o od on ona oni ono pak po pod podle pokud potom pro proč proto protože před přes při s se si sice snad so své svého svém svou svůj sám ta tak také takže tam tato te té tě tebe ten tento ti tím to toho tohle tom tomu tu tuto tvá ty tys u už v vám vás ve však všechno všichni vy z za zase ze že jeden jedna jedno dva byste bych bychom něj němu něm nimi těch tím tou těm tomto tyto kdyby sebe sobě tady teď pan paní').split(' '));
export const FILLER = ['prostě', 'najednou', 'náhle', 'trochu', 'opravdu', 'vlastně', 'docela', 'celkem', 'velmi', 'hodně', 'jakoby', 'jaksi', 'začal', 'začala', 'nějak', 'úplně', 'pouze', 'skoro', 'zřejmě', 'samozřejmě'];

export function analyze(text) {
  const words = countWords(text), freq = new Map();
  for (const m of text.matchAll(/\p{L}{2,}/gu)) { const w = m[0].toLowerCase(); if (!STOP.has(w)) freq.set(w, (freq.get(w) || 0) + 1); }
  const sentences = text.split(/(?<=[.!?…]["“”]?)\s+|\n+/).map(s => s.trim()).filter(s => countWords(s));
  const lens = sentences.map(s => [countWords(s), s]).sort((a, b) => b[0] - a[0]);
  const dialog = [...text.matchAll(/„[^“\n]*“/g)].reduce((n, m) => n + countWords(m[0]), 0);
  return {
    words, chars: text.length, pages: text.length / 1800, minutes: words / 200,
    avg: sentences.length ? words / sentences.length : 0, longest: lens.slice(0, 3), dialog: words ? dialog / words : 0,
    top: [...freq].filter(([w, n]) => w.length > 3 && n > 1 && !FILLER.includes(w)).sort((a, b) => b[1] - a[1]).slice(0, 14),
    filler: FILLER.map(w => [w, freq.get(w) || 0]).filter(x => x[1]).sort((a, b) => b[1] - a[1]),
  };
}
