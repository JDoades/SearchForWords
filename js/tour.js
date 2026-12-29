// The two guided lessons. `rules` is for someone who has never seen a word
// search: one word at a time, with everything else faded out and no tools.
// `tools` comes after it, for the spotlight, dots, turning and hints.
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
    name: 'Learn to play',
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
