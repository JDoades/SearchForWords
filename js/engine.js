// Makes the puzzles. Everything comes from a seed and uses whole numbers, so
// the same seed gives the same puzzle on every phone. No page access, so tests
// can check it directly.
import { THEMES, ALL_WORDS } from './words.js';
import { CLUES, PICTURES, JOKES, SAYINGS } from './extras.js';

/**
 * Raise this if the same seed starts giving a different puzzle, and keep the
 * old way for old links. 1 left each word's direction to chance. 2 mixes the
 * directions up and crosses words over.
 */
export const GEN = 2;
/** Dailies and bosses before this day stay just as people played them. */
const MIXED_FROM = '2026-12-31';

export const LEVELS = [
  { id: 'beginner', name: 'Beginner', blurb: 'Across and down.' },
  { id: 'easy', name: 'Easy', blurb: 'Diagonals join in.' },
  { id: 'medium', name: 'Medium', blurb: 'Some run backwards.' },
  { id: 'hard', name: 'Hard', blurb: 'Some run upwards too.' },
  { id: 'expert', name: 'Expert', blurb: 'Any direction at all.' },
  { id: 'evil', name: 'Evil', blurb: 'The spare letters blend in.' },
  { id: 'nightmare', name: 'Nightmare', blurb: 'Full of near misses.' },
];
export const levelById = (id) => LEVELS.find((l) => l.id === id);

export const TYPES = [
  { id: 'classic', name: 'Classic', blurb: 'Find every word on the list.' },
  { id: 'secret', name: 'Secret', blurb: 'Find the words, and the letters left over spell out a message.' },
  { id: 'clues', name: 'Clues', blurb: 'Work out each word from its clue, then find it.' },
  { id: 'bendy', name: 'Bendy', blurb: 'Words turn corners, and every letter gets used.' },
  { id: 'mini', name: 'Mini', blurb: 'A quick one, for while the kettle boils.' },
  { id: 'mystery', name: 'Mystery', blurb: 'There’s no list. All you get is the theme and how long each word is.' },
  { id: 'emoji', name: 'Emoji', blurb: 'The list is pictures. Find the word for each one.' },
];
export const typeById = (id) => TYPES.find((t) => t.id === id);

// ------------------------------------------------------------------ directions

/** Right, down, down-right, up-right, then the same four backwards. */
export const DIRS = [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]];
export const HEADING = ['left to right', 'downwards', 'down to the right', 'up to the right', 'right to left', 'upwards', 'up to the left', 'down to the left'];
const FLAT = [0, 1], SLANT = [0, 1, 2], RISING = [0, 1, 2, 3], MIXED = [0, 1, 2, 3, 4], TURNED = [0, 1, 2, 3, 4, 5], ANY = [0, 1, 2, 3, 4, 5, 6, 7], AWKWARD = [0, 1, 2, 3, 4, 5, 6, 7, 3, 4, 5, 6, 6, 7, 7];

