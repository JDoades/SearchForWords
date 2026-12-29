# Search for Words

A word search app for phones that installs to the home screen and works offline. Plain HTML, CSS and JavaScript, with no dependencies, no build step and no server. It's the word search sister of [9×9](https://github.com/JDoades/9x9).

## What's in it

- Classic, Secret, Clues, Bendy, Mini, Mystery and Emoji, with a daily puzzle at every difficulty of each. The first game of a kind each day is its daily.
- In Secret, the letters left over spell a joke or a saying. In Bendy, words turn corners and every letter gets used.
- 94 themes to choose from, or a surprise.
- Hints that start with a free nudge and end with the word found on the board, step by step.
- A spotlight for a word's first letter, a pencil for marking letters, and a grid you can turn.
- A boss puzzle every Sunday, the same for everyone, that loses health as you find its words.
- Streaks with savers for missed days, monthly trophies, daily hat-tricks, and pens, highlighters and confetti to unlock.
- A ghost of your best game to race. Challenge links carry your pace, so a friend races your ghost.
- A year in review, as an animation and a picture to share. It's on the home page from 26 December to 7 January, and in Stats all year.
- A very easy lesson for each type.
- Scores that copy and paste between the installed app and the browser, which iPhones keep apart. Links do too.
- A replay of each finished game that stops where you got stuck. The result says which word held you up longest.
- 12 techniques, each with a worked example and practice, and suggestions based on the hints you've needed.
- Links that challenge a friend to beat your time, and emoji results for the dailies.
- Puzzles from your own words, to play or send.
- Puzzles from paper, typed in, pasted or read from a photo.

## Run it

`npm start`, then open http://localhost:8080. To put it on a phone, host the folder anywhere that serves static files over HTTPS (GitHub Pages, Cloudflare Pages). HTTPS is what makes installing and offline play work.

## Before you release a change

Raise the number in `js/version.js`, say what's new, then run `npm run stamp`. Players see that number by tapping the name on the home page. The stamp goes in `sw.js`, and is how installed copies notice there's something new. They fetch it in the background and switch over by themselves the next time nobody's in the middle of anything. `npm test` fails if you forget the stamp.

## Layout

| File | What it does |
| --- | --- |
| `js/engine.js` | Makes the puzzles, the dailies and practice, and checks swipes |
| `js/words.js` | The themes and their words |
| `js/extras.js` | Clues, emoji, jokes and sayings |
| `js/explain.js` | Breaks a hint into animated steps |
| `js/coach.js` | What to practise, and where a finished game got stuck |
| `js/tour.js` | The guided lessons: the rules, the tools, and one for each type |
| `js/rewards.js` | Streaks, savers, trophies, hat-tricks, unlocks and ghosts, all worked out from saved results |
| `js/boss.js` | The weekly boss: who it is, and its puzzle |
| `js/art.js` | The little picture of each type |
| `js/merge.js` | Adds scores copied from another copy of the app to this one's |
| `js/review.js` | The year in review, and its picture |
| `js/board.js` | Draws the grid and highlights, and reads swipes and taps |
| `js/effects.js` | Animations for dealing, playing and winning |
| `js/scan.js` | Finds a grid of letters in a photo and reads it |
| `js/letters.js` | The letter reader's weights |
| `js/worker.js` | Runs the photo reader off the main thread |
| `js/app.js` | Screens, input, game state |
| `js/store.js` | Saving and backups |
| `js/content.js` | Icons, technique descriptions, badges |
| `js/version.js` | Version number and what's new |
| `sw.js` | Offline cache |

Difficulty comes from the size of the grid, the number of words and which ways they can run.

## Adding words

Changing a theme's words, or anything in the generator, changes puzzles people have already played and links they've already sent. A test fails if that happens. New themes are safe: give each one a `since` date in the future, and dailies before that date stay as they were.

Every word has to appear exactly once in a finished grid, and rude words are kept out of the spare letters.

The letter reader is a small neural network trained on printed capitals drawn from free fonts, then blurred, tilted and shaded. It runs on the phone, and photos never leave it. It expects printed letters, not handwriting.

## Tests

`npm test` checks the puzzles: every word there once, every hint makes sense, and past dailies unchanged. `npm run test:ui` plays the app in a phone-sized Chromium and needs Playwright. To run only some of its groups, name them: `node tests/ui.mjs "" daily,paper`. `npm run test:offline` loads the app once, stops the server, then plays. `npm run test:update` releases new versions under a running app.

The font is Atkinson Hyperlegible Next, under the licence in `fonts/LICENSE.txt`.
