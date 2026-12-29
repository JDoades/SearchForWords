import test from 'node:test';
import assert from 'node:assert/strict';
import { merge, packScores, unpackScores } from '../js/merge.js';
import { generate, themesFor, levelsFor, TYPES, fromWords, fromPaper } from '../js/engine.js';

const rec = (id, at, more = {}) => ({ id, d: 'easy', v: 'classic', t: 100, m: 0, h: 0, p: 0, b: '000000000', at, ...more });
const day = (t, on = true) => ({ t, on, m: 0, h: 0, p: 0, marks: [0, 1, 4] });
const none = () => ({ records: [], daily: {}, badges: {}, bosses: {}, ghosts: {}, coach: {}, replays: [], games: [], prefs: {} });
const make = (type, level = levelsFor(type)[0].id) => generate({ type, level, seed: 'merge', theme: themesFor(type)[0].id });
const open = (p, n = 1, more = {}) => ({ id: '1', kind: 'normal', type: p.type, level: p.level, seed: p.seed, theme: p.theme, p, found: p.words.map((w, i) => (i < n ? w.at : 0)), order: p.words.map((_, i) => i).slice(0, n), log: [[0.5, -1, 0, 3], ...p.words.slice(0, n).map((_, i) => [i + 1, i, 0])], told: { 0: 2 }, seen: {}, dots: [3], turn: 1, t: 9, mistakes: 1, hints: 1, spot: false, usedSpot: true, ghost: null, updated: 5, ...more });
const copy = (x) => JSON.parse(JSON.stringify(x));

