// End-to-end check in a phone-sized browser: node tests/ui.mjs [screenshot dir] [groups]
// Each group has its own browser context, so they run side by side.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { serve, blank } from './serve.mjs';
import { generate, TYPES } from '../js/engine.js';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const { url, close } = await serve(), [, , shots, only] = process.argv, browser = await chromium.launch();
async function run(group, fn) {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, permissions: ['clipboard-read', 'clipboard-write'] });
  await ctx.addInitScript((ask) => { try { if (!ask) localStorage['words:installAsked'] ??= Date.now(); } catch {} Object.defineProperty(navigator, 'share', { value: async (x) => { window.shared = x; } }); }, group === 'install');
  const page = await ctx.newPage(), errors = []; page.setDefaultTimeout(12000);
  page.on('pageerror', (e) => errors.push(e.stack)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const shot = (n) => shots && page.screenshot({ path: `${shots}/${n}.png` }), act = (a) => page.locator(`[data-act="${a}"]:visible`).first(), at = (i) => page.locator(`.cell[data-i="${i}"]`);
  const game = () => page.evaluate(() => JSON.parse(localStorage['words:games'])[0]), saved = (k) => page.evaluate((x) => JSON.parse(localStorage[`words:${x}`] || 'null'), k);
  const swipe = async (cells) => { const pts = []; for (const c of cells) { const r = await at(c).boundingBox(); pts.push([r.x + r.width / 2, r.y + r.height / 2]); } await page.mouse.move(...pts[0]); await page.mouse.down(); for (const q of pts.slice(1)) await page.mouse.move(...q, { steps: 2 }); await page.mouse.up(); };
  /** Home, Play now, then a type, which leaves the difficulties on show. */
  const choose = async (t) => { await page.locator('#tabs [data-v=home]').tap(); await act('play').tap(); await page.locator(`[data-act=type][data-v=${t}]`).tap(); await page.locator('[data-act=newGame]').first().waitFor(); };
  const open = async (t, d) => { await choose(t); await page.locator(`[data-act=newGame][data-d=${d}]`).tap(); await page.locator('#board').waitFor(); return game(); };
  const finish = async (g) => { for (const [i, w] of g.p.words.entries()) if (!g.found[i]) await swipe(w.at); };
  const toast = (t) => page.locator('#toast.on', { hasText: t }).waitFor();
  const visit = async (hash) => { await page.goto('about:blank'); await page.goto(url + hash); if (group !== 'handoff' && /^#(p|own|daily|boss)(=|$)/.test(hash) && hash !== '#daily') await page.locator('#play-here').tap(); }; // iPhone links ask where to play, and only one group is about that
  const step = async (name, f) => { try { await f(); console.log('ok  ', name); } catch (e) { await shot(`failure-${group}`); console.log('FAIL', name); throw e; } };
  await page.goto(url);
  await fn({ choose, page, ctx, shot, act, at, game, saved, swipe, open, finish, toast, visit, step });
  assert.deepEqual(errors, [], group); await ctx.close();
}
const link = (p, extra = '') => `#p=${[p.type, p.level, p.seed, p.theme, p.gen || 1].join('.')}${extra}`;
const own = (a) => `#own=${Buffer.from(JSON.stringify(a)).toString('base64url')}`;

const groups = {
  play: async ({ page, act, at, game, swipe, open, toast, step, shot }) => {
    await step('home is just the one button, and the rest is two steps in', async () => {
      const seen = () => page.locator('#app button:visible').evaluateAll((b) => b.map((x) => x.dataset.act)), fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), tab = () => page.locator('#tabs [data-v=home][aria-current]').count();
      assert.deepEqual(await seen(), ['about', 'settings', 'play', 'tour', 'install']); await shot('home');
      for (const [w, h] of [[320, 568], [390, 664]]) { await page.setViewportSize({ width: w, height: h }); assert.ok(await fits()); assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1), `all on one screen at ${w}`); await shot(`home-${w}`); }
      await act('play').tap(); assert.equal(await page.locator('[data-act=type]').count(), 7); assert.ok(await tab()); for (const w of [320, 390]) { await page.setViewportSize({ width: w, height: 664 }); assert.ok(await fits()); await shot(`choose-${w}`); }
      await page.locator('[data-act=type][data-v=classic]').tap(); assert.equal(await page.locator('[data-act=newGame]').count(), 7); assert.ok(await tab()); await shot('level'); await page.evaluate(() => { document.documentElement.dataset.theme = 'night'; }); await page.waitForTimeout(400); await shot('level-night'); await page.goBack(); await page.locator('[data-act=type]').first().waitFor(); await shot('choose-night'); await page.locator('[data-act=type][data-v=classic]').tap();
      await page.goBack(); await page.locator('[data-act=type]').first().waitFor(); await page.goBack(); await act('play').waitFor();
    });
    const g = await open('classic', 'nightmare'), w = g.p.words;
    await step('nothing overflows, and all 24 words fit on the list', async () => {
      for (const s of [[320, 568], [375, 667], [390, 844], [844, 390], [820, 1180], [1280, 800]]) {
        await page.setViewportSize({ width: s[0], height: s[1] }); await page.waitForTimeout(80);
        const bad = await page.evaluate(() => { const out = []; for (const el of document.querySelectorAll('.cell, .tool, .bar button')) { const r = el.getBoundingClientRect(); if (r.width && (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)) out.push(el.className); }
          const b = document.querySelector('.board').getBoundingClientRect(), t = document.querySelector('.tools').getBoundingClientRect(), l = document.querySelector('#words'); if (innerWidth <= innerHeight && t.top < b.bottom) out.push('tools overlap'); if (innerWidth > 370 && innerHeight > 600 && l.scrollHeight > l.clientHeight + 2) out.push(`list scrolls ${l.scrollHeight}>${l.clientHeight}`); return out; });
        await shot(`size-${s.join('x')}`); assert.deepEqual(bad, [], s.join('x'));
      }
      await page.setViewportSize({ width: 390, height: 664 });
    });
    await step('swiping finds a word, from either end', async () => { await swipe(w[0].at); await swipe(w[1].at.slice().reverse()); assert.deepEqual((await game()).order, [0, 1]); assert.equal(await page.locator('.word.got').count(), 2); });
    await step('so does tapping its first and last letters', async () => { await at(w[2].at[0]).tap(); await at(w[2].at.at(-1)).tap(); assert.deepEqual((await game()).found[2], w[2].at); });
    await step('stopping one letter short is forgiven', async () => { const c = w.find((x, i) => i > 2 && x.w.length > 5); await swipe(c.at.slice(0, -1)); assert.deepEqual((await game()).found[w.indexOf(c)], c.at); });
    await step('a wrong swipe is counted, and the same word twice isn’t', async () => { await swipe(w[0].at); await toast('already found'); assert.equal((await game()).mistakes, 0); const c = (await game()).found.indexOf(0); await swipe(w[c].at.slice(0, 3)); const n = (await game()).mistakes; assert.equal(n, w[c].w.length > 4 ? 1 : 0); });
    await step('spotlight, marks and turning', async () => { await act('spot').tap(); assert.ok(await page.locator('.cell.spot').count()); await act('mark').tap(); await at(5).tap(); assert.deepEqual((await game()).dots, [5]); await act('mark').tap(); await act('turn').tap(); await page.waitForTimeout(400); const c = (await game()).found.indexOf(0); await swipe(w[c].at); assert.deepEqual((await game()).found[c], w[c].at); assert.equal((await game()).usedSpot, true); });
    await step('a hint starts free, then counts once, and can mark the word', async () => { await act('hint').tap(); assert.equal((await game()).hints, 0); await act('hintName').tap(); await act('hintMore').tap(); assert.equal((await game()).hints, 1); const n = (await game()).order.length; await act('hintApply').tap(); const x = await game(); assert.equal(x.order.length, n + 1); assert.equal(x.log.at(-1)[2] & 1, 1); });
    await step('the keyboard works too', async () => { const x = await game(), i = x.found.indexOf(0), [a, b] = [w[i].at[0], w[i].at.at(-1)]; const go = async (to) => { for (let k = 0; k < 40; k++) { const c = await page.evaluate(() => { const e = document.querySelector('.cell.cursor'); return e ? +e.dataset.i : -1; }); if (c === to) return; const [r, q] = c < 0 ? [0, 0] : [((to / 15) | 0) - ((c / 15) | 0), (to % 15) - (c % 15)]; await page.keyboard.press(c < 0 || (!r && q > 0) ? 'ArrowRight' : r > 0 ? 'ArrowDown' : r < 0 ? 'ArrowUp' : 'ArrowLeft'); } }; await page.evaluate(() => document.activeElement.blur()); await go(a); await page.keyboard.press('Enter'); await go(b); await page.keyboard.press('Enter'); assert.ok((await game()).found[i]); });
    await step('a swipe from the edge stays in the game, but going back still works', async () => {
      const kept = (x, sel) => page.evaluate(([cx, q]) => { const el = document.querySelector(q), r = el.getBoundingClientRect(), y = r.top + r.height / 2, t = new Touch({ identifier: 1, target: el, clientX: cx, clientY: y }); return !el.dispatchEvent(new TouchEvent('touchstart', { touches: [t], bubbles: true, cancelable: true })); }, [x, sel]);
      assert.equal(await kept(6, '.board'), true); assert.equal(await kept(384, '.board'), true); assert.equal(await kept(195, '.board'), false); assert.equal(await kept(6, '.bar'), false);
      await page.evaluate(() => { document.querySelector('.cell').dispatchEvent(new PointerEvent('pointercancel', { bubbles: true })); history.back(); }); await page.waitForTimeout(300); assert.equal(await page.locator('#board').count(), 1);
      await page.evaluate(() => history.back()); await page.locator('#board').waitFor({ state: 'detached' }); await act('resume').tap(); await page.locator('#board').waitFor();
    });
    await step('pausing hides the letters', async () => { await act('pause').tap(); assert.equal(await page.locator('.board.hide').count(), 1); await page.locator('#cover').tap(); });
    await step('leaving and carrying on keeps everything', async () => { const x = await game(); await act('leave').tap(); await act('resume').tap(); assert.deepEqual((await game()).found, x.found); });
  },
  daily: async ({ choose, page, act, saved, open, finish, step, visit, game }) => {
    await step('the first of a kind is the daily, and finishing it is remembered', async () => { const g = await open('mini', 'easy'); assert.equal(g.kind, 'daily'); await finish(g); await page.locator('.result').waitFor({ timeout: 20000 }); const [k] = Object.keys(await saved('daily')); assert.ok((await saved('daily'))[k]['mini:easy'].on); await act('shareResult').tap(); const s = await page.evaluate(() => window.shared); assert.match(s.text, /🟩🟩🟩🟩/); assert.match(s.text, /#daily=\d{4}-\d\d-\d\d\.easy\.mini/); });
    await step('it can be watched back, then back to the result', async () => { await act('replay').tap(); await page.locator('#film').waitFor(); await act('filmNext').tap(); await act('leave').tap(); await page.locator('.result').waitFor(); await act('quit').tap(); });
    await step('the next one is an ordinary game, and a chosen theme skips the daily', async () => { assert.equal((await open('mini', 'easy')).kind, 'normal'); await act('leave').tap(); await choose('classic'); await act('themes').tap(); await page.locator('.themes [data-v]:not([data-v=""])').first().tap(); const g = await open('classic', 'easy'); assert.equal(g.kind, 'normal'); assert.equal(g.theme, (await saved('prefs')).themes.words); await finish(g); await page.locator('.result').waitFor(); await act('quit').tap(); });
    await step('stats and the calendar show them', async () => { await page.locator('#tabs [data-v=stats]').tap(); assert.equal(await page.locator('.recent li').count(), 2); await page.locator('#tabs [data-v=daily]').tap(); assert.equal(await page.locator('.cal .done').count(), 1); assert.equal(await page.locator('.boxes .done').count(), 0); await page.locator('[data-act=type][data-v=mini]').tap(); await page.locator('.boxes .done').tap(); await page.locator('.result').waitFor(); });
    await step('links to other days work, and nonsense ones don’t break it', async () => { await visit('#daily=2026-11-05.hard.bendy'); await page.locator('#board').waitFor(); assert.equal((await game()).date, '2026-11-05'); await visit('#daily=2026-13-45.hard'); await page.locator('.boxes').waitFor(); await visit('#daily=2099-01-01.hard'); await page.locator('#toast.on').waitFor(); });
  },
  types: async ({ page, act, game, swipe, open, finish, step }) => {
    for (const t of TYPES) await step(`${t.name} plays to the end`, async () => { const g = await open(t.id, 'easy'); await finish(g); await page.locator('.result').waitFor({ timeout: 25000 }); if (t.id === 'secret') assert.ok((await page.locator('.result .riddle strong').textContent()).length); await act('quit').tap(); });
    await step('Mystery and Clues never say which word a wrong swipe was near', async () => { for (const t of ['mystery', 'clues']) { const g = await open(t, 'medium'), i = g.p.words.findIndex((w) => w.w.length > 5); await swipe(g.p.words[i].at.slice(0, 4)); await page.waitForTimeout(150); assert.ok(!(await page.locator('#app').innerText()).includes(g.p.words[i].w)); assert.equal(await page.locator('#toast.on').filter({ hasText: g.p.words[i].w }).count(), 0); assert.equal((await game()).mistakes, 1); await act('leave').tap(); } });
    await step('Bendy can be tapped a letter at a time', async () => { const g = await open('bendy', 'medium'), { at } = g.p.words[0]; for (const i of at) await page.locator(`.cell[data-i="${i}"]`).tap(); assert.ok((await game()).found[0]); });
  },
  lessons: async ({ page, act, game, swipe, step, finish }) => {
    await step('the first lesson, wrong swipes and all', async () => {
      await act('tour').tap(); await act('tourNext').tap(); const g = await game(), at = (w) => g.p.words.find((x) => x.w === w).at, says = (t) => page.locator('#guide p', { hasText: t }).waitFor();
      await swipe(at('CAT').slice(0, 2)); await says('Nearly'); await swipe([0, 1, 2]); await says('That says RJS'); await swipe(at('COW')); await says('well spotted');
      for (const w of ['CAT', 'DOG', 'BEE', 'ANT']) { await swipe(at(w)); await act('tourNext').tap(); } await act('tourNext').tap(); await swipe(at('FOX')); await act('tourNext').tap(); await act('tourEnd').tap(); await finish(await game()); await page.locator('.result', { hasText: 'You did it' }).waitFor();
    });
    await step('the second, trying each tool', async () => { await page.locator('.result [data-act=tour]').tap(); const g = await game(); await page.locator('.word', { hasText: 'HORSE' }).tap(); await act('spot').tap(); await swipe(g.p.words[3].at); await act('turn').tap(); await page.waitForTimeout(400); await act('mark').tap(); await page.locator('.cell').nth(9).tap(); await act('mark').tap(); await act('hint').tap(); await act('hintClose').tap(); await act('tourEnd').tap(); await finish(await game()); await page.locator('.result').waitFor(); await act('quit').tap(); });
    await step('every technique plays through, and practice counts', async () => { await page.locator('#tabs [data-v=learn]').tap(); const n = await page.locator('[data-act=watch]').count(); assert.equal(n, 12); for (let i = 0; i < n; i++) { await page.locator('[data-act=watch]').nth(i).tap(); while (await act('sceneNext').count()) await act('sceneNext').tap(); assert.ok(await page.locator('.over .answer').count()); await act('leave').tap(); } await page.locator('[data-act=practise][data-k=down]').tap(); await finish(await game()); await page.locator('.result', { hasText: 'every one yourself' }).waitFor(); });
  },
  learn: async ({ choose, page, act, game, swipe, finish, step, shot }) => {
    const { LESSONS } = await import('../js/tour.js');
    for (const { id: v } of TYPES.slice(1)) await step(`${v}: its lesson can be played right through`, async () => {
      const { stops, puzzle } = LESSONS[v]; await choose(v); if (v === 'secret') await shot('lessons-home'); await page.locator(`.card.learn[data-k=${v}]`).tap(); await page.locator('#guide').waitFor();
      for (const [k, s] of stops.entries()) {
        for (const [w, h] of [[320, 568], [390, 664]]) { await page.setViewportSize({ width: w, height: h }); assert.deepEqual(await page.evaluate(() => {
          const R = [...document.querySelectorAll('.board, .tool, #guide')].filter((el) => el.getClientRects().length).map((el) => el.getBoundingClientRect()), out = [];
          if (R.some((r) => r.left < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)) out.push('off screen');
          if (R.some((a, i) => R.some((b, j) => j > i && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2))) out.push('overlapping'); return out; }), [], `${v} ${k} ${w}`); }
        if (k === 1 || s.end) await shot(`lesson-${v}-${k}`);
        assert.equal(await page.locator('#guide .num').innerText(), `${k + 1} of ${stops.length}`);
        if (s.find) await swipe(puzzle.words.find((w) => w.w === s.find).at);
        await act(s.end ? 'tourEnd' : 'tourNext').tap();
      }
      await finish(await game()); await page.locator('.result', { hasText: 'That’s how' }).waitFor({ timeout: 20000 }); await page.waitForTimeout(400); await act('again').tap(); await page.waitForFunction((v) => { const [g] = JSON.parse(localStorage['words:games']); return g?.type === v && g.kind !== 'tour'; }, v); await act('leave').tap();
    });
  },
  rewards: async ({ page, act, open, finish, saved, visit, step, shot }) => {
    const store = (k, v) => page.evaluate(([k, v]) => { localStorage[`words:${k}`] = JSON.stringify(v); }, [k, v]), back = (n) => page.evaluate((n) => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }, n);
    const done = { t: 100, on: true, m: 0, h: 0, p: 0, marks: [0, 0, 0, 0] }, shared = () => page.evaluate(() => window.shared.text);
    await step('a missed day uses a streak saver, and shows on the calendar', async () => {
      const all = {}; for (const n of [1, 2, 3, 5, 6, 7, 8, 9, 10, 11]) all[await back(n)] = { 'classic:beginner': done }; await store('daily', all); await page.reload();
      await page.locator('#tabs [data-v=daily]').tap(); assert.equal(await page.locator('.figures dd').first().innerText(), '10'); assert.ok(await page.locator('.cal .saved').count() || new Date().getDate() < 5); await page.locator('.savers').scrollIntoViewIfNeeded(); await shot('rewards-savers');
    });
    await step('Easy, Medium and Hard on one day make a hat-trick', async () => {
      const all = await saved('daily'); all[await back(0)] = { 'mini:easy': done, 'mini:hard': { ...done, t: 900 } }; await store('daily', all); await page.reload(); await page.locator('#tabs [data-v=daily]').tap(); await page.locator('[data-act=type][data-v=mini]').tap(); assert.match(await page.locator('#app').textContent(), /2 of 3 so far/);
      await finish(await open('mini', 'medium')); await page.locator('.result').waitFor({ timeout: 20000 }); await page.waitForTimeout(900); await shot('rewards-hat');
      assert.match(await page.locator('.result').textContent(), /Hat-trick!.*Star confetti unlocked/s); for (const [w, h] of [[320, 568], [390, 664], [390, 780]]) {
        await page.setViewportSize({ width: w, height: h }); const inView = () => page.evaluate(() => [...document.querySelectorAll('.result > .stack button')].filter((b) => { const r = b.getBoundingClientRect(), top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return r.top < 0 || r.bottom > innerHeight || !b.contains(top); }).map((b) => b.textContent));
        for (const to of [0, 80, 9999]) { await page.evaluate((y) => { document.querySelector('#sheet').scrollTop = y; }, to); await page.waitForTimeout(80); assert.deepEqual(await inView(), [], `every button is in view at ${w}×${h}, scrolled ${to}`); await shot(`result-${w}x${h}-${to}`); }
        assert.ok(await page.evaluate(() => { const s = document.querySelector('.result > .stack'), last = s.previousElementSibling.getBoundingClientRect(); return last.bottom <= s.getBoundingClientRect().top + 1; }), 'the last card isn’t left behind the buttons');
      }
      await page.setViewportSize({ width: 390, height: 664 }); await act('shareHat').tap(); const text = await shared();
      assert.match(text, /^Search for Words Hat-trick 🎩 .+\nMini\n🔥 11\n\nEasy 1:40\n🟩🟩🟩🟩\n\nMedium \d+:\d\d\n[^\n]+\n\nHard 15:00\n🟩🟩🟩🟩\n\nhttp.*#daily=\d{4}-\d\d-\d\d\.all\.mini123$/u); await act('quit').tap();
      const on = () => page.locator('[data-act=type][aria-pressed=true]').getAttribute('data-v'); await visit('#daily=2026-11-20.bendy'); assert.equal(await on(), 'bendy'); assert.equal(await page.locator('.cal [aria-pressed=true]').getAttribute('data-k'), '2026-11-20'); await visit(`#${text.split('#')[1]}`); assert.deepEqual(await page.locator('[data-act=playLinked] strong').allTextContents(), ['Easy Mini', 'Medium Mini', 'Hard Mini']); assert.equal(await on(), 'mini'); await act('closeSheet').tap(); await visit('#daily=2026-11-20'); assert.equal(await on(), 'mini'); await visit('#daily=2999-01-01.bendy'); assert.equal(await on(), 'mini');
    });
    await step('trophies and unlocks are on the Stats page', async () => {
      const all = await saved('daily'); for (let d = 1; d <= 31; d++) all[`2025-01-${String(d).padStart(2, '0')}`] = { 'classic:easy': done }; for (let d = 1; d <= 21; d++) all[`2025-03-${String(d).padStart(2, '0')}`] = { 'classic:easy': done }; await store('daily', all); await page.reload();
      await page.locator('#tabs [data-v=stats]').tap(); assert.equal(await page.locator('.shelf .gold').count(), 1); assert.equal(await page.locator('.shelf .silver').count(), 1); await page.locator('.shelf').scrollIntoViewIfNeeded(); await shot('rewards-shelf');
    });
    await step('unlocked looks can be picked, and locked ones say how to get them', async () => {
      await act('settings').tap(); await page.locator('[data-k=accent][data-v=gold]').tap(); assert.equal(await page.evaluate(() => document.documentElement.dataset.accent), 'gold'); await page.locator('[data-k=ink][data-v=pastel]').tap(); assert.equal(await page.evaluate(() => document.documentElement.dataset.ink), 'pastel'); await page.locator('[data-k=confetti][data-v=stars]').tap(); assert.equal((await saved('settings')).confetti, 'stars');
      await page.locator('#sheet [data-act=locked][data-id="ink:neon"]').tap(); assert.match(await page.locator('#toast').textContent(), /beat 3 weekly bosses to unlock them/); await page.locator('.inks').scrollIntoViewIfNeeded(); await shot('rewards-settings'); await act('closeSheet').tap();
    });
  },
  stuck: async ({ page, act, open, swipe, shot, step }) => {
    await step('the result shows where they got stuck, and leads to the moment', async () => {
      await page.clock.install(); await page.reload(); const { words } = (await open('classic', 'medium')).p;
      await page.clock.runFor(4000); for (const [i, w] of words.entries()) { if (i === 7) await page.clock.runFor(80000); await swipe(w.at); await page.clock.runFor(1000); }
      for (let k = 0; k < 12 && !(await page.locator('.result').count()); k++) await page.clock.runFor(1000);
      const card = page.locator('.stuck'); await card.waitFor(); assert.match(await card.textContent(), new RegExp(`You spent 1:(1|2)\\d looking for ${words[7].w}, which runs .+\\.`)); await card.scrollIntoViewIfNeeded(); await page.clock.runFor(1500); await shot('stuck');
      await act('seeStuck').tap(); assert.match(await page.locator('#film-say').textContent(), /stuck here for 1:/); await act('leave').tap(); await card.waitFor(); await card.locator('button').last().tap(); await page.locator('#board').waitFor(); assert.equal(await card.count(), 0);
    });
  },
  boss: async ({ page, open, act, game, swipe, finish, visit, shot, step }) => {
    let g;
    await step('the weekly boss opens from the home page and loses health', async () => {
      assert.equal(await act('boss').count(), 0, 'not for someone brand new'); await finish(await open('mini', 'easy')); await page.locator('.result').waitFor({ timeout: 20000 }); await act('quit').tap(); await page.locator('#tabs [data-v=home]').tap(); await shot('boss-home'); await act('boss').tap(); await page.locator('#board').waitFor({ timeout: 30000 }); g = await game(); assert.equal(g.kind, 'boss'); assert.equal(new Date(`${g.date}T12:00`).getDay(), 0); assert.equal(g.level, 'nightmare'); await page.waitForTimeout(2600); const health = () => page.locator('#race').getAttribute('aria-label');
      assert.equal(await health(), '100% health left'); for (const w of g.p.words.slice(0, 5)) await swipe(w.at); assert.equal(await health(), `${100 - Math.round(500 / g.p.words.length)}% health left`); await shot('boss-game');
      await act('leave').tap(); assert.equal(await act('boss').count(), 0, 'Continue is already the boss'); await shot('home-continue'); await page.locator('#tabs [data-v=daily]').tap(); assert.match(await act('boss').textContent(), /health left/); await act('boss').tap(); assert.equal((await game()).id, g.id);
    });
    await step('beating it has its own ending, badge and share', async () => {
      await finish(await game()); await page.locator('.foe').waitFor({ timeout: 20000 }); await page.waitForTimeout(1500); await shot('boss-fight'); await page.locator('.result').waitFor({ timeout: 20000 }); assert.equal(await page.locator('.foe, .shot').count(), 0); await page.waitForTimeout(900); await shot('boss-result');
      assert.match(await page.locator('.result').textContent(), /beaten.*Ghost confetti unlocked.*Giant slayer/s); await act('shareResult').tap(); const t = await page.evaluate(() => window.shared.text); assert.match(t, /^Search for Words Weekly Boss, .+\n.+ beaten in \d+:\d\d\n[^\n]+\n\n([^\n]+\n)+\nhttp.*#boss=\d{4}-\d\d-\d\d$/u); assert.ok(!g.p.words.some((w) => t.includes(w.w)), 'no spoilers');
      await act('quit').tap(); await page.locator('#tabs [data-v=home]').tap(); assert.equal(await act('boss').count(), 0); await page.locator('#tabs [data-v=daily]').tap(); assert.match(await act('boss').textContent(), /Beaten in/); await act('boss').tap(); await page.locator('.result').waitFor(); await act('shareBoss').tap(); assert.equal(await page.evaluate(() => window.shared.text), t);
      await visit('#boss'); await page.locator('.result').waitFor(); await act('bossAgain').tap(); await page.locator('#board').waitFor({ timeout: 30000 }); assert.equal((await game()).p.grid, g.p.grid); await act('leave').tap(); await page.locator('#tabs [data-v=daily]').tap(); assert.match(await act('boss').textContent(), /Beaten in/);
    });
    await step('an old boss link opens that week’s boss, and made-up ones don’t', async () => {
      await page.clock.setFixedTime(new Date(2027, 1, 3, 12)); await visit(`#boss=${g.date}`); await page.locator('.result').waitFor(); await act('closeSheet').tap(); await visit('#boss=2027-01-10'); await page.locator('#board').waitFor({ timeout: 30000 }); assert.equal((await game()).date, '2027-01-10'); await act('leave').tap();
      for (const h of ['#boss=2027-01-11', '#boss=2027-02-07', '#boss=x']) { await visit(h); await page.waitForTimeout(300); assert.equal(await page.locator('#board, .result').count(), 0, h); }
    });
  },
  twoways: async ({ page, act, game, swipe, finish, toast, step }) => {
    await step('a Bendy word traced through another word’s letter can’t block the game', async () => {
      await page.clock.setFixedTime(new Date(2026, 11, 29, 12)); await page.reload(); await page.locator('#tabs [data-v=daily]').tap(); await act('boss').tap(); await page.locator('#board').waitFor({ timeout: 30000 }); await page.waitForTimeout(2600);
      const g = await game(), i = g.p.words.findIndex((w) => w.w === 'SOCKS'), wrong = [40, 41, 30, 31, 32]; assert.equal(wrong.map((c) => g.p.grid[c]).join(''), 'SOCKS'); assert.notDeepEqual(g.p.words[i].at, wrong);
      await swipe(wrong); await toast('SOCKS fits two ways'); assert.deepEqual((await game()).found[i], g.p.words[i].at);
      // A game saved by an older version, already stuck.
      await act('leave').tap(); await page.evaluate(([i, wrong]) => { const a = JSON.parse(localStorage['words:games']); a[0].found[i] = wrong; localStorage['words:games'] = JSON.stringify(a); }, [i, wrong]); await page.reload(); await page.locator('#tabs [data-v=daily]').tap(); await act('boss').tap(); await page.locator('#board').waitFor();
      await finish(await game()); await page.locator('.result').waitFor({ timeout: 20000 }); assert.match(await page.locator('.result').textContent(), /beaten/);
    });
  },
  handoff: async ({ page, ctx, act, game, open, finish, swipe, shot, step }) => {
    // The browser is `page` and the app is another device's worth of storage, with a clipboard between them.
    let clip = '';
    const other = await browser.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined }), app = await other.newPage(), wrong = [];
    app.setDefaultTimeout(12000); app.on('pageerror', (e) => wrong.push(e.stack));
    for (const c of [ctx, other]) { await c.exposeFunction('clipGet', () => clip); await c.exposeFunction('clipSet', (t) => { clip = t; }); await c.addInitScript(() => { try { Object.defineProperty(navigator, 'clipboard', { value: { readText: () => window.clipGet(), writeText: (t) => window.clipSet(t) } }); } catch {} }); }
    await other.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
    const on = (a) => app.locator(`[data-act="${a}"]:visible`).first(), says = (p, t) => p.locator('#toast.on', { hasText: t }).waitFor(), kept = (p, k) => p.evaluate((k) => JSON.parse(localStorage[`words:${k}`] || 'null'), k), snap = (n) => shots && app.screenshot({ path: `${shots}/${n}.png` });
    const swipeApp = async (cells) => { const pts = []; for (const c of cells) { const r = await app.locator(`.cell[data-i="${c}"]`).boundingBox(); pts.push([r.x + r.width / 2, r.y + r.height / 2]); } await app.mouse.move(...pts[0]); await app.mouse.down(); for (const q of pts.slice(1)) await app.mouse.move(...q, { steps: 2 }); await app.mouse.up(); };
    const to = `${url}#daily=2026-12-05.easy.mini`;
    await page.reload(); await app.goto(url);
    await step('a link in the browser asks where to play, and the app opens the copy', async () => {
      await page.goto('about:blank'); await page.goto(to); await page.locator('#to-app').waitFor(); assert.equal(await page.locator('#board').count(), 0); await page.waitForTimeout(300); await shot('handoff-ask');
      await page.locator('#to-app').tap(); await page.locator('#sheet h2', { hasText: 'Link copied' }).waitFor(); assert.equal(clip, to); await shot('handoff-copied'); await act('closeSheet').tap();
      await on('openCopied').scrollIntoViewIfNeeded(); await snap('handoff-app-new'); clip = `Emoji and words 🟩\n${clip}`; await on('openCopied').tap(); await app.locator('#board').waitFor(); const g = (await kept(app, 'games'))[0]; assert.deepEqual([g.date, g.type, g.level], ['2026-12-05', 'mini', 'easy']); await on('leave').tap();
    });
    await step('playing here still works, and the last choice comes first', async () => { await page.goto('about:blank'); await page.goto(to); assert.equal(await page.locator('#sheet .btn').first().getAttribute('id'), 'to-app'); await page.locator('#play-here').tap(); await page.locator('#board').waitFor(); await act('leave').tap(); });
    await step('anything else on the clipboard is explained', async () => {
      for (const t of ['', 'milk, eggs', 'https://example.com/#p=1', '{"app":"searchforwords"}']) { clip = t; await on('openCopied').tap(); await says(app, 'Copy a Search for Words link first'); assert.equal(await app.locator('#board').count(), 0); }
      await app.evaluate(() => { navigator.clipboard.readText = () => Promise.reject(new Error('no')); }); await on('openCopied').tap(); await says(app, 'tap Paste if it asks'); await app.reload();
    });
    await step('scores add up, both ways, and never twice', async () => {
      // One finished and one half done in the browser, and one finished in the app.
      await finish(await open('clues', 'beginner')); await page.locator('.result').waitFor({ timeout: 20000 }); await act('quit').tap(); await page.locator('#tabs [data-v=home]').tap(); const half = await open('classic', 'beginner'); await page.waitForTimeout(2600); await swipe(half.p.words[0].at); await act('leave').tap();
      await on('resume').tap(); await app.locator('#board').waitFor(); await app.waitForTimeout(600); const mine = (await kept(app, 'games'))[0]; for (const w of mine.p.words) await swipeApp(w.at); await app.locator('.result').waitFor({ timeout: 20000 }); await on('quit').tap(); await app.locator('#tabs [data-v=home]').tap();
      await act('settings').tap(); await act('copyScores').tap(); await says(page, 'Scores copied'); await act('copyScores').scrollIntoViewIfNeeded(); await shot('handoff-settings'); await act('closeSheet').tap();
      await on('settings').tap(); await on('pasteScores').tap(); await says(app, 'Added 1 result and'); await snap('handoff-added');
      assert.deepEqual((await kept(app, 'records')).map((r) => r.v).sort(), ['clues', 'mini']); assert.equal((await kept(app, 'games')).find((x) => x.id === half.id).order.length, 1); assert.equal((await kept(app, 'games')).some((x) => x.type === 'mini'), false, 'already finished here');
      await on('settings').tap(); await on('pasteScores').tap(); await says(app, 'already here'); assert.equal((await kept(app, 'records')).length, 2);
      await on('settings').tap(); await on('copyScores').tap(); await on('closeSheet').tap(); await act('settings').tap(); await act('pasteScores').tap(); await says(page, 'Added 1 result'); assert.equal((await kept(page, 'records')).length, 2);
      await app.reload(); await app.locator('#tabs [data-v=stats]').tap(); assert.equal(await app.locator('.figures dd').first().textContent(), '2'); await app.locator('[data-act=replay]').first().tap(); await app.locator('#film').waitFor(); await on('leave').tap();
    });
    await step('it can go in during a game without disturbing it', async () => {
      await app.locator('#tabs [data-v=home]').tap(); await on('resume').tap(); await app.locator('#board').waitFor(); const g = (await kept(app, 'games'))[0]; await swipeApp(g.p.words[1].at); await on('menu').tap(); await on('settings').tap(); await on('pasteScores').tap(); await says(app, 'already here');
      const now = (await kept(app, 'games')).filter((x) => x.id === g.id); assert.equal(now.length, 1); assert.equal(now[0].order.length, 2); assert.ok(await app.locator('#board').isVisible()); await on('leave').tap();
    });
    await step('a brand new app offers to bring them, settings too, and a small screen fits', async () => {
      await app.evaluate(() => localStorage.clear()); await app.reload(); await act('settings').tap(); await page.locator('[data-k=theme][data-v=paper]').tap(); await act('copyScores').tap(); await act('closeSheet').tap();
      await app.setViewportSize({ width: 320, height: 568 }); await on('bring').tap(); await app.waitForTimeout(300); await snap('handoff-bring'); assert.ok(await app.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await on('pasteScores').tap(); await says(app, 'Added 2 results'); assert.equal(await on('bring').count(), 0); assert.equal(await app.evaluate(() => document.documentElement.dataset.theme), 'paper');
    });
    assert.deepEqual(wrong, []); await other.close();
  },
  links: async ({ page, act, game, open, finish, swipe, visit, shot, step }) => {
    // Shares it, wipes the phone, then opens the link as a friend would.
    const done = { t: 100, on: true, m: 0, h: 0, p: 0, marks: [0, 0, 0, 0] }, put = (k, v) => page.evaluate(([k, v]) => { localStorage[`words:${k}`] = JSON.stringify(v); }, [k, v]);
    const link = async (get) => { await page.evaluate(() => { window.shared = null; }); await get(); const { text = '', url = '' } = await page.evaluate(() => window.shared); return `${text} ${url}`.trim().match(/http\S+$/)[0]; }, friend = async (to) => { await page.evaluate(() => { localStorage.clear(); localStorage['words:installAsked'] = Date.now(); }); await visit(`#${to.split('#')[1]}`); };
    const over = async () => { await page.locator('.result').waitFor({ timeout: 20000 }); };
    await step('a day of different types opens exactly those, on that day', async () => {
      await page.clock.setFixedTime(new Date(2026, 11, 29, 12)); const k = '2026-12-10'; await put('daily', { [k]: { 'classic:evil': done, 'mini:easy': done, 'bendy:hard': done } }); await page.reload(); await page.locator('#tabs [data-v=daily]').tap(); await page.locator(`[data-act=pickDay][data-k="${k}"]`).tap();
      const to = await link(() => act('shareDay').tap()); assert.match(to, /#daily=2026-12-10\.all\.classic5-bendy3-mini1$/); await friend(to); const rows = page.locator('[data-act=playLinked]'); await rows.first().waitFor(); assert.deepEqual(await rows.locator('strong').allTextContents(), ['Evil', 'Hard Bendy', 'Easy Mini']); await page.waitForTimeout(400); await shot('links-day');
      await rows.nth(1).tap(); await page.locator('#board').waitFor(); const g = await game(); assert.deepEqual([g.date, g.type, g.level], [k, 'bendy', 'hard']); await act('leave').tap(); assert.equal(await page.locator('.cal [aria-pressed=true]').getAttribute('data-k'), k);
      for (const h of ['all', 'all.', 'all.nope9-mini', 'all.mini789']) { await visit(`#daily=${k}.${h}`); await page.locator('.boxes').waitFor(); assert.equal(await page.locator('#sheet [data-act=playLinked]').count(), 0, h); }
    });
    await step('a first finish links to that same first lesson', async () => {
      await page.evaluate(() => localStorage.clear()); await page.reload(); await visit('#learn=rules'); await page.locator('#guide').waitFor(); const a = await game(); assert.equal(a.lesson, 'rules'); await act('tourNext').tap(); for (const w of ['CAT', 'DOG', 'BEE', 'ANT', '', 'FOX']) { if (w) await swipe(a.p.words.find((x) => x.w === w).at); await act('tourNext').tap(); } await act('tourEnd').tap(); await finish(await game()); await over(); const to = await link(() => act('shareFirst').tap()); assert.match(to, /#learn=rules$/); await friend(to); await page.locator('#guide').waitFor(); assert.equal((await game()).p.grid, a.p.grid);
      await visit('#learn=constructor'); await page.locator('#guide').waitFor(); assert.equal((await game()).lesson, 'rules'); await act('leave').tap();
    });
    await step('results in Stats link to their own puzzle, even with no replay left', async () => {
      await page.evaluate(() => localStorage.clear()); await page.reload(); await open('mini', 'easy'); await act('leave').tap(); const g = await open('mini', 'easy'); assert.equal(g.kind, 'normal'); await finish(g); await over(); await act('quit').tap(); await put('replays', []); await page.reload(); await page.locator('#tabs [data-v=stats]').tap();
      const to = await link(() => act('shareRecord').tap()); assert.match(to, /#p=mini\.easy\..+\.2&c=\d+\.0$/); await friend(to); await page.locator('#yes').tap(); assert.equal((await game()).p.grid, g.p.grid); await act('leave').tap();
    });
    await step('older day links still open that day', async () => { await visit('#daily=2026-12-10.mini'); await page.locator('.boxes').waitFor(); assert.equal(await page.locator('.cal [aria-pressed=true]').getAttribute('data-k'), '2026-12-10'); assert.equal(await page.locator('[data-act=type][aria-pressed=true]').getAttribute('data-v'), 'mini'); });
  },
  ghost: async ({ page, act, open, game, swipe, finish, saved, visit, shot, step }) => {
    const race = page.locator('#race');
    await step('a second game races the ghost of the best one', async () => {
      const a = await open('clues', 'beginner'); assert.equal(await race.isVisible(), false); await page.waitForTimeout(1200); await finish(a); await page.locator('.result').waitFor({ timeout: 20000 }); await act('quit').tap();
      assert.equal((await saved('ghosts'))['clues:beginner'].pace.length, 9);
      await page.evaluate(() => { const r = JSON.parse(localStorage['words:records']); r[0].t = 100; localStorage['words:records'] = JSON.stringify(r); localStorage['words:ghosts'] = JSON.stringify({ 'clues:beginner': { t: 100, pace: [2, 4, 6, 8, 20, 40, 60, 80, 90] } }); }); await page.reload();
      const b = await open('clues', 'beginner'); assert.ok(await race.isVisible()); await page.waitForTimeout(3500); assert.match(await race.getAttribute('aria-label'), /You’ve found 0%. Your best game was at [1-3]\d% by now/); await swipe(b.p.words[0].at); await shot('ghost');
      for (const on of [false, true]) { await act('menu').tap(); await act('settings').tap(); await page.locator('[data-k=ghost]').tap(); await act('closeSheet').tap(); await page.waitForTimeout(600); assert.equal(await race.isVisible(), on); }
      await finish(await game()); await page.locator('.result').waitFor();
    });
    await step('a challenge carries the pace, so a friend races your ghost', async () => {
      await act('shareResult').tap(); const link = (await page.evaluate(() => window.shared.text)).match(/http\S+/)[0]; assert.match(link, /&c=\d+\.0\.\d{18}$/);
      await visit(`#${link.split('#')[1].replace(/c=\d+\.0\.\d+/, 'c=50.0.051015202530354050')}`); await page.locator('#yes').tap(); await page.waitForTimeout(3500); const g = await game(); assert.deepEqual(g.ghost.pace, [5, 10, 15, 20, 25, 30, 35, 40, 50]); assert.match(await race.getAttribute('aria-label'), /Your friend was at [1-9]/);
    });
  },
  review: async ({ page, act, shot, step }) => {
    const seed = (n) => page.evaluate((n) => {
      const recs = [], daily = {}, y = 2026;
      for (let k = 0; k < n; k++) { const at = new Date(y, (k * 7) % 12, 1 + (k % 27), 12), key = `${y}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`; recs.push({ id: `r${k}`, d: 'medium', v: k % 5 ? 'classic' : 'bendy', th: 'x', b: '000000000000', t: 200 + k, m: k % 3 ? 0 : 1, h: 0, at: +at, ...(k % 2 ? { k: key } : {}) }); if (k % 2) daily[key] = { 'classic:medium': { t: 200, on: true } }; }
      recs.unshift({ id: 'old', d: 'easy', v: 'classic', th: 'x', b: '0', t: 99, m: 0, h: 0, at: +new Date(2025, 5, 1) });
      localStorage['words:records'] = JSON.stringify(recs); localStorage['words:daily'] = JSON.stringify(daily);
    }, n), card = page.locator('.card.review'), canvas = page.locator('#poster canvas');
    await step('the year in review appears on the home page around New Year', async () => {
      assert.equal(await card.count(), 0, 'nothing to show yet'); await seed(180); await page.clock.setFixedTime(new Date(2026, 10, 20, 12)); await page.reload(); assert.equal(await card.count(), 0, 'not in November');
      await page.clock.setFixedTime(new Date(2027, 0, 3, 12)); await page.reload(); assert.match(await card.textContent(), /Your 2026/); await shot('review-home');
      await card.tap(); await canvas.waitFor(); assert.match(await canvas.getAttribute('aria-label'), /2026 in word searches. 180 puzzles finished.*Words found: 2,160/); const look = () => page.evaluate(() => document.querySelector('#poster canvas').toDataURL()); await page.waitForTimeout(1300); const early = await look(); await page.waitForTimeout(3000); assert.notEqual(await look(), early, 'it moves'); await shot('review'); await act('replayPoster').tap(); assert.equal(await canvas.count(), 1);
    });
    await step('the picture shares as a file, or saves where sharing isn’t offered', async () => {
      await page.evaluate(() => { Object.defineProperty(navigator, 'canShare', { value: () => !window.noShare }); }); await act('sharePoster').tap(); assert.deepEqual(await page.evaluate(() => { const f = window.shared.files[0]; return [f.name, f.type, f.size > 20000]; }), ['word-searches-2026.png', 'image/png', true]);
      await page.evaluate(() => { window.noShare = true; }); const [d] = await Promise.all([page.waitForEvent('download'), act('sharePoster').tap()]); assert.equal(d.suggestedFilename(), 'word-searches-2026.png'); if (shots) await d.saveAs(`${shots}/review-picture.png`);
    });
    await step('other years are a tap away, and it stays on the Stats page', async () => {
      await page.locator('[data-act=review][data-y="2025"]').tap(); await page.locator('#poster canvas[aria-label^="2025"]').waitFor(); await act('closeSheet').tap(); await page.clock.setFixedTime(new Date(2027, 0, 8, 12)); await page.reload(); assert.equal(await card.count(), 0, 'gone after 7 January');
      await page.locator('#tabs [data-v=stats]').tap(); await act('review').tap(); await page.locator('#poster canvas[aria-label^="2026"]').waitFor();
    });
  },
  own: async ({ page, act, game, step, visit, finish, toast }) => {
    let sent;
    await step('made from your own words, then sent', async () => { await act('play').tap(); await act('own').tap(); await page.fill('#own-title', '<b>Fun</b>'); await page.fill('#own-words', 'Café, ice cream\nparty; at\nballoon'); await act('ownSend').tap(); await page.waitForFunction(() => window.shared); sent = (await page.evaluate(() => window.shared)).url; });
    await step('the link opens the same puzzle, with the title as plain text', async () => { await visit(`#${sent.split('#')[1]}`); await page.locator('#board').waitFor(); const g = await game(); assert.deepEqual(g.p.words.map((w) => w.w), ['BALLOON', 'CAFE', 'ICECREAM', 'PARTY']); assert.equal(await page.locator('.title strong').innerText(), '<b>Fun</b>'); await finish(g); await page.locator('.result').waitFor(); await act('shareResult').tap(); assert.match((await page.evaluate(() => window.shared)).text, /Can you beat that/); });
    await step('a friend’s time to beat', async () => { const p = generate({ type: 'classic', level: 'easy', seed: 'abc', theme: 'pets', gen: 1 }); await visit(link(p, '&c=95.2')); await page.locator('#sheet', { hasText: 'Can you beat 1:35' }).waitFor(); await page.locator('#yes').tap(); const g = await game(); assert.equal(g.p.grid, p.grid); await finish(g); await page.locator('.result', { hasText: 'You beat 1:35' }).waitFor(); });
    await step('broken links are turned away', async () => { for (const h of ['#own=zzz', own(['x', 5, 5, 'ABC', 'AB', 'easy']), own(['x', 4, 4, '<img src=x>12345', 'AB', 'easy']), '#p=classic.easy', '#p=nope.easy.a.b.1', '#p=classic.easy.a.pets.3', '#p=classic.easy.a.pets.0', '#p=classic.easy.a.nope.1']) { await visit(h); await toast('link'); assert.equal(await page.locator('#board').count(), 0); } });
  },
  paper: async ({ page, act, game, step, toast }) => {
    const p = generate({ type: 'classic', level: 'medium', seed: 'scan', theme: (await import('../js/words.js')).THEMES[3].id });
    const photo = async (turn) => { const other = await page.context().newPage(); await other.setViewportSize({ width: 900, height: 900 }); await other.setContent(`<body style="margin:0;background:#a98"><div style="position:absolute;inset:60px;background:#f6f3ea;transform:rotate(${turn}deg) scale(.9);display:grid;grid-template-columns:repeat(${p.cols},1fr);padding:30px;font:600 38px Arial,sans-serif;color:#222">${[...p.grid].map((c) => `<span style="display:grid;place-items:center">${c}</span>`).join('')}</div>`); const buffer = await other.screenshot({ type: 'jpeg', quality: 80 }); await other.close(); return { name: 'page.jpg', mimeType: 'image/jpeg', buffer }; };
    const scan = async (file) => { const [f] = await Promise.all([page.waitForEvent('filechooser'), act('scan').tap()]); await f.setFiles(file); };
    await step('a blank photo says so', async () => { await act('play').tap(); await scan(blank); await page.locator('#sheet h2', { hasText: 'Couldn’t read' }).waitFor(); await page.mouse.click(195, 12); await page.locator('#sheet-wrap').waitFor({ state: 'hidden' }); });
    await step('a photo is read, straight or sideways', async () => { for (const t of [4, 90]) { await scan(await photo(t)); await page.locator('.create #board').waitFor(); assert.equal((await page.locator('.cell b').allTextContents()).join(''), p.grid); await toast(`${p.rows} rows of ${p.cols}`); await page.locator('#app [data-v=choose]').tap(); } });
    await step('then the words go in, and one that isn’t there is pointed out', async () => { await scan(await photo(-3)); await act('draftNext').tap(); await page.fill('#own-words', [...p.words.map((w) => w.w), 'ZZZZZ'].join('\n')); await act('ownPlay').tap(); await page.locator('#sheet', { hasText: 'ZZZZZ' }).waitFor(); await page.locator('#yes').tap(); assert.deepEqual((await game()).p.words.map((w) => w.at), p.words.map((w) => w.at)); await act('leave').tap(); });
    await step('typing and pasting', async () => { await act('play').tap(); await act('create').tap(); await page.keyboard.type('AB'); await page.keyboard.press('Backspace'); assert.equal(await page.locator('#sub').innerText(), '143 left to fill in'); await page.evaluate(() => navigator.clipboard.writeText('C A T S\nX O Y Z\nQ W W W\nP L M K\n\nCATS, COW')); await act('draftPaste').tap(); await page.waitForFunction(() => document.querySelectorAll('.cell').length === 16); assert.equal((await page.locator('.cell b').allTextContents()).join(''), 'CATSXOYZQWWWPLMK'); await act('draftNext').tap(); await act('ownPlay').tap(); await toast('All 2'); });
  },
  settings: async ({ page, act, saved, open, swipe, step, toast }) => {
    await step('every setting can be changed, and it sticks', async () => { await act('settings').tap(); const n = await page.locator('#sheet [data-act=toggle]').count(); for (let i = 0; i < n; i++) await page.locator('#sheet [data-act=toggle]').nth(i).tap(); for (const [k, v] of [['theme', 'black'], ['pen', 'ring'], ['got', 'hide'], ['order', 'long'], ['limit', '3'], ['lower', 'true'], ['letters', 'large']]) await page.locator(`#sheet [data-act=pick][data-k=${k}][data-v="${v}"]`).tap(); const s = await saved('settings'); assert.equal(s.limit, 3); assert.equal(s.lower, true); assert.equal(s.near, false); await act('closeSheet').tap(); });
    await step('the limit stops a game, and found words are hidden', async () => { const g = await open('classic', 'hard'); await swipe(g.p.words[0].at); assert.equal(await page.locator('.word').count(), g.p.words.length - 1); const long = g.p.words.filter((w) => w.w.length > 5).slice(1); for (let i = 0; i < 3; i++) await swipe(long[i].at.slice(0, 4)); await page.locator('#sheet', { hasText: '3 wrong swipes' }).waitFor(); await act('doRestart').tap(); assert.equal(await page.locator('.word').count(), g.p.words.length); });
    await step('a backup restores, and erasing clears', async () => { await act('leave').tap(); await act('settings').tap(); const [d] = await Promise.all([page.waitForEvent('download'), act('backup').tap()]), path = await d.path(); await act('reset').tap(); await Promise.all([page.waitForNavigation(), page.locator('#yes').tap()]); assert.equal(await saved('games'), null); await act('settings').tap(); let f; [f] = await Promise.all([page.waitForEvent('filechooser'), act('restore').tap()]); await f.setFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{}') }); await toast('isn’t a'); [f] = await Promise.all([page.waitForEvent('filechooser'), act('restore').tap()]); await Promise.all([page.waitForNavigation(), f.setFiles(path)]); assert.equal((await saved('games')).length, 1); });
  },
  install: async ({ page, act, step }) => { await step('offers to install, once', async () => { await page.locator('#sheet[data-kind=install]').waitFor(); await act('closeSheet').tap(); await page.reload(); await page.waitForTimeout(1900); assert.equal(await page.locator('#sheet[data-kind=install]').count(), 0); }); },
};
const names = Object.keys(groups).filter((n) => !only || only.split(',').includes(n));
const done = await Promise.allSettled(names.map((n) => run(n, groups[n])));
done.forEach((r, i) => r.status === 'rejected' && console.error(`\n${names[i]}:`, r.reason));
await browser.close(); await close();
process.exitCode = done.some((r) => r.status === 'rejected') ? 1 : 0;
