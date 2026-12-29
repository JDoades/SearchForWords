// Reads a printed word search from a photo, entirely on the device: find shapes
// that are spaced out like a grid, straighten the page, then read each letter
// with a small neural network.
import WEIGHTS from './letters.js';

let net = null;
function weights() {
  if (net) return net;
  net = {};
  for (const [k, { s, d }] of Object.entries(WEIGHTS)) net[k] = Float32Array.from(atob(d), (c) => ((c.charCodeAt(0) << 24) >> 24) * s);
  return net;
}

function conv(input, inC, size, w, b) {
  const outC = b.length, half = size >> 1, full = new Float32Array(size * size), out = new Float32Array(outC * half * half);
  for (let o = 0; o < outC; o++) {
    full.fill(b[o]);
    for (let c = 0; c < inC; c++) for (let ky = 0; ky < 3; ky++) for (let kx = 0; kx < 3; kx++) {
      const v = w[((o * inC + c) * 3 + ky) * 3 + kx];
      for (let y = Math.max(0, 1 - ky); y < Math.min(size, size + 1 - ky); y++) for (let x = Math.max(0, 1 - kx); x < Math.min(size, size + 1 - kx); x++) {
        full[y * size + x] += v * input[(c * size + y + ky - 1) * size + x + kx - 1];
      }
    }
    for (let y = 0; y < half; y++) for (let x = 0; x < half; x++) {
      const p = 2 * y * size + 2 * x;
      out[(o * half + y) * half + x] = Math.max(0, full[p], full[p + 1], full[p + size], full[p + size + 1]);
    }
  }
  return out;
}
function dense(x, w, b) {
  const out = Float32Array.from(b);
  for (let i = 0; i < x.length; i++) if (x[i]) for (let j = 0; j < b.length; j++) out[j] += x[i] * w[i * b.length + j];
  return out;
}
/** The letter (0 for A) and how sure we are, from a 24×24 picture. */
export function classify(img) {
  const p = weights();
  let x = conv(img, 1, 24, p.c1, p.b1);
  x = conv(x, 8, 12, p.c2, p.b2);
  x = dense(x, p.w1, p.b3).map((v) => Math.max(0, v));
  x = dense(x, p.w2, p.b4);
  const top = Math.max(...x), sum = [...x].reduce((a, v) => a + Math.exp(v - top), 0);
  return { letter: x.indexOf(top), sure: 1 / sum };
}

/** How dark each pixel is against the paper around it, which cancels shadows. */
function inkMap({ data, width: w, height: h }) {
  const n = w * h, gray = new Float32Array(n);
  for (let i = 0; i < n; i++) gray[i] = data[i * 4] * 0.299 + data[i * 4 + 1] * 0.587 + data[i * 4 + 2] * 0.114 + 1;
  const r = Math.max(8, Math.round(Math.min(w, h) / 22));
  const local = (keep) => {
    const sum = new Float64Array((w + 1) * (h + 1)), cnt = new Float64Array((w + 1) * (h + 1)), out = new Float32Array(n);
    for (let y = 0; y < h; y++) for (let x = 0, s = 0, c = 0; x < w; x++) {
      const i = y * w + x;
      if (!keep || keep[i]) { s += gray[i]; c++; }
      sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + s; cnt[(y + 1) * (w + 1) + x + 1] = cnt[y * (w + 1) + x + 1] + c;
    }
    for (let y = 0; y < h; y++) {
      const a = Math.max(0, y - r) * (w + 1), b = Math.min(h, y + r + 1) * (w + 1);
      for (let x = 0; x < w; x++) {
        const l = Math.max(0, x - r), e = Math.min(w, x + r + 1), c = cnt[b + e] - cnt[a + e] - cnt[b + l] + cnt[a + l];
        out[y * w + x] = c > 0 ? (sum[b + e] - sum[a + e] - sum[b + l] + sum[a + l]) / c : 255;
      }
    }
    return out;
  };
  const rough = local(null), paper = new Uint8Array(n);
  for (let i = 0; i < n; i++) paper[i] = gray[i] >= rough[i] * 0.97 ? 1 : 0;
  const bg = local(paper), ink = new Float32Array(n);
  for (let i = 0; i < n; i++) ink[i] = Math.max(0, 1 - gray[i] / bg[i]);
  return ink;
}

