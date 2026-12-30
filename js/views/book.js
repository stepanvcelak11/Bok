// Obal knihy: záložky Editor, Svět, Časová osa, Myšlenková mapa.
import { h, icon, textOf } from '../util.js';
import { get } from '../store.js';
import { iconBtn, menu } from '../ui.js';
import { setTop, go } from '../shell.js';
import { exportDialog } from '../export.js';
import { editBook, removeBook, importBook } from './books.js';
import { quoteDialog, selected, tail } from './quote.js';
import manuscript from './manuscript.js';
import world from './world.js';
import outline from './outline.js';
import overview from './overview.js';
import timeline from './timeline.js';
import mindmap from './mindmap.js';

const TABS = [['editor', 'Editor', 'feather', manuscript], ['osnova', 'Osnova', 'columns-3', outline], ['svet', 'Svět', 'user', world], ['osa', 'Časová osa', 'git-commit-horizontal', timeline], ['mapa', 'Mapy', 'network', mindmap], ['prehled', 'Přehled', 'chart-column', overview]];

export default function book(root, [id, tab = 'editor', sub], refresh) {
  const b = get('books', id);
  if (!b) return go('knihy');
  const t = TABS.find(x => x[0] === tab) || TABS[0];
  setTop({
    title: h('h1.book-title', h('i', { style: { background: b.color } }), b.title),
    extra: h('nav.tabs', { 'aria-label': 'Části knihy' }, TABS.map(x => h('a', { href: `#kniha-${id}-${x[0]}`, 'aria-current': x === t ? 'page' : null, title: x[1] }, icon(x[2], 16), h('span', x[1])))),
    actions: [iconBtn('book-open', 'Číst celou knihu', () => go(`cteni-${id}`)), iconBtn('download', 'Exportovat knihu', () => exportDialog('book', b)),
      iconBtn('ellipsis', 'Další možnosti', e => { const sel = selected(); menu(e.currentTarget, [
        { label: 'Upravit knihu', icon: 'pencil', run: () => editBook(b, refresh) },
        { label: 'Připojit kapitoly ze souboru', icon: 'upload', run: () => importBook(b) },
        { label: 'Exportovat', icon: 'download', run: () => exportDialog('book', b) },
        { label: 'Úryvek jako obrázek', icon: 'image', run: () => { const s = get('scenes', b.lastScene); quoteDialog(sel || tail(s ? textOf(s) : b.synopsis || b.title), b.title); } }, null,
        { label: 'Smazat knihu', icon: 'trash-2', danger: true, run: () => removeBook(b) }]); })],
  });
  return t[3](root, b, sub, refresh);
}