// For each type and level: the side of the grid, how many words, and their lengths.
const DIRECTIONS = [FLAT, RISING, MIXED, TURNED, ANY, ANY, AWKWARD], FIRST_DIRECTIONS = [FLAT, SLANT, RISING, TURNED, ANY, ANY, AWKWARD];
const FILLS = ['plain', 'plain', 'plain', 'plain', 'plain', 'blend', 'decoy'];
const plans = (sides, counts, lens, more = {}) => Object.fromEntries(LEVELS.map((l, k) => [l.id, sides[k] && { side: sides[k], count: counts[k], len: lens[k], dirs: DIRECTIONS[k], fill: FILLS[k], lap: k > 1, ...Object.fromEntries(Object.entries(more).map(([n, v]) => [n, v[k]])) }]).filter(([, p]) => p));
export const PLANS = {
  classic: plans([8, 10, 11, 12, 13, 14, 15], [6, 9, 12, 14, 17, 20, 24], [[3, 6], [3, 8], [4, 9], [4, 10], [4, 11], [4, 11], [4, 12]]),
  secret: plans([7, 8, 9, 10, 11, 12, 13], [7, 9, 11, 13, 16, 18, 21], [[3, 6], [3, 7], [3, 8], [3, 9], [3, 9], [3, 10], [3, 11]], { spare: [[5, 16], [8, 22], [10, 27], [13, 33], [16, 38], [18, 44], [20, 55]] }),
  clues: plans([8, 9, 10, 11, 12, 13, 14], [5, 6, 7, 8, 9, 10, 12], [[3, 7], [3, 8], [3, 9], [3, 10], [3, 11], [3, 12], [3, 12]]),
  bendy: plans([5, 6, 7, 8, 9, 10, 11], [6, 8, 10, 13, 15, 18, 22], [[3, 6], [3, 7], [4, 8], [4, 9], [4, 10], [4, 10], [4, 11]]),
  mini: Object.fromEntries([['easy', FLAT, 4], ['medium', RISING, 5], ['hard', ANY, 6]].map(([id, dirs, count]) => [id, { side: 6, count, len: [3, 5], dirs, fill: 'plain', lap: count > 4 }])),
  mystery: plans([8, 9, 10, 11, 12, 13, 14], [5, 6, 8, 9, 11, 13, 15], [[3, 6], [4, 8], [4, 9], [4, 10], [4, 11], [4, 11], [4, 12]], { show: [1, 1, 1, 1, 1, 0, 0] }),
  emoji: plans([7, 8, 9, 10, 11, 12, 13], [5, 6, 7, 9, 10, 12, 14], [[3, 6], [3, 7], [3, 8], [3, 9], [3, 10], [3, 10], [3, 10]]),
};
export const levelsFor = (type) => LEVELS.filter((l) => PLANS[type]?.[l.id]);
/** What a level of this type is like, for the home page. */
export function levelBlurb(type, id) {
  const { side } = PLANS[type][id], k = LEVELS.findIndex((l) => l.id === id);
  const own = { bendy: ['A gentle bend or two.', 'A few more corners.', 'Words start to tangle.', 'Plenty of twists.', 'Longer words, tighter turns.', 'A proper tangle.', 'All in a knot.'],
    mini: ['', 'Across and down.', 'Four directions.', 'Any direction at all.'], mystery: { 5: 'No first letters.', 6: 'No first letters, and near misses.' } }[type];
  return `${own?.[k] || LEVELS[k].blurb} ${side}×${side}.`;
}

/** Which bank of words a type draws on. */
export const bankOf = (type) => (type === 'clues' ? 'clues' : type === 'emoji' ? 'pictures' : 'words');
const BANKS = { words: THEMES, clues: CLUES, pictures: PICTURES };
export const themesFor = (type) => BANKS[bankOf(type)];

// ---------------------------------------------------------------- from a seed

/** Random numbers from 0 up to 1, the same every time for the same text. */
export function random(seed) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16;
  return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const upTo = (rnd, n) => Math.floor(rnd() * n);
const pick = (rnd, a) => a[upTo(rnd, a.length)];
export function shuffle(rnd, a) { const out = a.slice(); for (let i = out.length - 1; i > 0; i--) { const j = upTo(rnd, i + 1); [out[i], out[j]] = [out[j], out[i]]; } return out; }

const backwards = (w) => [...w].reverse().join('');
const overlaps = (a, b) => a.includes(b) || b.includes(a) || a.includes(backwards(b)) || b.includes(backwards(a));
/** Words of the right length, in a random order, with none hidden inside another. */
function choose(rnd, words, [min, max]) {
  const out = [];
  for (const w of shuffle(rnd, words)) if (w.length >= min && w.length <= max && !out.some((o) => overlaps(o, w))) out.push(w);
  return out;
}

// --------------------------------------------------------------------- lines