/** Connected dark shapes: the bounds and size of each. */
function shapes(ink, w, h, bar) {
  const seen = new Uint8Array(w * h), stack = new Int32Array(w * h), out = [];
  for (let s = 0; s < w * h; s++) {
    if (ink[s] <= bar || seen[s]) continue;
    let top = 0, n = 0, x0 = w, y0 = h, x1 = 0, y1 = 0;
    stack[top++] = s; seen[s] = 1;
    while (top) {
      const i = stack[--top], x = i % w, y = (i / w) | 0;
      n++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const X = x + dx, Y = y + dy, j = Y * w + X;
        if (X >= 0 && Y >= 0 && X < w && Y < h && ink[j] > bar && !seen[j]) { seen[j] = 1; stack[top++] = j; }
      }
    }
    out.push({ x0, y0, x1: x1 + 1, y1: y1 + 1, n, x: (x0 + x1 + 1) / 2, y: (y0 + y1 + 1) / 2, size: Math.max(x1 - x0, y1 - y0) + 1 });
  }
  return out;
}

const middle = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
/** Shapes by where they are, so that looking nearby is quick. */
function nearby(blobs, step) {
  const bins = new Map(), key = (x, y) => Math.floor(x / step) * 100003 + Math.floor(y / step);
  blobs.forEach((b) => { const k = key(b.x, b.y); bins.has(k) ? bins.get(k).push(b) : bins.set(k, [b]); });
  return (x, y, r) => { const out = []; for (let X = x - r; X < x + r + step; X += step) for (let Y = y - r; Y < y + r + step; Y += step) for (const b of bins.get(key(X, Y)) || []) if (Math.hypot(b.x - x, b.y - y) <= r) out.push(b); return out; };
}
/**
 * The biggest run of shapes set out in rows and columns, and the step from one
 * to the next. Word lists don't count, because their letters are packed closely.
 */
