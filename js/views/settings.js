import { h, when } from '../util.js';
import { settings, setSetting, importAll, wipe, flush, exportAll } from '../store.js';
import { cleanRecord } from '../model.js';
import { hasSample, removeSample } from '../sample.js';
import { backup, save } from '../export.js';
import { btn, segmented, dialog, confirmBox, toast } from '../ui.js';
import { setTop, go } from '../shell.js';
import { install } from '../pwa.js';

const sw = (key, title, sub) => h('label.check', h('input', { type: 'checkbox', checked: settings()[key], onchange: e => setSetting({ [key]: e.target.checked }) }), h('span', title, h('small', sub)));
const textStyle = () => [
  h('div.set', h('span', 'Písmo'), segmented([['lora', 'Lora'], ['inter', 'Inter']], settings().font, v => setSetting({ font: v }), 'Písmo')),
  h('div.set', h('span', 'Velikost'), h('input', { type: 'range', min: 15, max: 28, value: settings().size, 'aria-label': 'Velikost textu', oninput: e => setSetting({ size: +e.target.value }) })),
  h('div.set', h('span', 'Šířka řádku'), segmented([['narrow', 'Úzká'], ['normal', 'Střední'], ['wide', 'Široká']], settings().width, v => setSetting({ width: v }), 'Šířka řádku')),
  sw('typewriter', 'Režim psacího stroje', 'Řádek, na kterém píšeš, zůstává uprostřed obrazovky.'),
  sw('smart', 'Česká typografie', 'Uvozovky „“, pomlčka – z dvou spojovníků, výpustka … ze tří teček.')];
export const textStyleMenu = () => dialog('Vzhled textu', textStyle);

export function restore(refresh) {
  const f = h('input', { type: 'file', accept: '.json,application/json', onchange: async () => {
    let data; try { data = JSON.parse(await f.files[0].text()); if (data?.app !== 'pismak' || !data.data) throw 0; } catch { return toast('Tenhle soubor není záloha z Písmáka.'); }
    const n = k => data.data[k]?.length || 0;
    const mode = await dialog('Obnovit ze zálohy', close => [h('p', `Záloha obsahuje ${n('books')} knih, ${n('scenes')} scén, ${n('stories')} příběhů a ${n('ideas')} nápadů.`),
      h('div.choices', h('button.choice', { type: 'button', onclick: () => close('merge') }, h('strong', 'Přidat k současným'), h('span', 'U shodných textů zůstane novější verze.')), h('button.choice', { type: 'button', onclick: () => close('replace') }, h('strong', 'Nahradit vše'), h('span', 'Současná data se smažou. Předtím ti nabídneme jejich zálohu.')))]);
    if (!mode) return;
    if (mode === 'replace') { const ok = await confirmBox('Nahradit všechna data?', 'Současné knihy, příběhy a nápady zmizí a nahradí je obsah zálohy. Nejdřív uložíme zálohu současného stavu.', 'Uložit zálohu a nahradit'); if (!ok) return; if (!await save('pismak-pred-obnovenim.json', JSON.stringify(exportAll()), 'application/json')) return toast('Zálohu se nepodařilo uložit, nic se nezměnilo.'); }
    try { await importAll(data, mode, cleanRecord); toast('Data jsou obnovená'); refresh(); } catch (e) { toast(e.message); }
  } });
  f.click();
}

export default function settingsView(root, _, refresh) {
  const s = settings();
  setTop({ title: 'Nastavení' });
  root.append(h('div.wrap.narrow',
    h('section', h('h2', 'Vzhled'), h('div.set', h('span', 'Režim'), segmented([['system', 'Podle zařízení'], ['light', 'Světlý'], ['dark', 'Tmavý']], s.theme, v => setSetting({ theme: v }), 'Barevný režim'))),
    h('section', h('h2', 'Psaní'), h('label.set', h('span', 'Denní cíl slov'), h('input', { type: 'number', min: 1, max: 100000, value: s.goal, onchange: e => setSetting({ goal: Math.max(1, Math.min(100000, Math.round(+e.target.value) || 300)) }) })),
      h('label.set', h('span', 'Jméno autora v exportu'), h('input', { value: s.author, oninput: e => setSetting({ author: e.target.value.trim() }) })), textStyle()),
    h('section', h('h2', 'Data a zálohy'), h('p.muted', `Všechno je uložené jen v tomto zařízení a prohlížeči. ${s.lastBackup ? `Poslední záloha: ${when(s.lastBackup)}.` : 'Zálohu zatím nemáš.'}`),
      h('div.row', btn('Stáhnout zálohu', 'download', async () => { if (await backup()) refresh(); }, 'primary'), btn('Obnovit ze zálohy', 'upload', () => restore(refresh))),
      hasSample() && h('div.row', btn('Odstranit ukázková data', 'trash-2', async () => { if (await confirmBox('Odstranit ukázku?', 'Zmizí ukázková kniha „Proti proudu“, příběh, tři nápady a ukázková aktivita. Vlastní texty zůstanou.', 'Odstranit')) { removeSample(); toast('Ukázka je pryč, začínáš s čistým stolem'); refresh(); } })),
      h('div.row', btn('Smazat všechna data', null, async () => { if (await confirmBox('Opravdu smazat všechno?', 'Knihy, příběhy, nápady i statistiky zmizí natrvalo. Bez zálohy je nejde vrátit.', 'Smazat všechno')) { wipe(); setSetting({ seeded: true }); await flush(); go('nastenka'); toast('Všechno je smazané'); } }, 'danger-text'))),
    h('section', h('h2', 'Instalace'), install.state() === 'installed' ? h('p.muted', 'Písmák běží jako nainstalovaná aplikace.') : install.state() === 'ready' ? h('div.row', btn('Nainstalovat Písmáka', 'monitor-down', () => install.prompt(), 'primary')) :
      h('p.muted', 'Na iPhonu: v Safari klepni na Sdílet a zvol „Přidat na plochu“. V Chromu a Edge: nabídka prohlížeče, položka „Nainstalovat“.')),
    h('section', h('h2', 'Klávesové zkratky'), h('dl.keys', [['Ctrl K', 'Hledat všude'], ['F9', 'Režim soustředění'], ['Ctrl B', 'Tučně, mimo text schová panel'], ['Ctrl I', 'Kurzíva'], ['Ctrl 2, Ctrl 3', 'Nadpis, podnadpis'], ['# a mezera', 'Nadpis'], ['- a mezera', 'Odrážka'], ['> a mezera', 'Citace']].flatMap(([k, t]) => [h('dt', h('kbd', k)), h('dd', t)])))));
}
