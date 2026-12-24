// Ukázková data pro první spuštění. V Nastavení je lze jedním klepnutím odstranit.
import { put, all, del, db } from './store.js';
import { newBook, newScene, newStory, deleteBook } from './model.js';
import { uid, dayKey, addDays, textToHtml, countWords, htmlText } from './util.js';

const T1 = `Řeka se obrátila krátce po půlnoci.

Johana to poznala podle lana. Celý večer táhlo k jezu a teď se s tichým zasténáním napnulo na druhou stranu, k horám. Pramice pod ní sebou trhla jako kůň, který ucítil cizího.

„Tak přece,“ řekla nahlas, i když na molu nikdo nebyl.

V Rákosné se o té noci mluvilo jen v hospodě a jen v zimě. Jednou za rok, říkali staří, voda zapomene, kam teče. Kdo v tu chvíli sedí v lodi, může doplout tam, kde už jednou byl. Otec se tomu smál. Otec se smál všemu až do loňského listopadu, kdy se jeho loď vrátila bez něj, čistě uvázaná, s vesly složenými na dně.

Johana zvedla lampu. Světlo sklouzlo po hladině a zůstalo stát, jako by se bálo pokračovat.

A pak uviděla na druhém břehu někoho mávat.`;
const T2 = `Muž, který nastoupil, měl suché boty.

Všimla si toho dřív než jeho tváře. Pršelo od rána, břeh byl samé bláto, a on přešel přes prkno a nenechal na něm jedinou stopu.

„Matyáš Krupka,“ představil se. „Zeměměřič. Potřeboval bych na druhou stranu.“

„Na té už jste byl,“ odpověděla Johana.

Usmál se, trochu omluvně, a posadil se na příď. Přes kolena si položil koženou brašnu a držel ji oběma rukama, jak se drží cizí dítě.

„Kolik si účtujete proti proudu?“

Nikdo se jí na to nikdy nezeptal. Odrazila bidlem od mola a teprve potom jí došlo, že jméno Krupka zná. Bylo vyryté na zadní straně otcových hodinek.`;
const T3 = `Do rána ujeli kus, který by po proudu trval hodinu. Mlýn, který vyhořel, když jí bylo šest, stál na břehu celý a voněl moukou.

Johana přestala veslovat.

„Tohle není mapa,“ řekl Matyáš a rozbalil na lavičce papír, který byl na okrajích ohořelý. Místo cest na něm byly roky. „Tohle je účet. A někdo z naší rodiny ho nezaplatil.“

Z mlýna vyšel chlapec s kbelíkem. Podíval se na ně, na lampu, na Johanu, a kbelík mu vypadl z ruky.

„Tati!“ zavolal přes rameno. „Už je tady zase ta paní!“`;
const S1 = `Pan Rosol držel recepci hotelu Panorama jedenáct zim a za tu dobu si do deníku zapsal čtyři tisíce sto dva hosty. Ke každému jedno slovo. Většinou stačilo.

Paní ze sedmičky měla slovo *spěchá*. Přijela v pondělí, telefon nefungoval od neděle a silnici zavřeli v úterý ráno, takže spěchat nebylo kam.

Ve středu si přišla pro klíč a zeptala se, jestli by se mohla podívat, co si o ní napsal.

„To nejde,“ řekl.

„Já vím,“ usmála se. „Jen jsem chtěla vědět, jestli je to pořád totéž slovo jako minule.“

Pan Rosol nalistoval zpátky. Zima 2014, pokoj sedm. Stejný rukopis, stejné datum. A za jménem slovo, které si nepamatoval, že by kdy napsal: *nepustit*.`;
const html = t => textToHtml(t).replace(/\*(.+?)\*/g, '<em>$1</em>');

