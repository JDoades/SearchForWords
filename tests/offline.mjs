// Visits once, shuts the server down for real, then plays: node tests/offline.mjs
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { TYPES, levelsFor } from '../js/engine.js';
import { serve, blank } from './serve.mjs';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const { url, close } = await serve('/words/'); // a subfolder, as on GitHub Pages
const browser = await chromium.launch(), ctx = await browser.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined });
await ctx.addInitScript(() => { try { localStorage['words:installAsked'] ??= Date.now(); } catch {} });
let up = true;
try {
  let page = await ctx.newPage();
  await page.goto(url); await page.evaluate(() => navigator.serviceWorker.ready); await page.close();
  await close(); up = false;
  await assert.rejects(fetch(url), 'server is really gone');
  page = await ctx.newPage(); page.setDefaultTimeout(10000);
  const problems = [], outside = [], act = (a) => page.locator(`[data-act="${a}"]:visible`).first();
  page.on('pageerror', (e) => problems.push(e.stack)); page.on('requestfailed', (q) => problems.push(q.url()));
  page.on('request', (q) => { if (!q.url().startsWith(url) && !/^(data|blob):/.test(q.url())) outside.push(q.url()); });
  await page.goto(url);
  const choose = async (t) => { await page.locator('#tabs [data-v=home]').tap(); await act('play').tap(); await page.locator(`[data-act=type][data-v=${t}]`).tap(); };
  let made = 0;
  for (const { id: t } of TYPES) for (const { id: d } of levelsFor(t)) { made++; await choose(t); await page.locator(`[data-act=newGame][data-d=${d}]`).tap(); await page.locator('#board').waitFor(); await act('leave').tap(); }
  assert.equal(made, 45); console.log(`ok   ${made} puzzles made`);
  await page.locator('#tabs [data-v=daily]').tap(); await act('boss').tap(); await page.locator('#race.health').waitFor({ timeout: 30000 }); await act('leave').tap(); console.log('ok   the weekly boss');
  await choose('classic'); await page.locator('[data-act=newGame][data-d=easy]').tap(); await page.locator('#board').waitFor(); await act('leave').tap();
  await act('resume').tap(); await act('hint').tap(); await act('hintMore').tap(); await page.locator('.player').waitFor(); await act('hintApply').tap(); await act('leave').tap();
  console.log('ok   hints');
  await page.locator('#tabs [data-v=learn]').tap(); await page.locator('[data-act=watch][data-k=rare]').tap(); await page.locator('.player').waitFor(); await act('practise').tap(); await page.locator('.tools').waitFor(); await act('leave').tap();
  console.log('ok   worked examples and practice');
  await page.locator('#tabs [data-v=home]').tap(); await act('play').tap(); const [f] = await Promise.all([page.waitForEvent('filechooser'), act('scan').tap()]); await f.setFiles(blank); await page.locator('#sheet h2', { hasText: 'Couldn’t read' }).waitFor(); await page.locator('#sheet [data-act=create]').tap(); await page.locator('#board').waitFor();
  console.log('ok   the photo reader runs');
  assert.ok(await page.evaluate(async () => { await document.fonts.ready; return [...document.fonts].some((x) => x.status === 'loaded'); }));
  await page.goto('about:blank'); await page.goto(`${url}#daily`); await page.locator('.boxes').waitFor();
  await page.locator('#tabs [data-v=home]').tap(); await act('about').tap(); await page.locator('#mode .ok', { hasText: 'Works offline' }).waitFor();
  console.log('ok   opens again from a link, and says it works offline');
  assert.deepEqual(problems, []); assert.deepEqual(outside, []); console.log('Fully offline.');
} catch (e) { console.error(e); process.exitCode = 1; } finally { await browser.close(); if (up) await close(); }
