// Streaks, trophies, hat-tricks and what they unlock. All of it is worked out
// from the saved results each time, so nothing can drift or be lost separately.
// `daily` is { date: { 'classic:hard': result } }, where `on` means on the day.

const num = (k) => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
const key = (n) => new Date(n * 864e5).toISOString().slice(0, 10);
const playedDays = (daily) => Object.keys(daily).filter((k) => Object.values(daily[k]).some((r) => r.on)).sort();

export const SAVER_EVERY = 7, SAVER_MAX = 2;
/**
 * Every seventh day in a streak earns a saver, two at most. Missed days use
 * them up by themselves, but only if there are enough to rescue the streak.
 */
export function streaks(daily, today) {
  let now = 0, best = 0, savers = 0, prev = null;
  const saved = [];
  const gap = (upTo) => {
    const missed = upTo - prev - 1;
    if (missed <= 0) return;
    if (missed > savers) { now = 0; return; }
    savers -= missed;
    for (let n = prev + 1; n < upTo; n++) saved.push(key(n));
  };
  for (const k of playedDays(daily)) {
    const n = num(k);
    if (prev !== null) gap(n);
    now++; best = Math.max(best, now); prev = n;
    if (now % SAVER_EVERY === 0) savers = Math.min(SAVER_MAX, savers + 1);
  }
  if (prev !== null) gap(num(today));
  return { now, best, savers, saved, toSaver: savers >= SAVER_MAX ? 0 : SAVER_EVERY - (now % SAVER_EVERY) };
}

export const CUPS = [{ id: 'bronze', days: 10 }, { id: 'silver', days: 20 }, { id: 'gold', days: 31 }];
/** Months with a daily finished on the day, oldest first. Gold takes every day of the month. */
export function trophies(daily) {
  const months = {};
  for (const k of playedDays(daily)) months[k.slice(0, 7)] = (months[k.slice(0, 7)] || 0) + 1;
  return Object.entries(months).map(([month, days]) => {
    const [y, m] = month.split('-').map(Number), all = new Date(y, m, 0).getDate();
    const next = [10, 20, all].find((n) => days < n);
    return { month, days, all, cup: days >= all ? 'gold' : days >= 20 ? 'silver' : days >= 10 ? 'bronze' : '', next: next ? next - days : 0, nextCup: next === all ? 'gold' : next === 20 ? 'silver' : next === 10 ? 'bronze' : '' };
  });
}

export const HAT = ['easy', 'medium', 'hard'];
/** Which of the three are done, in one type, on the day itself. */
export const hatOn = (daily, k, type) => HAT.filter((d) => daily[k]?.[`${type}:${d}`]?.on);
export function hats(daily) {
  let n = 0;
  for (const day of Object.values(daily)) for (const s of Object.keys(day)) if (s.endsWith(':easy') && HAT.every((d) => day[`${s.slice(0, -5)}:${d}`]?.on)) n++;
  return n;
}

export const UNLOCKS = [
  { id: 'accent:red', name: 'Red pen', how: 'Reach a 7-day streak', ok: (s) => s.best >= 7 },
  { id: 'confetti:hearts', name: 'Heart confetti', how: 'Reach a 14-day streak', ok: (s) => s.best >= 14 },
  { id: 'accent:teal', name: 'Teal pen', how: 'Win any monthly trophy', ok: (s) => s.cups >= 1 },
  { id: 'ink:pastel', name: 'Pastel highlighters', how: 'Win a silver trophy', ok: (s) => s.silver >= 1 },
  { id: 'accent:gold', name: 'Gold pen', how: 'Win a gold trophy', ok: (s) => s.gold >= 1 },
  { id: 'confetti:stars', name: 'Star confetti', how: 'Get a daily hat-trick', ok: (s) => s.hats >= 1 },
  { id: 'confetti:snow', name: 'Snow confetti', how: 'Get 5 daily hat-tricks', ok: (s) => s.hats >= 5 },
  { id: 'confetti:ghosts', name: 'Ghost confetti', how: 'Beat a weekly boss', ok: (s) => s.bosses >= 1 },
  { id: 'ink:neon', name: 'Neon highlighters', how: 'Beat 3 weekly bosses', ok: (s) => s.bosses >= 3 },
];
export function standing(daily, bosses, today) {
  const t = trophies(daily), st = streaks(daily, today), s = { best: st.best, hats: hats(daily), bosses: Object.keys(bosses).length,
    cups: t.filter((x) => x.cup).length, silver: t.filter((x) => x.cup === 'silver' || x.cup === 'gold').length, gold: t.filter((x) => x.cup === 'gold').length };
  return { ...s, streak: st, trophies: t, open: UNLOCKS.filter((u) => u.ok(s)).map((u) => u.id) };
}

// ---- the ghost: your best game at this difficulty, or a friend's

/** When each tenth of the words had been found, as hundredths of the whole time. */
export function paceOf({ log, t }) {
  const finds = (log || []).filter((l) => l[1] >= 0);
  if (!finds.length || !(t > 0)) return null;
  const pace = [];
  finds.forEach(([at], k) => { while (pace.length < 9 && (k + 1) / finds.length >= (pace.length + 1) / 10) pace.push(Math.max(0, Math.min(99, Math.round((at / t) * 100)))); });
  return pace;
}
/** How many of the words the ghost had found after `t` seconds, from 0 to 1. */
export function ghostAt(ghost, t) {
  const x = (t / ghost.t) * 100, p = [0, ...(ghost.pace || [10, 20, 30, 40, 50, 60, 70, 80, 90]), 100];
  if (x >= 100) return 1;
  let k = 0;
  while (p[k + 1] <= x) k++;
  return (k + (x - p[k]) / (p[k + 1] - p[k])) / 10;
}
export const packPace = (p) => (p ? p.map((n) => String(n).padStart(2, '0')).join('') : '');
export function unpackPace(text) {
  if (!/^\d{18}$/.test(text || '')) return null;
  const p = text.match(/../g).map(Number);
  return p.every((n, k) => !k || n >= p[k - 1]) ? p : null;
}

/** The results worth keeping. Made-up puzzles have long links, so only the newest 30 can still be shared. */
export function trimmed(records) {
  let own = 0;
  return records.slice(-2000).reverse().map((r) => { if (!r.q?.startsWith('own=') || ++own <= 30) return r; const { q, ...rest } = r; return rest; }).reverse();
}