const lineCache = {};
/** Every straight line of cells: rows, columns and both diagonals. */
export function linesOf(rows, cols) {
  return (lineCache[`${rows}x${cols}`] ||= (() => {
    const out = [];
    for (const [dr, dc] of DIRS.slice(0, 4)) for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const br = r - dr, bc = c - dc;
      if (br >= 0 && bc >= 0 && br < rows && bc < cols) continue; // not where a line starts
      const line = [];
      for (let y = r, x = c; y >= 0 && x >= 0 && y < rows && x < cols; y += dr, x += dc) line.push(y * cols + x);
      if (line.length > 1) out.push(line);
    }
    return out;
  })());
}
/** Everywhere a word can be read in the grid, in any direction. Each is a list of cells, first letter first. */
export function locate({ grid, rows, cols }, word) {
  const out = [], back = backwards(word);
  for (const line of linesOf(rows, cols)) {
    const s = line.map((i) => grid[i] || ' ').join('');
    for (let k = s.indexOf(word); k >= 0; k = s.indexOf(word, k + 1)) out.push(line.slice(k, k + word.length));
    if (back !== word) for (let k = s.indexOf(back); k >= 0; k = s.indexOf(back, k + 1)) out.push(line.slice(k, k + word.length).reverse());
  }
  return out;
}
/** Which way a run of cells goes, or -1 if it isn't straight. */
export function dirOf(at, cols) {
  if (at.length < 2) return -1;
  const step = (a, b) => [((b / cols) | 0) - ((a / cols) | 0), (b % cols) - (a % cols)], [dr, dc] = step(at[0], at[1]);
  for (let k = 2; k < at.length; k++) { const [r, c] = step(at[k - 1], at[k]); if (r !== dr || c !== dc) return -1; }
  return DIRS.findIndex(([r, c]) => r === dr && c === dc);
}

// Words nobody wants turning up by chance. Scrambled, so this file is fit to read.
const RUDE = 'shpx shx sphx fuvg phag pbpx qvpx cvff jnax gjng nefr gvgf gvg fyhg penc cbbs qlxr avtt avtn snt cnxv puvax pbba tbbx jbt xvxr encr frk anmv cbea obbo gheq ovgpu onfgneq juber phz wvmm fcnm ergneq genaal ubzb xabo oryyraq cevpx chffl zvatr snaal gbffre cravf intvan nahf nany frzra uvgyre vfvf crqb cnrqb abapr xxx'
  .toUpperCase().replace(/[A-Z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 52) % 26) + 65)).split(' ');

/**
 * What's wrong with a filled grid: a second copy of a word, or something rude.
 * Gives the filler cells to change, or null if changing filler can't help.
 */
function faults(p, filler) {
  const change = [], owned = p.words.map((w) => new Set(w.at)), fixable = (at) => { const f = at.filter((i) => filler.has(i)); if (!f.length) return false; change.push(f[f.length >> 1]); return true; };
  if (p.type !== 'bendy') for (const { w, at } of p.words) for (const got of locate(p, w)) {
    if (got.every((i) => at.includes(i))) continue;
    if (!fixable(got)) return null;
  }
  for (const w of RUDE) for (const at of locate(p, w)) {
    if (owned.some((o) => at.every((i) => o.has(i)))) continue; // inside a proper word, like GRAPES
    if (!fixable(at)) return null;
  }
  return change;
}

// ------------------------------------------------------------- laying them out

/** Where a word could go, each with how many letters it would share and how snug it is. */
function* spots(grid, rows, cols, word, dir) {
  const [dr, dc] = DIRS[dir], n = word.length - 1;
  for (let r = Math.max(0, -dr * n); r < rows - Math.max(0, dr * n); r++) for (let c = Math.max(0, -dc * n); c < cols - Math.max(0, dc * n); c++) {
    let shared = 0, k = 0;
    for (; k <= n; k++) { const on = grid[(r + dr * k) * cols + c + dc * k]; if (on === word[k]) shared++; else if (on) break; }
    if (k > n) yield { r, c, shared };
  }
}
const cellsAt = (r, c, dir, n, cols) => Array.from({ length: n }, (_, k) => (r + DIRS[dir][0] * k) * cols + c + DIRS[dir][1] * k);

