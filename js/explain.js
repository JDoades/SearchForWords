// Turns "where is it?" into something you can watch: which trick suits a word,
// and the steps of using it on this grid. No page access.
import { DIRS, HEADING, dirOf, locate, traces, skillById, skillFor } from './engine.js';

export const an = (c) => `${/[AEFHILMNORSX]/.test(c) ? 'an' : 'a'} ${c}`;
const NUMBER = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const num = (n) => NUMBER[n] || String(n);
const only = (n) => (n === 1 ? 'Only one has it' : `Only ${num(n)} have it`);
const line = (cells) => ({ cells });

/** What's in each cell that could still be part of a word. In Bendy, used letters are gone. */
const live = (p, found = []) => { if (p.type !== 'bendy') return p; const g = [...p.grid]; p.words.forEach((w, k) => found[k] && w.at.forEach((i) => (g[i] = '.'))); return { ...p, grid: g.join('') }; };
const cellsOf = (p, c) => [...p.grid].flatMap((x, i) => (x === c ? [i] : []));
const step = (p, i, d, n) => { const r = ((i / p.cols) | 0) + DIRS[d][0] * n, c = (i % p.cols) + DIRS[d][1] * n; return r < 0 || c < 0 || r >= p.rows || c >= p.cols ? -1 : r * p.cols + c; };
const pairAt = (w) => { for (let k = 1; k < w.length; k++) if (w[k] === w[k - 1]) return k - 1; return -1; };
/** Every place two of a letter sit side by side. */
const twins = (p, c) => cellsOf(p, c).flatMap((i) => DIRS.slice(0, 4).map((_, d) => step(p, i, d, 1)).filter((j) => p.grid[j] === c).map((j) => [i, j]));

/** The quickest way to spot a word in this grid. */
export function tactic(p, i, found) {
  const { w } = p.words[i];
  if (p.type === 'bendy') return 'trail';
  const many = (c) => cellsOf(p, c).length, scarce = Math.min(...[...w].map(many)), k = pairAt(w);
  if (scarce <= 2) return 'rare';
  if (k >= 0 && twins(p, w[k]).length <= 3) return 'double';
  if (scarce <= 3) return 'rare';
  if (longEnough(p, w)) return 'long';
  return many(w[w.length - 1]) * 2 <= many(w[0]) ? 'ends' : 'pair';
}
const longEnough = (p, w) => w.length > Math.max(p.rows, p.cols) / 2 + 1;
const ORDER = ['rare', 'double', 'ends', 'long', 'pair', 'trail'];
/** The word that's easiest to find next. */
export function easiest(p, found) {
  const score = (i) => ORDER.indexOf(tactic(p, i, found)) + Math.max(0, dirOf(p.words[i].at, p.cols)) * 0.6 - p.words[i].w.length * 0.05;
  return p.words.map((_, i) => i).filter((i) => !found[i]).sort((a, b) => score(a) - score(b))[0];
}

/**
 * Checks a word's letters one at a time, starting from letter `from`, and keeps
 * whatever still fits. Gives the survivors after each letter: [{ i, d }].
 */
function narrow(p, w, from) {
  const order = [from]; for (let k = from + 1; k < w.length; k++) order.push(k); for (let k = from - 1; k >= 0; k--) order.push(k);
  if (from === w.length - 1) order.splice(1, order.length, ...Array.from({ length: from }, (_, k) => from - 1 - k));
  let alive = cellsOf(p, w[from]).flatMap((i) => DIRS.map((_, d) => ({ i, d })));
  const stages = [alive];
  for (const k of order.slice(1)) { alive = alive.filter(({ i, d }) => p.grid[step(p, i, d, k - from)] === w[k]); stages.push(alive); }
  return { order, stages };
}
const starts = (stage) => [...new Set(stage.map((x) => x.i))];
/** The cells checked so far for one survivor. */
const run = (p, { i, d }, order, n) => { const at = order.slice(0, n), from = order[0], lo = Math.min(...at), hi = Math.max(...at); return Array.from({ length: hi - lo + 1 }, (_, k) => step(p, i, d, lo + k - from)); };

