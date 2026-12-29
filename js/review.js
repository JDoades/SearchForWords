// A year of word searches: the numbers, and the picture of them to share. The sums
// don't touch the page, so tests can check them directly.
import { TYPES } from './engine.js';
import { streaks } from './rewards.js';

const most = (list) => {
  const n = {};
  for (const x of list) n[x] = (n[x] || 0) + 1;
  return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0];
};
/** Years with something to show, newest first. */
export const yearsPlayed = (records) => [...new Set(records.map((r) => new Date(r.at).getFullYear()))].sort((a, b) => b - a);

/** `daily` is { date: { slot: result } }, where `on` marks one finished on the day. */
export function yearIn(year, records, daily) {
  const rs = records.filter((r) => new Date(r.at).getFullYear() === year), months = new Array(12).fill(0);
  for (const r of rs) months[new Date(r.at).getMonth()]++;
  const mine = Object.fromEntries(Object.entries(daily).filter(([k]) => k.startsWith(`${year}-`)));
  const days = Object.keys(mine).filter((k) => Object.values(mine[k]).some((x) => x.on)), streak = streaks(mine, `${year}-12-31`).best;
  return { year, n: rs.length, time: rs.reduce((a, r) => a + r.t, 0), clean: rs.filter((r) => !r.m && !r.h).length, months, streak,
    dailies: rs.filter((r) => r.k).length, days: days.length, type: TYPES.find((v) => v.id === most(rs.map((r) => r.v)))?.name, words: rs.reduce((a, r) => a + (r.b?.length || 0), 0) };
}

const spell = (s) => (s >= 36000 ? `${Math.round(s / 3600)} hours` : s >= 3600 ? `${(s / 3600).toFixed(1)} hours` : `${Math.max(1, Math.round(s / 60))} min`);
/** What goes on the picture: a big number, then six more. */
export const facts = (y) => [
  ['Time played', spell(y.time)], ['No slips or hints', `${y.clean}`], ['Dailies finished', `${y.dailies}`],
  ['Longest streak', `${y.streak} ${y.streak === 1 ? 'day' : 'days'}`], ['Favourite type', y.type], ['Words found', y.words.toLocaleString()],
];
export const spoken = (y) => `${y.year} in word searches. ${y.n} ${y.n === 1 ? 'puzzle' : 'puzzles'} finished. ${facts(y).map(([a, b]) => `${a}: ${b}`).join('. ')}.`;

export const WIDTH = 1080, HEIGHT = 1350;
export const LENGTH = 3600; // how long it takes to play out, in ms
const load = async () => { try { await Promise.all([400, 700, 800].map((w) => document.fonts.load(`${w} 40px 'Atkinson Next'`))); } catch {} };

