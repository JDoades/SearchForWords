// What a player finds hard: the coach's memory, and the pauses in a finished
// game. No page access, so tests can check it directly.
import { SKILLS } from './engine.js';

/** A hint was needed for this skill. */
export const asked = (coach, key) => { const c = (coach[key] ||= { n: 0, ok: 0 }); c.n++; c.at = Date.now(); };
/** Got through a practice unaided, so it matters half as much from now on. */
export const found = (coach, key) => { const c = (coach[key] ||= { n: 0, ok: 0 }); c.ok++; c.n = Math.floor(c.n / 2); };
/** Skills worth practising, neediest first. Once can be a slip, twice is a habit. */
export const weakest = (coach, count = 3) => Object.entries(coach)
  .filter(([key, c]) => c.n >= 2 && SKILLS.some((s) => s.key === key))
  .sort((a, b) => b[1].n - a[1].n || b[1].at - a[1].at).slice(0, count).map(([key, c]) => ({ key, n: c.n }));

// A game's log is a list of [seconds, word, how] for each word found and
// [seconds, -1, first cell, last cell] for each wrong swipe. How is a sum of:
// 1 a hint was used, 2 there was a wrong swipe first, 4 the spotlight was on it.

/** The longest searches: { at, wait, from, i, hinted }, where `at` is the place in the log. */
export function stuckMoments(log, count = 3) {
  const finds = log.map((l, at) => ({ l, at })).filter(({ l }) => l[1] >= 0);
  const gaps = finds.map(({ l, at }, k) => { const from = k ? finds[k - 1].l[0] : 0; return { at, wait: l[0] - from, from, i: l[1], hinted: !!(l[2] & 1) }; });
  if (gaps.length < 4) return [];
  const usual = gaps.map((x) => x.wait).sort((a, b) => a - b)[gaps.length >> 1];
  return gaps.filter((x) => x.wait >= 15 && x.wait >= usual * 2.2).sort((a, b) => b.wait - a.wait).slice(0, count).sort((a, b) => a.at - b.at).map((x) => ({ ...x, wait: Math.floor(x.wait) }));
}
/** How each word went, in the order they were found. */
export const marksOf = (log) => log.filter((l) => l[1] >= 0).map((l) => l[2]);
