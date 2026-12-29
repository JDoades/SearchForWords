// The grid on screen: letters, loops round words, and turning swipes into cells.
// It knows where things are and what they look like, but nothing about the rules.
import { dirOf } from './engine.js';

export const HUES = [98, 150, 235, 350, 58, 195, 305, 125];
let p = null, turn = 0, root = null, cells = [], keys = [], ink = null, over = null;

/** Rows and columns as they're showing, which swap when the grid is on its side. */
export const shape = () => (turn % 2 ? [p.cols, p.rows] : [p.rows, p.cols]);
/** Where a cell is showing: [down, across]. */
export function place(i) {
  const r = (i / p.cols) | 0, c = i % p.cols, R = p.rows - 1, C = p.cols - 1;
  return [[r, c], [c, R - r], [R - r, C - c], [C - c, r]][turn];
}
export function cellAt(y, x) {
  const [rows, cols] = shape(), R = p.rows - 1, C = p.cols - 1;
  if (y < 0 || x < 0 || y >= rows || x >= cols) return -1;
  const [r, c] = [[y, x], [R - x, y], [R - y, C - x], [x, C - y]][turn];
  return r * p.cols + c;
}
export const els = () => cells;
export const far = (a, b) => { const [y, x] = place(a), [v, u] = place(b); return Math.hypot(y - v, x - u); };

export function html(puzzle, turned = 0) {
  p = puzzle; turn = turned;
  const [rows, cols] = shape();
  return `<div class="board" id="board" role="grid" aria-label="Letters" style="--rows:${rows};--cols:${cols}"><svg class="ink" viewBox="0 0 ${cols} ${rows}" aria-hidden="true"></svg>
    ${Array.from({ length: rows }, (_, y) => `<div role="row">${Array.from({ length: cols }, (_, x) => `<div role="gridcell" class="cell" data-i="${cellAt(y, x)}"><b></b></div>`).join('')}</div>`).join('')}
    <svg class="over" viewBox="0 0 ${cols} ${rows}" aria-hidden="true"></svg></div>`;
}
/** Sizes the space round the board, for grids that aren't square. */
export const wrapStyle = (puzzle, turned = 0) => { const [r, c] = turned % 2 ? [puzzle.cols, puzzle.rows] : [puzzle.rows, puzzle.cols], m = Math.max(r, c); return `--ww:${c / m};--hh:${r / m};--n:${m}`; };

const mid = (i) => { const [y, x] = place(i); return [x + 0.5, y + 0.5]; };
const route = (at) => { const pts = at.length > 1 ? at.map(mid) : [mid(at[0]), mid(at[0])]; return `M${pts.map((q) => q.join(' ')).join('L')}`; };
/** A word's mark: highlighter, a loop round it, or a line through it. */
export function stroke(at, pen, cls = '', style = '') {
  if (pen === 'ring' && dirOf(at, p.cols) >= 0) {
    const [x1, y1] = mid(at[0]), [x2, y2] = mid(at[at.length - 1]), n = Math.hypot(x2 - x1, y2 - y1) + 0.8;
    return `<rect class="ring ${cls}" style="${style}" x="${-n / 2}" y="-.4" width="${n}" height=".8" rx=".4" transform="translate(${(x1 + x2) / 2} ${(y1 + y2) / 2}) rotate(${(Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI})"/>`;
  }
  return `<path class="${pen} ${cls}" style="${style}" pathLength="1" d="${route(at)}"/>`;
}

/**
 * Draws everything. `s` has:
 *   found   [{ at, k, fresh }] words to mark, k choosing the colour
 *   sel     cells being swiped          cursor  the keyboard's place
 *   dots    letters with a dot on       spot    letters lit by the spotlight
 *   only    cells to keep, fading the rest     faint   cells to fade a little
 *   lit     letters of a message        scene   a step of an explanation
 *   area    a patch to point at         bad     a wrong swipe
 */
export function paint(s) {
  const has = (list) => new Set(list || []), sc = s.scene || {};
  const [sel, dots, spot, only, faint, lit, src, blocked, tint, bad] = [s.sel, s.dots, s.spot, s.only, s.faint, s.lit, sc.src, sc.blocked, [...(sc.tint || []), ...(s.area || [])], s.bad].map(has);
  for (let i = 0; i < cells.length; i++) {
    const cls = ['cell'];
    if (sel.has(i)) cls.push('sel');
    if (s.cursor === i) cls.push('cursor');
    if (dots.has(i)) cls.push('dot');
    if (spot.has(i)) cls.push('spot');
    if (s.only && !only.has(i)) cls.push('off'); else if (faint.has(i)) cls.push('faint');
    if (lit.has(i)) cls.push('lit');
    if (tint.has(i)) cls.push('tint');
    if (src.has(i)) cls.push('src');
    if (blocked.has(i)) cls.push('blocked');
    if (bad.has(i)) cls.push('bad');
    if (s.unsure?.has(i)) cls.push('unsure');
    const at = s.letters ? s.letters[i] : p.grid[i], c = at === '.' ? '' : at, key = cls.join(' ') + c;
    if (keys[i] === key) continue;
    keys[i] = key;
    cells[i].className = cls.join(' ');
    const b = cells[i].firstChild;
    if (b.textContent !== c) b.textContent = c;
    const [y, x] = place(i);
    cells[i].setAttribute('aria-label', `${c || 'Empty'}, row ${y + 1}, column ${x + 1}${dots.has(i) ? ', dotted' : ''}${spot.has(i) ? ', could be the start' : ''}${s.used?.has(i) ? ', in a word you’ve found' : ''}`);
    cells[i].setAttribute('aria-selected', sel.has(i));
  }
  const inkHTML = (s.found || []).map(({ at, k, fresh }) => stroke(at, s.pen, fresh ? 'fresh' : '', k < 0 ? '' : `--hl:${HUES[k % HUES.length]}`)).join('');
  if (ink._s !== inkHTML) { ink._s = inkHTML; ink.innerHTML = inkHTML; }
  const top = (s.sel?.length ? stroke(s.sel, 'swipe') : '') + (s.bad?.length ? stroke(s.bad, 'swipe', 'wrong') : '')
    + (sc.lines || []).map((l, k) => stroke(l.cells, 'trace', '', `animation-delay:${k * 90}ms`)).join('') + (sc.full ? stroke(sc.full, 'answer') : '');
  if (over._s !== top) { over._s = top; over.innerHTML = top; }
}

