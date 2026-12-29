// Renders the PNG icons from icons/icon.svg. Needs Playwright with Chromium.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const dir = new URL('../icons/', import.meta.url), svg = readFileSync(new URL('icon.svg', dir), 'utf8');
const square = svg.replace(/rx="112"/, 'rx="0"');
const b = await chromium.launch(), p = await b.newPage();
for (const [name, size, art, scale] of [['icon-192', 192, svg, 1], ['icon-512', 512, svg, 1], ['maskable-512', 512, square, 1], ['apple-touch-icon', 180, square, 1]]) {
  await p.setViewportSize({ width: size, height: size });
  await p.setContent(`<style>body{margin:0}svg{display:block;width:${size * scale}px;height:${size * scale}px}</style>${art}`);
  await p.screenshot({ path: new URL(`${name}.png`, dir).pathname, omitBackground: true });
}
await b.close();
