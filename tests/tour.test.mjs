import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LESSONS } from '../js/tour.js';
import { TYPES, locate, traces } from '../js/engine.js';

for (const [key, { puzzle: p, stops }] of Object.entries(LESSONS)) test(`the ${key} lesson fits its puzzle`, () => {
  assert.equal(p.grid.length, p.rows * p.cols);
  for (const { w, at, by } of p.words) {
    assert.equal(at.map((i) => p.grid[i]).join(''), w); assert.equal((p.type === 'bendy' ? traces(p, w) : locate(p, w)).length, 1, w);
    if (['clues', 'emoji'].includes(p.type)) assert.ok(by, w);
  }
  if (p.left) { assert.equal(p.left.map((i) => p.grid[i]).join(''), p.say.toUpperCase()); assert.equal(p.left.length + new Set(p.words.flatMap((w) => w.at)).size, p.grid.length); }
  if (p.type === 'bendy') assert.equal(p.words.flatMap((w) => w.at).length, p.grid.length);
  for (const s of stops) if (s.find) { const at = p.words.find((w) => w.w === s.find).at, shown = s.only(p); assert.ok(at.every((i) => shown.includes(i)), s.find); }
  assert.ok(stops.at(-1).end);
});
test('every type but Classic has a lesson', () => assert.deepEqual(TYPES.slice(1).filter((t) => LESSONS[t.id]?.puzzle.type !== t.id), []));
test('it installs under its full name', () => {
  const file = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), m = JSON.parse(file('manifest.webmanifest'));
  assert.equal(m.name, 'Search for Words'); assert.equal(m.short_name, 'Search for Words'); assert.match(file('index.html'), /apple-mobile-web-app-title" content="Search for Words"/);
});
