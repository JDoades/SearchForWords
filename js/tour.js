// The guided lessons. `rules` is for someone who has never seen a word search:
// one word at a time, with everything else faded out and no tools. `tools`
// comes after it, for the spotlight, dots, turning and hints. The rest are named
// after a type, and show what's different about it on a very easy puzzle.
// `simple` ones hide the tools.
const rows = (p, ...rs) => [...p.grid].map((_, i) => i).filter((i) => rs.includes((i / p.cols) | 0));
const cols = (p, ...cs) => [...p.grid].map((_, i) => i).filter((i) => cs.includes(i % p.cols));
const at = (p, w) => p.words.find((x) => x.w === w).at;

// Every stop has something to `say`. The rest says how it ends:
//   find   asks for that word, then shows `yes`. Anything else swiped is explained
//   done   waits for something to be tried. `point` is the button to use
//   end    is the last one, and `go` is what its button says
//   none of those: waits for Next
// `only` gives the cells to keep in view.
export const LESSONS = {
  rules: {
    name: 'Learn to play', simple: true,
    puzzle: { type: 'classic', level: 'beginner', theme: '', title: 'Animals', rows: 7, cols: 7, grid: 'RJSVFSUJCATHOUSVUKVDXCBSUROVOSESRGVWPLEOWLNNLTNAY',
      words: [{ w: 'ANT', at: [47, 46, 45] }, { w: 'BEE', at: [22, 30, 38] }, { w: 'CAT', at: [8, 9, 10] }, { w: 'COW', at: [21, 28, 35] }, { w: 'DOG', at: [19, 26, 33] }, { w: 'FOX', at: [4, 12, 20] }, { w: 'OWL', at: [39, 40, 41] }] },
    stops: [
      { say: 'This is a word search. The words below are hidden somewhere in these letters, and your job is to find them all.' },
      { say: 'Here’s the first one: CAT. Put your finger on the C, slide it across to the T, then lift off.', find: 'CAT', only: (p) => at(p, 'CAT'), yes: 'You found a word! It’s crossed off the list below.' },
      { say: 'Words can go down as well. Start on the D and slide down to the G.', find: 'DOG', only: (p) => cols(p, 5), yes: 'That’s two. Across and down are the easy ones.' },
      { say: 'They can slant, too. BEE starts at the B and slopes down to the right.', find: 'BEE', only: (p) => at(p, 'BEE'), yes: 'Lovely. It can slope up or down.' },
      { say: 'And some run backwards. ANT is in this row, but it reads from right to left. Start on the A.', find: 'ANT', only: (p) => rows(p, 6), yes: 'Yes! Swiping from the other end counts as well, so do whichever you like.' },
      { say: 'So here’s the only rule: a word is always in one straight line, but it can point any way.' },
      { say: 'Now one with less help. FOX is somewhere in these three rows. Find an F first, then look all round it for an O.', find: 'FOX', only: (p) => rows(p, 0, 1, 2), yes: 'That’s the trick to it. Look for two letters together, not the whole word.' },
      { say: 'You can do word searches! There are two left, COW and OWL. If you get stuck, tap Hint.', point: 'hint', end: true, go: 'Finish it myself' },
    ],
  },
  tools: {
    name: 'Tricks and tools',
    puzzle: { type: 'classic', level: 'hard', theme: '', title: 'On the farm', rows: 8, cols: 8, grid: 'AIMGARTKTESROHYCTRGOOSEUSOABNHKDDHMCTENHTAEATUOMLFAETODYNBJIPORT',
      words: [{ w: 'DONKEY', at: [54, 46, 38, 30, 22, 14] }, { w: 'DUCK', at: [31, 23, 15, 7] }, { w: 'GOOSE', at: [18, 19, 20, 21, 22] }, { w: 'HORSE', at: [13, 12, 11, 10, 9] }, { w: 'LAMB', at: [48, 41, 34, 27] }, { w: 'SHEEP', at: [24, 33, 42, 51, 60] }, { w: 'TRACTOR', at: [8, 17, 26, 35, 44, 53, 62] }] },
    stops: [
      { say: 'When you’re after one word, choose it from the list. Tap HORSE.', done: (g, { pick }) => g.p.words[pick]?.w === 'HORSE' },
      { say: 'Now tap Spotlight. It lights up every H, so there are only a few places to check.', point: 'spot', done: (g) => g.spot },
      { say: 'One of those has an O next to it. HORSE runs backwards, so swipe from the H to the E.', done: (g) => !!g.found[3] },
      { say: 'Turn spins the grid round. After two turns, backwards words read forwards. Give it a tap.', point: 'turn', done: (g) => g.turn > 0 },
      { say: 'Mark lets you leave dots on letters, to come back to. Tap Mark, then tap any letter.', point: 'mark', done: (g) => g.dots.length > 0 },
      { say: 'Tap Mark again to go back to finding words.', point: 'mark', done: (g, { mode }) => mode !== 'mark' },
      { say: 'Stuck? Tap Hint. The first tap only shows you roughly where to look, and it doesn’t count.', point: 'hint', done: (g, { hint }) => !!hint },
      { say: 'That’s everything. Finish this one off, and take as long as you like.', end: true, go: 'Got it' },
    ],
  },
};
const tiny = (type, title, side, grid, words, more = {}) => ({ type, level: 'beginner', theme: '', title, rows: side, cols: side, grid, words, ...more });
const mine = 'Finish it myself';
Object.assign(LESSONS, {
  secret: {
    name: 'How Secret works', simple: true,
    puzzle: tiny('secret', 'Weather', 5, 'SUNUIRAINCMFOGEBRELLWINDA', [{ w: 'FOG', at: [11, 12, 13] }, { w: 'ICE', at: [4, 9, 14] }, { w: 'RAIN', at: [5, 6, 7, 8] }, { w: 'SUN', at: [0, 1, 2] }, { w: 'WIND', at: [20, 21, 22, 23] }],
      { ask: 'What goes up when the rain comes down?', say: 'Umbrella', left: [3, 10, 15, 16, 17, 18, 19, 24] }),
    stops: [
      { say: 'In Secret, every letter has a job. The ones left over at the end spell out a message. Here, it’s the answer to a riddle.' },
      { say: 'Find the words as usual. FOG is in the middle row.', find: 'FOG', only: (p) => rows(p, 2), yes: 'Those three are used up. The M next to them isn’t, so it could be part of the message.' },
      { say: 'RAIN is in the second row.', find: 'RAIN', only: (p) => rows(p, 1), yes: 'Lovely. Fewer and fewer letters are left.' },
      { say: 'Now find ICE, SUN and WIND. When the last one goes, watch what the spare letters say.', end: true, go: mine },
    ],
  },
  clues: {
    name: 'How Clues works', simple: true,
    puzzle: tiny('clues', 'Breakfast', 6, 'EJEHRWCDASAMAYCMIITOASTLIEWATKUEGGTY', [{ w: 'EGG', at: [31, 32, 33], by: 'Where an omelette starts' }, { w: 'JAM', at: [1, 8, 15], by: 'Fruity, and spread on bread' }, { w: 'MILK', at: [11, 17, 23, 29], by: 'White, and poured on cereal' }, { w: 'TOAST', at: [18, 19, 20, 21, 22], by: 'Bread that’s been browned' }]),
    stops: [
      { say: 'In Clues, the list doesn’t tell you the words. You get a clue for each one, and how many letters it has.' },
      { say: 'Take “Fruity, and spread on bread”, with three letters. That’s JAM. It starts in the top row and slopes down.', find: 'JAM', only: (p) => at(p, 'JAM'), yes: 'That’s it. Once you’ve found a word, it’s written next to its clue.' },
      { say: '“Where an omelette starts” is an EGG. It’s in the bottom row.', find: 'EGG', only: (p) => rows(p, 5), yes: 'Yes! Work out the word, then look for it.' },
      { say: 'The last two are for you. If a clue beats you, tap Hint.', point: 'hint', end: true, go: mine },
    ],
  },
  bendy: {
    name: 'How Bendy works', simple: true,
    puzzle: tiny('bendy', 'Dinner', 4, 'APPUSBSOTUNPACHI', [{ w: 'BUN', at: [5, 9, 10] }, { w: 'CHIP', at: [13, 14, 15, 11] }, { w: 'PASTA', at: [1, 0, 4, 8, 12] }, { w: 'SOUP', at: [6, 7, 3, 2] }]),
    stops: [
      { say: 'In Bendy, words turn corners. Each letter touches the next one above, below or to one side, but never on a slant.' },
      { say: 'Here’s BUN. Put your finger on the B, slide down to the U, then across to the N.', find: 'BUN', only: (p) => at(p, 'BUN'), yes: 'You turned a corner! Those letters fade now, because each one is only used once.' },
      { say: 'SOUP has two corners. Start on the S, go across to the O, up to the U, then back to the P.', find: 'SOUP', only: (p) => at(p, 'SOUP'), yes: 'Lovely. If you go wrong, slide back the way you came.' },
      { say: 'Every letter gets used, so PASTA and CHIP are in what’s left. Off you go.', end: true, go: mine },
    ],
  },
  mini: {
    name: 'How Mini works', simple: true,
    puzzle: tiny('mini', 'Hot drinks', 6, 'CUTMJCSOKUTFPOCGEWOPJOAEOZEEAENBAAEI', [{ w: 'COCOA', at: [0, 7, 14, 21, 28] }, { w: 'MUG', at: [3, 9, 15] }, { w: 'SPOON', at: [6, 12, 18, 24, 30] }, { w: 'TEA', at: [10, 16, 22] }]),
    stops: [
      { say: 'Mini is an ordinary word search made small. It’s always six rows of six, with only a few words.' },
      { say: 'MUG is in this column. Slide down from the M to the G.', find: 'MUG', only: (p) => cols(p, 3), yes: 'One down already. They don’t take long.' },
      { say: 'That’s all there is to it. Three more and you’re done.', end: true, go: mine },
    ],
  },
  mystery: {
    name: 'How Mystery works', simple: true,
    puzzle: tiny('mystery', 'Fruit', 6, 'LCPLUMPEAZWANEMCHNEEAODDDHGRNSCFIGIU', [{ w: 'FIG', at: [31, 32, 33] }, { w: 'LEMON', at: [0, 7, 14, 21, 28] }, { w: 'PEAR', at: [6, 13, 20, 27] }, { w: 'PLUM', at: [2, 3, 4, 5] }], { show: 1 }),
    stops: [
      { say: 'In Mystery, nobody tells you the words. You get the theme, how long each word is, and usually its first letter.' },
      { say: 'The theme here is fruit. One has four letters and starts with P. It’s PLUM, in the top row.', find: 'PLUM', only: (p) => rows(p, 0), yes: 'There it is. Finding a word fills in its blanks.' },
      { say: 'The shortest one starts with F. That’s FIG, in the bottom row.', find: 'FIG', only: (p) => rows(p, 5), yes: 'Yes! Guess first, then look, or just look for anything that fits the theme.' },
      { say: 'Two more fruits to find. They both slope down from the left. If you get stuck, tap Hint.', point: 'hint', end: true, go: mine },
    ],
  },
  emoji: {
    name: 'How Emoji works', simple: true,
    puzzle: tiny('emoji', 'Animals', 6, 'XVKEEBCOFISHJWYFCOOLCATYSEIRLTTDOGAS', [{ w: 'CAT', at: [20, 21, 22], by: '🐱' }, { w: 'DOG', at: [31, 32, 33], by: '🐶' }, { w: 'FISH', at: [8, 9, 10, 11], by: '🐟' }, { w: 'OWL', at: [7, 13, 19], by: '🦉' }]),
    stops: [
      { say: 'In Emoji, the list is pictures. Say what you see, then find that word.' },
      { say: 'The 🐟 is a FISH. It’s in the second row.', find: 'FISH', only: (p) => rows(p, 1), yes: 'That’s it. The word goes next to its picture.' },
      { say: 'If a picture could be two things, the grid will tell you. Three more to find.', end: true, go: mine },
    ],
  },
});
