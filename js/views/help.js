// Jak na to: krátké odpovědi s odkazem přímo na místo.
import { h, icon } from '../util.js';
import { all } from '../store.js';
import { bookTouched } from '../model.js';
import { btn } from '../ui.js';
import { setTop, go, mixer, palette } from '../shell.js';
import { quickIdea } from './ideas.js';
import { createBook } from './books.js';

export default function help(root) {
  const b = all('books').sort((x, y) => bookTouched(y) - bookTouched(x))[0], to = (tab, label) => b ? [label, () => go(`kniha-${b.id}-${tab}`)] : ['Založit knihu', createBook];
  const PARTS = [
    ['Začít psát', 'feather', [
      ['Nevím, o čem psát', 'Průvodce se zeptá na šest věcí, postaví kostru a navrhne první větu. Nebo si vylosuj zadání v posilovně.', ['Otevřít průvodce', () => go('pruvodce')]],
      ['Chci se to naučit', 'Cesta má deset krátkých lekcí a každá končí cvičením. Na konci máš hotovou povídku.', ['Otevřít cestu', () => go('cesta')]],
      ['Zasekl se mi text', 'V liště editoru klepni na záchranný kruh. Dostaneš otázku, nápad nebo začátek další věty.', to('editor', 'Do editoru')],
      ['Potřebuju se rozepsat', 'Sprint najdeš v liště editoru pod stopkami. Nastav minuty nebo počet slov a piš, dokud necinkne.', to('editor', 'Do editoru')]]],
    ['Kniha', 'book-open', [
      ['Už mám něco rozepsaného', 'V Knihách zvol Načíst rukopis. Umí Word (.docx), Markdown i prostý text a rozdělí ho na kapitoly.', ['Do knih', () => go('knihy')]],
      ['Jak přeskládat kapitoly a scény', 'Na záložce Osnova je přetáhneš za úchyt. U každé scény si můžeš napsat, co se v ní stane, a označit její stav.', to('osnova', 'Do osnovy')],
      ['Kam s postavami a místy', 'Na záložku Svět. Když pak jméno padne v textu, karta se ukáže v panelu vedle scény.', to('svet', 'Do světa')],
      ['Kolik toho ještě zbývá', 'Přehled spočítá normostrany, tempo do termínu, opakovaná slova i to, kdo se z příběhu ztratil.', to('prehled', 'Do přehledu')],
      ['Chci to dostat ven', 'Ikona se šipkou nahoře v knize uloží Word, e-knihu, PDF i prostý text.', to('editor', 'Do knihy')]]],
    ['Krátké příběhy', 'file-text', [
      ['Z povídky chci udělat knihu', 'V nabídce příběhu (tři tečky) zvol Proměnit v knihu.', ['Do příběhů', () => go('pribehy')]],
      ['Chci se pochlubit kouskem textu', 'Označ ho a v nabídce (tři tečky) zvol Úryvek jako obrázek. Vznikne barevná karta, kterou uložíš nebo pošleš.', ['Do příběhů', () => go('pribehy')]],
      ['Mám víc povídek a chci sbírku', 'V Příbězích klepni na Sestavit sbírku a vyber, které do ní patří. Původní příběhy zůstanou, jak jsou.', ['Do příběhů', () => go('pribehy')]]]],
    ['Klid a soustředění', 'headphones', [
      ['Hudba a zvuky', 'Nakombinuj si déšť, ptáky, klavír a další. Každý zvuk má vlastní hlasitost a směs jde uložit.', ['Otevřít zvuky', mixer]],
      ['Nic než text', 'Režim soustředění schová všechno kromě stránky. V liště editoru má ikonu dvou šipek, na klávesnici F9.', to('editor', 'Do editoru')],
      ['Napadlo mě něco mimo', 'Zapiš to bokem a piš dál. Nápad počká v trezoru.', ['Zapsat nápad', quickIdea]]]],
    ['Aby se nic neztratilo', 'download', [
      ['Kde jsou moje texty', 'Jen v tomto zařízení, v téhle aplikaci. Nikam se neposílají. Kdyby se telefon ztratil nebo se vymazala data prohlížeče, zmizí s ním. Proto si občas stáhni zálohu.', ['Zálohy', () => go('nastaveni')]],
      ['Přenést psaní na jiné zařízení', 'V Nastavení stáhni zálohu, soubor si pošli a na druhém zařízení zvol Obnovit ze zálohy. Samo se to mezi zařízeními nepřenáší.', ['Zálohy', () => go('nastaveni')]],
      ['Něco se omylem smazalo', 'Celé scény, příběhy a knihy čekají 30 dní v koši. Smazaný kus textu hledej v liště editoru pod hodinami, ve verzích.', ['Otevřít koš', () => go('kos')]],
      ['Hledám místo v textu', 'Hledání projde knihy, příběhy, karty i nápady najednou.', ['Hledat', palette]]]],
  ];
  setTop({ title: 'Jak na to' });
  root.append(h('div.wrap.narrow.help', PARTS.map(([t, ic, qs]) => h('section', h('h2', icon(ic, 20), t), qs.map(([q, a, [label, run]]) => h('details', h('summary', q), h('p', a), btn(label, 'chevron-right', run)))))));
}
