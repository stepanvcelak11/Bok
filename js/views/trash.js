// Koš: smazané věci čekají 30 dní na případné vrácení.
import { h, icon, when, plural } from '../util.js';
import { all, del } from '../store.js';
import { restoreTrash } from '../model.js';
import { btn, confirmBox, toast } from '../ui.js';
import { setTop, go } from '../shell.js';
export default function trash(root, _, refresh) {
  const list = all('trash').sort((a, b) => b.at - a.at);
  setTop({ title: 'Koš', actions: [list.length && btn('Vysypat koš', 'trash-2', async () => { if (await confirmBox('Vysypat koš?', 'Smazané věci zmizí natrvalo.', 'Vysypat')) { list.forEach(t => del('trash', t.id)); refresh(); } }, 'danger-text')].filter(Boolean) });
  root.append(h('div.wrap.narrow', h('p.muted.gap', 'Smazané knihy, scény, karty, příběhy a nápady tu zůstanou 30 dní.'),
    list.length ? h('div.rows', list.map(t => { const left = Math.max(1, 30 - Math.floor((Date.now() - t.at) / 864e5)); return h('article.story', h('div.trash-item', h('strong', t.title), h('small', `${t.kind}, smazáno ${when(t.at)}, zbývá ${left} ${plural(left, 'den', 'dny', 'dní')}`)), btn('Vrátit', 'undo-2', () => { const to = restoreTrash(t.id); if (to) { toast('Vráceno na původní místo'); go(to); } else toast('Nejdřív vrať knihu, do které to patří.'); })); })) : h('div.empty', icon('trash-2', 24), h('p', 'Koš je prázdný.'))));
}