function lattice(blobs) {
  const near = nearby(blobs, Math.max(8, middle(blobs.map((b) => b.size)) * 2)), pairs = [];
  for (const b of blobs) {
    // Its nearest neighbour to the right and the nearest below, about the same distance off.
    const all = near(b.x, b.y, b.size * 5).filter((o) => o !== b && o.size < b.size * 2.2 && b.size < o.size * 2.2);
    const closest = (ok) => all.filter(ok).sort((p, q) => Math.hypot(p.x - b.x, p.y - b.y) - Math.hypot(q.x - b.x, q.y - b.y))[0];
    const r = closest((o) => o.x > b.x && Math.abs(o.y - b.y) < (o.x - b.x) * 0.6), d = closest((o) => o.y > b.y && Math.abs(o.x - b.x) < (o.y - b.y) * 0.6);
    if (!r || !d) continue;
    const u = [r.x - b.x, r.y - b.y], v = [d.x - b.x, d.y - b.y], lu = Math.hypot(...u), lv = Math.hypot(...v);
    if (lu < lv * 1.9 && lv < lu * 1.9 && Math.min(lu, lv) > b.size * 0.75) pairs.push({ b, u, v });
  }
  if (pairs.length < 9) return null;
  let best = null;
  const taken = new Set();
  for (const { b, u, v } of pairs) {
    if (taken.has(b)) continue;
    // Spread out from here, letting the step drift a little as the page tilts away.
    const at = new Map([[b, [0, 0]]]), spot = new Map([['0,0', b]]), todo = [{ b, u, v }];
    for (let k = 0; k < todo.length; k++) {
      const { b: from, u: du, v: dv } = todo[k], [r, c] = at.get(from), reach = Math.min(Math.hypot(...du), Math.hypot(...dv)) * 0.36;
      for (const [dr, dc] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
        const id = `${r + dr},${c + dc}`;
        if (spot.has(id)) continue;
        const x = from.x + du[0] * dc + dv[0] * dr, y = from.y + du[1] * dc + dv[1] * dr;
        const to = near(x, y, reach).filter((o) => !at.has(o) && o.size > from.size * 0.45 && from.size > o.size * 0.45).sort((p, q) => Math.hypot(p.x - x, p.y - y) - Math.hypot(q.x - x, q.y - y))[0];
        if (!to) continue;
        const s = dr + dc, step = [(to.x - from.x) * s, (to.y - from.y) * s], ease = (a) => [a[0] * 0.8 + step[0] * 0.2, a[1] * 0.8 + step[1] * 0.2];
        at.set(to, [r + dr, c + dc]); spot.set(id, to); taken.add(to);
        todo.push({ b: to, u: dc ? ease(du) : du, v: dr ? ease(dv) : dv });
      }
    }
    if (!best || at.size > best.at.size) best = { at, spot };
  }
  const own = pairs.filter((p) => best.at.has(p.b)), mid = (f) => middle(own.map(f));
  return own.length < 9 ? null : { ...best, u: [mid((p) => p.u[0]), mid((p) => p.u[1])], v: [mid((p) => p.v[0]), mid((p) => p.v[1])] };
}
/** Trims a run of shapes to whole rows and columns, leaving out any strays joined on at the edges. */
function square({ spot, u }) {
  const cells = [...spot].map(([k, b]) => [...k.split(',').map(Number), b]);
  let r0 = Infinity, r1 = -Infinity, c0 = Infinity, c1 = -Infinity;
  for (const [r, c] of cells) { r0 = Math.min(r0, r); r1 = Math.max(r1, r); c0 = Math.min(c0, c); c1 = Math.max(c1, c); }
  const filled = (f) => cells.filter(([r, c]) => r >= r0 && r <= r1 && c >= c0 && c <= c1 && f(r, c)).length;
  // A title or a word list can join on by chance, but its letters won't line up with the row next to it, or be the same size.
  const apart = Math.hypot(...u), tall = middle(cells.map((x) => x[2].size));
  const stray = (line, next, down) => {
    const row = [], sizes = [], get = (l, k) => spot.get(down ? `${k},${l}` : `${l},${k}`);
    for (let k = down ? r0 : c0; k <= (down ? r1 : c1); k++) { const b = get(line, k), o = get(next, k); if (b) sizes.push(b.size); if (b && o) row.push(down ? b.y - o.y : b.x - o.x); }
    if (row.length < 3) return true;
    const mid = middle(row), size = middle(sizes) / tall;
    return row.reduce((n, d) => n + Math.abs(d - mid), 0) / row.length > apart * 0.085 || size < 0.75 || size > 1.33;
  };
  for (let go = true; go && r1 > r0 && c1 > c0;) {
    go = false;
    if (stray(r0, r0 + 1)) { r0++; go = true; continue; }
    if (stray(r1, r1 - 1)) { r1--; go = true; continue; }
    if (stray(c0, c0 + 1, true)) { c0++; go = true; continue; }
    if (stray(c1, c1 - 1, true)) { c1--; go = true; continue; }
    const wide = (c1 - c0 + 1) * 0.6, high = (r1 - r0 + 1) * 0.6;
    if (filled((r) => r === r0) < wide) { r0++; go = true; } else if (filled((r) => r === r1) < wide) { r1--; go = true; }
    if (filled((r, c) => c === c0) < high) { c0++; go = true; } else if (filled((r, c) => c === c1) < high) { c1--; go = true; }
  }
  const rows = r1 - r0 + 1, cols = c1 - c0 + 1;
  return { rows, cols, blobs: Array.from({ length: rows * cols }, (_, i) => spot.get(`${r0 + ((i / cols) | 0)},${c0 + (i % cols)}`)) };
}
/** The ink map turned by an angle, about its middle. */
function straighten(ink, w, h, a) {
  const c = Math.cos(a), s = Math.sin(a), W = Math.ceil(Math.abs(w * c) + Math.abs(h * s)), H = Math.ceil(Math.abs(w * s) + Math.abs(h * c)), out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = x - W / 2, dy = y - H / 2, sx = dx * c - dy * s + w / 2, sy = dx * s + dy * c + h / 2, X = Math.floor(sx), Y = Math.floor(sy);
    if (X < 0 || Y < 0 || X >= w - 1 || Y >= h - 1) continue;
    const fx = sx - X, fy = sy - Y, i = Y * w + X;
    out[y * W + x] = (ink[i] * (1 - fx) + ink[i + 1] * fx) * (1 - fy) + (ink[i + w] * (1 - fx) + ink[i + w + 1] * fx) * fy;
  }
  return { ink: out, w: W, h: H };
}
/** Cuts out one letter, scaled the way the network expects, and turned by quarters. */
function cutout({ ink, w, h }, { x0, y0, x1, y1 }, turn = 0) {
  const X0 = Math.max(0, x0 - 3), Y0 = Math.max(0, y0 - 3), X1 = Math.min(w, x1 + 3), Y1 = Math.min(h, y1 + 3), peak = [];
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) peak.push(ink[y * w + x]);
  const hi = peak.sort((a, b) => a - b)[Math.floor(peak.length * 0.94)] || 1, s = 20 / Math.max(x1 - x0, y1 - y0), out = new Float32Array(576);
  const at = (x, y) => (x < X0 || y < Y0 || x >= X1 || y >= Y1 ? 0 : Math.min(1, ink[y * w + x] / hi));
  for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) {
    const [v, u] = [[y, x], [x, 23 - y], [23 - y, 23 - x], [23 - x, y]][turn];
    const sy = (v + 0.5 - 12) / s + (y0 + y1) / 2 - 0.5, sx = (u + 0.5 - 12) / s + (x0 + x1) / 2 - 0.5;
    if (sy < y0 - 1.5 || sy > y1 + 0.5 || sx < x0 - 1.5 || sx > x1 + 0.5) continue;
    const X = Math.floor(sx), Y = Math.floor(sy), fx = sx - X, fy = sy - Y;
    out[y * 24 + x] = (at(X, Y) * (1 - fx) + at(X + 1, Y) * fx) * (1 - fy) + (at(X, Y + 1) * (1 - fx) + at(X + 1, Y + 1) * fx) * fy;
  }
  return out;
}

