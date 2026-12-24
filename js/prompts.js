/**
 * Databáze zadání pro generátor. Chceš-li přidat vlastní, stačí připsat řádek.
 * Struktura: PROMPTS[prvek][žánr] = [texty]
 */
export const SLOTS = [
  { key: 'postava', label: 'Postava', icon: 'user' },
  { key: 'prostredi', label: 'Prostředí', icon: 'map-pin' },
  { key: 'zapletka', label: 'Zápletka', icon: 'target' },
  { key: 'twist', label: 'Překážka', icon: 'shapes' },
];

export const PROMPTS = {
  postava: {
    'Fantasy': [
      'Vyhořelá čarodějka, která už umí jediné kouzlo',
      'Kovář, jehož meče odmítají zabíjet',
      'Královský ochutnavač jedů, kterému chutná čím dál víc věcí',
      'Mladá dračí lékařka s alergií na šupiny',
      'Převozník, který si pamatuje každého mrtvého pasažéra',
      'Učeň alchymisty, který tajně neumí číst',
      'Poslední strážkyně hranice, na kterou všichni zapomněli',
    ],
    'Sci-Fi': [
      'Údržbář orbitální stanice těsně před důchodem',
      'Překladatelka z jazyka, kterým mluví jediný mimozemšťan',
      'Android, který se živí jako truchlící na pohřbech',
      'Pilotka nákladní lodi, co dvacet let nebyla na pevné zemi',
      'Archivář smazaných vzpomínek',
      'Klon, který právě potkal svůj originál',
      'Botanička pěstující poslední jabloň ve sluneční soustavě',
    ],
    'Detektivka': [
      'Penzionovaná soudní zapisovatelka s dokonalou pamětí',
      'Detektiv, který se bojí mrtvých',
      'Noční recepční, který si o hostech vede deník',
      'Padělatelka obrazů najatá policií',
      'Venkovský listonoš, co ví o všech všechno',
      'Mladý patolog, kterému nikdo nevěří závěr pitvy',
      'Pojišťovací likvidátorka, která neumí nechat věc být',
    ],
    'Horor': [
      'Hrobník, který v noci počítá hroby',
      'Matka, která si je jistá, že jí někdo vyměnil dítě',
      'Restaurátorka kostelních maleb',
      'Student, jenž si levně pronajal podkroví',
      'Rozhlasový moderátor noční směny',
      'Dvojče, které přežilo',
      'Opatrovnice stařeny, která nikdy nespí',
    ],
    'Drama': [
      'Bývalý klavírista s ochrnutou rukou',
      'Učitelka, která se vrací na školu, odkud ji vyhodili',
      'Otec, jenž po deseti letech vychází z vězení',
      'Dcera, která zdědila rodinné hospodářství i s dluhy',
      'Zdravotní sestra po poslední noční směně',
      'Emigrant, který se vrací na pohřeb bratra',
      'Trenér, jehož nejlepší svěřenec právě skončil',
    ],
    'Romance': [
      'Svatební fotografka, která na lásku nevěří',
      'Knihovník, který do vrácených knih vkládá vzkazy',
      'Ovdovělý cukrář s receptem, který nikomu neukáže',
      'Průvodkyně po městě, ze kterého chce odjet',
      'Autor cizích milostných dopisů',
      'Veterinářka, která právě zrušila zásnuby',
      'Hodinář, který všude chodí pozdě',
    ],
  },
  prostredi: {
    'Fantasy': [
      'Tržiště, kde se platí vzpomínkami',
      'Hrad postavený na hřbetě spícího obra',
      'Les, v němž stromy rostou kořeny vzhůru',
      'Přístav pro lodě plující po mlze',
      'Klášter, kde se opisují knihy, které ještě nikdo nenapsal',
      'Hornické město pod zamrzlým jezerem',
      'Hostinec na křižovatce tří světů',
    ],
    'Sci-Fi': [
      'Kolonie na Marsu, kde už třetí den nevychází signál ze Země',
      'Zatopená Praha roku 2190',
      'Loď, která letí o sto let déle, než měla',
      'Podzemní skleník pod povrchem Europy',
      'Město, kde se počasí kupuje na příděl',
      'Opuštěná těžební plošina v pásu asteroidů',
      'Čekárna před branou pro cesty časem',
    ],
    'Detektivka': [
      'Zasněžený horský hotel bez telefonního spojení',
      'Zákulisí divadla v den premiéry',
      'Lázeňské město na konci sezony',
      'Noční rychlík z Košic do Prahy',
      'Aukční síň krátce po zavírací době',
      'Vinný sklep na jižní Moravě během vinobraní',
      'Panelák, kde o půlnoci vypadl proud',
    ],
    'Horor': [
      'Opuštěné sanatorium v Jeseníkách',
      'Dům, ve kterém je o jedny dveře víc než včera',
      'Vesnice, kde nikdo nesvítí po setmění',
      'Zatopený lom s kostelní věží na dně',
      'Sklep pod starou školou',
      'Lesní tábor mimo sezonu',
      'Výtah, který zastavuje v patře, jež neexistuje',
    ],
    'Drama': [
      'Kuchyně, kde se rodina sešla poprvé po sedmi letech',
      'Nemocniční chodba ve tři ráno',
      'Pohraniční městečko, ze kterého odešla poslední fabrika',
      'Vyklizený byt po babičce',
      'Benzinka u dálnice na Štědrý den',
      'Zkušebna krachujícího orchestru',
      'Vesnická hospoda v den, kdy zavírá navždy',
    ],
    'Romance': [
      'Malé knihkupectví, kterému zatéká střecha',
      'Noční trajekt mezi dvěma ostrovy',
      'Taneční kurz pro úplné začátečníky',
      'Zahrádkářská kolonie na okraji města',
      'Letiště během sněhové bouře',
      'Kavárna, kde si hosté půjčují deštníky',
      'Chata, kterou omylem pronajali dvěma lidem najednou',
    ],
  },
  zapletka: {
    'Fantasy': [
      'Musí do úplňku vrátit ukradené jméno',
      'Má doprovodit dědice trůnu, který vládnout nechce',
      'Hledá poslední ingredienci lektvaru na zapomnění',
      'Snaží se zrušit smlouvu, kterou podepsal jeho předek',
      'Potřebuje přesvědčit draka, aby se přestěhoval',
      'Chce zastavit válku jediným falešným proroctvím',
      'Musí opravit hvězdu, která spadla do studny',
    ],
    'Sci-Fi': [
      'Musí rozluštit zprávu dřív, než ji vojáci smažou',
      'Snaží se propašovat na palubu zakázané semínko',
      'Hledá člověka, který podle databáze nikdy neexistoval',
      'Má vypnout umělou inteligenci, která ho vychovala',
      'Potřebuje opravit motor z dílů vlastního skafandru',
      'Chce poslat jedinou větu do minulosti',
      'Pátrá po tom, kdo krade lidem sny',
    ],
    'Detektivka': [
      'Musí najít svědka, který se přiznal k cizímu zločinu',
      'Vyšetřuje krádež něčeho, co nikdo nepostrádá',
      'Snaží se dokázat, že sebevražda nebyla sebevražda',
      'Má do rána zjistit, kdo z hostů lže',
      'Pátrá po odesílateli anonymních pohlednic',
      'Chce očistit jméno člověka, kterého sám poslal do vězení',
      'Musí najít ztracenou stránku závěti',
    ],
    'Horor': [
      'Musí v domě vydržet do svítání',
      'Pátrá po tom, kdo mu každou noc přestavuje nábytek',
      'Chce pohřbít něco, co se stále vrací',
      'Snaží se zjistit, komu patří hlas v dětské chůvičce',
      'Hledá sourozence, na kterého si nikdo jiný nepamatuje',
      'Potřebuje dokončit obřad, který začal někdo jiný',
      'Má spálit deník, aniž by ho četl',
    ],
    'Drama': [
      'Chce se omluvit, než bude pozdě',
      'Musí se rozhodnout, zda prodat dům, kde vyrostl',
      'Hledá odvahu říct rodině pravdu o své nemoci',
      'Snaží se naposledy postavit na jeviště',
      'Má předat dopis, který měl doručit před dvaceti lety',
      'Potřebuje odpustit člověku, který o odpuštění nestojí',
      'Bojuje o právo vídat vlastní dítě',
    ],
    'Romance': [
      'Hledá majitele nalezeného milostného dopisu',
      'Musí týden předstírat, že je zasnoubený',
      'Chce získat zpět lásku, kterou sám odmítl',
      'Má uspořádat svatbu své první lásce',
      'Snaží se zjistit, kdo mu každý pátek posílá květiny',
      'Potřebuje se naučit tančit do soboty',
      'Domluvil si schůzku naslepo se svým největším soupeřem',
    ],
  },
  twist: {
    'Fantasy': [
      'Každé použité kouzlo ho připraví o jeden rok života',
      'Jeho průvodce je ve skutečnosti ten, koho hledá',
      'Pravdu smí říct jen jednou denně',
      'Proroctví mluví o někom jiném',
      'Magie přestává fungovat, kdykoli prší',
      'Nepřítel nabídne přesně to, po čem hrdina celý život touží',
      'Kouzelný předmět má vlastní názor a hodně mluví',
    ],
    'Sci-Fi': [
      'Kyslík vystačí jen na čtyři hodiny',
      'Všechno se to už jednou stalo a on si to začíná pamatovat',
      'Palubní počítač lže, aby ho ochránil',
      'Zpráva, kterou luští, je od něj samotného',
      'Záchranná loď přiletí, ale nikdo na palubě není člověk',
      'Jeho vzpomínky patří někomu jinému',
      'Gravitace se každou hodinu o něco zesílí',
    ],
    'Detektivka': [
      'Všechny stopy ukazují na něj samotného',
      'Oběť se objeví živá na vlastním pohřbu',
      'Jediný svědek mluví jen v hádankách',
      'Pachatel ho o pomoc požádal jako první',
      'Klíčový důkaz zmizel z uzamčené místnosti',
      'Někdo blízký ví víc, než přiznává',
      'Zločin se stal přesně podle jeho starého románu',
    ],
    'Horor': [
      'V zrcadle se vše odehrává o minutu dřív',
      'Ten, kdo ho varuje, je už deset let mrtvý',
      'Každé ráno chybí jeden člověk a nikdo si toho nevšiml',
      'Dveře se dají otevřít jen zvenčí',
      'Nesmí usnout, jinak to začne znovu',
      'To, čeho se bojí, se bojí ještě víc něčeho jiného',
      'Na starých fotografiích domu je vidět on sám',
    ],
    'Drama': [
      'Dozví se tajemství, které mělo zůstat pohřbené',
      'Jediný člověk, který může pomoct, je ten, komu ublížil',
      'Pravda by zničila někoho nevinného',
      'Zbývá mu méně času, než si myslel',
      'Ostatní si ty události pamatují úplně jinak',
      'Dostane nabídku, kterou nejde odmítnout ani přijmout',
      'Ukáže se, že celou dobu chránil nesprávnou osobu',
    ],
    'Romance': [
      'Ten druhý zítra navždy odlétá',
      'Oba si omylem vyměnili telefony',
      'Zamiluje se do člověka, kterého měl jen vyzpovídat',
      'Jejich rodiny spolu třicet let nemluví',
      'Milostné dopisy psal ve skutečnosti někdo třetí',
      'Musí spolu strávit noc v zamčeném obchodním domě',
      'Jeden z nich si jejich první setkání nepamatuje',
    ],
  },
};