/** Puts words in the grid until there are enough, or `until` says to stop. Returns the ones that went in. */
function lay(rnd, rows, cols, words, dirs, { count = 99, lap = true, snug = false, until } = {}) {
  const grid = new Array(rows * cols).fill(''), placed = [], used = new Array(8).fill(0);
  for (const w of words) {
    if (placed.length >= count) break;
    let best = null;
    for (const dir of new Set(shuffle(rnd, dirs))) {
      for (const s of spots(grid, rows, cols, w, dir)) {
        if (s.shared && !lap) continue;
        let score = rnd() * (snug ? 1.2 : 3) + Math.min(s.shared, 3) * (snug ? 0.4 : 0.6);
        const at = cellsAt(s.r, s.c, dir, w.length, cols);
        // Two words along the same line would hide one inside the other.
        if (s.shared > 1 && placed.some((p) => p.at.filter((i) => at.includes(i)).length > 1)) continue;
        // Packed tight against its neighbours, but not all running the same way.
        if (snug) score -= used[dir] * 0.35 / dirs.filter((d) => d === dir).length;
        if (snug) score += at.reduce((a, i) => { const y = (i / cols) | 0, x = i % cols; return a + (!y || grid[i - cols] ? 1 : 0) + (y === rows - 1 || grid[i + cols] ? 1 : 0) + (!x || grid[i - 1] ? 1 : 0) + (x === cols - 1 || grid[i + 1] ? 1 : 0); }, 0) / w.length;
        if (!best || score > best.score) best = { score, at, dir };
      }
      if (best && !snug) break; // the first direction it fits in will do
    }
    if (!best) continue;
    best.at.forEach((i, k) => (grid[i] = w[k]));
    placed.push({ w, at: best.at }); used[best.dir]++;
    if (until?.(grid, placed)) break;
  }
  return { grid, placed };
}

/** Whether two words cross, either through a letter or slipping between letters corner to corner. */
export function crosses(a, b, cols) {
  if (a.some((i) => b.includes(i))) return true;
  for (let k = 1; k < a.length; k++) {
    const x = Math.min(a[k - 1], a[k]), d = Math.abs(a[k] - a[k - 1]);
    if (d !== cols + 1 && d !== cols - 1) continue;
    const other = d === cols + 1 ? [x + 1, x + cols] : [x - 1, x + cols]; // the two corners in between
    const at = b.indexOf(other[0]);
    if (at >= 0 && (b[at - 1] === other[1] || b[at + 1] === other[1])) return true;
  }
  return false;
}
/** Like `lay`, but it looks at every direction for each word, to share them out and get words crossing. */
function weave(rnd, rows, cols, words, dirs, { count = 99, snug = false, until } = {}) {
  const grid = new Array(rows * cols).fill(''), placed = [], used = new Array(8).fill(0), lines = new Array(4).fill(0);
  const share = (k) => dirs.filter((d) => d === k).length / dirs.length, lineShare = [0, 1, 2, 3].map((k) => share(k) + share(k + 4));
  for (const w of words) {
    if (placed.length >= count) break;
    const keen = rnd() < 0.65 ? 1.3 : 0.2, n = placed.length + 1; // some words want to cross, and some want their own space
    let best = null;
    for (const dir of new Set(dirs)) {
      const line = dir % 4, tired = (used[dir] / share(dir) + 2 * lines[line] / lineShare[line]) / Math.max(3, n);
      for (const s of spots(grid, rows, cols, w, dir)) {
        const at = cellsAt(s.r, s.c, dir, w.length, cols);
        if (s.shared > 1 && placed.some((p) => p.at.filter((i) => at.includes(i)).length > 1)) continue;
        let score = rnd() - tired;
        if (snug) score += at.reduce((a, i) => { const y = (i / cols) | 0, x = i % cols; return a + (!y || grid[i - cols] ? 1 : 0) + (y === rows - 1 || grid[i + cols] ? 1 : 0) + (!x || grid[i - 1] ? 1 : 0) + (x === cols - 1 || grid[i + 1] ? 1 : 0); }, 0) / w.length;
        let over = 0, stripes = 0;
        for (const p of placed) {
          if (p.line !== line) { if (over < 2 && crosses(at, p.at, cols)) over++; } else if (!snug && at.filter((i) => p.beside.has(i)).length > 1) stripes++;
        }
        score += keen * (over ? 1 + (over - 1) * 0.3 : 0) - 0.9 * stripes;
        if (!best || score > best.score) best = { score, at, dir, line };
      }
    }
    if (!best) continue;
    const { at, dir, line } = best, beside = new Set();
    for (const i of at) for (const [dr, dc] of DIRS) { const r = ((i / cols) | 0) + dr, c = i % cols + dc; if (r >= 0 && c >= 0 && r < rows && c < cols) beside.add(r * cols + c); }
    at.forEach((i, k) => (grid[i] = w[k]));
    placed.push({ w, at, line, beside }); used[dir]++; lines[line]++;
    if (until?.(grid, placed)) break;
  }
  return { grid, placed: placed.map(({ w, at }) => ({ w, at })) };
}

