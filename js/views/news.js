// Jednorázové okno s novinkami po aktualizaci.
import { h, icon } from '../util.js';
import { settings, setSetting } from '../store.js';
import { btn, dialog } from '../ui.js';
const VERSION = 4, LAST = [['palette', 'Malované obálky', 'Sedm motivů podle žánru, změníš je v úpravě knihy.'], ['lightbulb', 'Rychlý nápad', 'Zapíšeš ho i uprostřed psaní: žárovka v liště nebo Ctrl+J.'], ['award', 'Oslava cíle', 'Když splníš denní cíl, aplikace ti to dá vědět.']], SOUND = ['headphones', 'Hudba k psaní', 'Klavír, snové plochy, kalimba i mísy. K tomu ptáci, potok a bouřka a hotové nálady na jedno klepnutí.'], NEWS = [['columns-3', 'Osnova', 'Celá kniha na kartičkách, scény přetáhneš mezi kapitolami.'], ['chart-column', 'Přehled knihy', 'Termín, normostrany, postavy v kapitolách a rozbor textu.'], ['book-open', 'Čtečka', 'Rukopis v kuse, umí ho i předčítat nahlas.'], ['replace', 'Najít a nahradit', 'V celé knize, s možností návratu.'], ['download', 'Word a e-kniha', 'Export do .docx a .epub, načtení hotového rukopisu.'], ['network', 'Víc map a vztahy', 'Několik map v knize, mapa vztahů se složí z karet.'], ['sparkles', 'Průvodce povídkou', 'Šest otázek, hotová kostra a první věta. Pak už jen píšeš.'], ['map-pin', 'Cesta k první povídce', 'Deset krátkých lekcí s cvičením.'], ['life-buoy', 'Nevím, jak dál', 'Tlačítko v editoru, které tě postrčí, když se zasekneš.'], ['trash-2', 'Koš', 'Smazané věci jde vrátit 30 dní.']];
export function whatsNew(fresh) {
  if (settings().seen >= VERSION) return;
  const old = settings().seen; setSetting({ seen: VERSION }); if (fresh) return;
  dialog('Co je v Písmákovi nového', close => [h('ul.news', [...LAST, ...(old >= 3 ? [] : [SOUND]), ...(old >= 2 ? [] : NEWS)].map(([i, t, s]) => h('li', icon(i, 20), h('div', h('strong', t), h('span', s))))), h('div.dlg-foot', btn('Jdu to zkusit', null, () => close(), 'primary'))]);
}
