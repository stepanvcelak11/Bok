// Malý místní server bez závislostí: npm start → http://localhost:8080
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
export const serve = port => new Promise(ok => {
  const s = http.createServer((q, r) => {
    let p; try { p = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); } catch { r.writeHead(400).end(); return; }
    if (p !== ROOT && !p.startsWith(ROOT + path.sep)) { r.writeHead(403).end(); return; }
    if (p.endsWith(path.sep) || p === ROOT) p = path.join(p, 'index.html');
    fs.readFile(p, (e, d) => e ? r.writeHead(404).end('404') : r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-cache' }).end(d));
  }).listen(port, '127.0.0.1', () => ok(s));
});
if (process.argv[1] === fileURLToPath(import.meta.url)) { const port = +process.env.PORT || 8080; await serve(port); console.log(`Písmák běží na http://localhost:${port}`); }