/** Finds the grid at one darkness setting. */
function look(map, bar) {
  const most = Math.min(map.w, map.h) / 4, blobs = shapes(map.ink, map.w, map.h, bar).filter((b) => b.size >= 7 && b.size < most && b.n >= 9 && b.n > b.size * 0.8);
  return blobs.length < 16 ? null : lattice(blobs);
}
/**
 * Takes RGBA pixels, ideally about 1500 across. Returns null if there's no grid,
 * or { rows, cols, cells, unsure }: the letters, and which are worth checking.
 */
export function scan(image) {
  let map = { ink: inkMap(image), w: image.width, h: image.height }, best = null, bar = 0;
  // Faint print needs a low bar and blurry print a high one, so try each in turn.
  for (const b of [0.32, 0.2, 0.46]) { const got = look(map, b); if (got && (!best || got.at.size > best.at.size * 1.05)) { best = got; bar = b; } }
  if (!best) return null;
  const tilt = Math.atan2(best.u[1] - best.v[0], best.u[0] + best.v[1]);
  if (Math.abs(tilt) > 0.02) { const level = straighten(map.ink, map.w, map.h, tilt), again = look(level, bar); if (again && again.at.size > best.at.size * 0.8) { map = level; best = again; } }
  let { rows, cols, blobs } = square(best);
  if (rows < 4 || cols < 4 || rows > 24 || cols > 24) return null;
  // Which way up is it? Go by which way the letters read most clearly.
  const few = blobs.filter(Boolean), sample = few.filter((_, k) => k % Math.ceil(few.length / 60) === 0), clear = [0, 1, 2, 3].map((t) => sample.reduce((n, b) => n + classify(cutout(map, b, t)).sure, 0));
  const turn = clear.indexOf(Math.max(...clear)), usual = middle(few.map((b) => b.size));
  const read = blobs.map((b) => { if (!b) return { letter: -1, sure: 0 }; const got = classify(cutout(map, b, turn)); return b.size < usual * 0.6 ? { ...got, sure: 0 } : got; });
  const from = (r, c) => [r * cols + c, c * cols + cols - 1 - r, (rows - 1 - r) * cols + cols - 1 - c, (rows - 1 - c) * cols + r][turn], [R, C] = turn % 2 ? [cols, rows] : [rows, cols];
  const cells = Array.from({ length: R * C }, (_, i) => read[from((i / C) | 0, i % C)]);
  return { rows: R, cols: C, cells: cells.map((x) => (x.letter < 0 ? '' : String.fromCharCode(65 + x.letter))), unsure: cells.flatMap((x, i) => (x.sure < 0.9 ? [i] : [])) };
}
