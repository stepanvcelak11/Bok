// Projde hlavní funkce v prohlížeči. Spuštění: npm test (potřebuje Playwright)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { serve } from '../tools/serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const server = await serve(0), URL_ = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });

const groups = {
  async 'editor a strom'(p, t) {
    await t.open('knihy'); await p.click('a.book');
    await p.click('.tree-list .scene >> nth=0'); await p.waitForSelector('.prose');
    const before = await t.words();
    await p.locator('.prose').click(); await p.keyboard.press('Control+End'); await p.keyboard.press('Enter');
    await p.keyboard.type('Matyáš "tiše" kývl... a pak--nic', { delay: 5 });
    await p.waitForFunction(() => document.querySelector('.save-state').dataset.state === 'saved' && document.querySelector('.prose').textContent.includes('nic'));
    const txt = await p.locator('.prose').innerText();
    assert.ok(txt.includes('„tiše“') && txt.includes('…') && txt.includes('–'), 'česká typografie: ' + txt.slice(-50));
    await p.waitForFunction(b => parseInt(document.querySelector('.counts b').textContent) > b, before); assert.equal(await p.locator('.mentions button').count() >= 1, true);
    // zkratky a formátování
    await p.keyboard.press('Enter'); await p.keyboard.type('# '); await p.keyboard.type('Nadpis'); assert.equal(await p.locator('.prose h2').innerText(), 'Nadpis');
    await p.keyboard.press('Enter'); await p.keyboard.type('- prvni'); assert.equal(await p.locator('.prose ul li').innerText(), 'prvni');
    await p.keyboard.press('Enter'); await p.keyboard.press('Enter');
    await p.keyboard.type('citace'); await p.click('.toolbar [aria-label=Citace]'); assert.equal(await p.locator('.prose blockquote').innerText(), 'citace');
    await p.click('.toolbar [aria-label=Citace]'); assert.equal(await p.locator('.prose blockquote').count(), 0);
    await p.keyboard.press('Control+b'); await p.keyboard.type(' tlustě'); assert.match(await p.locator('.prose').innerHTML(), /<(b|strong)>[^<]*tlustě/);
    // text přežije okamžité znovunačtení
    await p.keyboard.type(' KONEC'); await p.reload(); await p.waitForSelector('.prose'); assert.ok((await p.locator('.prose').innerText()).includes('KONEC'), 'text po reloadu');
    // přetažení scény za poslední scénu druhé kapitoly
    const row = i => p.locator('.tree-list .scene').nth(i), a = await row(0).boundingBox(), z = await row(2).boundingBox();
    const name = await row(0).locator('.name').innerText();
    await p.mouse.move(a.x + 60, a.y + 15); await p.mouse.down(); await p.mouse.move(a.x + 60, a.y + 40, { steps: 3 }); await p.mouse.move(z.x + 60, z.y + z.height - 3, { steps: 5 }); await p.mouse.up();
    assert.equal(await row(2).locator('.name').innerText(), name, 'přetažení scény');
    // přidání, smazání, vrácení
    await p.click('.tree-foot >> text=Kapitola'); await p.keyboard.type('Třetí'); await p.keyboard.press('Enter');
    await p.waitForFunction(() => !document.querySelector('.rename'), null, { timeout: 2000 }).catch(async e => { throw new Error(await p.evaluate(() => document.activeElement.outerHTML.slice(0, 150) + document.querySelector('.rename').value)); });
    assert.equal(await p.locator('.tree-list .chapter').count(), 3); assert.equal(await p.locator('.tree-list .chapter .name').last().innerText(), 'Třetí');
    await p.locator('.tree-list .chapter').last().hover(); await p.locator('.tree-list .chapter .icon-btn').last().click(); await p.click('.menu .danger');
    assert.equal(await p.locator('.tree-list .chapter').count(), 2); await p.click('.toast button'); assert.equal(await p.locator('.tree-list .chapter').count(), 3);
    // soustředění
    await p.click('[aria-label^="Režim soustředění"]'); assert.equal(await p.locator('#side').isVisible(), false); await p.click('#focus-exit'); assert.equal(await p.locator('#side').isVisible(), true);
    // vložení cizího HTML
    await p.click('.prose'); await p.evaluate(() => { const d = new DataTransfer(); d.setData('text/html', '<p onclick="x()">A <span style="font-weight:700">tučné</span></p><script>window.zle=1</script><p>B<img src=x onerror="window.zle=1"></p>'); document.querySelector('.prose').dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); });
    const html = await p.locator('.prose').innerHTML(); assert.ok(/tučné/.test(html) && !/onclick|img|script/.test(html), html); assert.equal(await p.evaluate(() => window.zle), undefined);
  },
  async 'svět, osa a mapa'(p, t) {
    const id = await t.bookId();
    await t.open(`kniha-${id}-svet`); assert.equal(await p.locator('.card').count(), 4);
    await p.click('text=Nová karta'); await p.click('.menu >> text=Nová postava'); await p.keyboard.type('Eliška Tichá');
    await p.locator('dialog .tag-input input').fill('sestra'); await p.keyboard.press('Enter'); assert.equal(await p.locator('dialog .tag').count(), 1);
    await p.locator('dialog input[type=file]').setInputFiles('icons/icon-512.png'); await p.waitForSelector('dialog .avatar img');
    assert.match(await p.locator('dialog .avatar img').getAttribute('src'), /^data:image/);
    await p.click('dialog >> text=Hotovo'); await p.waitForFunction(() => document.querySelectorAll('.card').length === 5);
    await p.click('.chips >> text=#sestra'); assert.equal(await p.locator('.card').count(), 1);
    await t.open(`kniha-${id}-osa`); const first = () => p.locator('.event h3').first().innerText(), was = await first();
    await p.click('text=Nová událost'); await p.keyboard.type('Epilog'); await p.click('dialog .pick button >> nth=0'); await p.click('dialog >> text=Uložit'); await p.waitForFunction(() => document.querySelectorAll('.event').length === 4);
    const g = await p.locator('.event .grip').first().boundingBox(), e = await p.locator('.event').nth(1).boundingBox();
    await p.mouse.move(g.x + 8, g.y + 8); await p.mouse.down(); await p.mouse.move(g.x + 8, g.y + 40, { steps: 3 }); await p.mouse.move(g.x + 8, e.y + e.height - 10, { steps: 5 }); await p.mouse.up(); assert.notEqual(await first(), was, 'přetažení události');
    await p.click('.segmented >> text=Osa'); assert.equal(await p.locator('.axis .event').count(), 4);
    const x0 = await p.locator('.event .grip').nth(0).boundingBox(), x2 = await p.locator('.event').nth(2).boundingBox(), n0 = await first();
    await p.mouse.move(x0.x + 8, x0.y + 8); await p.mouse.down(); await p.mouse.move(x0.x + 60, x0.y + 8, { steps: 3 }); await p.mouse.move(x2.x + x2.width - 20, x0.y + 8, { steps: 5 }); await p.mouse.up(); assert.equal(await p.locator('.event h3').nth(2).innerText(), n0, 'přetažení na vodorovné ose');
    await t.open(`kniha-${id}-mapa`); const cnt = async () => [await p.locator('.node').count(), await p.locator('.edges g').count()]; assert.deepEqual(await cnt(), [6, 7]);
    const box = await p.locator('.plane').boundingBox();
    await p.mouse.dblclick(box.x + 60, box.y + box.height - 60); await p.keyboard.type('Nový'); await p.keyboard.press('Enter'); assert.deepEqual(await cnt(), [7, 7]);
    const nb = p.locator('.node.sel'), b0 = await nb.boundingBox(); await p.mouse.move(b0.x + 15, b0.y + 20); await p.mouse.down(); await p.mouse.move(b0.x + 95, b0.y - 20, { steps: 4 }); await p.mouse.up(); assert.ok(Math.abs((await nb.boundingBox()).x - b0.x - 80) < 3, 'posun uzlu');
    const port = await p.locator('.node.sel .port').boundingBox(), to = await p.locator('.node', { hasText: 'Kde je otec' }).boundingBox();
    await p.mouse.move(port.x + 12, port.y + 12); await p.mouse.down(); await p.mouse.move(to.x + 30, to.y + 20, { steps: 6 }); await p.mouse.up(); assert.deepEqual(await cnt(), [7, 8]);
    await p.keyboard.press('Delete'); assert.deepEqual(await cnt(), [6, 7]); await p.keyboard.press('Control+z'); assert.deepEqual(await cnt(), [7, 8]);
    await p.waitForTimeout(600); await p.reload(); await p.waitForSelector('.node'); assert.deepEqual(await cnt(), [7, 8], 'mapa po reloadu');
  },
  async 'posilovna a proměna v knihu'(p, t) {
    const db = await p.evaluate(async () => { const m = await import('./js/prompts.js'); const G = (await import('./js/model.js')).GENRES; return m.SLOTS.map(s => [Object.keys(m.PROMPTS[s.key]).join() === G.join(), ...Object.values(m.PROMPTS[s.key]).map(a => new Set(a).size)]); });
    for (const [g, ...n] of db) { assert.ok(g, 'žánry sedí se zadáními'); assert.ok(n.length === 8 && n.every(x => x >= 12)); }
    await t.open('posilovna'); await p.click('.chips >> text=Horor'); const slot = i => p.locator('.slot p').nth(i).innerText();
    await p.locator('.slot [aria-label^=Zamknout]').first().click(); const [a, b] = [await slot(0), await slot(1)]; await p.click('text=Vygenerovat zadání'); assert.equal(await slot(0), a); assert.notEqual(await slot(1), b);
    await p.click('text=Na počet slov'); await p.fill('.custom input', '5'); await p.keyboard.press('Tab'); await p.click('text=Začít psát');
    await p.waitForSelector('.prompt'); assert.ok((await p.locator('.prompt').innerText()).includes(a)); await p.keyboard.type('Jedna dvě tři čtyři pět šest', { delay: 5 });
    await p.waitForSelector('.toast >> text=Cíl splněn'); await p.click('#top >> text=Dokončit'); await p.click('dialog >> text=Proměnit v knihu');
    await p.waitForSelector('.tree-list .chapter'); assert.ok((await p.locator('.prose').innerText()).includes('Jedna dvě')); assert.equal(await p.locator('.tree-list .chapter').count(), 1);
    // odpočet
    await t.open('posilovna'); await p.click('text=Na čas'); await p.click('text=Začít psát'); assert.equal(await p.locator('.time').innerText(), '10:00'); await p.keyboard.type('Start '); await p.waitForFunction(() => /^9:5/.test(document.querySelector('.time').textContent), null, { timeout: 5000 });
    // trezor
    await t.open('napady'); const n = await p.locator('.idea').count(); await p.fill('.idea-form textarea', 'Havran, který lže #postavy #fantasy'); await p.keyboard.press('Enter'); assert.equal(await p.locator('.idea').count(), n + 1); assert.equal(await p.locator('.idea').first().locator('.tag').count(), 2);
    await p.keyboard.press('Control+k'); await p.keyboard.type('havran'); await p.waitForSelector('.results strong >> text=Havran');
  },
  async 'export, záloha a obnova'(p, t) {
    const id = await t.bookId(); await t.open(`kniha-${id}-editor`);
    const dl = async sel => { const [d] = await Promise.all([p.waitForEvent('download'), p.click(sel)]); return [d.suggestedFilename(), fs.readFileSync(await d.path(), 'utf8')]; };
    await p.click('[aria-label="Exportovat knihu"]'); let [name, md] = await dl('dialog >> text=Markdown'); assert.equal(name, 'proti-proudu.md'); assert.ok(md.startsWith('# Proti proudu') && md.includes('## Účet za roky') && md.includes('* * *'));
    await p.click('[aria-label="Exportovat knihu"]'); const [, txt] = await dl('dialog >> text=Prostý text'); assert.ok(txt.includes('Účet za roky') && !txt.includes('##'));
    await p.evaluate(() => { window.print = () => { window.tisk = document.getElementById('print').innerText.length; }; }); await p.click('[aria-label="Exportovat knihu"]'); await p.click('dialog >> text=PDF'); await p.waitForFunction(() => window.tisk > 0);
    const pdf = await p.pdf({ preferCSSPageSize: true }); assert.ok(pdf.length > 20000); if (process.env.PDF) fs.writeFileSync(process.env.PDF, pdf);
    await t.open('nastaveni'); const [, json] = await dl('text=Stáhnout zálohu'); const bak = JSON.parse(json); assert.equal(bak.data.books.length, 1); assert.equal(bak.data.scenes.length, 3);
    bak.data.scenes[0].html += '<img src=x onerror="window.zle=1">';
    await p.click('text=Odstranit ukázková data'); await p.click('dialog >> text="Odstranit"'); await t.open('knihy'); assert.equal(await p.locator('a.book').count(), 0);
    await t.open('nastaveni'); const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('text=Obnovit ze zálohy')]); await fc.setFiles({ name: 'z.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(bak)) }); await p.click('dialog >> text=Přidat k současným'); await p.waitForSelector('text=Data jsou obnovená');
    await t.open('knihy'); assert.equal(await p.locator('a.book').count(), 1); await p.click('a.book'); await p.waitForSelector('.prose'); assert.equal(await p.evaluate(() => window.zle), undefined);
  },
  async 'zvuky, motiv a statistiky'(p, t) {
    const lv = await p.evaluate(async () => { const { SOUNDS } = await import('./js/ambient.js'), { render } = await import('./js/synth.js'); return SOUNDS.map(s => { const [c] = render(s.key, 3); let r = 0, m = 0; for (const x of c) { r += x * x; m = Math.max(m, Math.abs(x)); } return [s.key, Math.sqrt(r / c.length), m]; }); });
    for (const [k, r, m] of lv) assert.ok(r > .015 && r < .2 && m < 1, `${k}: rms ${r}, max ${m}`); console.log('   hlasitosti', lv.map(x => `${x[0]} ${x[1].toFixed(3)}/${x[2].toFixed(2)}`).join(', '));
    await p.click('[aria-label=Kavárna]'); await p.click('[aria-label=Déšť]'); assert.equal(await p.locator('.now').innerText(), 'Déšť + Kavárna'); await p.click('[aria-label="Pozastavit zvuky"]'); await p.waitForSelector('[aria-label="Přehrát zvuky"]');
    await p.click('.mix'); await p.click('.moods >> text=Ranní les'); assert.equal(await p.locator('.mix-list .on').count(), 3); await p.click('.moods >> text=Deštivý večer'); await p.waitForFunction(() => document.querySelector('.now').innerText === 'Tichý klavír + Déšť'); await p.waitForFunction(async () => (await import('./js/ambient.js')).sounding() === 2, null, { timeout: 15000 }); await p.click('.moods >> text=Deštivý večer'); assert.equal(await p.locator('.mix-list .on').count(), 0); await p.click('.mix-list >> text=Ptáci'); await p.click('.mix-list >> text=Jemná melodie'); await p.fill('.own-mood input', 'Moje ráno'); await p.keyboard.press('Enter'); await p.waitForSelector('.moods .mine >> text=Moje ráno'); await p.click('.moods >> text=U moře'); await p.click('.moods .mine'); assert.equal(await p.locator('.mix-list .on').count(), 2); await p.click('.own-mood >> text=Smazat'); assert.equal(await p.locator('.moods .mine').count(), 0); await p.click('.mix-list >> text=Ptáci'); await p.click('.mix-list >> text=Jemná melodie'); await p.keyboard.press('Escape');
    await t.open('nastaveni'); await p.click('text=Tmavý'); assert.equal(await p.evaluate(() => document.documentElement.dataset.mode), 'dark'); await p.waitForTimeout(600); await p.reload(); await p.waitForSelector('body[data-ready]'); assert.equal(await p.evaluate(() => document.documentElement.dataset.mode), 'dark');
    const id = await t.bookId(); await t.open(`kniha-${id}-editor`); await p.click('.prose'); await p.keyboard.type('jedna dva tři '); await p.waitForTimeout(400); await t.open('nastenka'); assert.match(await p.locator('.today .big').innerText(), /^3/); assert.match(await p.locator('.stats').innerText(), /4\s*dny v řadě/);
    await p.keyboard.press('Control+b'); await p.waitForTimeout(300); assert.equal(await p.locator('#side').isVisible(), false);
  },
  async 'osnova, přehled a hledání'(p, t) {
    const id = await t.bookId(), re = x => p.waitForFunction(x, null, { timeout: 4000 });
    await t.open(`kniha-${id}-osnova`); const names = () => p.locator('.scene-card header a').allInnerTexts(); assert.equal((await names()).length, 3);
    const n = await names(), a = await p.locator('.scene-card .grip').nth(0).boundingBox(), z = await p.locator('.scene-card.drop').nth(2).boundingBox();
    await p.mouse.move(a.x + 8, a.y + 14); await p.mouse.down(); await p.mouse.move(a.x + 40, a.y + 40, { steps: 3 }); await p.mouse.move(z.x + z.width - 20, z.y + 80, { steps: 6 }); await p.mouse.up(); assert.deepEqual(await names(), [n[1], n[2], n[0]]);
    await p.locator('.scene-card [aria-label^="Možnosti scény"]').first().click(); await p.click('.menu .danger'); assert.equal((await names()).length, 2); await p.click('.toast button'); await p.waitForTimeout(150); assert.deepEqual(await names(), [n[1], n[2], n[0]], 'vrácení z koše na místo');
    await t.open(`kniha-${id}-prehled`); const d = new Date(); d.setDate(d.getDate() + 99); await p.fill('.deadline input', d.toISOString().slice(0, 10)); await p.waitForSelector('.deadline >> text=slov denně'); assert.equal(await p.locator('.presence tbody tr').count(), 2);
    await t.open(`kniha-${id}-editor`); await p.keyboard.press('Control+h'); await p.fill('dialog input[type=search]', 'řek'); const c = () => p.locator('dialog .results button').count(); const part = await c(); await p.click('dialog >> text=Celá slova'); assert.ok(await c() < part);
    await p.fill('dialog input[type=search]', 'Johana'); assert.ok(await c() >= 4); await p.fill('[aria-label="Nahradit za"]', 'Klára'); await p.click('text=Nahradit vše'); await p.click('dialog >> text="Nahradit"'); await p.waitForSelector('.toast >> text=Nahrazeno');
    await p.keyboard.press('Control+h'); await p.fill('dialog input[type=search]', 'Klára'); assert.ok(await c() >= 4); await p.locator('dialog .results button').first().click(); assert.equal(await p.evaluate(() => String(getSelection())), 'Klára');
    await p.click('[aria-label="Verze textu"]'); await p.waitForSelector('.versions >> text=před nahrazením'); await p.keyboard.press('Escape');
    await t.open(`cteni-${id}`); assert.equal(await p.locator('.prose .ch').count(), 2); await t.open('statistiky'); assert.equal(await p.locator('.vbars button').count(), 30); assert.equal(await p.locator('.badges > div').count(), 12);
    await t.open('knihy'); await p.click('a.book'); await p.click('[aria-label="Další možnosti"]'); await p.click('.menu .danger'); await p.click('dialog >> text="Smazat"'); await p.waitForSelector('.toast >> text=je v koši'); await p.waitForSelector('.cover.add'); assert.equal(await p.locator('a.book').count(), 0); await t.open('kos'); await p.locator('.story >> text=Vrátit').first().click(); await re(() => document.querySelectorAll('.tree-list .scene').length === 3);
  },
  async 'vazby, linky, mapy a rozcvičky'(p, t) {
    const id = await t.bookId(); await t.open(`kniha-${id}-svet`); await p.click('.card >> nth=1'); assert.ok((await p.locator('.link-row').innerText()).includes('Johana')); await p.locator('.link-add select').selectOption({ label: 'Otcovy hodinky' }); await p.fill('.link-add input', 'hledá je'); await p.click('.link-add >> text=Přidat'); assert.equal(await p.locator('.link-row').count(), 2); await p.click('dialog >> text=Hotovo');
    await t.open(`kniha-${id}-osa`); await p.click('.segmented >> text=Linky'); const on = () => p.locator('.lanes [aria-pressed=true]').count(), k = await on(); await p.locator('.lanes [aria-pressed=false]').first().click(); assert.equal(await on(), k + 1);
    await t.open(`kniha-${id}-mapa`); await p.click('.map-pick'); await p.click('.menu >> text=Mapa vztahů'); await p.waitForFunction(() => document.querySelectorAll('.node').length === 3 && document.querySelectorAll('.edges g').length === 2);
    await p.locator('.node').first().click(); await p.keyboard.press('Tab'); await p.keyboard.type('Dítě'); await p.keyboard.press('Enter'); assert.equal(await p.locator('.node').count(), 4); assert.equal(await p.locator('.edges g').count(), 3);
    await p.click('.map-pick'); await p.click('.menu >> text=Hlavní mapa'); await p.waitForFunction(() => document.querySelectorAll('.node').length === 6);
    await t.open('posilovna'); await p.click('text=Přidat vlastní'); await p.fill('dialog input', 'Kostelník se sbírkou'); await p.keyboard.press('Enter'); assert.equal(await p.locator('dialog .link-row').count(), 1); await p.keyboard.press('Escape');
    await p.click('.warm >> text=Tři slova'); await p.waitForSelector('.prompt >> text=Použij všechna'); await t.open('posilovna'); await p.click('text=Přijmout výzvu'); await p.keyboard.type('Něco napíšu.'); await p.waitForTimeout(300); await p.click('#top >> text=Dokončit'); await p.keyboard.press('Escape'); await t.open('posilovna'); await p.waitForSelector('text=Výzva dne je splněná');
  },
  async 'průvodce, cesta a postrčení'(p, t) {
    await t.open('posilovna'); await p.click('.ways .w1'); await p.locator('.guide textarea').fill('Listonoš Emil, který čte cizí dopisy'); await p.keyboard.press('Enter'); await p.locator('.tips button').first().click(); assert.ok(await p.locator('.guide textarea').inputValue());
    for (let i = 0; i < 5; i++) await p.click('.guide-foot .primary'); await p.click('.shapes >> text=Jeden okamžik'); await p.click('.guide-foot .primary'); await p.locator('.lines button').first().click(); await p.click('text=Začít psát s touhle větou');
    await p.waitForSelector('.beats >> text=Rovnou doprostřed'); const len = (await p.locator('.prose').innerText()).length; assert.ok(len > 10); const pr = await p.locator('.prose p').first().boundingBox(), sc = await p.locator('.page-scroll').boundingBox(); assert.ok(pr.y >= sc.y && pr.y < sc.y + sc.height, 'první věta je vidět'); await p.click('text=Další krok'); await p.waitForSelector('.beats >> text=Detail');
    await p.click('[aria-label="Nevím, jak dál"]'); assert.equal(await p.locator('.sparks > div').count(), 4); await p.locator('dialog .chips button').first().click(); await p.keyboard.type('něco'); assert.ok((await p.locator('.prose').innerText()).length > len + 6);
    await p.waitForTimeout(300); await p.click('#top >> text=Dokončit'); await p.click('dialog >> text=Proměnit v knihu'); await p.waitForSelector('.tree-list .scene'); await p.click('.tabs a >> nth=2'); await p.waitForFunction(() => document.querySelectorAll('.card').length === 2, null, { timeout: 5000 });
    await t.open('cesta'); assert.equal(await p.locator('.path li').count(), 10); await p.click('.path .cur >> text="Začít"'); await p.keyboard.type('Vidím strom.'); await p.waitForTimeout(300); await p.click('#top >> text=Dokončit'); await p.click('dialog >> text=Zpět na cestu'); await p.waitForSelector('.path .done');
    await t.open('posilovna'); for (let i = 0; i < 6; i++) { await p.locator('.workshop .chips button').nth(i).click(); const v = await p.locator('.tool-out p').innerText(); assert.ok(v.length > 3 && !/undefined|\[object/.test(v), v); }
  },
  async 'obálky, příběhy, rychlý nápad a cíl'(p, t) {
    await t.open('knihy'); assert.equal(await p.locator('.book .art').count(), 1); const id = await t.bookId(); await t.open(`kniha-${id}-editor`);
    await p.click('.prose'); await p.keyboard.press('Control+j'); await p.locator('dialog textarea').fill('Kočka ví víc #tajemství'); await p.keyboard.press('Enter'); await p.waitForSelector('.toast >> text=v bezpečí'); await p.waitForFunction(() => !document.querySelector('dialog'), null, { timeout: 4000 }); await t.open('nastenka'); await p.keyboard.press('Control+j'); await p.locator('dialog textarea').fill('Druhý postřeh'); await p.keyboard.press('Enter'); await p.waitForSelector('#view .idea >> text=Druhý postřeh'); await t.open('napady'); await p.waitForSelector('.idea >> text=Kočka ví víc');
    await t.open('knihy'); await p.click('#top >> text=Nová kniha'); await p.locator('dialog input').first().fill('Zkouška'); await p.locator('dialog select').selectOption('Horor'); assert.equal(await p.locator('.arts [aria-checked=true]').getAttribute('aria-label'), 'Dveře'); await p.click('.arts [aria-label=Květy]'); await p.click('dialog >> text=Založit knihu'); await p.waitForSelector('.prose'); assert.equal(await p.evaluate(async () => (await import('./js/store.js')).all('books').find(b => b.title === 'Zkouška').art), 'kvety');
    await p.evaluate(async () => (await import('./js/store.js')).setSetting({ goal: 3 })); await p.click('.prose'); await p.keyboard.type('jedna dva tři čtyři '); await p.waitForSelector('.toast >> text=Denní cíl'); 
    await t.open('pribehy'); assert.equal(await p.locator('.scard').count(), 1); await p.click('.filter >> text=Hotové'); const done = await p.locator('.scard').count(); await p.click('.filter >> text=Rozepsané'); assert.equal(done + await p.locator('.scard').count(), 1);
  },
  async 'korektura'(p, t) {
    const bad = await p.evaluate(async () => { const { check } = await import('./js/proof.js'); const f = x => check([x]).filter(y => y.group !== 'styl').map(y => y.kind + ':' + (y.fix ?? '')); return {
      typo: f('Chtěl, aby jsme přišli. Vyjímka potvrdí  pravidlo ,opravdu.'), dva: f('Šel do do lesa.Vrátil se...'), carka: f('Věděl že přijde.'), ok: f('Řekl, že přijde, i když pršelo. „Ne ne,“ zašeptala, např. když se bála, a že tam byla tma. Možná že ano… Dům č. 5 stál.') }; });
    assert.deepEqual(bad.typo, ['Pravopis:abychom', 'Pravopis:Výjimka', 'Mezery: ', 'Mezery:,']); assert.deepEqual(bad.dva, ['Slovo dvakrát:do', 'Mezery:. ', 'Typografie:…']); assert.deepEqual(bad.carka, ['Čárka:, že']); assert.deepEqual(bad.ok, []);
    const id = await t.bookId(); await t.open(`kniha-${id}-editor`); await p.click('.prose'); await p.keyboard.press('Control+End'); await p.keyboard.press('Enter'); await p.keyboard.insertText('Přišel přišel aby jsme zapoměli. Věděl že prší.'); await p.waitForTimeout(250);
    const txt = () => p.locator('.prose').innerText(); await p.click('[aria-label="Korektura (F7)"]'); assert.equal(await p.locator('.proof-list article').count(), 3); await p.click('text=Opravit najednou (2)'); await p.waitForSelector('.toast >> text=Opraveno'); assert.ok((await txt()).includes('Přišel přišel abychom zapomněli.'));
    await p.click('.proof .chips >> text=Čárky'); await p.locator('.proof-list >> text=Opravit').first().click(); await p.click('.proof-list >> text=Opravit'); assert.ok((await txt()).includes('přišel, abychom zapomněli. Věděl, že prší.')); await p.click('text=Vrátit opravy'); assert.ok((await txt()).includes('aby jsme zapoměli. Věděl že')); await p.click('.proof .chips >> text=Chyby'); await p.locator('.proof-list >> text=Ukázat').nth(1).click(); assert.equal(await p.evaluate(() => String(getSelection())), 'aby jsme');
    await p.keyboard.press('F7'); await p.locator('.proof-list >> text=Nechat být').first().click(); assert.equal(await p.locator('.proof-list article').count(), 2); await p.click('.proof-list >> text=Opravit'); await p.click('.proof >> text=Hotovo'); await p.waitForTimeout(500); await p.reload(); await p.waitForSelector('.prose'); assert.ok((await txt()).includes('Přišel přišel abychom'));
  },
  async 'korektura neopravuje správné tvary'(p, t) {
    const n = await p.evaluate(async () => (await import('./js/proof.js')).check(['Mluvil rozumněji než jindy a rozumnější nápad neměl nikdo.', 'Vlála tam standarta a pod standartou stál bez tak velkých bot.', '„Dyť to říkám,“ zabručel. Karel XIV. byl z ničeho nic pryč.', 'V celku to dávalo smysl, i po částech.']).filter(x => x.group === 'chyby').map(x => x.msg)); assert.deepEqual(n, []);
    // opravy v textu rozděleném na víc uzlů
    await t.open(`kniha-${await t.bookId()}-editor`); await p.evaluate(() => { const e = document.querySelector('.prose'); e.innerHTML = '<p></p>'; const q = e.firstChild; q.append('Aby jsme  šli', ' domů , musíme', ' jít  hned . ', 'Bylo  to tak.'); const b = document.createElement('b'); b.textContent = ' Vyjímka  je tu.'; q.append(b); e.dispatchEvent(new InputEvent('input', { bubbles: true })); }); await p.waitForTimeout(300);
    await p.keyboard.press('F7'); await p.click('text=Opravit najednou'); assert.equal((await p.locator('.prose').innerText()).trim(), 'Abychom šli domů, musíme jít hned. Bylo to tak. Výjimka je tu.');
  },
  async 'sprint, sbírka a nápověda'(p, t) {
    const id = await t.bookId(); await t.open(`kniha-${id}-editor`); await p.click('[aria-label="Sprint na čas nebo slova"]'); await p.click('dialog >> text=Na počet slov'); await p.click('dialog >> text=100 slov'); await p.click('dialog >> text=Začít psát');
    await p.waitForSelector('.meter.book-sprint >> text=0 z 100 slov'); await p.keyboard.press('Control+End'); await p.keyboard.type(' jedna dvě tři'); await p.waitForSelector('.meter.book-sprint >> text=3 z 100 slov');
    await p.locator('.row.scene').first().click(); await p.waitForSelector('.meter.book-sprint >> text=3 z 100 slov'); await p.click('.prose'); await p.keyboard.press('Control+End'); await p.evaluate(() => document.execCommand('insertText', false, ' slovo'.repeat(98))); await p.waitForSelector('.toast >> text=Sprint splněn: 101 slov'); assert.equal(await p.locator('.meter.book-sprint').isVisible(), false);
    await p.evaluate(async () => { const m = await import('./js/model.js'); m.newStory({ title: 'Druhá', html: '<p>Ahoj světe.</p>', words: 2 }); }); await t.open('pribehy'); const n = await p.locator('.scard').count(); await p.click('text=Sestavit sbírku'); const off = p.locator('.pick-list [aria-pressed=false]'); while (await off.count()) await off.first().click(); await p.fill('dialog input', 'Moje sbírka'); await p.click('dialog >> text=Sestavit >> nth=-1');
    await p.waitForFunction(k => location.hash.endsWith('osnova') && document.querySelectorAll('.tree-list, .ol-ch, section').length >= 0 && document.body.innerText.includes('Druhá'), n); assert.equal(await p.evaluate(async () => (await import('./js/store.js')).all('books').find(b => b.title === 'Moje sbírka').chapters.length), n); await t.open('pribehy'); assert.equal(await p.locator('.scard').count(), n, 'příběhy zůstaly');
    await t.open('napoveda'); const q = p.locator('.help details'); assert.ok(await q.count() > 12); await p.click('text=Nevím, o čem psát'); await p.click('text=Otevřít průvodce'); await p.waitForFunction(() => location.hash.startsWith('#pruvodce'));
  },
  async 'rozhovor, obrázek a dvojice nápadů'(p, t) {
    const id = await t.bookId(); await t.open(`kniha-${id}-svet`); await p.click('.card >> text=Johana'); await p.click('text=Začít rozhovor'); const ask = p.locator('.interview .ask'), q = await ask.innerText(); await p.fill('.interview textarea', 'Protože jsem to slíbila.'); await p.click('text=Další otázka'); assert.notEqual(await ask.innerText(), q); await p.fill('.interview textarea', 'Druhá odpověď'); await p.keyboard.press('Escape');
    await p.waitForFunction(() => [...document.querySelectorAll('.card-edit textarea')].filter(x => /slíbila|Druhá/.test(x.value)).length === 2); assert.equal(await p.evaluate(async x => (await import('./js/store.js')).all('cards').find(c => c.extra?.some(y => y.name === x)).extra.length, q), 2); await p.keyboard.press('Escape');
    await t.open(`kniha-${id}-editor`); await p.click('.prose'); await p.keyboard.press('Control+Home'); await p.keyboard.press('Shift+End'); const sel = await p.evaluate(() => String(getSelection()).trim()); assert.ok(sel.length > 5); await p.click('#top [aria-label="Další možnosti"]'); await p.click('text=Úryvek jako obrázek'); assert.equal(await p.locator('.quote textarea').inputValue(), sel); await p.click('.quote >> text=Čtverec'); assert.deepEqual(await p.evaluate(() => { const c = document.querySelector('.quote canvas'); return [c.width, c.height]; }), [1080, 1080]);
    await p.fill('.quote textarea', 'dlouhá slova v textu '.repeat(33)); const [d] = await Promise.all([p.waitForEvent('download'), p.click('text=Uložit obrázek')]); assert.equal(d.suggestedFilename(), 'uryvek.png'); await p.keyboard.press('Escape');
    await t.open('napady'); await p.click('text=Spojit dva'); assert.equal(await p.locator('.pair-ideas blockquote').count(), 2); await p.click('text=Jiná dvojice'); await p.click('text=Psát na 10 minut'); await p.waitForSelector('.prompt-items >> text=Druhý');
    await t.open(`kniha-${id}-osnova`); const n = await p.locator('.lane').count(); await p.locator('[aria-label^="Možnosti kapitoly"]').first().click(); await p.click('text=Smazat kapitolu'); assert.equal(await p.locator('.lane').count(), n - 1); await p.click('.toast >> text=Vrátit'); await p.waitForFunction(k => document.querySelectorAll('.lane').length === k, n);
  },
  async 'bezpečí dat'(p, t) {
    const id = await t.bookId(); await t.open(`kniha-${id}-editor`); await p.click('.prose'); await p.keyboard.press('Control+End');
    // systém odpojí databázi za běhu
    await p.evaluate(() => { const o = IDBDatabase.prototype.transaction; let n = 0; IDBDatabase.prototype.transaction = function (...a) { if (!n++) { this.close(); } return o.apply(this, a); }; });
    await p.keyboard.type(' Po výpadku.'); await p.waitForTimeout(900); assert.equal(await p.locator('.save-state').innerText(), 'Uloženo');
    // velké smazání nechá verzi
    await p.keyboard.press('Control+a'); await p.keyboard.press('Delete'); await p.waitForTimeout(300); await p.click('[aria-label="Verze textu"]'); await p.waitForSelector('.versions >> text=před velkým smazáním'); await p.locator('.versions summary').first().click(); await p.locator('.versions >> text=Obnovit tuto verzi').first().click(); await p.waitForFunction(() => document.querySelector('.prose').innerText.includes('Po výpadku.'));
    await p.waitForTimeout(700); await p.reload(); await p.waitForSelector('.prose'); assert.ok((await p.locator('.prose').innerText()).includes('Po výpadku.'));
    // plné úložiště: text přežije v žurnálu
    await p.evaluate(() => { IDBDatabase.prototype.transaction = () => { throw new DOMException('plno', 'QuotaExceededError'); }; console.error = () => {}; });
    await p.click('.prose'); await p.keyboard.press('Control+End'); await p.keyboard.type(' Plný disk.'); await p.waitForSelector('.save-state >> text=Neuloženo'); await p.reload(); await p.waitForSelector('.prose'); assert.ok((await p.locator('.prose').innerText()).includes('Plný disk.'));
    // rozbitý záznam neshodí aplikaci
    await p.evaluate(async x => { const m = await import('./js/store.js'); m.get('books', x).chapters = null; console.error = () => {}; location.hash = 'napady'; await new Promise(r => setTimeout(r, 200)); location.hash = 'knihy'; }, id); await p.waitForSelector('text=nepodařilo otevřít'); await p.click('text=Na nástěnku').catch(() => {}); await t.open('napady'); await p.waitForSelector('.idea');
  },
  async 'nedostupné úložiště'(p) {
    await p.waitForTimeout(600); await p.addInitScript(() => { indexedDB.open = () => { throw new Error('nejde'); }; console.error = () => {}; }); await p.reload(); await p.waitForSelector('text=Úložiště teď neodpovídá'); assert.equal(await p.locator('body[data-ready]').count(), 0);
  },
  async 'Word, e-kniha a import'(p, t) {
    const id = await t.bookId(); await t.open(`kniha-${id}-editor`); const out = {};
    for (const [k, b] of [['docx', 'Word'], ['epub', 'E-kniha']]) { await p.click('[aria-label="Exportovat knihu"]'); const [d] = await Promise.all([p.waitForEvent('download'), p.click(`dialog >> text="${b}"`)]); out[k] = fs.readFileSync(await d.path()); if (process.env.OUT) fs.writeFileSync(`${process.env.OUT}/kniha.${k}`, out[k]); }
    const load = async (name, buffer) => { await t.open('knihy'); const [f] = await Promise.all([p.waitForEvent('filechooser'), p.click('#top >> text=Načíst rukopis')]); await f.setFiles({ name, mimeType: 'application/octet-stream', buffer }); await p.waitForSelector('.tree-list .scene'); return [await p.locator('.tree-list .chapter .name').allInnerTexts(), await p.locator('.tree-list .scene').count(), await p.locator('.prose').innerText()]; };
    let [ch, sc, tx] = await load('zpet.docx', out.docx); assert.deepEqual(ch, ['Noc, kdy se řeka obrátila', 'Účet za roky']); assert.equal(sc, 3); assert.ok(tx.startsWith('Řeka se obrátila'));
    [ch, sc] = await load('a.md', Buffer.from('# Dílo\n\n## První\n\nText *kurzíva* a **tučné**.\n\n* * *\n\nDruhá scéna.\n\n## Druhá\n\n- a\n- b\n')); assert.deepEqual(ch, ['První', 'Druhá']); assert.equal(sc, 3); assert.equal(await p.locator('.prose em').innerText(), 'kurzíva');
    [ch] = await load('b.txt', Buffer.from('Kapitola 1\n\nAhoj sv\xecte.\n\nKapitola 2\n\nKonec.', 'latin1')); assert.deepEqual(ch, ['Kapitola 1', 'Kapitola 2']); assert.ok((await p.locator('.prose').innerText()).includes('světe'));
  },
};
const offline = async () => {
  const ctx = await browser.newContext(), p = await ctx.newPage(); await p.goto(URL_); await p.waitForSelector('body[data-ready]');
  await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForFunction(() => navigator.serviceWorker.controller);
  await ctx.setOffline(true); await p.reload(); await p.waitForSelector('body[data-ready]'); await p.goto(URL_ + '#posilovna'); await p.click('text=Vygenerovat zadání');
  assert.equal(await p.evaluate(() => document.fonts.load('16px Lora', 'ř').then(f => f.length > 0)), true);
  const m = await (await ctx.newCDPSession(p)).send('Page.getInstallabilityErrors'); const errs = m.installabilityErrors.filter(e => e.errorId !== 'in-incognito'); assert.deepEqual(errs, []); await ctx.close();
};
const run = async (name, fn) => {
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 860 }, serviceWorkers: 'block', acceptDownloads: true }), p = await ctx.newPage(), errors = [];
  p.setDefaultTimeout(8000); p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await p.goto(URL_); await p.waitForSelector('body[data-ready]');
  const t = { open: async h => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(120); }, words: () => p.locator('.counts b').innerText().then(x => parseInt(x)), bookId: () => p.evaluate(async () => (await import('./js/store.js')).all('books')[0].id) };
  await fn(p, t); assert.deepEqual(errors, []); await ctx.close();
};
const jobs = [...Object.entries(groups).map(([n, f]) => [n, () => run(n, f)]), ['offline a instalace', offline]];
const res = await Promise.all(jobs.map(([n, f]) => f().then(() => [n], e => [n, e])));
for (const [n, e] of res) console.log(e ? `✗ ${n}\n${e.stack}` : `✓ ${n}`);
await browser.close(); server.close(); process.exit(res.some(r => r[1]) ? 1 : 0);