/** Finds the pieces of the board just put on the page, and listens for swipes. */
export function bind(on) {
  root = document.getElementById('board'); ink = root.querySelector('.ink'); over = root.querySelector('.over');
  cells = []; keys = [];
  for (const el of root.querySelectorAll('.cell')) cells[el.dataset.i] = el;
  const [rows, cols] = shape();
  let path = null, start = null, last = null;
  const spotOf = (e) => { const r = root.getBoundingClientRect(); return [((e.clientY - r.top) / r.height) * rows, ((e.clientX - r.left) / r.width) * cols]; };
  /** From the first letter towards the finger, in the nearest of the eight directions. */
  const straight = ([y, x]) => {
    const [sy, sx] = start, dy = y - sy - 0.5, dx = x - sx - 0.5;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 0.5) return [cellAt(sy, sx)];
    const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)), ux = [1, 1, 0, -1, -1, -1, 0, 1][(a + 8) % 8], uy = [0, 1, 1, 1, 0, -1, -1, -1][(a + 8) % 8];
    const n = Math.round((dx * ux + dy * uy) / (ux && uy ? 2 : 1)), out = [];
    for (let k = 0; k <= n; k++) { const i = cellAt(sy + uy * k, sx + ux * k); if (i < 0) break; out.push(i); }
    return out;
  };
  /** Follows the finger from letter to letter. Going back undoes. */
  const bend = (to) => {
    const [y0, x0] = last, n = Math.max(1, Math.ceil(Math.hypot(to[0] - y0, to[1] - x0) / 0.2));
    for (let k = 1; k <= n; k++) {
      const y = y0 + ((to[0] - y0) * k) / n, x = x0 + ((to[1] - x0) * k) / n;
      if (Math.hypot(y - Math.floor(y) - 0.5, x - Math.floor(x) - 0.5) > 0.44) continue; // cutting a corner
      const i = cellAt(Math.floor(y), Math.floor(x)), end = path[path.length - 1];
      if (i < 0 || i === end) continue;
      if (path[path.length - 2] === i) path.pop();
      else if (far(i, end) === 1 && !path.includes(i) && on.free(i)) path.push(i);
    }
    last = to;
    return path;
  };
  root.onpointerdown = (e) => {
    if (e.button || !e.isPrimary) return;
    const q = spotOf(e), i = cellAt(Math.floor(q[0]), Math.floor(q[1]));
    if (i < 0 || !on.ready(i)) return;
    e.preventDefault();
    start = q.map(Math.floor); last = q; path = [i];
    try { root.setPointerCapture(e.pointerId); } catch {}
    on.swipe(path);
  };
  root.onpointermove = (e) => {
    if (!path) return;
    const was = path.length + path[path.length - 1] * 1000, q = spotOf(e);
    path = on.free ? bend(q) : straight(q);
    if (path.length + path[path.length - 1] * 1000 !== was) on.swipe(path);
  };
  root.onpointerup = () => { if (!path) return; const done = path; path = null; on.done(done); };
  root.onpointercancel = () => { if (!path) return; path = null; on.done([]); };
  // Screen readers send a click with no pointer behind it.
  root.onclick = (e) => { const c = e.target.closest('.cell'); if (c && e.detail === 0 && on.ready(+c.dataset.i)) on.done([+c.dataset.i]); };
}
/** The straight run of cells between two, or null if they don't line up. */
export function between(a, b) {
  const [y, x] = place(a), [v, u] = place(b), dy = v - y, dx = u - x, n = Math.max(Math.abs(dy), Math.abs(dx));
  if (!n || (dy && dx && Math.abs(dy) !== Math.abs(dx))) return null;
  return Array.from({ length: n + 1 }, (_, k) => cellAt(y + (dy / n) * k, x + (dx / n) * k));
}
/** A small picture of a game, for the Continue button. */
export function mini(q, found) {
  const xy = (i) => `${i % q.cols + 0.5} ${((i / q.cols) | 0) + 0.5}`, m = Math.max(q.rows, q.cols);
  return `<svg class="mini" viewBox="${(q.cols - m) / 2} ${(q.rows - m) / 2} ${m} ${m}" aria-hidden="true"><path class="gv" d="${[...q.grid].map((_, i) => `M${xy(i)}h0`).join('')}"/>${q.words.map((w, k) => (found[k] ? `<path class="us" d="M${w.at.map(xy).join('L')}"/>` : '')).join('')}</svg>`;
}
