// Everything that moves for the joy of it. Nothing in here changes a game, and
// app.js only calls it when animations are switched on. Dailies get the big
// ones (`grand`). Other games stay quiet, so the daily feels like an occasion.

import { HUES } from './board.js';

/** The colour of a word, by its place in the list. */
const shade = (k) => `oklch(70% .19 ${HUES[((k % HUES.length) + HUES.length) % HUES.length]})`;
let glyphs = null;
/** What confetti is made of: paper, or paper with some of these mixed in. */
export const confetti = (name) => { glyphs = { hearts: ['❤️', '💛', '💙', '💜'], stars: ['⭐', '🌟', '✨'], snow: ['❄️', '⛄', '☃️'], ghosts: ['👻'] }[name] || null; };
const rand = (a, b) => a + Math.random() * (b - a);
const letterOf = (el) => el?.querySelector('b');
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** A word that's just been found: its letters hop, one after another. In a daily they jump higher. */
export const land = (els, at, grand) => at.forEach((i, k) => letterOf(els[i])?.animate(grand
  ? [{ transform: 'none' }, { transform: 'translateY(-34%) scale(1.25) rotate(-7deg)', offset: 0.35 }, { transform: 'translateY(6%)', offset: 0.75 }, { transform: 'none' }]
  : [{ transform: 'none' }, { transform: 'scale(1.18)', offset: 0.4 }, { transform: 'none' }], { duration: grand ? 420 : 240, delay: k * (grand ? 40 : 22), easing: 'ease-out' }));

/**
 * Sets out a new puzzle. A daily drops its letters in, in waves from the middle.
 * Anything else just fades in. Returns how long it takes, in milliseconds.
 */
