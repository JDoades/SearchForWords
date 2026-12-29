// A little picture of each type, for the page where you choose one. It shows
// the thing that makes that type different, and nothing else.

/** Rows of letters, evenly spread. Dots leave a gap. */
const letters = (rows, size = 17, top = 0, high = 90) => rows.map((row, r) => [...row].map((c, q, all) => (c === '.' ? '' : `<text x="${(q + 0.5) * 90 / all.length}" y="${top + (r + 0.5) * high / rows.length + 0.5}" font-size="${size}">${c}</text>`)).join('')).join('');
const mark = (d, w = 19) => `<path class="mark" stroke-width="${w}" d="${d}"/>`;
const boxes = (n, y, x = 9) => Array.from({ length: n }, (_, k) => `<rect class="blank" x="${x + k * 14.5}" y="${y}" width="12" height="14" rx="3"/>`).join('');
const ART = {
  classic: () => mark('M11 34H79') + letters(['KWOE', 'FIND', 'ROLP', 'ASBU']),
  mini: () => mark('M15 15L75 75', 24) + letters(['CEP', 'BUR', 'OAP'], 24),
  clues: () => `<path class="lines" d="M13 17h38M13 28h26"/><text class="ask" x="70" y="24" font-size="30">?</text>${mark('M15 66H75', 25)}${letters(['TEA'], 24, 51, 30)}`,
  emoji: () => `<text x="45" y="29" font-size="36">🐱</text>${mark('M15 68H75', 25)}${letters(['CAT'], 24, 53, 30)}`,
  secret: () => `${mark('M12 15H57M12 45H57M12 75H57', 21)}<rect class="left" x="68" y="3" width="21" height="84" rx="8"/>${letters(['CATH', 'DOGE', 'PIGY'], 18)}`,
  bendy: () => mark('M15 15H75V75H45', 21) + letters(['SNA', 'TOK', 'WSE'], 21),
  mystery: () => boxes(5, 13) + boxes(3, 38) + boxes(4, 63) + '<text class="ask" x="72" y="50" font-size="32">?</text>',
};
export const art = (type) => `<svg class="art" viewBox="-1.5 -1.5 93 93" aria-hidden="true"><rect class="paper" width="90" height="90" rx="9"/>${ART[type]()}<rect class="edge" width="90" height="90" rx="9"/></svg>`;