function straightScenes(p, i, key) {
  const { w, at } = p.words[i], many = (c) => cellsOf(p, c).length, out = [], ends = `Swipe from the ${w[0]} to the ${w[w.length - 1]}, or back the other way.`;
  const last = { say: `There it is, running ${HEADING[dirOf(at, p.cols)]}. ${ends}`, full: at };
  if (key === 'long' && longEnough(p, w)) {
    const y = p.rows >> 1, x = p.cols >> 1, cross = [...p.grid].map((_, c) => c).filter((c) => ((c / p.cols) | 0) === y || c % p.cols === x), k = at.findIndex((c) => cross.includes(c)), j = k ? k - 1 : 1;
    out.push({ say: `${w} has ${w.length} letters, and the grid is only ${p.cols} across. Whichever way it runs, it has to cross the middle row or the middle column.`, tint: cross });
    if (k >= 0) out.push({ say: `So those are the only letters you need to check. This ${w[k]} has ${an(w[j])} next to it.`, tint: cross, src: [at[k]], lines: [line([at[k], at[j]])] });
    return [...out, last];
  }
  let from = 0;
  if (key === 'rare') from = [...w].map((c, k) => [many(c), k]).sort((a, b) => a[0] - b[0] || a[1] - b[1])[0][1];
  if (key === 'ends') from = w.length - 1;
  if (key === 'double' && pairAt(w) >= 0) from = pairAt(w);
  const { order, stages } = narrow(p, w, from), first = starts(stages[0]), c = w[from], n = first.length;
  if (key === 'double' && pairAt(w) >= 0) {
    const two = twins(p, c);
    out.push({ say: `${w} has a double ${c}. Two the same, side by side, stand out more than you’d think. ${two.length === 1 ? 'There’s just one pair.' : `There are ${num(two.length)} pairs.`}`, src: [...new Set(two.flat())], lines: two.map(line) });
  } else {
    out.push({ say: key === 'rare' ? `${w} has ${an(c)} in it, and ${n === 1 ? 'there’s only one in the whole grid' : `there are only ${num(n)} in the grid`}. Rare letters are the quickest way in.`
      : key === 'ends' ? `There are ${num(many(w[0]))} of the letter ${w[0]} here, which is a lot to check. But there ${n === 1 ? 'is only one' : `are only ${num(n)}`} of the letter ${c}, so start from the end of the word.`
        : `Start with the ${c}, the first letter. ${n === 1 ? 'There’s only one.' : `There are ${num(n)}.`}`, src: first });
    if (n > 1 || stages[1].length > 1) {
      const kept = starts(stages[1]);
      out.push({ say: `${from === 0 || key === 'rare' && order[1] > from ? 'Next comes' : 'Before it comes'} ${an(w[order[1]])}. Look all round each ${c} for one.${kept.length < n ? ` ${only(kept.length)}.` : ''}`, src: kept, blocked: first.filter((x) => !kept.includes(x)), lines: stages[1].map((s) => line(run(p, s, order, 2))) });
    }
  }
  // Skip ahead to the letter that settles it.
  const at2 = key === 'double' ? 1 : 1, k = stages.findIndex((s, j) => j > at2 && s.length <= 1);
  if (stages[at2].length > 1 && k > 0) {
    const next = order.slice(at2 + 1, k + 1).map((j) => w[j]);
    out.push({ say: `Carry on along each line. ${next.length > 1 ? `You want ${next.slice(0, -1).join(', ')} and ${next[next.length - 1]}` : `You want ${an(next[0])}`} next${order[at2 + 1] < from && key !== 'ends' ? ', on the other side' : ''}, and only one line has ${next.length > 1 ? 'them' : 'it'}.`, src: starts(stages[k]), lines: stages[k].map((s) => line(run(p, s, order, k + 1))) });
  }
  return [...out, last];
}
function trailScenes(p, i, found) {
  const { w, at } = p.words[i], g = live(p, found), first = cellsOf(g, w[0]), out = [], reach = (n) => traces(g, w.slice(0, n), 80);
  out.push({ say: `Start with the ${w[0]}. ${first.length === 1 ? 'There’s only one left.' : `There are ${num(first.length)}.`}`, src: first });
  const two = reach(2), kept = [...new Set(two.map((t) => t[0]))];
  out.push({ say: `The next letter has to touch it: above, below or to one side. Look for ${an(w[1])}.${kept.length < first.length ? ` ${only(kept.length)}.` : ''}`, src: kept, blocked: first.filter((x) => !kept.includes(x)), lines: two.map(line) });
  let k = 3;
  while (k < w.length && reach(k).length > 1) k++;
  if (two.length > 1 && k <= w.length) out.push({ say: `Follow each trail a bit further. ${k > 3 ? `By the ${w[k - 1]}, only one is still going.` : `Only one goes on to ${an(w[2])}.`}`, src: [at[0]], lines: [line(at.slice(0, k))] });
  const turns = at.slice(2).filter((c, j) => c - at[j + 1] !== at[j + 1] - at[j]).length;
  out.push({ say: `There it is, with ${turns === 1 ? 'one turn' : `${num(turns).replace('none', 'no')} turns`}. Slide along it without lifting your finger.`, full: at });
  return out;
}
/** The steps for finding a word: [{ say, src, blocked, lines, tint, full }]. */
export const explain = (p, i, found, key = tactic(p, i, found)) => (key === 'trail' ? trailScenes(p, i, found) : straightScenes(p, i, key));

