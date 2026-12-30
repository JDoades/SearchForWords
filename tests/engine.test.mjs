import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { TYPES, LEVELS, PLANS, SKILLS, DIRS, generate, levelsFor, themesFor, dailySpec, locate, traces, dirOf, match, wrong, fromWords, fromPaper, generatePractice, skillFor, crosses } from '../js/engine.js';
import { LESSONS } from '../js/tour.js';
import { explain, tell, patch, tactic, easiest, example } from '../js/explain.js';

const spelt = (p, at) => at.map((i) => p.grid[i]).join('');
/** Everything that has to be true of any puzzle. */
function sound(p, why) {
  assert.equal(p.grid.length, p.rows * p.cols, why); assert.match(p.grid, /^[A-Z]+$/, why);
  assert.equal(new Set(p.words.map((w) => w.w)).size, p.words.length, why);
  for (const { w, at } of p.words) {
    assert.equal(spelt(p, at), w, why);
    if (p.type === 'bendy') { at.slice(1).forEach((c, k) => { const a = at[k]; assert.equal(Math.abs(((c / p.cols) | 0) - ((a / p.cols) | 0)) + Math.abs((c % p.cols) - (a % p.cols)), 1, why); }); assert.ok(traces(p, w).length); }
    else { assert.ok(dirOf(at, p.cols) >= 0, why); const all = locate(p, w), same = w === [...w].reverse().join(''); assert.equal(all.length, 1, `${why}: ${w} is there ${all.length} times${same ? ' (palindrome)' : ''}`); }
  }
}
function lessons(p, why) {
  const found = p.words.map(() => 0);
  while (found.includes(0)) {
    const i = easiest(p, found), scenes = explain(p, i, found), say = `${tell(p, i, found)} ${scenes.map((s) => s.say).join(' ')}`;
    assert.doesNotMatch(say, /undefined|NaN|null|no only|  /, `${why}: ${say}`);
    assert.deepEqual(scenes.at(-1).full, p.words[i].at);
    for (const s of scenes) for (const c of [...(s.src || []), ...(s.blocked || []), ...(s.lines || []).flatMap((l) => l.cells)]) assert.ok(c >= 0 && c < p.grid.length, why);
    assert.ok(patch(p, i).includes(p.words[i].at[0]));
    found[i] = p.words[i].at;
  }
}

for (const t of TYPES) test(`${t.name}: every theme and level makes a sound puzzle that hints can explain`, () => {
  const levels = levelsFor(t.id);
  themesFor(t.id).forEach((th, k) => {
    // Every theme gets two levels, going round so that every level is well covered.
    for (const l of new Set([levels[k % levels.length], levels[(k * 3 + 2) % levels.length]])) {
      const why = `${t.id} ${l.id} ${th.id}`, p = generate({ type: t.id, level: l.id, seed: 'test', theme: th.id }), plan = PLANS[t.id][l.id];
      assert.ok(p, why); sound(p, why); lessons(p, why);
      if (t.id !== 'bendy' && t.id !== 'secret') assert.equal(p.words.length, plan.count, why);
      if (t.id !== 'bendy') p.words.forEach((w) => assert.ok(plan.dirs.includes(dirOf(w.at, p.cols)), why));
      if (t.id === 'secret') { assert.equal(spelt(p, p.left), p.say.toUpperCase().replace(/[^A-Z]/g, ''), why); assert.equal(new Set([...p.left, ...p.words.flatMap((w) => w.at)]).size, p.grid.length); }
      if (t.id === 'bendy') assert.equal(p.words.flatMap((w) => w.at).length, p.grid.length, why);
      if (t.id === 'clues' || t.id === 'emoji') assert.ok(p.words.every((w) => w.by), why);
    }
  });
});