const COMMON = 'EEEEEEEAAAAAIIIIOOOOUUTTTTTNNNNRRRRSSSSLLLDDDGGMMPPBBCCHHFFWWYYKKVJXQZ';
function fillIn(rnd, p, how) {
  const { rows, cols, words } = p, filler = new Set(), mine = words.map((w) => w.w).join('');
  const letter = () => (how === 'plain' ? pick(rnd, COMMON) : pick(rnd, mine));
  if (how === 'decoy') {
    // Words that start right and go wrong, or have one letter changed.
    for (const { w } of shuffle(rnd, words)) {
      const keep = 3 + upTo(rnd, Math.max(1, w.length - 3)), at = upTo(rnd, w.length), bad = rnd() < 0.5 ? w.slice(0, keep) : w.slice(0, at) + letter() + w.slice(at + 1);
      if (bad === w) continue;
      const dir = upTo(rnd, 8), all = [...spots(p.grid, rows, cols, bad, dir)].filter((x) => x.shared < 3);
      if (!all.length) continue;
      const s = pick(rnd, all);
      cellsAt(s.r, s.c, dir, bad.length, cols).forEach((i, k) => { if (!p.grid[i]) { p.grid[i] = bad[k]; filler.add(i); } });
    }
  }
  for (let i = 0; i < rows * cols; i++) if (!p.grid[i]) { p.grid[i] = letter(); filler.add(i); }
  for (let k = 0; k < 200; k++) {
    const bad = faults(p, filler);
    if (!bad) return false;
    if (!bad.length) return true;
    bad.forEach((i) => (p.grid[i] = letter()));
  }
  return false;
}

/** Whether too many words run along the same kind of line. Worth another go. */
function lopsided(placed, dirs, cols) {
  const lines = [0, 0, 0, 0], kinds = new Set(dirs.map((d) => d % 4)).size;
  for (const { at } of placed) lines[dirOf(at, cols) % 4]++;
  return kinds > 1 && Math.max(...lines) / placed.length > (kinds > 2 ? 0.59 : 0.7);
}
/** Longest first, because they're the hardest to fit. */
const bySize = (a, b) => b.length - a.length;

function straight(rnd, plan, pool, base) {
  for (let go = 0; go < 60; go++) {
    const words = choose(rnd, pool, plan.len), first = words.slice(0, plan.count).sort(bySize), side = plan.side;
    const { grid, placed } = (base.gen ? weave : lay)(rnd, side, side, [...first, ...words.slice(plan.count)], plan.dirs, { count: plan.count, lap: plan.lap });
    if (placed.length < plan.count || (base.gen && go < 40 && lopsided(placed, plan.dirs, side))) continue;
    const p = { ...base, rows: side, cols: side, grid, words: placed };
    if (fillIn(rnd, p, plan.fill)) return p;
  }
  return null;
}