/** A few words on where to start, without showing it. */
export function tell(p, i, found, key = tactic(p, i, found)) {
  const { w, at } = p.words[i], way = p.type === 'bendy' ? '' : `It runs ${HEADING[dirOf(at, p.cols)]}. `, rare = [...w].sort((a, b) => cellsOf(p, a).length - cellsOf(p, b).length)[0];
  return way + { rare: `Look for the ${rare} first, because there aren’t many.`, double: `Look for its double ${w[pairAt(w)]}.`, long: 'It’s long enough that it has to cross the middle of the grid.', ends: `Look for the ${w[w.length - 1]} at the end first.`, pair: `Look for ${an(w[0])} with ${an(w[1])} next to it.`, trail: `Find ${an(w[0])} touching ${an(w[1])}, then follow it along.` }[key];
}
/** A patch of the grid with the word's first letter somewhere in it. */
export function patch(p, i) {
  const at = p.words[i].at[0], b = Math.max(3, Math.ceil(Math.max(p.rows, p.cols) / 2.4)), r = (at / p.cols) | 0, c = at % p.cols;
  const y = Math.max(0, Math.min(p.rows - b, r - ((r * 7 + c * 3) % b))), x = Math.max(0, Math.min(p.cols - b, c - ((r * 5 + c * 11) % b)));
  return [...p.grid].map((_, k) => k).filter((k) => { const kr = (k / p.cols) | 0, kc = k % p.cols; return kr >= y && kr < y + b && kc >= x && kc < x + b; });
}

// ---- worked examples for the Learn page

const WAYS = {
  across: (w) => [`Plenty of words read from left to right, just like this sentence. This one is ${w}.`, `Run your eye along each row, looking for ${an(w[0])} with ${an(w[1])} straight after it.`],
  down: (w) => [`Words can run from top to bottom too. This one is ${w}.`, `Look down each column in turn, for ${an(w[0])} with ${an(w[1])} just below it.`],
  diagonal: (w) => [`Diagonal words go from corner to corner, up or down. This one is ${w}.`, `Eyes don’t like following a slant, so go letter by letter. Check the four corners of each ${w[0]} for ${an(w[1])}.`],
  backwards: (w) => [`Some words run from right to left. This one is ${w}.`, `Your eyes read the other way, so what you’d see is ${[...w].reverse().join('')}. Look for that: ${an(w[w.length - 1])}, then ${an(w[w.length - 2])}.`],
  upwards: (w) => [`Words can climb from bottom to top. This one is ${w}.`, `Start at the bottom of each column and work up, or look down it for the word’s ending: ${an(w[w.length - 1])}, then ${an(w[w.length - 2])}.`],
  backdiagonal: (w) => [`These are the hardest to see: slanted, and backwards. This one is ${w}.`, `Look for the end of the word, ${an(w[w.length - 1])} with ${an(w[w.length - 2])} at one of its corners. Turning the grid upside down helps as well.`],
};
/** The word in a practice puzzle that shows a skill best, and the steps to show. */
export function example(p, key) {
  const s = skillById(key);
  if (!s.dirs) { const i = p.words.map((_, k) => k).sort((a, b) => explain(p, b, [], key).length - explain(p, a, [], key).length)[0]; return { i, scenes: explain(p, i, [], key) }; }
  const i = 0, { w, at } = p.words[i], d = dirOf(at, p.cols), [one, two] = WAYS[key](w), back = d > 3, bit = back ? at.slice(-2) : at.slice(0, 2);
  const along = d % 4 === 0 ? [...p.grid].map((_, k) => k).filter((k) => ((k / p.cols) | 0) === ((at[0] / p.cols) | 0)) : d % 4 === 1 ? [...p.grid].map((_, k) => k).filter((k) => k % p.cols === at[0] % p.cols) : [];
  return { i, scenes: [{ say: one }, { say: two, tint: along, src: [back ? bit[1] : bit[0]], lines: [line(bit)] }, { say: `And there it is. ${back ? `Swipe from the ${w[0]} or from the ${w[w.length - 1]}. Either way counts.` : `Swipe from the ${w[0]} to the ${w[w.length - 1]}.`}`, full: at }] };
}
export { locate, skillFor };