export function deal(board, els, far, grand) {
  if (!grand) { board.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' }); return 0; }
  board.parentNode.animate([{ transform: 'scale(.9)', opacity: 0 }, { transform: 'scale(1.015)', opacity: 1, offset: 0.7 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
  let end = 0;
  els.forEach((el, i) => {
    const d = far(i), delay = 260 + d * 85 + rand(0, 90), tint = shade(Math.round(d));
    end = Math.max(end, delay);
    letterOf(el)?.animate([
      { transform: `translateY(-55%) scale(1.9) rotate(${i % 2 ? 16 : -16}deg)`, opacity: 0, color: tint },
      { transform: 'scale(.8)', opacity: 1, color: tint, offset: 0.5 }, { transform: 'scale(1.12)', color: tint, offset: 0.75 }, { transform: 'none' },
    ], { duration: 460, delay, easing: 'ease-out', fill: 'backwards' });
  });
  return end + 460;
}

/** The end of an ordinary game: a soft wash from the last word. */
export function wave(els, from, far) {
  els.forEach((el, i) => el.animate([{}, { backgroundColor: 'var(--wash-2)', offset: 0.4 }, {}], { duration: 380, delay: far(i, from) * 40, easing: 'ease-out' }));
}
/** The grid swinging round to its new position, with the letters staying upright. */
export function spin(board, els) {
  const opts = { duration: 320, easing: 'cubic-bezier(.3, .8, .3, 1)' };
  board.animate([{ transform: 'rotate(-90deg) scale(.82)' }, { transform: 'none' }], opts);
  els.forEach((el) => letterOf(el)?.animate([{ transform: 'rotate(90deg)' }, { transform: 'none' }], opts));
}

let stopShow = null;
export const stop = () => stopShow?.();

/**
 * The end of a daily. Colour rolls out from the last word, then the words light
 * up in the order they were found, each with its own confetti, until everything
 * bursts off the board.
 * Calls on.step(k) as each word lights, on.burst() at the big one, and
 * on.ready() when it's time for the result, or as soon as the player taps.
 */
export function celebrate(board, els, words, letters, from, far, on) {
  stop();
  const wrap = board.parentNode, show = overlay(), { bits, width: w, height: h } = show;
  const size = els[0].getBoundingClientRect().width, timers = [], live = [];
  const later = (ms, fn) => timers.push(setTimeout(fn, ms));
  const move = (el, frames, opts) => { const a = el.animate(frames, opts); live.push(a); return a; };
  const middle = (el) => { const r = el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const cannons = (many) => { for (const side of [0, 1]) for (let k = 0; k < many; k++) bits.push(scrap(side ? w + 10 : -10, h * rand(0.55, 0.85), (side ? -1 : 1) * rand(120, 900), -rand(500, 1450))); };
  const pop = (x, y, many, d, v = 520) => { for (let k = 0; k < many; k++) { const a = rand(0, Math.PI * 2), s = rand(0.2, 1) * v; bits.push(scrap(x, y, Math.cos(a) * s, Math.sin(a) * s - v * 0.35, d)); } };

  // Opening ring, with every letter turned down behind it.
  els.forEach((el, i) => {
    const d = far(i, from);
    move(el, [{}, { transform: 'scale(1.16)', backgroundColor: shade(Math.round(d * 0.8)), offset: 0.35 }, {}], { duration: 440, delay: d * 34, easing: 'ease-out' });
    move(letterOf(el), [{}, { opacity: 0.22 }], { duration: 260, delay: 120 + d * 34, fill: 'forwards' });
  });

  // Every word in turn, a little quicker each time.
  let at = 640;
  const gap = Math.min(290, 2700 / words.length);
  words.forEach(({ at: cells, k: hue }, n) => {
    later(at, () => {
      on.step(n);
      const tint = shade(hue);
      move(wrap, [{ transform: 'none' }, { transform: `scale(${1.008 + Math.min(n, 9) * 0.0015})`, offset: 0.3 }, { transform: 'none' }], { duration: 240, easing: 'ease-out' });
      cells.forEach((i, j) => {
        move(els[i], [{ zIndex: 3 }, { zIndex: 3, transform: 'scale(1.34)', backgroundColor: tint, borderRadius: '22%', offset: 0.32 }, { zIndex: 1, transform: 'none', backgroundColor: `color-mix(in oklab, ${tint} 55%, var(--board))` }], { duration: 400, delay: j * 16, easing: 'ease-out', fill: 'forwards' });
        move(letterOf(els[i]), [{ opacity: 1 }, { opacity: 1, color: '#fff', transform: 'scale(1.15)', offset: 0.32 }, { opacity: 1, transform: 'none' }], { duration: 400, delay: j * 16, easing: 'ease-out', fill: 'forwards' });
        const [x, y] = middle(els[i]);
        for (let k = 0; k < 4; k++) { const a = rand(0, Math.PI * 2), v = rand(60, 330); bits.push({ ...scrap(x, y, Math.cos(a) * v, Math.sin(a) * v - 190, hue), size: rand(5, 10), life: rand(0.7, 1.3) }); }
        if (j % 2 === 0) bits.push({ x, y, vx: rand(-130, 130), vy: rand(-620, -330), turn: 0, spin: rand(-6, 6), letter: letters[i], hue, size: Math.max(14, size * rand(0.5, 0.8)), life: 1.1 });
      });
      show.play();
    });
    at += gap * (1 - 0.4 * (n / words.length));
  });

  const burstAt = at + 330;
  later(burstAt - 430, () => move(wrap, [{ transform: 'none' }, { transform: 'scale(.9) rotate(-.8deg)', offset: 0.42, easing: 'ease-in' }, { transform: 'scale(1.08) rotate(.7deg)', offset: 0.58, easing: 'ease-out' }, { transform: 'scale(.985) rotate(-.3deg)', offset: 0.8 }, { transform: 'none' }], { duration: 1050, easing: 'ease-in-out' }));
  later(burstAt, () => {
    on.burst();
    const [mx, my] = middle(board);
    live.splice(0).forEach((a) => a.effect.target !== wrap && a.cancel());
    els.forEach((el, i) => {
      const [x, y] = middle(el), d = far(i, from), away = 420 + d * 32, ms = away + 440, tint = shade(i);
      // The letters leave, then come back in a wave.
      move(letterOf(el), [{ opacity: 0, transform: 'scale(.2)' }, { opacity: 0, transform: 'scale(.2)', offset: away / ms }, { opacity: 1, transform: 'scale(1.2)', color: tint, offset: (away + 280) / ms }, { opacity: 1, transform: 'none' }], { duration: ms });
      if (els.length < 90 || i % 2 === 0) bits.push({ x, y, vx: (x - mx) * rand(1.4, 3.4) + rand(-100, 100), vy: (y - my) * 1.6 - rand(480, 1080), turn: rand(-0.3, 0.3), spin: rand(-7, 7), letter: letters[i], hue: i, size: Math.max(16, size * rand(0.8, 1.4)) });
    });
    pop(mx, my, 150, 0, 1000);
    cannons(60);
    // A hat-trick earns hats.
    if (on.hats) for (let k = 0; k < 34; k++) bits.push({ ...scrap(rand(0, w), h + rand(20, 260), rand(-120, 120), -rand(900, 1750)), glyph: '🎩', size: rand(26, 58) });
    show.play();
  });
  // Three more, up above the board, while the letters come home.
  [[0.22, 0.2], [0.8, 0.16], [0.5, 0.1]].forEach(([x, y], k) => later(burstAt + 380 + k * 230, () => { pop(w * x, h * y, 45, 1 + k * 3, 480); show.play(); }));

  let shown = false;
  const result = () => {
    if (shown) return;
    shown = true;
    removeEventListener('click', skip, true);
    timers.forEach(clearTimeout); live.splice(0).forEach((a) => a.cancel());
    on.ready();
    cannons(55);
    show.play(true);
  };
  later(burstAt + 1250, result);
  // The swipe that found the last word doesn't count, and a skip waits for its
  // own tap to finish so that it can't land on the result.
  const began = performance.now(), skip = () => performance.now() - began > 500 && later(0, result);
  addEventListener('click', skip, true);
  stopShow = () => { timers.forEach(clearTimeout); live.forEach((a) => a.cancel()); removeEventListener('click', skip, true); show.end(); stopShow = null; };
}

/**
 * The end of a weekly boss. It looms over the board, takes a hit from the words
 * they found, one after another, then goes up in smoke. `words` is a list of
 * { w, at, k }. Calls the same functions as celebrate.
 */
export function slay(board, els, words, face, far, on) {
  stop();
  const show = overlay(), { bits, width: w, height: h } = show, r = board.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, timers = [], live = [];
  const later = (ms, fn) => timers.push(setTimeout(fn, ms)), move = (el, frames, opts) => { const a = el.animate(frames, opts); live.push(a); return a; };
  const foe = document.createElement('div');
  foe.className = 'foe'; foe.setAttribute('aria-hidden', 'true'); foe.textContent = face;
  foe.style.cssText = `left:${x}px;top:${y}px;font-size:${r.width * 0.6}px`;
  document.body.append(foe);
  const spray = (many, v, extra = {}) => { for (let k = 0; k < many; k++) { const a = rand(0, Math.PI * 2), s = rand(0.2, 1) * v; bits.push({ ...scrap(x, y, Math.cos(a) * s, Math.sin(a) * s - v * 0.3), ...extra }); } show.play(); };
  els.forEach((el) => move(el, [{}, { opacity: 0.35 }], { duration: 300, fill: 'forwards' }));
  move(foe, [{ transform: 'translate(-50%,-50%) scale(0) rotate(-20deg)' }, { transform: 'translate(-50%,-50%) scale(1.15)', offset: 0.7 }, { transform: 'translate(-50%,-50%)' }], { duration: 460, easing: 'ease-out' });
  // Nine hits are plenty, so a long list sends a spread of its words.
  const many = Math.min(9, words.length), hits = Array.from({ length: many }, (_, k) => words[Math.floor((k * words.length) / many)]);
  let at = 620;
  hits.forEach(({ w: word, at: cells, k: hue }, n) => {
    const from = els[cells[0]].getBoundingClientRect(), d = n + 1;
    later(at, () => {
      const b = document.createElement('b'); b.className = 'shot'; b.textContent = word; b.style.color = shade(hue); foe.after(b);
      const half = b.offsetWidth / 2, fly = move(b, [{ transform: `translate(${Math.min(from.x, w - half * 2)}px,${from.y}px) scale(.8)` }, { transform: `translate(${x - half}px,${y - 20}px) scale(1.5) rotate(${d % 2 ? 24 : -24}deg)` }], { duration: 230, easing: 'ease-in' });
      fly.onfinish = fly.oncancel = () => b.remove();
      later(230, () => {
        on.step(n); spray(12, 420, { fill: shade(hue) });
        const s = 1 - d * 0.045, lean = d % 2 ? 9 : -9;
        move(foe, [{ transform: `translate(${lean * 2 - 50}%,-54%) scale(${s * 0.86}) rotate(${lean * 1.6}deg)`, filter: 'brightness(2.2)' }, { transform: `translate(-50%,-50%) scale(${s})`, filter: 'none' }], { duration: 210, easing: 'ease-out', fill: 'forwards' });
      });
    });
    at += 290 - d * 14;
  });
  later(at + 260, () => move(foe, [{ transform: 'translate(-50%,-50%) scale(.6)' }, { transform: 'translate(-46%,-50%) scale(.75) rotate(8deg)' }, { transform: 'translate(-54%,-50%) scale(.9) rotate(-8deg)' }, { transform: 'translate(-50%,-50%) scale(1.5)', filter: 'brightness(3)' }], { duration: 420, fill: 'forwards' }));
  later(at + 680, () => {
    foe.remove(); on.burst();
    live.splice(0).forEach((a) => a.cancel());
    spray(170, 1150); spray(14, 700, { glyph: '💥', size: 44 });
    for (const side of [0, 1]) for (let k = 0; k < 60; k++) bits.push(scrap(side ? w + 10 : -10, h * rand(0.5, 0.85), (side ? -1 : 1) * rand(120, 900), -rand(500, 1450)));
    els.forEach((el, i) => move(letterOf(el), [{ opacity: 0, transform: 'scale(.2)' }, { opacity: 1, transform: 'scale(1.3)', offset: 0.6 }, { opacity: 1, transform: 'none' }], { duration: 520, delay: far(i) * 45, fill: 'backwards', easing: 'ease-out' }));
  });
  let shown = false;
  const tidy = () => { removeEventListener('click', skip, true); timers.forEach(clearTimeout); live.splice(0).forEach((a) => a.cancel()); foe.remove(); };
  const result = () => { if (shown) return; shown = true; tidy(); on.ready(); show.play(true); };
  later(at + 1950, result);
  const began = performance.now(), skip = () => performance.now() - began > 500 && later(0, result);
  addEventListener('click', skip, true);
  stopShow = () => { tidy(); show.end(); stopShow = null; };
}

/**
 * Confetti that keeps falling behind a daily's result for as long as it's open,
 * with a letter popping out every so often. It's
 * faint enough to read over, and stops when the sheet's contents go.
 */
export function rain(sheet) {
  const css = getComputedStyle(sheet), pad = (side) => parseFloat(css[`padding${side}`]);
  const s = stage(0, 0), { el, bits } = s;
  const fit = () => {
    const w = sheet.clientWidth, h = sheet.clientHeight;
    if (!w || (w === s.width && h === s.height)) return;
    s.resize(w, h);
    // Sticks to the top of the sheet, taking up no room, however it's scrolled.
    el.style.cssText = `top:${-pad('Top')}px;width:${w}px;height:${h}px;margin:${-pad('Top')}px ${-pad('Right')}px ${pad('Top') - h}px ${-pad('Left')}px`;
  };
  el.className = 'rain';
  fit();
  sheet.prepend(el);
  const watch = new ResizeObserver(() => (el.isConnected ? fit() : watch.disconnect()));
  watch.observe(sheet);
  let drip = 0, beat = 1.6, d = 0;
  s.alpha = 0.6;
  s.each = (dt) => {
    if ((drip -= dt) < 0 && bits.length < 90) {
      drip = 0.11;
      const b = { ...scrap(rand(0, s.width), -16, rand(-30, 30), 80), sink: rand(70, 150) };
      bits.push(Math.random() < 0.18 ? { ...b, letter: LETTERS[(Math.random() * 26) | 0], hue: (Math.random() * 8) | 0, size: rand(16, 28), spin: rand(-1.5, 1.5), turn: rand(-0.5, 0.5) } : b);
    }
    if ((beat -= dt) < 0) {
      beat = 2.2; d++;
      const x = s.width * rand(0.12, 0.88), y = s.height * rand(0.08, 0.6);
      for (let k = 0; k < 16; k++) { const a = rand(0, Math.PI * 2), v = rand(60, 260); bits.push({ ...scrap(x, y, Math.cos(a) * v, Math.sin(a) * v - 90, d), size: rand(5, 10), sink: 130, life: rand(1, 1.8) }); }
      bits.push({ x, y, vx: rand(-20, 20), vy: -190, turn: 0, spin: rand(-1, 1), letter: LETTERS[(Math.random() * 26) | 0], hue: d, size: 34, drag: 1, sink: 120, flip: 0, life: 1.7 });
    }
  };
  s.play();
}

/** One piece of confetti, in word `d`'s colour or any. `sink` is how fast it ends up falling. */
const scrap = (x, y, vx, vy, d) => ({ x, y, vx, vy, turn: rand(0, 6), spin: rand(-6, 6), flip: rand(0, 6), size: rand(7, 14), long: rand(0.5, 1.1), round: Math.random() < 0.3, ...(glyphs && Math.random() < 0.45 ? { glyph: glyphs[(Math.random() * glyphs.length) | 0], size: rand(16, 28) } : {}), fill: shade(d || (Math.random() * 8) | 0), drag: rand(0.6, 1.5), sink: 260 });

/** A see-through layer over the whole app. */
function overlay() {
  const s = stage(innerWidth, innerHeight);
  s.el.className = 'show';
  document.body.append(s.el);
  return s;
}
/** A canvas, and whatever's flying about on it. */
function stage(width, height) {
  const el = document.createElement('canvas'), x = el.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1), bits = [], stamps = {};
  el.setAttribute('aria-hidden', 'true');
  // Drawing each letter once and copying it is far quicker than drawing text.
  const stamp = (c1, hue = 0) => {
    const k = `${c1}${hue % HUES.length}`;
    if (stamps[k]) return stamps[k];
    const c = document.createElement('canvas'), s = (c.width = c.height = 96), y = c.getContext('2d');
    y.font = `750 ${s * (/[A-Z]/.test(c1) ? 0.86 : 0.72)}px 'Atkinson Next', system-ui, sans-serif`; y.textAlign = 'center'; y.textBaseline = 'middle'; y.fillStyle = shade(hue);
    y.fillText(c1, s / 2, s * 0.54);
    return (stamps[k] = c);
  };
  let last = 0, frame = 0, over = false;
  const s = {
    el, bits, width, height, alpha: 1, each: null,
    resize(w, h) { s.width = w; s.height = h; el.width = w * dpr; el.height = h * dpr; },
    end() { cancelAnimationFrame(frame); frame = 0; el.remove(); },
    play(final) { over ||= !!final; if (!frame) { last = 0; frame = requestAnimationFrame(draw); } },
  };
  const draw = (now) => {
    frame = 0;
    if (!el.isConnected) return;
    const dt = Math.min(0.033, (now - (last || now)) / 1000);
    last = now;
    s.each?.(dt);
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, el.width, el.height);
    for (let k = bits.length; k--;) {
      const b = bits[k];
      b.vy += (b.sink ? 1150 : 1500) * dt;
      if (b.sink) { b.vx -= b.vx * b.drag * dt; if (b.vy > b.sink) b.vy -= (b.vy - b.sink) * Math.min(1, 5 * dt) + 1150 * dt; b.flip += 9 * dt; }
      b.x += b.vx * dt; b.y += b.vy * dt; b.turn += b.spin * dt;
      if (b.life) b.life = Math.max(1e-6, b.life - dt);
      if (b.y > s.height + 60 || b.life < 0.01) { bits.splice(k, 1); continue; }
      x.globalAlpha = s.alpha * (b.life ? Math.min(1, b.life / 0.35) : 1);
      x.setTransform(dpr, 0, 0, dpr, b.x * dpr, b.y * dpr); x.rotate(b.turn);
      if (b.letter || b.glyph) x.drawImage(stamp(b.glyph || b.letter, b.glyph ? 0 : b.hue), -b.size / 2, -b.size / 2, b.size, b.size);
      else {
        x.fillStyle = b.fill;
        if (b.round) { x.beginPath(); x.arc(0, 0, b.size * 0.4, 0, 7); x.fill(); } else { x.scale(1, Math.cos(b.flip)); x.fillRect(-b.size / 2, (-b.size * b.long) / 2, b.size, b.size * b.long); }
      }
    }
    if (bits.length || s.each) frame = requestAnimationFrame(draw); else if (over) s.end();
  };
  s.resize(width, height);
  return s;
}

/** Runs a time up from nothing. */
export function countUp(el, to, fmt) {
  const start = performance.now(), ms = 900;
  const tick = (now) => { const k = Math.min(1, (now - start) / ms); el.textContent = fmt(to * (1 - (1 - k) ** 3)); if (k < 1 && el.isConnected) requestAnimationFrame(tick); else el.textContent = fmt(to); };
  tick(start);
}
