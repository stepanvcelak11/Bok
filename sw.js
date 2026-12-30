// Offline provoz: vše se při instalaci uloží a dál se čte z mezipaměti.
// VERSION a FILES generuje „npm run sw“, neupravuj je ručně.
const VERSION = 'd675a730d3';
const FILES = [
  './',
  'css/base.css',
  'css/print.css',
  'css/views.css',
  'fonts/inter-latin-ext-wght-normal.woff2',
  'fonts/inter-latin-wght-normal.woff2',
  'fonts/lora-latin-ext-wght-italic.woff2',
  'fonts/lora-latin-ext-wght-normal.woff2',
  'fonts/lora-latin-wght-italic.woff2',
  'fonts/lora-latin-wght-normal.woff2',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon.svg',
  'icons/maskable-512.png',
  'index.html',
  'js/ambient.js',
  'js/analysis.js',
  'js/app.js',
  'js/celebrate.js',
  'js/covers.js',
  'js/craft.js',
  'js/editor.js',
  'js/export.js',
  'js/icons.js',
  'js/image.js',
  'js/model.js',
  'js/office.js',
  'js/prompts.js',
  'js/proof.js',
  'js/pwa.js',
  'js/sample.js',
  'js/scenery.js',
  'js/shell.js',
  'js/store.js',
  'js/synth-worker.js',
  'js/synth.js',
  'js/ui.js',
  'js/util.js',
  'js/views/book.js',
  'js/views/books.js',
  'js/views/course.js',
  'js/views/dashboard.js',
  'js/views/find.js',
  'js/views/guide.js',
  'js/views/gym.js',
  'js/views/help.js',
  'js/views/ideas.js',
  'js/views/interview.js',
  'js/views/manuscript.js',
  'js/views/mindmap.js',
  'js/views/news.js',
  'js/views/outline.js',
  'js/views/overview.js',
  'js/views/proof.js',
  'js/views/quote.js',
  'js/views/reader.js',
  'js/views/settings.js',
  'js/views/spark.js',
  'js/views/sprint.js',
  'js/views/stats.js',
  'js/views/stories.js',
  'js/views/timeline.js',
  'js/views/trash.js',
  'js/views/versions.js',
  'js/views/world.js',
  'js/zip.js',
  'manifest.json',
];
const CACHE = 'pismak-' + VERSION;

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k.startsWith('pismak-') && k !== CACHE).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'skipWaiting') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c =>
    await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true }) || fetch(e.request)));
});