const letters = (s) => s.toUpperCase().replace(/[^A-Z]/g, '');
const MESSAGES = [...JOKES, ...SAYINGS].map(([ask, say]) => ({ ask, say, n: letters(say).length }));
function secret(rnd, plan, pool, base) {
  const [least, most] = plan.spare, side = plan.side, fits = MESSAGES.filter((m) => m.n >= least && m.n <= most), lengths = new Set(fits.map((m) => m.n));
  const free = (grid) => grid.reduce((n, x) => n + !x, 0);
  for (let go = 0; go < 500; go++) {
    // Roughly the biggest first to use up space, with little ones kept back for the gaps.
    const min = Math.max(4, plan.count - 2 - (go >> 3)), size = Object.fromEntries(pool.map((w) => [w, w.length + rnd() * 5]));
    const words = choose(rnd, pool, plan.len).sort((a, b) => size[b] - size[a]);
    const { grid, placed } = (base.gen ? weave : lay)(rnd, side, side, words, plan.dirs, { snug: true, until: (x, all) => all.length >= min && lengths.has(free(x)) && (rnd() < 0.5 || free(x) < least + 6) });
    const n = free(grid);
    if (placed.length < min || !lengths.has(n) || (base.gen && go < 300 && lopsided(placed, plan.dirs, side))) continue;
    const { ask, say } = pick(rnd, fits.filter((m) => m.n === n)), text = letters(say), left = [];
    grid.forEach((x, i) => { if (!x) { grid[i] = text[left.length]; left.push(i); } });
    const p = { ...base, rows: side, cols: side, grid, words: placed, ask, say, left };
    if (faults(p, new Set())?.length === 0) return p;
  }
  return null;
}

// ---- words that bend

const besideCache = {};
const beside = (rows, cols) => (besideCache[`${rows}x${cols}`] ||= Array.from({ length: rows * cols }, (_, i) => { const r = (i / cols) | 0, c = i % cols, out = []; if (r) out.push(i - cols); if (c < cols - 1) out.push(i + 1); if (r < rows - 1) out.push(i + cols); if (c) out.push(i - 1); return out; }));
/** One line that visits every cell, tangled up by swapping its ends about. */
function wander(rnd, rows, cols) {
  const near = beside(rows, cols);
  let path = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) path.push(r * cols + (r % 2 ? cols - 1 - c : c));
  for (let k = 0; k < rows * cols * 14; k++) {
    if (rnd() < 0.5) path.reverse();
    const to = pick(rnd, near[path[0]]), at = path.indexOf(to);
    if (at > 1) path = [...path.slice(0, at).reverse(), ...path.slice(at)];
  }
  return path;
}
/** Every way to trace a word through touching letters, up to `limit`. */
export function traces({ grid, rows, cols }, word, limit = 5) {
  const near = beside(rows, cols), out = [], path = [];
  const step = (i, k) => {
    if (out.length >= limit || grid[i] !== word[k] || path.includes(i)) return;
    path.push(i);
    if (k === word.length - 1) out.push(path.slice()); else near[i].forEach((j) => step(j, k + 1));
    path.pop();
  };
  for (let i = 0; i < grid.length; i++) step(i, 0);
  return out;
}
function bendy(rnd, plan, pool, base) {
  const { side } = plan, size = side * side;
  let best = null, tries = 0;
  for (let go = 0; go < 4000 && tries < 60; go++) {
    const words = choose(rnd, pool, plan.len), mine = [];
    let room = size;
    for (const w of words) { if (room === 0) break; if (w.length === room || room - w.length >= plan.len[0]) { mine.push(w); room -= w.length; } }
    if (room) continue;
    tries++;
    const path = wander(rnd, side, side), grid = new Array(size), placed = [];
    let from = 0;
    for (const w of shuffle(rnd, mine)) { const at = path.slice(from, from += w.length); if (rnd() < 0.5) at.reverse(); at.forEach((i, k) => (grid[i] = w[k])); placed.push({ w, at }); }
    const p = { ...base, rows: side, cols: side, grid, words: placed };
    if (faults(p, new Set())?.length !== 0) continue;
    // Only one way to trace each word, so nobody uses up the wrong letters.
    const spare = placed.reduce((n, { w }) => n + traces(p, w).length - (w === backwards(w) ? 2 : 1), 0);
    if (!spare) return p;
    if (!best || spare < best.spare) best = { spare, p };
  }
  return best?.p || null;
}

// -------------------------------------------------------------------- puzzles

const MAKERS = { secret, bendy };
/** The words on show go in A to Z order, so that the list gives nothing away. */
const finish = (p) => ({ ...p, grid: p.grid.join(''), words: p.words.sort((a, b) => (a.w < b.w ? -1 : 1)) });

