// Puts scores copied from another copy of the app together with this one's. On
// an iPhone the installed app and the browser can't see each other's, so the
// clipboard carries them. Nothing here is ever lost or counted twice, however
// often it's done. What's pasted could come from anywhere, so each piece is
// rebuilt from parts the app could have made, and anything else is left out.
import { PLANS, SKILLS, levelsFor, themesFor, typeById } from './engine.js';
import { JOKES, SAYINGS } from './extras.js';
import { BADGES } from './content.js';
import { trimmed } from './rewards.js';

const LINE = 'Search for Words scores. In Search for Words, open Settings and tap Paste my scores.';
export const packScores = (all) => `${LINE}\n${JSON.stringify(all)}`;
export function unpackScores(text) {
  const from = text.indexOf('{');
  if (from < 0 || text.length > 2e7) return null;
  try { const x = JSON.parse(text.slice(from, text.lastIndexOf('}') + 1)); return x?.app === 'searchforwords' && x.data && typeof x.data === 'object' ? x.data : null; } catch { return null; }
}

const whole = (n, max = 1e9) => Number.isInteger(n) && n >= 0 && n <= max;
const real = (n, max = 1e9) => typeof n === 'number' && n >= 0 && n <= max;
const row = (a, max) => Array.isArray(a) && a.every((x) => whole(x, max));
const list = (x) => (Array.isArray(x) ? x : []);
const each = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.entries(x) : []);
const isId = (x) => typeof x === 'string' && /^\w{1,60}$/.test(x);
const isDay = (k) => { if (typeof k !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(k)) return false; const d = new Date(`${k}T00:00:00Z`); return !isNaN(d) && d.toISOString().slice(0, 10) === k; };
const isKind = (type, level) => !!typeById(type) && levelsFor(type).some((l) => l.id === level);
const isSlot = (s) => { const [type, level, more] = s.split(':'); return more === undefined && isKind(type, level); };
const themeOf = (type, id) => (id && typeof id === 'string' ? themesFor(type).find((t) => t.id === id) : null);
const count = (n) => (whole(n) ? n : 0);
const pace = (p) => (row(p, 99) && p.length === 9 ? p.slice() : null);

