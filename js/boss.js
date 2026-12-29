// The weekly boss: one brutal puzzle that arrives every Sunday, the same for everyone.
import { generate, dailySpec, dirOf, random, shuffle, themesFor } from './engine.js';

const BOSSES = [['The Word Wyrm', '🐲'], ['The Letter Ogre', '👹'], ['Count Vowelula', '🧛'], ['The Kraken', '🦑'],
  ['The Phantom Phrase', '👻'], ['The Spellbinder', '🧙'], ['The Unspellable', '🧟'], ['Thesaurus Rex', '🦖']];
const TYPES = ['classic', 'secret', 'clues', 'bendy', 'mystery'];

/** The date of the Sunday that started this week, by the player's own clock. */
export function bossDay(now = new Date()) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function bossOf(k) {
  const [y, m, d] = k.split('-').map(Number), week = Math.floor(Date.UTC(y, m - 1, d) / 6048e5);
  const [name, face] = BOSSES[week % BOSSES.length];
  return { k, name, face, type: TYPES[week % TYPES.length] };
}
// How hard each direction is to spot, in the order of DIRS. In Bendy it's the corners that hurt.
const HARD = [0, 1, 2, 3, 4, 5, 7, 7];
const corners = (at) => at.slice(2).filter((c, k) => c - at[k + 1] !== at[k + 1] - at[k]).length;
const pain = (p) => p.words.reduce((n, { at }) => n + (p.type === 'bendy' ? corners(at) : HARD[dirOf(at, p.cols)]), 0) / p.words.length;
/** The nastiest of a few. Always the same one for the same Sunday. */
export function generateBoss(k) {
  const { type } = bossOf(k), taken = dailySpec(k, type, 'nightmare').theme;
  const theme = shuffle(random(`boss-${k}`), themesFor(type).filter((t) => !t.since || t.since <= k)).find((t) => t.id !== taken).id;
  let worst = null;
  for (let n = 0; n < 4; n++) {
    const p = generate({ type, level: 'nightmare', seed: `boss-${k}-${n}`, theme });
    if (p && (!worst || pain(p) > pain(worst))) worst = p;
  }
  return worst;
}
