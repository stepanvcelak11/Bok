// Vygeneruje PNG ikony z icons/icon.svg (potřebuje Playwright). Spuštění: node tools/icons.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const svg = fs.readFileSync('icons/icon.svg', 'utf8'), full = svg.replace('rx="112"', '');
const b = await chromium.launch(), p = await b.newPage();
for (const [name, size, src] of [['icon-192', 192, svg], ['icon-512', 512, svg], ['apple-touch-icon', 180, full], ['maskable-512', 512, full]]) {
  await p.setViewportSize({ width: size, height: size });
  await p.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${src}`);
  await p.screenshot({ path: `icons/${name}.png`, omitBackground: true });
}
await b.close();