function result(r) {
  return r && real(r.t) ? { t: r.t, on: r.on === true, m: count(r.m), h: count(r.h), p: r.p ? 1 : 0, marks: row(r.marks, 7) && r.marks.length <= 60 ? r.marks.slice() : [] } : null;
}
function record(r) {
  if (!r || !isKind(r.v, r.d) || !real(r.t) || !real(r.at, Date.now() + 1728e5)) return null;
  const out = { ...(isId(r.id) ? { id: r.id } : {}), d: r.d, v: r.v, ...(themeOf(r.v, r.th) ? { th: r.th } : {}), t: r.t, m: count(r.m), h: count(r.h), p: r.p ? 1 : 0, b: typeof r.b === 'string' && /^[0-7]{1,60}$/.test(r.b) ? r.b : '', at: r.at };
  if (isDay(r.k)) out.k = r.k; else if (isDay(r.boss)) out.boss = r.boss;
  if (typeof r.q === 'string' && /^(p=[a-z]+\.[a-z]+\.[\w-]{1,40}\.[\w-]{1,40}\.\d{1,4}|own=[\w-]{1,6000})$/.test(r.q)) out.q = r.q;
  return out;
}
/** The puzzle itself, or null. Clues, pictures, themes and messages are looked up here rather than believed. */
function puzzle(p) {
  if (!p || !isKind(p.type, p.level) || !whole(p.rows, 24) || !whole(p.cols, 24) || p.rows < 4 || p.cols < 4) return null;
  if (typeof p.grid !== 'string' || !/^[A-Z.]+$/.test(p.grid) || p.grid.length !== p.rows * p.cols || !list(p.words).length || p.words.length > 60) return null;
  const theme = themeOf(p.type, p.theme), size = p.grid.length;
  if (!theme && (p.theme !== '' || p.type !== 'classic' || typeof p.title !== 'string')) return null;
  const out = { type: p.type, level: p.level, ...(typeof p.seed === 'string' && /^[\w-]{1,40}$/.test(p.seed) ? { seed: p.seed } : {}), theme: theme ? theme.id : '', title: theme ? theme.title : p.title.slice(0, 40), rows: p.rows, cols: p.cols, grid: p.grid, words: [], ...(whole(p.gen, 99) && p.gen ? { gen: p.gen } : {}) };
  if (theme && !out.seed) return null;
  for (const x of p.words) {
    if (!x || typeof x.w !== 'string' || !/^[A-Z]{2,24}$/.test(x.w) || !spells(p.grid, x.at, x.w)) return null;
    const word = { w: x.w, at: x.at.slice() };
    if (theme?.by) { if (!Object.hasOwn(theme.by, x.w)) return null; word.by = theme.by[x.w]; }
    out.words.push(word);
  }
  if (p.type === 'mystery') out.show = PLANS.mystery[p.level].show;
  if (p.type === 'secret') {
    const m = [...JOKES, ...SAYINGS].find(([ask, say]) => ask === p.ask && say === p.say);
    if (!m || !row(p.left, size - 1) || p.left.map((i) => p.grid[i]).join('') !== p.say.toUpperCase().replace(/[^A-Z]/g, '')) return null;
    Object.assign(out, { ask: m[0], say: m[1], left: p.left.slice() });
  }
  return out;
}
const spells = (grid, at, w) => row(at, grid.length - 1) && at.length === w.length && new Set(at).size === at.length && at.map((i) => grid[i]).join('') === w;
/** What happened when, or null. Finds are [time, word, how] and wrong swipes [time, -1, from, to]. */
const moves = (log, p) => (Array.isArray(log) && log.length < 5000 && log.every((m) => Array.isArray(m) && real(m[0]) && (m[1] === -1 ? m.length === 4 && row(m.slice(2), p.grid.length - 1) : m.length === 3 && whole(m[1], p.words.length - 1) && whole(m[2], 7))) ? log.map((m) => m.slice()) : null);
/** Where each word was found: a list of cells, or 0. */
const finds = (a, p) => (Array.isArray(a) && a.length === p.words.length && a.every((at, i) => at === 0 || spells(p.grid, at, p.words[i].w)) ? a.map((at) => at && at.slice()) : null);
const base = (x) => { const p = x && isId(x.id) && puzzle(x.p); return p ? { id: x.id, type: p.type, level: p.level, ...(p.seed ? { seed: p.seed } : {}), theme: p.theme, p } : null; };
function openGame(x) {
  const out = base(x), dated = x?.kind === 'daily' || x?.kind === 'boss';
  if (!out || x.done || !(dated ? isDay(x.date) : ['normal', 'custom', 'challenge'].includes(x.kind)) || !real(x.t)) return null;
  const { p } = out, n = p.words.length, found = finds(x.found, p), log = moves(x.log, p);
  if (!found || !log || !row(x.order, n - 1) || new Set(x.order).size !== x.order.length || x.order.length !== found.filter(Boolean).length || !x.order.every((i) => found[i]) || x.order.length === n) return null;
  const some = (o, max) => Object.fromEntries(each(o).filter(([k, v]) => /^\d{1,2}$/.test(k) && +k < n && whole(v, max)));
  Object.assign(out, { kind: x.kind, ...(dated ? { date: x.date } : {}), found, order: x.order.slice(), log, told: some(x.told, 2), seen: some(x.seen, 1), dots: row(x.dots, p.grid.length - 1) ? x.dots.slice() : [], turn: whole(x.turn, 3) ? x.turn : 0, t: x.t, mistakes: count(x.mistakes), hints: count(x.hints), updated: real(x.updated, Date.now()) ? x.updated : 0 });
  for (const k of ['spot', 'usedSpot', 'slipped', 'replay', 'noLimit', 'revealed']) out[k] = x[k] === true;
  const rival = (r) => ({ t: r.t, pace: pace(r.pace) });
  if (x.kind === 'challenge') { if (!real(x.beat?.t) || !x.beat.t) return null; out.beat = { ...rival(x.beat), h: count(x.beat.h) }; }
  out.ghost = real(x.ghost?.t) && x.ghost.t ? { ...rival(x.ghost), ...(x.ghost.friend === true ? { friend: true } : {}) } : null;
  return out;
}
function film(x) {
  const out = base(x), log = out && moves(x.log, out.p), found = out && finds(x.found, out.p);
  return log?.some((m) => m[1] >= 0) && found?.every(Boolean) && real(x.t) ? { ...out, log, found, t: x.t } : null;
}