/** Dobrovolná omezení – posilovací závaží navíc. */
export const LIMITS = [
  'Nepoužij ani jedno přídavné jméno',
  'Celý text je jeden dialog',
  'Piš ve druhé osobě',
  'Příběh se odehraje během jediné minuty',
  'Začni poslední větou příběhu',
  'V každém odstavci musí být nějaký zvuk',
  'Hlavní postava nesmí promluvit',
  'Vypravěč lže',
  'Žádná věta nesmí být delší než osm slov',
  'Zapoj všech pět smyslů',
  'Piš v přítomném čase',
  'Vyprávěj očima předmětu',
  'Nikde neprozraď jméno postavy',
  'Musí se objevit deštník, klíč a pomeranč',
  'Vyprávěj pozpátku',
  'Napiš to jako dopis',
];

const pickN = (a, n) => { const c = [...a], o = []; while (o.length < n) o.push(c.splice(Math.floor(Math.random() * c.length), 1)[0]); return o; };
const NOUNS = ['klíč', 'mlha', 'housle', 'slepice', 'výtah', 'jizva', 'pomeranč', 'maják', 'účtenka', 'kabát', 'studna', 'telegram', 'vosk', 'most', 'sýkora', 'zub', 'kompas', 'prádlo', 'komín', 'sůl', 'zrcadlo', 'autobus', 'náušnice', 'led', 'kniha', 'popel', 'kolotoč', 'lžíce', 'provaz', 'svíčka'];
const FIRST = ['Když se probudila, chyběly v domě všechny dveře.', 'Dopis přišel o třicet let později.', 'Nikdo z nás nechtěl být ten, kdo to řekne nahlas.', 'Děda vždycky tvrdil, že moře umí lhát.', 'Ve výtahu bylo pět lidí, ale jen čtyři stíny.', 'Poslední vlak odjel přesně na čas a beze mě.', 'Marta si koupila rakev ve slevě.', 'Toho rána přestali ptáci zpívat uprostřed písně.', 'Byl to dobrý plán, dokud někdo nepřinesl kozu.', 'Podepsal to, aniž by si všiml data.'];
/** Krátké rozcvičky. make() doplní proměnlivou část zadání. */
export const WARMUPS = [
  { name: 'Tři slova', minutes: 5, about: 'Spoj tři náhodná slova do jednoho příběhu.', make: () => `Použij všechna tři slova: ${pickN(NOUNS, 3).join(', ')}.` },
  { name: 'První věta', minutes: 10, about: 'Začátek máš hotový, pokračuj.', make: () => `Začni větou: „${pickN(FIRST, 1)[0]}“` },
  { name: 'Pět smyslů', minutes: 5, about: 'Popiš místo, aniž bys ho pojmenoval.', make: () => `${pickN(['Nádražní čekárna', 'Kuchyně po oslavě', 'Les po dešti', 'Školní tělocvična', 'Noční nemocnice', 'Půda starého domu'], 1)[0]}. Zrak smíš použít jen jednou.` },
  { name: 'Jen dialog', minutes: 10, about: 'Dva hlasy, žádný vypravěč.', make: () => pickN(['Rozcházejí se, ale ani jeden to neřekne.', 'Jeden z nich ví, že je ten druhý odposloucháván.', 'Dohadují se o skříni, jde o něco jiného.', 'Zloděj a majitel bytu čekají na výtah.'], 1)[0] },
  { name: 'Volné psaní', minutes: 5, about: 'Piš bez zastavení cokoli, co tě napadne.', make: () => 'Nezastavuj se. Když nevíš, piš „nevím“, dokud nepřijde další věta.', forward: true },
  { name: 'Pohled věci', minutes: 5, about: 'Vypravěčem je předmět.', make: () => `Vypráví ${pickN(['deštník zapomenutý v tramvaji', 'budík před zkouškou', 'lavička v parku', 'poslední sirka v krabičce', 'svatební prsten v zastavárně'], 1)[0]}.` },
  { name: 'Výslech postavy', minutes: 10, about: 'Zeptej se své postavy na to, co tají.', make: () => `Odpověz jejím hlasem: ${pickN(['Za co ses naposledy styděla?', 'Komu dlužíš omluvu?', 'Co máš v kapse a proč?', 'Čeho by ses nevzdala ani za život?'], 1)[0]}` },
  { name: 'Přepiš to', minutes: 10, about: 'Jedna událost, dva pohledy.', make: () => `${pickN(['Rozbitá váza', 'Zmeškaný autobus', 'Rodinná večeře', 'Srážka dvou kol'], 1)[0]}. Nejdřív očima viníka, potom očima svědka.` },
];
/** Výzva dne: pro stejné datum vyjde vždy stejná. */
export function daily(day) {
  let n = [...day].reduce((x, c) => (x * 33 + c.charCodeAt(0)) >>> 0, 5381); const at = a => { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; return a[Math.floor(n / 4294967296 * a.length)]; };
  return { name: 'Výzva dne', genre: 'Mix', items: SLOTS.map(s => ({ key: s.key, label: s.label, text: at(Object.values(PROMPTS[s.key]).flat()) })), limit: at(LIMITS) };
}

export const promptCount = () => SLOTS.reduce((n, s) => n + Object.values(PROMPTS[s.key]).flat().length, 0);

/** Vylosuje text pro daný prvek; genre 'Mix' losuje ze všech žánrů, avoid = co neopakovat. */
export function draw(slot, genre, avoid, own = []) {
  const pool = [...(genre === 'Mix' ? Object.values(PROMPTS[slot]).flat() : PROMPTS[slot][genre]), ...own.filter(o => o.slot === slot && (genre === 'Mix' || o.genre === 'Mix' || o.genre === genre)).map(o => o.text)].filter(t => t !== avoid);
  return pool[Math.floor(Math.random() * pool.length)];
}
