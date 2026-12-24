// Přepíše v sw.js seznam souborů a verzi podle obsahu. Spusť po každé úpravě: npm run sw
import fs from 'node:fs';
import { createHash } from 'node:crypto';
const files = ['index.html', 'manifest.json', ...['css', 'js', 'js/views', 'fonts', 'icons'].flatMap(d => fs.readdirSync(d).filter(f => /\.\w+$/.test(f)).map(f => `${d}/${f}`))].sort();
const hash = createHash('sha256'); for (const f of files) hash.update(f).update(fs.readFileSync(f));
const sw = fs.readFileSync('sw.js', 'utf8')
  .replace(/const VERSION = .*/, `const VERSION = '${hash.digest('hex').slice(0, 10)}';`)
  .replace(/const FILES = [\s\S]*?\];/, `const FILES = [\n  './',\n${files.map(f => `  '${f}',`).join('\n')}\n];`);
if (process.argv.includes('--check')) { if (sw !== fs.readFileSync('sw.js', 'utf8')) { console.error('sw.js není aktuální, spusť: npm run sw'); process.exit(1); } }
else { fs.writeFileSync('sw.js', sw); console.log(`sw.js: ${files.length} souborů`); }