export function seed() {
  const b = newBook({ title: 'Proti proudu', subtitle: 'Román z Rákosné', genre: 'Fantasy', color: '#0f6b62', target: 60000, chapterTitle: 'Noc, kdy se řeka obrátila', sceneTitle: 'Na molu', html: html(T1),
    synopsis: 'Jednou v roce teče řeka v Rákosné pozpátku. Převoznice Johana využije tu noc k hledání zmizelého otce a zjistí, že její rodina dluží minulosti víc než jednu cestu.' });
  b.sample = true;
  const s1 = db.scenes.get(b.chapters[0].scenes[0]), s2 = newScene(b.id, 'Muž se suchými botami', html(T2)), s3 = newScene(b.id, 'Mlýn, který vyhořel', html(T3));
  Object.assign(s1, { synopsis: 'Johana čeká na molu a zjistí, že pověst o řece je pravdivá.', state: 'hotovo' });
  Object.assign(s2, { synopsis: 'Do lodi nastoupí Matyáš. Hodinky prozradí spojení s otcem.', state: 'revize' });
  Object.assign(s3, { synopsis: 'První zastávka v minulosti. Chlapec Johanu poznává.', state: 'koncept' });
  b.chapters[0].scenes.push(s2.id);
  b.chapters.push({ id: uid(), title: 'Účet za roky', scenes: [s3.id] });
  b.lastScene = s3.id;

  const card = (type, name, tags, summary, fields) => put('cards', { id: uid(), bookId: b.id, type, name, tags, summary, fields, image: '' });
  const joh = card('postava', 'Johana Vrbová', ['hlavní postava', 'převoznice'], 'Převzala přívoz po otci, který loni v listopadu zmizel na řece.', {
    vzhled: 'Vysoká, ruce od lana samý mozol. Nosí otcův kabát, který jí je velký.', povaha: 'Mluví málo a přesně. Neumí požádat o pomoc.',
    motivace: 'Najít otce, nebo aspoň zjistit, proč se loď vrátila uvázaná.', tajemstvi: 'V noci, kdy otec zmizel, slyšela volání a nešla ven.', vztahy: 'Matyáš: nevěří mu, ale potřebuje jeho mapu.' });
  const mat = card('postava', 'Matyáš Krupka', ['zeměměřič', 'nespolehlivý'], 'Zeměměřič, který místo krajiny mapuje roky. Na blátě nenechává stopy.', {
    vzhled: 'Kolem čtyřicítky, úhledný, vždy suché boty. Kožená brašna.', povaha: 'Zdvořilý až podezřele. Lže jen tím, co vynechá.',
    motivace: 'Splatit rodinný dluh dřív, než přejde na jeho dceru.', tajemstvi: 'Johanin otec si s ním vyměnil místo.', vztahy: 'Johana: cítí vůči ní vinu.' });
  const rak = card('misto', 'Rákosná', ['vesnice', 'řeka'], 'Vesnice u přívozu, kde se o obrácené řece mluví jen v zimě.', { popis: 'Dvacet domů, hospoda, jez a molo. Nejbližší most je půl dne cesty.', atmosfera: 'Mlha, dřevěný kouř, zvuk vody ze všech stran.', historie: 'Mlýn vyhořel před osmnácti lety a nikdo ho neobnovil.' });
  card('predmet', 'Otcovy hodinky', ['klíčový předmět'], 'Kapesní hodinky s vyrytým jménem Krupka. V noc obratu jdou pozpátku.', { popis: 'Stříbrné, prasklé sklíčko, řetízek z rybářského vlasce.', vyznam: 'Důkaz, že se otec s Krupkou znal.' });

  joh.links = [{ to: mat.id, label: 'veze ho proti proudu a nevěří mu' }]; put('cards', joh);
  b.events = [
    { id: uid(), date: 'Před 18 lety', title: 'Požár mlýna', text: 'Mlýn v Rákosné shoří. Mlynářův syn tvrdí, že viděl na řece ženu s lampou.', cards: [rak.id] },
    { id: uid(), date: 'Loni, 11. listopadu', title: 'Otec zmizí na řece', text: 'Loď se vrátí sama, uvázaná, s vesly složenými na dně.', cards: [joh.id, rak.id] },
    { id: uid(), date: 'Noc obratu', title: 'Johana převáží Matyáše', text: 'Řeka se obrátí a Johana poprvé vyplouvá proti proudu.', cards: [joh.id, mat.id] },
  ];
  const n = (x, y, text, color, cardId) => { const o = { id: uid(), x, y, text, color, cardId }; b.maps[0].nodes.push(o); return o.id; };
  const e = (a, z, label = '') => b.maps[0].edges.push({ id: uid(), a, b: z, label });
  const c = n(0, 0, 'Řeka jednou za rok teče pozpátku', 1), j = n(-290, -130, 'Johana Vrbová', 0, joh.id), m = n(290, -130, 'Matyáš Krupka', 0, mat.id);
  const o = n(0, -250, 'Kde je otec?', 2), d = n(290, 130, 'Kdo platí za změněnou minulost?', 3), l = n(-290, 130, 'Žena s lampou u mlýna = Johana?', 3);
  e(c, j); e(c, m); e(j, o, 'hledá'); e(m, o, 'ví víc'); e(c, d); e(c, l); e(l, j);
  put('books', b);

  const st = html(S1);
  put('stories', { ...newStory({ title: 'Jedno slovo pro každého', html: st, words: countWords(htmlText(st)), done: true, elapsed: 754, goal: { type: 'time', value: 15 },
    prompt: { genre: 'Detektivka', items: [
      { key: 'postava', label: 'Postava', text: 'Noční recepční, který si o hostech vede deník' }, { key: 'prostredi', label: 'Prostředí', text: 'Zasněžený horský hotel bez telefonního spojení' },
      { key: 'zapletka', label: 'Zápletka', text: 'Má do rána zjistit, kdo z hostů lže' }, { key: 'twist', label: 'Překážka', text: 'Zločin se stal přesně podle jeho starého románu' }] } }), sample: true });
  [['Město, kde se po smrti dědí sny místo majetku.', ['svět', 'fantasy']], ['Dvě sestry si píšou dopisy, i když bydlí ve stejném domě.', ['postavy']], ['První věta: „Pohřeb začal o dvacet minut dřív, než kdokoli zemřel.“', ['první věta']]]
    .forEach(([text, tags], i) => put('ideas', { id: uid(), text, tags, createdAt: Date.now() - i * 5e7, sample: true }));
  [0, 210, 340, 0, 95, 410, 320, 0, 0, 180, 505, 260, 0, 330, 120, 0, 0, 290, 350, 415].forEach((words, i, a) => words && put('days', { id: dayKey(addDays(new Date(), i - a.length)), words, sample: true }));
}
export const hasSample = () => ['books', 'stories', 'ideas', 'days'].some(s => all(s).some(o => o.sample));
export function removeSample() {
  all('books').filter(b => b.sample).forEach(deleteBook);
  for (const s of ['stories', 'ideas', 'days']) all(s).filter(o => o.sample).forEach(o => del(s, o.id));
}