/** Makes the puzzle for a type, level, seed and theme. `gen` is for links made by older versions. */
export function generate({ type, level, seed, theme, gen = GEN }) {
  const from = themesFor(type).find((t) => t.id === theme), [, day] = /^(?:daily|boss)-(\d{4}-\d\d-\d\d)/.exec(seed) || [];
  let plan = PLANS[type]?.[level];
  if (!plan || !from) return null;
  const old = day ? day < MIXED_FROM : gen === 1;
  if (old && type !== 'mini') plan = { ...plan, dirs: FIRST_DIRECTIONS[LEVELS.findIndex((l) => l.id === level)] };
  const p = (MAKERS[type] || straight)(random(`${type}-${level}-${theme}-${seed}`), plan, from.words, { type, level, seed, theme, title: from.title, ...(old ? {} : { gen: GEN }) });
  if (!p) return null;
  if (from.by) p.words.forEach((w) => (w.by = from.by[w.w]));
  if (type === 'mystery') p.show = plan.show;
  return finish(p);
}
export const newSeed = () => Math.floor(Math.random() * 36 ** 7).toString(36);

/** Themes that have been out long enough for a day's dailies. */
const outBy = (type, day) => themesFor(type).filter((t) => !t.since || t.since <= day);
const dayNumber = (day) => { const [y, m, d] = day.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
/** Which theme each daily has. They go round in a shuffled order, so none comes up twice in quick succession. */
export function dailySpec(day, type, level) {
  const themes = outBy(type, day), levels = levelsFor(type), at = dayNumber(day) * levels.length + levels.findIndex((l) => l.id === level);
  const theme = shuffle(random(`round-${type}-${Math.floor(at / themes.length)}`), themes)[at % themes.length].id;
  return { type, level, seed: `daily-${day}`, theme };
}

/** A puzzle from somebody's own words. Words that are too long or won't fit are left out. */
export function fromWords({ title, words, level = 'medium', seed }) {
  const rnd = random(`own-${seed}-${words.join()}`), plan = PLANS.classic[level], list = words.filter((w, k) => !words.some((o, j) => j !== k && (o.length > w.length || (o.length === w.length && j < k)) && overlaps(o, w)));
  if (list.length < 2) return null;
  const longest = Math.max(...list.map((w) => w.length)), total = list.reduce((n, w) => n + w.length, 0);
  for (let side = Math.max(6, longest, Math.ceil(Math.sqrt(total * 1.7))); side <= 20; side++) for (let go = 0; go < 12; go++) {
    const { grid, placed } = weave(rnd, side, side, shuffle(rnd, list).sort(bySize), plan.dirs);
    if (placed.length < list.length) continue;
    const p = { type: 'classic', level, seed, theme: '', title, rows: side, cols: side, grid, words: placed };
    if (fillIn(rnd, p, plan.fill)) return finish(p);
  }
  return null;
}
/** A puzzle from paper: the letters as they are, and where each word turns out to be. */
export function fromPaper({ title, rows, cols, grid, words }) {
  const p = { type: 'classic', level: 'medium', theme: '', title, rows, cols, grid }, missing = [];
  p.words = [...new Set(words)].map((w) => ({ w, at: locate(p, w)[0] })).filter((x) => x.at || (missing.push(x.w), false));
  p.words.sort((a, b) => (a.w < b.w ? -1 : 1));
  return { p, missing };
}

// -------------------------------------------------------------- what's a match

const steps = (a, b, cols) => Math.max(Math.abs(((a / cols) | 0) - ((b / cols) | 0)), Math.abs((a % cols) - (b % cols)));
/** Which unfound word a swipe picks out, or -1. With `near`, being one cell out at one end is close enough. */
export function match(p, cells, found, near) {
  const a = cells[0], b = cells[cells.length - 1], bend = p.type === 'bendy';
  const same = (at) => at.length === cells.length && (at.every((i, k) => i === cells[k]) || at.every((i, k) => i === cells[cells.length - 1 - k]));
  let i = p.words.findIndex((w, k) => !found[k] && same(w.at));
  if (i >= 0) return i;
  if (bend) {
    // If the letters could be traced two ways, either will do.
    const s = cells.map((c) => p.grid[c]).join('');
    return p.words.findIndex((w, k) => !found[k] && (w.w === s || backwards(w.w) === s));
  }
  if (!near || cells.length < 3) return -1; // two letters of a short word isn't finding it
  i = p.words.findIndex((w, k) => { if (found[k]) return false; const s = w.at[0], e = w.at[w.at.length - 1]; return Math.min(steps(a, s, p.cols) + steps(b, e, p.cols), steps(a, e, p.cols) + steps(b, s, p.cols)) === 1; });
  if (i >= 0) return i;
  // The same word somewhere else in the grid, which only happens with puzzles from paper.
  const s = cells.map((c) => p.grid[c]).join('');
  return p.words.findIndex((w, k) => !found[k] && (w.w === s || backwards(w.w) === s));
}
/** What a wrong swipe was: { kind, text, i }. */
export function wrong(p, cells, found) {
  const s = cells.map((c) => p.grid[c]).join(''), both = [s, backwards(s)];
  const got = p.words.findIndex((w, k) => found[k] && both.includes(w.w));
  if (got >= 0) return { kind: 'again', text: p.words[got].w, i: got };
  for (const text of both) {
    const i = p.words.findIndex((w, k) => !found[k] && w.w.length === text.length && [...w.w].filter((c, j) => c !== text[j]).length === 1);
    if (i >= 0 && s.length > 3) return { kind: 'close', text, i };
    const j = p.words.findIndex((w, k) => !found[k] && w.w.startsWith(text));
    if (j >= 0) return { kind: 'part', text, i: j };
  }
  const real = both.find((t) => ALL_WORDS.has(t));
  return real ? { kind: 'real', text: real } : { kind: 'no', text: s };
}

// -------------------------------------------------------------------- practice

export const SKILLS = [
  { key: 'across', name: 'Left to right', group: 'ways', dirs: [0] },
  { key: 'down', name: 'Top to bottom', group: 'ways', dirs: [1] },
  { key: 'diagonal', name: 'Diagonals', group: 'ways', dirs: [2, 3] },
  { key: 'backwards', name: 'Backwards', group: 'ways', dirs: [4] },
  { key: 'upwards', name: 'Bottom to top', group: 'ways', dirs: [5] },
  { key: 'backdiagonal', name: 'Backwards diagonals', group: 'ways', dirs: [6, 7] },
  { key: 'pair', name: 'First two letters', group: 'tricks', ok: () => true },
  { key: 'rare', name: 'Rare letters', group: 'tricks', ok: (w) => /[JQXZV]/.test(w) },
  { key: 'double', name: 'Double letters', group: 'tricks', ok: (w) => /(.)\1/.test(w) },
  { key: 'ends', name: 'Start from the end', group: 'tricks', ok: (w) => /^[AEIOSTRNL].*[KYWFPXBGMH]$/.test(w) },
  { key: 'long', name: 'Long words', group: 'tricks', ok: (w) => w.length >= 7 },
  { key: 'trail', name: 'Follow the trail', group: 'tricks' },
];
export const skillById = (key) => SKILLS.find((s) => s.key === key);
/** What it takes to see a word: the way it runs, or following a trail in Bendy. */
export const skillFor = (p, i) => (p.type === 'bendy' ? 'trail' : SKILLS.find((s) => s.dirs?.includes(dirOf(p.words[i].at, p.cols)))?.key || 'pair');

/** A small puzzle where every word needs the same skill. */
export function generatePractice(key, seed) {
  const rnd = random(`practice-${key}-${seed}`), s = skillById(key), base = { type: 'classic', level: 'medium', seed, theme: '', title: s.name };
  if (key === 'trail') return finish(bendy(rnd, PLANS.bendy.easy, pick(rnd, THEMES).words, { ...base, type: 'bendy' }));
  const words = s.dirs ? pick(rnd, THEMES).words : [...ALL_WORDS].filter(s.ok), long = key === 'long';
  return finish(straight(rnd, { side: 10, count: long ? 5 : 6, len: long ? [7, 9] : [4, 8], dirs: s.dirs || (long ? RISING : ANY), fill: 'plain', lap: false }, words, base));
}