test('the same seed makes the same puzzle, and past dailies never change', () => {
  // The first line is from before directions were mixed, and the second from after.
  const want = readFileSync(new URL('dailies.txt', import.meta.url), 'utf8').trim().split('\n');
  const got = [['2026-11-05', '2026-12-20'], ['2026-12-31', '2027-02-14']].map((days) => { const hash = createHash('sha256'); for (const day of days) for (const t of TYPES) for (const l of levelsFor(t.id)) hash.update(JSON.stringify(generate(dailySpec(day, t.id, l.id)))); return hash.digest('hex').slice(0, 16); });
  assert.deepEqual(got, want, 'Dailies have changed. Undo that, or raise GEN and keep the old way for days that have gone.');
});
test('links from the first version still make the puzzle they were sent with', () => {
  const spec = { type: 'classic', level: 'easy', seed: 'abc', theme: 'pets' }, hash = (p) => createHash('sha256').update(JSON.stringify(p)).digest('hex').slice(0, 16);
  assert.equal(hash(generate({ ...spec, gen: 1 })), 'f613a911e210df70'); assert.equal(generate({ ...spec, gen: 1 }).gen, undefined); assert.equal(generate(spec).gen, 2);
});
test('directions are mixed, and words cross', () => {
  for (const t of TYPES.filter((x) => x.id !== 'bendy')) for (const l of levelsFor(t.id)) {
    const why = `${t.id} ${l.id}`, all = Array.from({ length: 24 }, (_, n) => generate({ type: t.id, level: l.id, seed: `mix${n}`, theme: themesFor(t.id)[n % themesFor(t.id).length].id })), ways = new Set(PLANS[t.id][l.id].dirs).size;
    const mean = (f) => all.reduce((n, p) => n + f(p), 0) / all.length, runs = (p) => p.words.map((w) => dirOf(w.at, p.cols));
    for (const p of all) { const lines = [0, 0, 0, 0]; runs(p).forEach((d) => lines[d % 4]++); if (ways > 2 && t.id !== 'mini') assert.ok(Math.max(...lines) / p.words.length < 0.6, `${why}: ${lines}`); }
    assert.ok(mean((p) => new Set(runs(p)).size) >= Math.min(ways, PLANS[t.id][l.id].count) * 0.85, `${why}: directions`);
    assert.ok(mean((p) => p.words.filter((a) => p.words.some((b) => a !== b && crosses(a.at, b.at, p.cols))).length / p.words.length) > (ways > 2 ? 0.6 : 0.3), `${why}: crossings`);
  }
  assert.ok(crosses([0, 6, 12], [1, 5], 5)); assert.ok(crosses([0, 1, 2], [1, 6, 11], 5)); assert.ok(!crosses([0, 6, 12], [1, 7, 13], 5)); assert.ok(!crosses([0, 1], [5, 6], 5));
});
test('a day’s dailies all have different themes, and none comes back too soon', () => {
  const last = {};
  for (let d = 0; d < 60; d++) {
    const day = new Date(Date.UTC(2027, 0, 1 + d)).toISOString().slice(0, 10), used = LEVELS.map((l) => dailySpec(day, 'classic', l.id).theme);
    assert.ok(new Set(used).size >= 6, day); used.forEach((t) => (last[t] = d));
  }
  assert.ok(Object.keys(last).length >= 90);
});
test('swipes', () => {
  const p = LESSONS.rules.puzzle, none = p.words.map(() => 0), cat = p.words.findIndex((w) => w.w === 'CAT');
  assert.equal(match(p, [8, 9, 10], none), cat); assert.equal(match(p, [10, 9, 8], none), cat);
  assert.equal(match(p, [8, 9], none, true), -1); assert.equal(match(p, [8, 9, 10, 11], none, true), cat); assert.equal(match(p, [8, 9, 10, 11], none, false), -1);
  assert.equal(wrong(p, [8, 9, 10], none.map((_, i) => (i === cat ? [8, 9, 10] : 0))).kind, 'again'); assert.equal(wrong(p, [8, 9], none).kind, 'part'); assert.equal(wrong(p, [0, 1, 2], none).kind, 'no');
});
test('your own words, and puzzles from paper', () => {
  const own = fromWords({ title: 'Mine', words: ['BIRTHDAY', 'CAKE', 'CANDLES', 'CAKES'], level: 'hard', seed: 'x' });
  sound(own, 'own'); assert.deepEqual(own.words.map((w) => w.w), ['BIRTHDAY', 'CAKES', 'CANDLES']);
  const { p, missing } = fromPaper({ title: '', rows: own.rows, cols: own.cols, grid: own.grid, words: ['BIRTHDAY', 'CANDLES', 'TROMBONE'] });
  assert.deepEqual(missing, ['TROMBONE']); assert.deepEqual(p.words.map((w) => w.at), own.words.filter((w) => w.w !== 'CAKES').map((w) => w.at));
});
test('practice needs the skill it says, and every one has a worked example', () => {
  for (const s of SKILLS) {
    for (const seed of ['learn', 'a', 'b', 'c', 'd']) { const p = generatePractice(s.key, seed); assert.ok(p, s.key); assert.ok(p.words.length >= 4); if (s.dirs) p.words.forEach((_, i) => assert.equal(skillFor(p, i), s.key)); if (s.key !== 'trail') sound(p, s.key); }
    const { scenes } = example(generatePractice(s.key, 'learn'), s.key);
    assert.ok(scenes.length >= 3, s.key); assert.doesNotMatch(scenes.map((x) => x.say).join(' '), /undefined|NaN/);
  }
});
test('the lessons’ puzzles are sound', () => { for (const [k, l] of Object.entries(LESSONS)) { sound(l.puzzle, k); for (const s of l.stops) if (s.find) assert.ok(l.puzzle.words.some((w) => w.w === s.find)); } assert.equal(DIRS.length, 8); });