/** One moment of it, `ms` in. Leave `ms` out for the finished picture. */
function draw(x, y, { hue, site, soFar }, ms = Infinity) {
  const W = WIDTH, H = HEIGHT, pad = 84, half = (W - pad * 2) / 2;
  /** From 0 to 1, starting at `from` and taking `len`. `bounce` overshoots a little. */
  const part = (from, len) => { const k = Math.min(1, Math.max(0, (ms - from) / len)); return 1 - (1 - k) ** 3; };
  const bounce = (from, len) => { const k = Math.min(1, Math.max(0, (ms - from) / len)); return k && 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2; };
  const font = (size, weight = 700) => (x.font = `${weight} ${size}px 'Atkinson Next', system-ui, sans-serif`);
  /** Shrinks to fit, so long names and big numbers stay inside. */
  const write = (text, px, py, size, weight, room = W - pad * 2) => { font(size, weight); while (x.measureText(text).width > room && size > 20) font((size -= 2), weight); x.fillText(text, px, py); };
  /** Fades in while sliding up into place. */
  const enter = (from, fn) => { const k = part(from, 420); if (!k) return; x.save(); x.globalAlpha = k; x.translate(0, (1 - k) * 46); fn(); x.restore(); };
  const soft = '#ffffffb8';
  x.textAlign = 'left'; x.textBaseline = 'alphabetic';
  x.fillStyle = `oklch(34% .13 ${hue})`; x.fillRect(0, 0, W, H);
  // A grid of letters runs off the corner, with a few words marked. They swell a little on screen.
  x.save(); x.translate(765, 14); x.rotate(0.12); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineCap = 'round';
  const cell = 66, mid = (n) => n * cell + cell / 2, ART = ['WORDSE', 'KHBGPO', 'FINDLA', 'TSOEAU', 'CLUEYR'];
  [[0, 0, 0, 4], [2, 0, 2, 3], [1, 4, 4, 4], [4, 0, 4, 3]].forEach(([r1, c1, r2, c2], k) => {
    const n = bounce(500 + k * 190, 520), wide = ms < Infinity ? 1 + 0.06 * Math.sin(ms / 420 + k * 2) : 1;
    if (n <= 0) return;
    x.strokeStyle = `oklch(76% .16 ${(hue + 50 + k * 62) % 360} / .85)`; x.lineWidth = 52 * wide;
    x.beginPath(); x.moveTo(mid(c1), mid(r1)); x.lineTo(mid(c1 + (c2 - c1) * n), mid(r1 + (r2 - r1) * n)); x.stroke();
  });
  ART.forEach((row, r) => [...row].forEach((c, q) => { const k = part((r + q) * 45, 380); if (!k) return; x.fillStyle = `rgb(255 255 255 / ${0.5 * k})`; font(40 * k, 650); x.fillText(c, mid(q), mid(r)); }));
  x.restore();
  enter(100, () => { x.fillStyle = '#fff'; write(`My ${y.year} in word searches`, pad, 130, 58, 700, 620); if (soFar) { x.fillStyle = soft; write('So far', pad, 182, 38, 400); } });
  enter(350, () => {
    const size = (font(290, 800), Math.min(290, (290 * 760) / x.measureText(y.n.toLocaleString()).width)), k = 1 + 0.07 * Math.sin(Math.PI * part(1500, 380));
    x.fillStyle = '#fff'; x.save(); x.translate(pad - 8, 435); x.scale(k, k); font(size, 800); x.fillText(Math.round(y.n * part(450, 1150)).toLocaleString(), 0, 0); x.restore();
    write(y.n === 1 ? 'puzzle finished' : 'puzzles finished', pad, 504, 54, 700);
  });
  // One bar a month.
  const max = Math.max(1, ...y.months), bw = (W - pad * 2) / 12, base = 712;
  y.months.forEach((n, m) => {
    const k = bounce(1300 + m * 70, 460), h = Math.max(0, (n ? Math.max(14, (n / max) * 140) : 6) * k), bx = pad + m * bw;
    if (!h) return;
    x.fillStyle = n ? `oklch(78% .15 ${(hue + m * 30) % 360})` : '#ffffff30';
    x.beginPath(); x.roundRect(bx + 8, base - h, bw - 16, h, Math.min(10, h / 2)); x.fill();
    x.fillStyle = soft; font(28, 400); x.textAlign = 'center'; x.fillText('JFMAMJJASOND'[m], bx + bw / 2, base + 38); x.textAlign = 'left';
  });
  facts(y).forEach(([name, value], n) => enter(2000 + n * 130, () => {
    const px = pad + (n % 2) * (half + 12), py = 838 + (n >> 1) * 112;
    x.fillStyle = '#fff'; write(value, px, py, 58, 750, half - 24);
    x.fillStyle = soft; write(name, px, py + 40, 32, 400, half - 24);
  }));
  // Where to play it, in a strip of its own that nobody can miss.
  const up = part(2750, 520), top = H - 210 * up;
  x.fillStyle = '#fff'; x.fillRect(0, top, W, 210);
  x.fillStyle = `oklch(34% .13 ${hue})`; x.textAlign = 'center';
  write('Play word searches free at', W / 2, top + 66, 38, 400);
  const pulse = 1 + 0.06 * Math.sin(Math.PI * part(3200, 400));
  x.save(); x.translate(W / 2, top + 158); x.scale(pulse, pulse); write(site, 0, 0, 104, 800, W - 120); x.restore();
}
/** The finished picture, 1080 by 1350, which suits both messages and social posts. */
export async function picture(y, opts) {
  await load();
  const c = Object.assign(document.createElement('canvas'), { width: WIDTH, height: HEIGHT });
  draw(c.getContext('2d'), y, opts);
  return new Promise((ok) => c.toBlob(ok, 'image/png'));
}
/** Plays it out on a canvas, then keeps the lit cells twinkling for as long as it's on show. */
export async function play(canvas, y, opts, moving) {
  await load();
  const x = canvas.getContext('2d');
  if (!moving) return draw(x, y, opts);
  let start = 0, last = 0;
  const tick = (now) => {
    if (!canvas.isConnected) return;
    start ||= now;
    const ms = now - start;
    // Twinkling needs far fewer frames than the opening.
    if (ms < LENGTH + 200 || now - last > 60) { last = now; draw(x, y, opts, ms); }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
