// Verze textu scény nebo příběhu: prohlédnout, uložit ručně, vrátit.
import { h, htmlText, when, wordsLabel } from '../util.js';
import { snapshot, snapshots } from '../model.js';
import { btn, dialog, toast } from '../ui.js';

/** restore(html) dosadí starší text do editoru i úložiště. */
export function versionsDialog(s, restore) {
  return dialog('Verze textu', close => {
    const box = h('div.versions'), draw = () => {
      const list = snapshots(s.id);
      box.replaceChildren(...(list.length ? list.map(v => h('details', h('summary', h('span', when(v.at)), h('small', `${wordsLabel(v.words)}, ${v.reason}`)), h('p.snip', htmlText(v.html).slice(0, 600)),
        btn('Obnovit tuto verzi', 'undo-2', () => { snapshot(s, 'před obnovením'); close(); restore(v.html, v.words); toast('Verze je obnovená, předchozí text zůstal mezi verzemi'); }))) : [h('p.muted', 'Zatím tu žádná verze není.')]));
    };
    draw();
    return [h('p.muted', 'Verze se ukládá sama, když text otevřeš po delší době nebo z něj najednou zmizí velký kus. Před většími škrty si ji ulož ručně.'),
      btn('Uložit verzi teď', 'plus', () => { toast(snapshot(s, 'ručně') ? 'Verze uložena' : 'Od poslední verze se nic nezměnilo'); draw(); }, 'primary'), box];
  });
}
/** Hlídá ztrátu textu: když proti nejdelší podobě zmizí přes třetinu (i postupně), uloží ji jako verzi. */
export function lossGuard(s) {
  let peak = { html: s.html, words: s.words };
  return (html, words) => { if (words < peak.words) { if (peak.words - words < 40 || words > peak.words * .67) return; snapshot({ id: s.id, ...peak }, 'před velkým smazáním'); } peak = { html, words }; };
}
/** Pravidelná verze při otevření. */
export function openVersion(s) { const last = snapshots(s.id)[0]; if (s.words && (!last || Date.now() - last.at > 36e5)) snapshot(s, 'automaticky'); }
