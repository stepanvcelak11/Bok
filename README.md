# Písmák

Dílna na psaní knih a posilovna pro představivost. Webová aplikace (PWA) v češtině, která funguje offline a všechna data drží jen v tvém zařízení.

## Spuštění

Potřebuješ jen [Node.js](https://nodejs.org). Nic se neinstaluje ani nesestavuje.

```
npm start
```

Pak otevři http://localhost:8080. Dvojklik na `index.html` nestačí, prohlížeč moduly ze souboru nenačte.

## Nasazení na GitHub Pages

1. Na GitHubu otevři **Settings → Pages**.
2. V části *Build and deployment* zvol **Deploy from a branch**, vyber větev s aplikací, složku **/ (root)** a dej **Save**.
3. Asi za minutu se nahoře objeví adresa aplikace.

Stejně dobře poslouží jakýkoli hosting statických souborů s HTTPS (Netlify, Vercel, Cloudflare Pages).

## Instalace do zařízení

| Zařízení | Postup |
| --- | --- |
| Windows, Mac, Linux | Chrome nebo Edge: ikona instalace v adresním řádku, nebo v aplikaci Nastavení → Nainstalovat Písmáka |
| Android | Chrome: nabídka ⋮ → Nainstalovat aplikaci |
| iPhone, iPad | Safari: Sdílet → Přidat na plochu |

Data se mezi zařízeními nesynchronizují. Přeneseš je přes **Nastavení → Stáhnout zálohu** a na druhém zařízení **Obnovit ze zálohy**.

## Kde co je

```
index.html            kostra stránky
css/                  base (barvy, prvky), views (sekce), print (sazba PDF)
js/app.js             start a směrování mezi sekcemi
js/shell.js           postranní panel, lišta, přehrávač, hledání, soustředění
js/store.js           ukládání (IndexedDB) a záloha
js/model.js           knihy, scény, statistiky, hledání
js/editor.js          textový editor
js/prompts.js         databáze zadání, stačí připsat řádek
js/ambient.js         přehrávač, seznam zvuků a nálad
js/synth.js           výpočet zvuků a hudby (běží v synth-worker.js)
js/export.js          txt, md, PDF, Word, e-kniha
js/office.js          zápis .docx a .epub, načtení .docx, .md, .txt
js/craft.js           otázky průvodce, stavby povídek, lekce, dílna nápadů
js/proof.js           pravidla korektury češtiny
js/analysis.js        rozbor rukopisu
js/scenery.js         krajina na nástěnce
js/covers.js          motivy obálek knih
js/sample.js          ukázková data
js/views/             jedna sekce = jeden soubor
```

Nová sekce: přidej soubor do `js/views/`, zapiš ho do `ROUTES` v `js/app.js` a do `NAV` v `js/shell.js`.

**Po každé úpravě spusť `npm run sw`.** Přepočítá verzi v `sw.js`, bez toho by nainstalovaná aplikace zůstala u staré verze.

## Tvorba krátkých příběhů

- **Průvodce povídkou** (`#pruvodce`): šest otázek, stavba, první věta a psaní po krocích.
- **Cesta** (`#cesta`): deset lekcí s cvičením.
- **Posilovna**: generátor zadání, dílna nápadů, rozcvičky a výzva dne.
- **Nevím, jak dál**: záchranný kruh v liště editoru.

Texty se dají rozšiřovat v `js/craft.js` a `js/prompts.js`, stačí připsat řádek.

## Testy

`npm test` projde hlavní funkce v prohlížeči (potřebuje Playwright).

## Licence součástí

Písma Inter a Lora: SIL Open Font License 1.1. Ikony Lucide: ISC.