/**
 * Everything in `mine`, plus whatever `theirs` adds. Both are what a backup
 * holds. `added` counts the results and unfinished games that weren't here.
 */
export function merge(mine, theirs) {
  const out = { ...mine }, added = { results: 0, games: 0 };
  // Results. One of each daily and boss, because only the first finish counts.
  const same = (r) => (r.k ? `${r.k}:${r.v}:${r.d}` : r.boss ? `boss:${r.boss}` : r.id || `${r.at}:${r.t}`);
  const records = list(mine.records).slice(), seen = new Set(records.flatMap((r) => [same(r), r.id].filter(Boolean)));
  for (const r of list(theirs.records).map(record)) if (r && !seen.has(same(r)) && !seen.has(r.id)) { seen.add(same(r)); if (r.id) seen.add(r.id); records.push(r); added.results++; }
  out.records = trimmed(records.sort((a, b) => a.at - b.at));

  out.daily = Object.fromEntries(Object.entries(mine.daily || {}).map(([k, x]) => [k, { ...x }]));
  for (const [k, day] of each(theirs.daily)) if (isDay(k)) for (const [s, x] of each(day)) {
    const r = isSlot(s) && result(x), was = out.daily[k]?.[s];
    if (r && (!was || (r.on && !was.on))) (out.daily[k] ||= {})[s] = r; // finished on the day is what streaks need
  }
  out.bosses = { ...mine.bosses };
  for (const [k, x] of each(theirs.bosses)) { const r = isDay(k) && !out.bosses[k] && result(x); if (r) { delete r.on; out.bosses[k] = r; } }
  out.badges = { ...mine.badges };
  for (const [k, at] of each(theirs.badges)) if (BADGES.some((b) => b.id === k) && real(at, Date.now()) && at) out.badges[k] = Math.min(at, out.badges[k] ?? Infinity);
  out.ghosts = { ...mine.ghosts };
  for (const [s, x] of each(theirs.ghosts)) if (isSlot(s) && real(x?.t) && x.t && pace(x.pace) && !(out.ghosts[s]?.t <= x.t)) out.ghosts[s] = { t: x.t, pace: pace(x.pace) };
  out.coach = { ...mine.coach };
  for (const [k, c] of each(theirs.coach)) if (SKILLS.some((s) => s.key === k) && whole(c?.n) && whole(c.ok) && !(out.coach[k]?.at >= (c.at || 0))) out.coach[k] = { n: c.n, ok: c.ok, at: real(c.at, Date.now()) ? c.at : 0 };

  const films = list(mine.replays), have = new Set(films.map((x) => x.id)), when = new Map(out.records.map((r) => [r.id, r.at]));
  out.replays = films.slice();
  for (const x of list(theirs.replays).map(film)) if (x && !have.has(x.id)) { have.add(x.id); out.replays.push(x); }
  if (out.replays.length > 15) out.replays = out.replays.sort((a, b) => (when.get(b.id) || 0) - (when.get(a.id) || 0)).slice(0, 15);

  // Unfinished games. Of two goes at the same one, the one that got further.
  const over = new Set(out.records.map((r) => r.id)), done = (x) => over.has(x.id) || (!x.replay && (x.kind === 'daily' ? out.daily[x.date]?.[`${x.type}:${x.level}`] : x.kind === 'boss' && out.bosses[x.date]));
  const name = (x) => (x.kind === 'daily' ? `${x.date}:${x.type}:${x.level}` : x.kind === 'boss' ? `boss:${x.date}` : x.id);
  const games = new Map(list(mine.games).map((x) => [name(x), x]));
  for (const x of list(theirs.games).map(openGame)) if (x && !done(x)) { const was = games.get(name(x)); if (!was) added.games++; if (!was || x.order.length > was.order.length) games.set(name(x), x); }
  out.games = [...games.values()].filter((x) => !done(x)).sort((a, b) => (b.updated || 0) - (a.updated || 0)).slice(0, 30);

  out.prefs = { ...mine.prefs, ...(theirs.prefs?.taught === true ? { taught: true } : {}) };
  return { data: out, added };
}