test('results add up in order, once each', () => {
  const a = { ...none(), records: [rec('a', 1), rec('c', 3)] }, b = { ...none(), records: [rec('b', 2), rec('c', 3)] };
  const { data, added } = merge(a, b);
  assert.deepEqual(data.records.map((r) => r.id), ['a', 'b', 'c']); assert.equal(added.results, 1);
  assert.deepEqual(merge(data, b).data, data, 'again changes nothing'); assert.equal(merge(data, b).added.results, 0);
  assert.deepEqual(merge(b, a).data.records.map((r) => r.id), ['a', 'b', 'c'], 'either way round');
  assert.equal(a.records.length, 2, 'and what came in is left alone');
});
test('the same daily finished in both counts once, and finishing it on the day wins', () => {
  const a = { ...none(), records: [rec('a', 1, { k: '2026-03-01' })], daily: { '2026-03-01': { 'classic:easy': day(100, false) } } }, b = { ...none(), records: [rec('b', 2, { k: '2026-03-01' })], daily: { '2026-03-01': { 'classic:easy': day(90), 'mini:easy': day(20) }, '2026-03-02': { 'classic:hard': day(50) } } };
  const { data } = merge(a, b);
  assert.equal(data.records.length, 1); assert.equal(data.daily['2026-03-01']['classic:easy'].on, true); assert.equal(Object.keys(data.daily['2026-03-01']).length, 2); assert.equal(data.daily['2026-03-02']['classic:hard'].t, 50);
  assert.equal(a.daily['2026-03-01']['classic:easy'].on, false);
});
test('bosses, badges and ghosts', () => {
  const pace = [1, 2, 3, 4, 5, 6, 7, 8, 9], a = { ...none(), bosses: { '2026-12-27': day(9) }, badges: { first: 50 }, ghosts: { 'classic:easy': { t: 50, pace } } }, b = { ...none(), bosses: { '2026-12-27': day(1), '2027-01-03': day(2) }, badges: { first: 20, ten: 30, made: 1 }, ghosts: { 'classic:easy': { t: 60, pace }, 'mini:easy': { t: 5, pace } } };
  const { data } = merge(a, b);
  assert.equal(data.bosses['2026-12-27'].t, 9); assert.equal(data.bosses['2027-01-03'].t, 2); assert.deepEqual(data.badges, { first: 20, ten: 30 }); assert.equal(data.ghosts['classic:easy'].t, 50); assert.equal(data.ghosts['mini:easy'].t, 5);
});
test('every kind of unfinished game and replay comes across whole', () => {
  const all = TYPES.flatMap((t) => levelsFor(t.id).map((l) => make(t.id, l.id)));
  all.push(fromWords({ title: 'Mine', words: ['CAFE', 'PARTY', 'BALLOON'], seed: 'x' }), fromPaper({ title: 'Page', rows: 4, cols: 4, grid: 'CATSXOYZQWWWPL.K', words: ['CATS', 'COW'] }).p);
  for (const p of all) {
    const x = copy(open(p)), { data, added } = merge(none(), { ...none(), games: [x], replays: [{ id: 'r', type: p.type, level: p.level, theme: p.theme, p: copy(p), log: x.log.concat(p.words.slice(1).map((_, i) => [i + 5, i + 1, 0])), found: p.words.map((w) => w.at), t: 50 }] }), name = `${p.type} ${p.level} ${p.title}`;
    assert.equal(added.games, 1, name); assert.deepEqual(data.games[0].p, copy(p), name); assert.equal(data.replays.length, 1, name); assert.deepEqual(data.replays[0].p, copy(p));
    for (const k of ['found', 'order', 'log', 'told', 'dots', 'turn', 't', 'usedSpot']) assert.deepEqual(data.games[0][k], x[k], k);
  }
});
test('results keep their puzzle’s link, but only the newest made-up ones', () => {
  const many = Array.from({ length: 40 }, (_, i) => rec(`o${i}`, i + 1, { q: `own=${'x'.repeat(50)}` })), { data } = merge(none(), { ...none(), records: [...many, rec('p', 99, { q: 'p=classic.easy.abc.pets.1' })] });
  assert.equal(data.records.filter((r) => r.q?.startsWith('own=')).length, 30); assert.equal(data.records[0].q, undefined); assert.equal(data.records.at(-1).q, 'p=classic.easy.abc.pets.1');
});
test('of two goes at one game, the one that got further is kept', () => {
  const p = make('classic'), w = (n) => ({ ...none(), games: [open(p, n)] });
  assert.equal(merge(w(1), w(3)).data.games[0].order.length, 3); assert.equal(merge(w(3), w(1)).data.games[0].order.length, 3); assert.equal(merge(w(1), w(3)).added.games, 0);
  assert.equal(merge(w(1), { ...none(), records: [rec('1', 9)] }).data.games.length, 0, 'finished over there');
});
test('a tampered paste can’t get anything odd in', () => {
  const bad = '<img src=x onerror=alert(1)>', p = make('clues'), s = make('secret'), swap = (q, more) => ({ ...copy(q), ...more }), words = (f) => copy(p).words.map(f);
  const theirs = { records: [rec(bad, 1, { d: bad }), rec('x', 1, { v: bad }), rec('y', 1, { t: bad }), rec('z', 1, { b: bad, k: bad, th: bad, boss: bad, q: `own=${bad}`, extra: bad }), null, 5, rec('later', Date.now() * 2)], daily: { [bad]: { 'classic:easy': day(1) }, '2026-02-31': { 'classic:easy': day(1) }, '2026-03-01': { [bad]: day(1), 'classic:easy': { t: bad }, 'classic:easy:x': day(1), 'classic:hard': { ...day(1), marks: [bad] } } },
    badges: { [bad]: 1, first: bad }, bosses: { [bad]: day(1) }, ghosts: { [bad]: { t: 1 }, 'classic:easy': { t: 1, pace: [bad] } }, coach: { [bad]: { n: 1, ok: 1 } }, replays: [{ id: 'r', p, t: 1, found: [], log: [[1, bad, 1]] }],
    games: [open(p, 1, { id: bad }), open(p, 1, { id: 'k', kind: bad }), open(p, 1, { id: 'l', found: [bad] }), open(p, 1, { id: 'm', log: [[1, 0, bad]] }), open(p, 1, { id: 'n', kind: 'daily', date: bad }), open(p, 1, { id: 'o', order: [1] }),
      ...[swap(p, { grid: bad }), swap(p, { theme: bad }), swap(p, { words: words((w) => ({ ...w, w: bad })) }), swap(p, { words: words((w) => ({ ...w, at: [0, 0, 0] })) }), swap(s, { say: bad }), swap(s, { ask: bad }), swap(p, { seed: bad })].map((q, i) => open(q, 1, { id: `p${i}` })),
      open(swap(p, { title: bad, extra: bad, words: words((w) => ({ ...w, by: bad })) }), 1, { id: 'ok', extra: bad, told: { [bad]: 1, 0: bad } })], prefs: { type: bad, taught: bad } };
  const evil = JSON.parse('{"daily":{"__proto__":{"classic:easy":{"t":1}}},"ghosts":{"__proto__":{"t":1}},"coach":{"__proto__":{"n":1,"ok":1}}}');
  const { data } = merge(none(), copy(theirs));
  assert.ok(!JSON.stringify(data).includes('<')); assert.deepEqual(data.records.map((r) => r.id).filter(Boolean), ['z']); assert.deepEqual(data.games.map((g) => g.id), ['ok']); assert.deepEqual(Object.keys(data.daily), ['2026-03-01']); assert.deepEqual(data.replays, []);
  assert.deepEqual(merge(none(), evil).data, none()); assert.equal({}.t, undefined);
  for (const junk of [{}, { records: 5, daily: [], games: 'x', badges: null, prefs: 3, replays: [null, 4] }]) assert.deepEqual(merge(none(), junk).data, none());
});
test('it survives being copied, with words around it', () => {
  const all = { app: 'searchforwords', v: 1, data: { ...none(), records: [rec('a', 1)] } };
  assert.deepEqual(unpackScores(`hello\n${packScores(all)}\n`), all.data);
  for (const x of ['', 'milk', '{', '{"app":"searchforwords"}', '{"app":"9x9","data":{}}', '[1]', 'null']) assert.equal(unpackScores(x), null);
});
