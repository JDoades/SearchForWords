import { GEN, LEVELS, TYPES, SKILLS, HEADING, levelById, typeById, levelsFor, levelBlurb, themesFor, bankOf, dirOf, generate, newSeed, dailySpec,
  fromWords, fromPaper, match, wrong, skillById, skillFor, generatePractice } from './engine.js';
import * as B from './board.js';
import { load, save, exportAll, importAll, wipe, DEFAULTS } from './store.js';
import { an, tactic, easiest, explain, tell, patch, example } from './explain.js';
import { asked, found as learnt, weakest, stuckMoments, marksOf } from './coach.js';
import * as fx from './effects.js';
import { LESSONS } from './tour.js';
import { ICONS, TIPS, BADGES } from './content.js';
import { RELEASE } from './version.js';
import * as rewards from './rewards.js';
import { art } from './art.js';
import { merge, packScores, unpackScores } from './merge.js';
import { bossDay, bossOf, generateBoss } from './boss.js';
import { yearsPlayed, yearIn, spoken, picture, play, WIDTH, HEIGHT } from './review.js';

const NAME = 'Search for Words';
const $ = (s, el = document) => el.querySelector(s);
const app = $('#app'), tabs = $('#tabs'), sheetWrap = $('#sheet-wrap'), sheet = $('#sheet'), toastEl = $('#toast');
const icon = (n) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
const plural = (n, w, p = `${w}s`) => `${n} ${n === 1 ? w : p}`;
const upper = (s) => s[0].toUpperCase() + s.slice(1);
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
/** Titles can come from a link somebody sent, so they never go into the page as they are. */
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const typeName = (id) => typeById(id).name;
const grade = (level, type) => `${levelById(level).name}${type === 'classic' ? '' : ` ${typeName(type)}`}`;
const inText = (key) => { const n = skillById(key).name; return n[0].toLowerCase() + n.slice(1); };

// ------------------------------------------------------------------- state

let S = { ...DEFAULTS, ...load('settings', {}) };
let games = load('games', []);
let records = load('records', []);
let daily = load('daily', {});       // { date: { 'classic:hard': result } }
let badges = load('badges', {});
let prefs = { type: 'classic', themes: {}, ...load('prefs', {}) };
let replays = load('replays', []);   // the last few finished games, word by word
let coach = load('coach', {});
let bosses = load('bosses', {});     // { Sunday's date: result }
let ghosts = load('ghosts', {});     // the pace of each best game

let view = 'home';
let g = null;                 // game on screen
let sel = [], anchor = -1;    // letters being swiped, and the first of two taps
let cursor = -1;              // the keyboard's place on the board
let picked = -1;              // word chosen from the list
let mode = 'find';            // find | mark
let bad = null, badTimer;     // a wrong swipe, on show for a moment
let fresh = -1;               // the word just found
let lit = null;               // the letters of a Secret message, as they light up
let hint = null;
let paused = false;
let draft = null;             // puzzle being typed in
let month = null;             // calendar month on show
let day = null;               // day whose puzzles are on show
let film = null;              // replay being watched
let won = null;               // the last result shown, so it can be opened again
let statType = 'all';
let installEvent = null;

const saveSettings = () => save('settings', S);
const savePrefs = () => save('prefs', prefs);
function saveGame() {
  if (!g || g.done) return;
  g.updated = Date.now();
  games = [g, ...games.filter((x) => x.id !== g.id)].slice(0, 30);
  if (!save('games', games) && !saveGame.warned) {
    saveGame.warned = true;
    toast('Your browser is blocking storage, so this game won’t be saved.');
  }
}

const fmt = (s) => {
  s = Math.floor(s);
  const h = (s / 3600) | 0, m = ((s % 3600) / 60) | 0, x = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`;
};
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const niceDay = (k) => fromKey(k).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
const shortDay = (k) => fromKey(k).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const slot = (type, level) => `${type}:${level}`;
const resultsOn = (k) => Object.values(daily[k] || {});
const solvedOn = (k, type, level) => daily[k]?.[slot(type, level)];
const openDaily = (k, type, level) => games.find((x) => x.kind === 'daily' && x.date === k && x.type === type && x.level === level);

const streaks = () => rewards.streaks(daily, dayKey());
/** Rewards are worked out from results, so look again whenever there's a new one. */
const standingNow = () => rewards.standing(daily, bosses, dayKey());
let standing = standingNow();
const owned = (kind, v) => !rewards.UNLOCKS.some((u) => u.id === `${kind}:${v}`) || standing.open.includes(`${kind}:${v}`);
const bestTime = (level, type) => records.reduce((b, r) => (r.d === level && r.v === type && r.t < b ? r.t : b), Infinity);

// ---------------------------------------------------------------- feedback

const stillMotion = matchMedia('(prefers-reduced-motion: reduce)');
const animated = () => S.motion && !stillMotion.matches;
const buzz = (p) => { if (S.haptics) try { navigator.vibrate?.(p); } catch {} };
let audio = null;
function tone(freqs, len = 0.09, gap = 0.07, wait = 0) {
  if (!S.sounds) return;
  try {
    // On iPhones: obey the silent switch, and play over music instead of stopping it.
    if (!audio && navigator.audioSession) navigator.audioSession.type = 'ambient';
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    audio.resume();
    freqs.forEach((f, k) => {
      const o = audio.createOscillator(), a = audio.createGain(), t = audio.currentTime + wait + k * gap;
      o.type = 'triangle'; o.frequency.value = f;
      a.gain.setValueAtTime(0.0001, t);
      a.gain.exponentialRampToValueAtTime(0.14, t + 0.01);
      a.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(a).connect(audio.destination);
      o.start(t); o.stop(t + len + 0.02);
    });
  } catch {}
}
/** A note that climbs a five-note scale, so any run of them sounds right. */
const note = (k) => 262 * 2 ** (((k / 5) | 0) + [0, 2, 4, 7, 9][k % 5] / 12);

let toastTimer;
function toast(msg, action, ms = action ? 9000 : 3200) {
  clearTimeout(toastTimer);
  toastEl.innerHTML = `<span></span>${action ? `<button>${action.label}</button>` : ''}`;
  toastEl.firstChild.textContent = msg;
  if (action) toastEl.lastChild.onclick = () => { hideToast(); action.run(); };
  toastEl.classList.add('on');
  toastTimer = setTimeout(hideToast, ms);
}
const hideToast = () => { toastEl.classList.remove('on'); clearTimeout(toastTimer); };

let sheetClosed = null, returnFocus = null;
function openSheet(html, onClose = null) {
  if (sheetWrap.hidden) returnFocus = document.activeElement;
  sheet.innerHTML = html;
  sheet.scrollTop = 0;
  sheetWrap.hidden = false;
  sheetClosed = onClose;
  sheet.focus({ preventScroll: true });
  guard();
}
function closeSheet() {
  if (sheetWrap.hidden) return;
  sheetWrap.hidden = true;
  sheet.innerHTML = '';
  const cb = sheetClosed; sheetClosed = null;
  returnFocus?.isConnected && returnFocus.focus({ preventScroll: true });
  cb?.();
}
const sheetOpen = () => !sheetWrap.hidden;
const sheetHead = (t) => `<div class="sheet-head"><h2>${t}</h2><button class="icon-btn" data-act="closeSheet" aria-label="Close">${icon('close')}</button></div>`;
function confirmSheet(title, body, yes, fn, danger = true) {
  openSheet(`<h2>${title}</h2><p>${body}</p><div class="stack"><button class="btn ${danger ? 'danger' : 'primary'}" id="yes">${yes}</button><button class="btn" data-act="closeSheet">Cancel</button></div>`);
  $('#yes').onclick = () => { closeSheet(); fn(); };
}

// One spare history entry makes the phone's back gesture step back inside the
// app rather than closing it.
function guard() { try { if (!history.state?.in) history.pushState({ in: 1 }, ''); } catch {} }
// Swiping in from the edge of an iPhone means "back", and the first and last
// columns are right there. So a touch that starts beside the board belongs to
// the board. If the phone takes the swipe anyway, that "back" is ignored.
const EDGE = 44;
let taken = -Infinity;
addEventListener('touchstart', (e) => {
  const t = e.touches[0];
  if (!t || sheetOpen() || !e.cancelable || e.target.closest('button, a, input, textarea, #cover')) return;
  if (t.clientX > EDGE && t.clientX < innerWidth - EDGE) return;
  const beside = (el) => { const r = el?.getBoundingClientRect(); return r && t.clientY >= r.top && t.clientY <= r.bottom; };
  if (beside($('.board-wrap')) || beside($('.track'))) e.preventDefault();
}, { passive: false });
addEventListener('pointercancel', (e) => { if (e.target.closest?.('.board, .track')) taken = performance.now(); }, true);
addEventListener('popstate', () => {
  if (performance.now() - taken < 2500 && !sheetOpen()) { taken = -Infinity; return guard(); }
  if (sheetOpen()) closeSheet();
  else if (hint && view !== 'watch') { hint = null; paint(); }
  else if (film?.won) backToResult();
  else if (view !== 'home') go(above());
  if (view !== 'home') guard();
});

// ----------------------------------------------------------------- theming

const darkQuery = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const root = document.documentElement;
  root.dataset.theme = S.theme === 'auto' ? (darkQuery.matches ? 'night' : 'day') : S.theme;
  root.dataset.accent = S.accent;
  root.dataset.letters = S.letters;
  root.dataset.ink = S.ink;
  fx.confetti(S.confetti);
  root.dataset.case = S.lower ? 'lower' : 'upper';
  root.classList.toggle('still', !S.motion);
  $('meta[name=theme-color]').content = getComputedStyle(root).getPropertyValue('--bg').trim();
}
darkQuery.addEventListener('change', applyTheme);

// ------------------------------------------------------------------- views

const above = () => (view === 'watch' ? 'learn' : view === 'replay' ? film.from : view === 'own' && draft?.paper ? 'create' : ['level', 'create', 'own'].includes(view) ? 'choose' : 'home');
const onBoard = () => view === 'game' || view === 'replay' || view === 'watch';
function go(v) {
  if (view === 'game' && v !== 'game') { saveGame(); releaseWake(); hideToast(); }
  if (film) { clearTimeout(film.timer); if (v !== 'replay') film = null; }
  fx.stop();
  view = v; hint = null;
  if (v !== 'home') guard();
  render();
  scrollTo(0, 0);
}
function render() {
  document.body.dataset.view = view;
  const full = onBoard() || view === 'create' || view === 'own';
  tabs.hidden = full;
  if (!full) tabs.innerHTML = [['home', 'Play', 'tabPlay'], ['daily', 'Daily', 'tabDaily'], ['stats', 'Stats', 'tabStats'], ['learn', 'Learn', 'tabLearn']]
    .map(([v, n, i]) => `<button data-act="go" data-v="${v}" ${(['choose', 'level'].includes(view) ? 'home' : view) === v ? 'aria-current="page"' : ''}>${icon(i)}<span>${n}</span></button>`).join('');
  ({ home: viewHome, choose: viewChoose, level: viewLevel, daily: viewDaily, stats: viewStats, learn: viewLearn, game: viewGame, create: viewCreate, own: viewOwn, watch: viewWatch, replay: viewReplay })[view]();
}
const pageHead = (t) => `<header class="page-head"><h1>${t}</h1><button class="icon-btn" data-act="settings" aria-label="Settings">${icon('gear')}</button></header>`;
const dots = (n) => `<span class="dots" aria-hidden="true">${Array.from({ length: 9 }, (_, k) => `<i class="${k < n ? 'on' : ''}"></i>`).join('')}</span>`;
const count = (x) => x.found.filter(Boolean).length;
/** How much of it is done, in hundredths. */
const filled = (x) => Math.round((count(x) / x.p.words.length) * 100);
const progress = (x) => `${count(x)} of ${x.p.words.length} words`;
const gameTitle = (x) => (x.kind === 'boss' ? bossOf(x.date).name : x.kind === 'practice' ? 'Practice' : x.kind === 'tour' ? LESSONS[x.lesson].name : esc(x.p.title || 'Your puzzle'));
/** What sort of game it is, in a few words. */
const about = (x) => (x.kind === 'practice' ? skillById(x.practice).name : x.kind === 'tour' ? 'A lesson' : x.kind === 'custom' && !x.theme ? 'Your own' : `${x.kind === 'daily' ? (x.date === dayKey() ? 'Today’s ' : 'Daily ') : x.kind === 'boss' ? 'Weekly boss, ' : ''}${grade(x.level, x.type)}`);
const kinds = (act, now, opts = TYPES) => `<div class="seg many" role="group" aria-label="Type of word search">${opts.map((v) => `<button data-act="${act}" data-v="${v.id}" aria-pressed="${now === v.id}">${v.name}</button>`).join('')}</div>`;
const lockedBtn = (id, name) => `<button data-act="locked" data-id="${id}" aria-label="${name}, locked">${icon('lock')}${name}</button>`;

/** A box for each difficulty, showing how that day's puzzle went. */
function dailyBoxes(k, type) {
  const levels = levelsFor(type);
  return `<div class="boxes ${levels.length % 3 ? '' : 'by3'}" role="group" aria-label="Difficulty">${levels.map((l) => {
    const r = solvedOn(k, type, l.id), open = openDaily(k, type, l.id);
    return `<button data-act="playDaily" data-k="${k}" data-d="${l.id}" class="${r ? (r.on ? 'done' : 'late') : open ? 'open' : ''}"
      aria-label="${l.name}, ${r ? `finished in ${fmt(r.t)}` : open ? `${progress(open)} found` : 'not started'}">${r ? icon('tick') : dots(LEVELS.indexOf(l) + 1)}<strong>${l.name}</strong><span class="num">${r ? fmt(r.t) : open ? `${count(open)}/${open.p.words.length}` : 'Play'}</span></button>`;
  }).join('')}</div>`;
}
/** Shares everything finished that day, once there's something to share. */
function shareDayButton(k) {
  const n = resultsOn(k).length;
  return n ? `<button class="btn wide" data-act="shareDay" data-k="${k}">Share ${k === dayKey() ? 'today’s' : 'that day’s'} ${n > 1 ? 'results' : 'result'}</button>` : '';
}
/** The day's Easy, Medium and Hard in one type, on the day itself. */
function hatLine(k, type) {
  const got = rewards.hatOn(daily, k, type);
  if (got.length === 3) return `<button class="btn wide" data-act="shareHat" data-k="${k}" data-t="${type}">🎩 Share your hat-trick</button>`;
  return k === dayKey() && levelsFor(type).some((l) => l.id === 'hard') ? `<p class="hintline">🎩 Finish Easy, Medium and Hard today for a hat-trick.${got.length ? ` ${got.length} of 3 so far.` : ''}</p>` : '';
}
/** Medium, or if that's done, the next one up that isn't. */

// ---- themes

const themesOut = (type) => themesFor(type).filter((t) => !t.since || t.since <= dayKey());
/** The theme they've settled on for this type, if any. Types with the same words share it. */
const chosenTheme = (type) => themesOut(type).find((t) => t.id === prefs.themes[bankOf(type)]);
/** Anything but the ones they've had lately. */
function surprise(type) {
  const all = themesOut(type).map((t) => t.id), bank = bankOf(type);
  const late = [...games.filter((x) => x.theme && bankOf(x.type) === bank).map((x) => x.theme), ...records.filter((r) => bankOf(r.v) === bank).slice(-all.length).reverse().map((r) => r.th)];
  const skip = new Set(late.slice(0, (all.length * 0.6) | 0)), left = all.filter((t) => !skip.has(t));
  return left[(Math.random() * left.length) | 0];
}
function themeSheet() {
  const type = prefs.type, now = chosenTheme(type)?.id, done = new Set(records.filter((r) => bankOf(r.v) === bankOf(type)).map((r) => r.th));
  const all = themesOut(type).slice().sort((a, b) => a.title.localeCompare(b.title));
  openSheet(sheetHead('Pick a theme') + `<div class="themes"><button data-act="theme" data-v="" aria-pressed="${!now}" class="any">Surprise me</button>${all.map((t) => `<button data-act="theme" data-v="${t.id}" aria-pressed="${now === t.id}">${done.has(t.id) ? icon('tick') : ''}<span>${t.title}${done.has(t.id) ? '<span class="sr">, finished before</span>' : ''}</span></button>`).join('')}</div>`);
}

/** The way into a type's own lesson. It stands out until they've finished one. */
function lessonLink(v) {
  if (v === 'classic') return '';
  return records.some((r) => r.v === v) ? `<button class="text-btn" data-act="tour" data-k="${v}">How ${typeName(v)} works</button>`
    : `<button class="row card learn" data-act="tour" data-k="${v}">${icon('tabLearn')}<span class="grow"><strong>New to ${typeName(v)}?</strong><span>Learn it on a very easy one.</span></span><span class="end">Show me</span></button>`;
}
const isNew = () => !records.length && !prefs.taught;
/** Kept to what anyone needs: carry on, or play. This week's boss waits here until it's beaten, but not for someone brand new. */
function viewHome() {
  const cur = games[0], st = streaks().now, k = bossDay();
  app.innerHTML = `<div class="home">${pageHead(`<button data-act="about" aria-label="${NAME}. Version and what’s new">${NAME}</button>`)}
  <div class="middle">${cur ? `<button class="continue" data-act="resume" data-id="${cur.id}">${B.mini(cur.p, cur.found)}
    <span class="grow"><strong>Continue</strong><span>${gameTitle(cur)}</span><span>${about(cur)}</span><span class="num">${fmt(cur.t)}, ${progress(cur)}</span></span></button>` : art('classic')}
  <button class="btn primary play" data-act="play">${icon('play')}Play now</button>
  ${isNew() && !cur ? '<button class="btn big" data-act="tour">Never played? Learn how</button>' : ''}
  ${st ? `<p class="streak">${icon('flame')}${plural(st, 'day')} in a row</p>` : ''}${isNew() || bosses[k] || (cur && cur === openBoss(k)) ? '' : bossCard()}${reviewCard()}</div>
  ${standalone() ? `${isNew() ? '<button class="text-btn" data-act="bring">Bring my scores from the browser</button>' : ''}<button class="text-btn" data-act="openCopied">Open a copied link</button>` : '<button class="text-btn" data-act="install">Install it on this device</button>'}</div>`;
}
const stepHead = (t, back) => `<header class="page-head step"><button class="icon-btn" data-act="go" data-v="${back}" aria-label="Back">${icon('back')}</button><h1>${t}</h1></header>`;
const EASY_TYPES = ['classic', 'mini', 'emoji', 'clues'];
/** First, which type. */
function viewChoose() {
  const last = records.length > 1 && records.at(-1).v;
  const list = (vs) => `<div class="types">${vs.map((v) => `<button class="row card" data-act="type" data-v="${v.id}">${art(v.id)}<span class="grow"><strong>${v.name}${v.id === last ? ' <small class="tag">Last played</small>' : ''}</strong><span>${v.blurb}</span></span></button>`).join('')}</div>`;
  app.innerHTML = stepHead('Choose a game', 'home') + `
  ${games.length > 1 ? `<button class="text-btn" data-act="saved">${plural(games.length, 'unfinished game')}</button>` : ''}
  ${list(EASY_TYPES.map(typeById))}
  <h2 class="section">With a twist</h2>${list(TYPES.filter((v) => !EASY_TYPES.includes(v.id)))}
  <h2 class="section">Your own words</h2>
  <button class="row card" data-act="own">${icon('mark')}<span class="grow"><strong>Make a word search</strong><span>Birthdays, spelling tests, private jokes. Play it or send it.</span></span>${icon('next')}</button>
  <h2 class="section">Got one on paper?</h2>
  <div class="duo"><button class="btn" data-act="scan">${icon('camera')}Scan it</button><button class="btn" data-act="create">${icon('mark')}Enter it</button></div>`;
}
/** Then how hard. */
function viewLevel() {
  const type = typeById(prefs.type), theme = chosenTheme(type.id);
  app.innerHTML = stepHead('How hard?', 'choose') + `
  <div class="chosen">${art(type.id)}<span class="grow"><strong>${type.name}</strong><span>${type.blurb}</span></span></div>${lessonLink(type.id)}
  <div class="list levels">${levelsFor(type.id).map((l) => { const b = bestTime(l.id, type.id); return `<button class="row" data-act="newGame" data-d="${l.id}">${dots(LEVELS.indexOf(l) + 1)}
    <span class="grow"><strong>${l.name}</strong><span>${levelBlurb(type.id, l.id)}</span></span><span class="end num">${b < Infinity ? `<small>Best</small> ${fmt(b)}` : ''}</span></button>`; }).join('')}</div>
  <button class="row card pick-theme" data-act="themes">${icon('list')}<span class="grow"><span>Theme</span><strong>${theme ? theme.title : 'Surprise me'}</strong></span><span class="end">Change</span></button>`;
}

// ---- the weekly boss

const openBoss = (k) => games.find((x) => x.kind === 'boss' && x.date === k);
function bossCard() {
  const b = bossOf(bossDay()), r = bosses[b.k], open = openBoss(b.k), type = grade('nightmare', b.type);
  return `<button class="row card boss" data-act="boss"><span class="face" aria-hidden="true">${b.face}</span><span class="grow"><strong>${b.name}</strong><span>${r ? `Beaten in ${fmt(r.t)}. A new boss comes on Sunday.` : open ? `${100 - filled(open)}% health left` : `This week’s boss. ${type}.`}</span></span>${r ? `<span class="end">${icon('tick')}</span>` : icon('next')}</button>`;
}
async function playBoss(k = bossDay(), again) {
  const b = bossOf(k), open = openBoss(b.k);
  cameFrom = view === 'daily' ? 'daily' : 'home';
  if (!again && bosses[b.k]) return bossResult(b.k);
  if (open) { g = open; return enterGame(); }
  await loading(`Waking ${b.name.replace(/^The /, 'the ')}`, () => generateBoss(b.k), (p) => openGame(p, { kind: 'boss', date: b.k }));
}
function bossResult(k) {
  const b = bossOf(k), r = bosses[k];
  openSheet(`<div class="result"><p class="face big" aria-hidden="true">${b.face}</p><h2>${b.name}, beaten</h2><p class="time num">${fmt(r.t)}</p><p>${howItWent(r.m, r.h, r.p)}</p>${gridHTML(r.marks)}
    <div class="stack"><button class="btn primary" data-act="shareBoss" data-k="${k}">Share result</button><div class="duo"><button class="btn" data-act="bossAgain" data-k="${k}">Fight again</button><button class="btn" data-act="closeSheet">Done</button></div></div></div>`);
  if (animated()) fx.rain(sheet);
}
function shareBoss(k) {
  const b = bossOf(k), r = bosses[k];
  if (r) share([`${NAME} Weekly Boss, ${shortDay(k)}`, `${b.face} ${b.name} beaten in ${fmt(r.t)}`, scoreLine(r), '', emojiGrid(r.marks), '', `${baseURL()}#boss=${k}`].join('\n'));
}

// ---- trophies

const CUP = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold' };
const monthName = (m, how = { month: 'long' }) => fromKey(`${m}-01`).toLocaleDateString(undefined, how);
const cup = (c) => `<span class="cup ${c || 'none'}">${icon('cup')}</span>`;
function shelf() {
  const now = dayKey().slice(0, 7), cur = standing.trophies.find((t) => t.month === now) || { month: now, days: 0, next: 10, nextCup: 'bronze', cup: '' }, won = standing.trophies.filter((t) => t.cup && t.month !== now).reverse();
  return `<h2 class="section">Trophies <small>${standing.cups}</small></h2>
  <div class="row card">${cup(cur.cup)}<span class="grow"><strong>${monthName(cur.month)}</strong><span>${plural(cur.days, 'day')} played. ${cur.next ? `${cur.next} more for ${CUP[cur.nextCup].toLowerCase()}.` : 'That’s every single day.'}</span></span></div>
  ${won.length ? `<ul class="shelf">${won.map((t) => `<li>${cup(t.cup)}<strong>${monthName(t.month, { month: 'short', year: '2-digit' })}</strong><span>${t.days} days</span></li>`).join('')}</ul>` : ''}
  <p class="hintline">Finish a daily on 10 days of a month for bronze, 20 for silver, and every day for gold.</p>
  <h2 class="section">Unlocked <small>${standing.open.length} of ${rewards.UNLOCKS.length}</small></h2>
  <ul class="badges">${rewards.UNLOCKS.map((u) => `<li class="${standing.open.includes(u.id) ? 'got' : ''}">${icon(standing.open.includes(u.id) ? 'tick' : 'lock')}<span><strong>${u.name}</strong><span>${u.how}</span></span></li>`).join('')}</ul>`;
}
/** Everything a win has just earned, for the result page. */
function earned(before, after) {
  const out = [], month = dayKey().slice(0, 7), was = before.trophies.find((t) => t.month === month)?.cup, now = after.trophies.find((t) => t.month === month);
  if (now?.cup && now.cup !== was) out.push({ art: cup(now.cup), name: `${CUP[now.cup]} trophy`, how: `${plural(now.days, 'day')} played in ${monthName(month)}` });
  if (after.streak.savers > before.streak.savers) out.push({ art: icon('shield'), name: 'Streak saver', how: 'If you miss a day, this keeps your streak going' });
  for (const u of rewards.UNLOCKS) if (after.open.includes(u.id) && !before.open.includes(u.id)) out.push({ art: icon('tick'), name: `${u.name} unlocked`, how: u.id.startsWith('ink') ? 'Pick them in Settings, under Marking words' : 'Pick it in Settings, under Appearance' });
  return out;
}

// ---- year in review

/** From Boxing Day until 7 January, the home page offers the year that's ending. */
function reviewCard() {
  const now = new Date(), m = now.getMonth(), d = now.getDate(), year = m === 0 && d <= 7 ? now.getFullYear() - 1 : m === 11 && d >= 26 ? now.getFullYear() : 0;
  return year && yearsPlayed(records).includes(year)
    ? `<button class="row card review" data-act="review" data-y="${year}">${icon('tabStats')}<span class="grow"><strong>Your ${year} in word searches</strong><span>See your year, and share it.</span></span>${icon('next')}</button>` : '';
}
let playPoster = null; // starts it again from the beginning
let poster = null; // the picture on show, ready to share the moment it's tapped
async function reviewSheet(year) {
  const all = yearsPlayed(records), y = yearIn(year, records, daily), now = new Date();
  poster = null;
  openSheet(sheetHead(`Your ${year}`) + `${all.length > 1 ? `<div class="seg" role="group" aria-label="Year">${all.slice(0, 4).map((v) => `<button data-act="review" data-y="${v}" aria-pressed="${v === year}">${v}</button>`).join('')}</div>` : ''}
    <div class="poster" id="poster"><canvas width="${WIDTH}" height="${HEIGHT}" role="img" aria-label="${spoken(y)}"></canvas></div>
    <div class="stack"><button class="btn primary" data-act="sharePoster" disabled>Share picture</button>${animated() ? '<button class="btn" data-act="replayPoster">Play it again</button>' : ''}</div>
    <p class="hintline">Counts what’s saved on this device.</p>`, () => { if (poster) URL.revokeObjectURL(poster.url); poster = null; });
  const box = $('#poster'), hue = +getComputedStyle(document.documentElement).getPropertyValue('--hue') || 155;
  const opts = { hue, site: location.host, soFar: year === now.getFullYear() && (now.getMonth() < 11 || now.getDate() < 26) };
  playPoster = () => { const old = $('canvas', box), fresh = old.cloneNode(); old.replaceWith(fresh); play(fresh, y, opts, animated()); };
  playPoster();
  const blob = await picture(y, opts);
  if (!box.isConnected || !blob) return;
  poster = { file: new File([blob], `word-searches-${year}.png`, { type: 'image/png' }), url: URL.createObjectURL(blob) };
  $('[data-act=sharePoster]').disabled = false;
}
async function sharePoster() {
  const { file, url } = poster;
  if (navigator.canShare?.({ files: [file] })) { try { return await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = url; a.download = file.name; a.click();
  toast('Picture saved.');
}

function viewDaily() {
  const now = new Date(), today = dayKey();
  day = day && day <= today ? day : today;
  month ||= new Date(now.getFullYear(), now.getMonth(), 1);
  const y = month.getFullYear(), m = month.getMonth(), lead = (new Date(y, m, 1).getDay() + 6) % 7;
  const days = new Date(y, m + 1, 0).getDate(), s = streaks(), saved = new Set(s.saved);
  let cells = '<i></i>'.repeat(lead);
  for (let d = 1; d <= days; d++) {
    const k = dayKey(new Date(y, m, d)), rs = resultsOn(k), open = games.some((x) => x.kind === 'daily' && x.date === k);
    cells += `<button data-act="pickDay" data-k="${k}" class="${rs.some((r) => r.on) ? 'done' : rs.length ? 'late' : open ? 'open' : ''} ${saved.has(k) ? 'saved' : ''} ${k === today ? 'today' : ''}" aria-pressed="${k === day}" ${k > today ? 'disabled' : ''}
      aria-label="${niceDay(k)}${rs.length ? `, ${rs.length} finished` : open ? ', in progress' : ''}${saved.has(k) ? ', streak saved' : ''}">${d}</button>`;
  }
  const nextOff = y === now.getFullYear() && m === now.getMonth();
  app.innerHTML = pageHead('Daily') + `
  <div class="day-head"><p>${day === today ? 'Today' : 'Looking back at'}</p><h2>${niceDay(day)}</h2></div>
  ${kinds('type', prefs.type)}<div class="gap"></div>${dailyBoxes(day, prefs.type)}
  ${shareDayButton(day)}${hatLine(day, prefs.type)}
  ${bossCard()}
  <dl class="figures"><div><dt>Current streak</dt><dd>${s.now}</dd></div><div><dt>Longest streak</dt><dd>${s.best}</dd></div><div><dt>Dailies finished</dt><dd>${Object.keys(daily).reduce((a, k) => a + resultsOn(k).length, 0)}</dd></div></dl>
  <div class="row card savers">${icon('shield')}<span class="grow"><strong>${plural(s.savers, 'streak saver')}</strong><span>${s.savers ? 'Used by itself if you miss a day.' : 'Keeps your streak going if you miss a day.'} ${s.toSaver ? `${plural(s.toSaver, 'more day')} in a row earns ${s.savers ? 'another' : 'one'}.` : 'That’s the most you can hold.'}</span></span></div>
  <div class="cal-head"><button class="icon-btn" data-act="month" data-n="-1" aria-label="Previous month">${icon('back')}</button><h2>${month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h2>
    <button class="icon-btn flip" data-act="month" data-n="1" aria-label="Next month" ${nextOff ? 'disabled' : ''}>${icon('back')}</button></div>
  <div class="cal"><b>M</b><b>T</b><b>W</b><b>T</b><b>F</b><b>S</b><b>S</b>${cells}</div>
  <p class="hintline">Everyone gets the same puzzles each day. Finish any one of them on the day to keep your streak going. Tap a date to play one you missed.</p>`;
}

const wordsIn = (rs) => rs.reduce((n, r) => n + (r.b?.length || 0), 0);
const nameOf = (r) => themesFor(r.v).find((t) => t.id === r.th)?.title || '';
function viewStats() {
  const rs = records.filter((r) => statType === 'all' || r.v === statType);
  const total = rs.reduce((a, r) => a + r.t, 0), clean = rs.filter((r) => !r.m && !r.h).length;
  app.innerHTML = pageHead('Stats') + `
  ${kinds('statType', statType, [{ id: 'all', name: 'All' }, ...TYPES])}
  ${rs.length ? `<dl class="figures four"><div><dt>Finished</dt><dd>${rs.length}</dd></div><div><dt>Words found</dt><dd>${wordsIn(rs).toLocaleString()}</dd></div><div><dt>No slips or hints</dt><dd>${clean}</dd></div><div><dt>Time played</dt><dd>${total >= 3600 ? `${(total / 3600).toFixed(1)}h` : `${Math.round(total / 60)}m`}</dd></div></dl>
  <table><thead><tr><th>Difficulty</th><th>Finished</th><th>Best</th><th>Average</th></tr></thead><tbody>${(statType === 'all' ? LEVELS : levelsFor(statType)).map((l) => {
    const a = rs.filter((r) => r.d === l.id);
    return `<tr class="${a.length ? '' : 'none'}"><td>${l.name}</td><td>${a.length}</td><td>${a.length ? fmt(Math.min(...a.map((r) => r.t))) : '–'}</td><td>${a.length ? fmt(a.reduce((x, r) => x + r.t, 0) / a.length) : '–'}</td></tr>`;
  }).join('')}</tbody></table>
  <h2 class="section">Recent</h2><ul class="recent">${rs.slice(-8).reverse().map((r) => `<li><span class="grow"><strong>${nameOf(r)}</strong><span>${grade(r.d, r.v)}, ${new Date(r.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}${r.k ? ', daily' : ''}${r.m ? `, ${plural(r.m, 'slip')}` : ''}${r.h ? `, ${plural(r.h, 'hint')}` : ''}</span></span><span class="num">${fmt(r.t)}</span>${replays.some((x) => x.id === r.id) ? `<button class="icon-btn" data-act="replay" data-id="${r.id}" data-from="stats" aria-label="Watch ${nameOf(r)} back">${icon('play')}</button>` : ''}<button class="icon-btn" data-act="shareRecord" data-n="${records.indexOf(r)}" aria-label="Share ${nameOf(r)}">${icon('share')}</button></li>`).join('')}</ul>`
    : '<p class="empty">Nothing here yet. Finish a puzzle and your times will show up.</p>'}
  ${records.length ? `<button class="btn wide" data-act="review">Your ${yearsPlayed(records)[0]} in word searches</button>` : ''}
  ${shelf()}
  <h2 class="section">Badges <small>${BADGES.filter((b) => badges[b.id]).length} of ${BADGES.length}</small></h2>
  <ul class="badges">${BADGES.map((b) => `<li class="${badges[b.id] ? 'got' : ''}">${dots(badges[b.id] ? 9 : 0)}<span><strong>${b.name}</strong><span>${b.how}</span></span></li>`).join('')}</ul>`;
}

function viewLearn() {
  const row = ({ key, name }) => `<div class="tech"><button class="grow" data-act="watch" data-k="${key}"><strong>${name}${icon('play')}</strong><span>${TIPS[key]}</span></button>
    <button class="btn small" data-act="practise" data-k="${key}" aria-label="Practise ${name}">Practise</button></div>`;
  const weak = weakest(coach);
  app.innerHTML = pageHead('Learn') + `
  ${weak.length ? `<h2 class="section first">Worth practising</h2><p class="hintline">These are the ones you’ve needed hints for. Finish a practice without one and it counts for less.</p>
  <div class="techs coach">${weak.map((w) => `<div class="tech"><button class="grow" data-act="watch" data-k="${w.key}"><strong>${skillById(w.key).name}${icon('play')}</strong><span>${plural(w.n, 'hint')} so far</span></button><button class="btn small primary" data-act="practise" data-k="${w.key}" aria-label="Practise ${skillById(w.key).name}">Practise</button></div>`).join('')}</div>` : ''}
  <h2 class="section ${weak.length ? '' : 'first'}">How to play</h2>
  <p>Words are hidden in a grid of letters. Each one is in a straight line, but it can run in any direction. Find them all.</p>
  <div class="stack"><button class="btn" data-act="tour">Learn to play from scratch</button><button class="btn" data-act="tour" data-k="tools">Learn tricks and tools</button></div>
  <details><summary>Getting around the board</summary><ul class="tips">
    <li>Swipe along a word from either end. If swiping is awkward, tap its first letter and then its last.</li>
    <li>Tap a word in the list to choose it. Hints and the spotlight then go by that word.</li>
    <li><strong>Spotlight</strong> lights up every letter the chosen word could start from.</li>
    <li><strong>Mark</strong> puts a dot on any letter you tap, to come back to.</li>
    <li><strong>Turn</strong> spins the grid a quarter of the way round. Two turns make backwards words read forwards.</li>
    <li>The first tap on <strong>Hint</strong> only shows roughly where to look, and doesn’t count. <strong>Name it</strong> says what to look for, and <strong>Show me how</strong> plays it on the board.</li>
    <li>With a keyboard: arrows to move, Enter on the first letter and again on the last, S for the spotlight, M to mark, T to turn, H for a hint.</li></ul></details>
  <h2 class="section">The other types</h2><p class="hintline">Each one has a very easy puzzle that shows you how it works.</p><div class="techs types">${TYPES.slice(1).map((v) => `<div class="tech"><span class="grow"><strong>${v.name}</strong><span>${v.blurb}</span></span><button class="btn small" data-act="tour" data-k="${v.id}" aria-label="Learn ${v.name}">Show me</button></div>`).join('')}</div>
  <h2 class="section">Techniques</h2>
  <p class="hintline">Tap a name to watch it worked through. Practise gives you a puzzle where every word needs it.</p>
  <h3>Which way it runs</h3><div class="techs">${SKILLS.filter((s) => s.group === 'ways').map(row).join('')}</div>
  <h3>Tricks for spotting words</h3><div class="techs">${SKILLS.filter((s) => s.group === 'tricks').map(row).join('')}</div>`;
}

// -------------------------------------------------------------------- game

let clockFrom = 0; // the timer waits for the letters to land
/** Dailies and bosses get the big animations. */
const grand = () => g.kind === 'daily' || g.kind === 'boss';
function openGame(p, extra = {}) {
  g = {
    id: `${Date.now()}${Math.floor(Math.random() * 1e4)}`, kind: 'normal', type: p.type, level: p.level, seed: p.seed, theme: p.theme, p,
    found: p.words.map(() => 0), order: [], log: [], told: {}, seen: {}, dots: [], turn: 0, t: 0, mistakes: 0, hints: 0, spot: S.spotDefault, usedSpot: false,
    ...extra,
  };
  g.ghost = g.beat ? { t: g.beat.t, pace: g.beat.pace || null, friend: true } : ranked() && g.kind !== 'boss' ? myGhost(g.type, g.level) : null;
  enterGame();
  if (animated() && g.kind !== 'tour') clockFrom = performance.now() + fx.deal($('#board'), B.els(), fromMiddle, grand());
}
/** The best game so far of this kind, to race against. */
function myGhost(type, level) {
  const t = bestTime(level, type), kept = ghosts[slot(type, level)];
  if (t === Infinity || t < 1) return null;
  if (kept?.t === t) return kept;
  const best = records.find((r) => r.v === type && r.d === level && r.t === t), film = best?.id && replays.find((x) => x.id === best.id);
  return { t, pace: film ? rewards.paceOf(film) : null };
}
const fromMiddle = (i) => { const [y, x] = B.place(i), [r, c] = B.shape(); return Math.hypot(y - (r - 1) / 2, x - (c - 1) / 2); };
function enterGame() {
  // Games from before version 4 could have a Bendy word in the wrong place, with no way to finish.
  if (g.type === 'bendy') g.found = g.found.map((x, i) => x && g.p.words[i].at);
  sel = []; anchor = cursor = picked = fresh = -1; mode = 'find'; bad = lit = hint = null; paused = false;
  go('game');
  saveGame();
  keepAwake();
}
async function loading(msg, job, then) {
  openSheet(`<div class="loading">${dots(9)}<p>${msg}</p></div>`);
  const mine = sheet.firstChild;
  let p = null;
  await new Promise((r) => setTimeout(r, 40)); // let it show first
  try { p = await job(); } catch (e) { console.error(e); }
  if (sheet.firstChild !== mine) return; // they backed out
  closeSheet();
  if (p) then(p); else toast('That one didn’t turn up. Please try again.');
}
/** The big tangled ones take a moment on an older phone. The rest are ready at once. */
function make(spec, then) {
  if (spec.type === 'bendy' || spec.type === 'secret') return loading('Making a puzzle', () => generate(spec), then);
  const p = generate(spec);
  if (p) then(p); else toast('That one didn’t turn up. Please try again.');
}
/** Today's daily, if they haven't touched it yet. */
const dailyWaiting = (type, level) => !solvedOn(dayKey(), type, level) && !openDaily(dayKey(), type, level);
/** The first game of a kind each day is its daily, unless they've asked for a theme. After that they're ordinary ones. */
function newGame(level, type = prefs.type) {
  const theme = chosenTheme(type)?.id;
  if (!theme && dailyWaiting(type, level)) return playDaily(dayKey(), type, level);
  make({ type, level, seed: newSeed(), theme: theme || surprise(type) }, (p) => openGame(p));
}

let cameFrom = 'home';
/** A daily that's already finished shows how it went. From there it can be played `again`. */
function playDaily(k, type, level, again) {
  if (!again && solvedOn(k, type, level)) return dailyResult(k, type, level);
  cameFrom = view === 'daily' ? 'daily' : 'home';
  const open = openDaily(k, type, level);
  if (open) { g = open; return enterGame(); }
  make(dailySpec(k, type, level), (p) => openGame(p, { kind: 'daily', date: k, replay: !!solvedOn(k, type, level) }));
}
/** A position to look at rather than play. */
const demo = (p, extra) => ({ kind: 'demo', type: p.type, level: p.level, p, found: p.words.map(() => 0), order: [], log: [], told: {}, seen: {}, dots: [], turn: 0, t: 0, done: true, ...extra });
const backBar = (title, right = '') => `<header class="bar"><button class="icon-btn" data-act="leave" aria-label="Back">${icon('back')}</button><div class="title"><strong>${title}</strong><span id="sub"></span></div>${right}</header>`;
const boardWrap = (extra = '') => `<div class="board-wrap" style="${B.wrapStyle(g.p, g.turn)}">${B.html(g.p, g.turn)}${extra}</div>`;
const left = () => g.p.words.map((_, i) => i).filter((i) => !g.found[i]);

function viewGame() {
  const tool = (act, name, extra = '') => `<button class="tool" data-act="${act}" id="t-${act}" ${extra}>${icon(act)}<span>${name}</span></button>`;
  app.innerHTML = `<div class="game" data-type="${g.type}" ${stopNow() ? 'data-guide' : ''} ${LESSONS[g.lesson]?.simple ? 'data-simple' : ''}>
  <header class="bar"><button class="icon-btn" data-act="leave" aria-label="Back">${icon('back')}</button>
    <div class="title"><strong>${gameTitle(g)}</strong><span id="sub"></span></div>
    <button class="clock num" id="clock" data-act="pause" ${S.timer ? '' : 'hidden'}></button>
    <button class="icon-btn" data-act="menu" aria-label="Game menu">${icon('more')}</button><div class="race ${g.kind === 'boss' ? 'health' : ''}" id="race" role="img" hidden><i></i><b aria-hidden="true">${g.kind === 'boss' ? bossOf(g.date).face : '👻'}</b></div></header>
  ${boardWrap(`<button id="cover" data-act="pause" hidden>${icon('play')}<strong>Paused</strong><span>Tap to carry on</span></button>`)}
  <div class="controls" id="controls"><div class="guide" id="guide" hidden></div>
    <div class="riddle" id="riddle" hidden></div><ul class="words" id="words" aria-label="Words to find"></ul>
    <div class="tools">${tool('spot', 'Spotlight', 'aria-pressed="false"')}${tool('mark', 'Mark', 'aria-pressed="false"')}${tool('turn', 'Turn')}${tool('hint', 'Hint')}</div>
    <button class="btn primary wide" id="to-result" data-act="result" hidden>See your result</button>
    <div class="hintbox" id="hintbox" hidden></div></div></div>`;
  bindBoard();
  paint();
}
const free = (i) => !g.found.some((at) => at && at.includes(i));
function bindBoard() {
  const bendy = g.type === 'bendy';
  B.bind({
    free: bendy ? free : null,
    ready(i) {
      if (view !== 'game' || hint || paused || g.done) return false;
      const s = stopNow();
      if (s && led() && !s.find) return false;
      cursor = -1;
      if (mode === 'mark') { dot(i); return false; }
      return !bendy || free(i);
    },
    swipe(path) { if (path.length > sel.length) buzz(5); if (path.length > 1) anchor = -1; if (anchor < 0) sel = path.slice(); bad = null; paint(); },
    done(path) { if (path.length === 1) tap(path[0]); else attempt(path); },
  });
}
function dot(i) {
  g.dots = g.dots.includes(i) ? g.dots.filter((x) => x !== i) : [...g.dots, i];
  buzz(8); saveGame(); paint();
}
/** Taps work as well: the first letter then the last, or in Bendy one letter after another. */
function tap(i) {
  if (g.type === 'bendy') {
    const at = sel.indexOf(i);
    if (anchor < 0) { anchor = i; sel = [i]; }
    else if (at >= 0) { sel = sel.slice(0, at + (at === sel.length - 1 ? 0 : 1)); if (!sel.length) anchor = -1; }
    else if (B.far(i, sel[sel.length - 1]) === 1) { sel = [...sel, i]; if (match(g.p, sel, g.found) >= 0) return attempt(sel); }
    else { anchor = i; sel = [i]; }
    return paint();
  }
  if (anchor === i) { anchor = -1; sel = []; return paint(); }
  const line = anchor >= 0 && B.between(anchor, i);
  if (line) return attempt(line);
  anchor = i; sel = [i];
  paint();
}
const turnRound = (s) => [...s].reverse().join('');
const spelt = (cells) => cells.map((c) => g.p.grid[c]).join('');
/** Types where the list doesn't say what the words are, so nor should anything else. */
const secretive = () => ['clues', 'emoji', 'mystery'].includes(g.type);

function attempt(cells) {
  sel = []; anchor = -1;
  if (cells.length < 2) return paint();
  const s = stopNow(), i = match(g.p, cells, g.found, S.near && !s?.find);
  if (s?.find && led()) return answer(s, i, cells);
  if (i >= 0) return findWord(i, cells);
  const x = wrong(g.p, cells, g.found), hidden = secretive();
  miss(cells);
  if (x.kind === 'again') return toast(`You’ve already found ${x.text}.`);
  if (x.kind === 'real') return toast(`${x.text} is a word, but it isn’t one of these.`);
  if (cells.length < 3) return;
  if (S.errors !== 'off') { g.mistakes++; g.slipped = true; g.log.push([Math.round(g.t * 10) / 10, -1, cells[0], cells[cells.length - 1]]); saveGame(); paint(); }
  if (x.kind === 'close' && !hidden) toast(`Close, but that says ${x.text}, not ${g.p.words[x.i].w}.`);
  if (x.kind === 'part' && !hidden) toast(`${x.text} is only the start of ${g.p.words[x.i].w}.`);
  if (S.errors !== 'off' && S.limit && !g.noLimit && g.kind !== 'tour' && g.mistakes >= S.limit) limitReached();
}
/** Shows a wrong swipe for a moment. */
function miss(cells) {
  bad = cells;
  buzz([30, 50, 30]); tone([196, 156]);
  paint();
  if (animated()) cells.forEach((i) => B.els()[i].animate([{ transform: 'none' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(3px)' }, { transform: 'none' }], 180));
  clearTimeout(badTimer);
  badTimer = setTimeout(() => { bad = null; paint(); }, 650);
}
function findWord(i, cells, hinted) {
  const { w, at } = g.p.words[i], s = cells ? spelt(cells) : '';
  // There can be two ways to trace a word. In Bendy it always goes where it was
  // put, or it could use up a letter that another word can't do without.
  const bendy = g.type === 'bendy', moved = bendy && cells && !cells.every((c) => at.includes(c));
  g.found[i] = bendy ? at : s === w ? cells.slice() : turnRound(s) === w ? cells.slice().reverse() : at;
  if (hinted) g.told[i] ||= 2;
  g.log.push([Math.round(g.t * 10) / 10, i, (g.told[i] ? 1 : 0) | (g.slipped ? 2 : 0) | (g.seen[i] ? 4 : 0)]);
  g.slipped = false;
  g.order.push(i); fresh = i; bad = null;
  const todo = left();
  if (picked === i) picked = -1;
  if (g.spot && picked < 0 && todo.length) picked = listOrder().find((k) => !g.found[k] && k !== i);
  buzz(12);
  const k = g.order.length - 1;
  tone(grand() ? [note(k % 10 + 5), note(k % 10 + 7), note(k % 10 + 9)] : [note(k % 10 + 5), note(k % 10 + 7)], 0.12, 0.07);
  saveGame(); paint();
  if (animated()) fx.land(B.els(), g.found[i], grand());
  if (!todo.length) win();
  else if (moved) toast(`${w} fits two ways. It’s moved over, to leave the letters another word needs.`, null, 5000);
}

// ---- the list of words

/** The order on screen, which mustn't give anything away. */
function listOrder() {
  const { words, show } = g.p, all = words.map((_, i) => i), by = (f) => all.sort((a, b) => (f(a) < f(b) ? -1 : f(a) > f(b) ? 1 : a - b));
  if (words[0].by) return by((i) => words[i].by);
  if (g.type === 'mystery' && !show) return by((i) => words[i].w.length);
  return S.order === 'long' ? by((i) => -words[i].w.length) : all;
}
function wordHTML(i) {
  const { w, by } = g.p.words[i], got = !!g.found[i], n = g.order.indexOf(i), told = !got && g.told[i];
  let inner = `<b>${w}</b>`, label = '';
  if (g.type === 'clues') { inner = `<span class="grow">${by}</span>${got || told ? `<b>${w}</b>` : `<small>${w.length} letters</small>`}`; label = `${by}, ${got || told ? w : `${w.length} letters`}`; }
  else if (g.type === 'emoji') { inner = `<i>${by}</i>${got || told ? `<b>${w}</b>` : ''}`; label = got || told ? w : `${by}, ${w.length} letters`; }
  else if (g.type === 'mystery' && !got && !told) { inner = `<b class="blanks">${g.p.show ? w[0] : '<u></u>'}${'<u></u>'.repeat(w.length - 1)}</b>`; label = `${w.length} letters${g.p.show ? `, starting with ${w[0]}` : ''}`; }
  return `<li><button class="word ${got ? 'got' : ''} ${picked === i && !got ? 'picked' : ''}" data-act="word" data-i="${i}" ${got ? `disabled style="${S.rainbow ? `--hl:${B.HUES[n % B.HUES.length]}` : ''}"` : `aria-pressed="${picked === i}"`} aria-label="${label || w}${got ? ', found' : ''}">${inner}</button></li>`;
}
function paintWords() {
  const el = $('#words'), shown = listOrder().filter((i) => S.got !== 'hide' || !g.found[i]), html = shown.map(wordHTML).join('');
  if (el._s === html) return;
  const focus = el.contains(document.activeElement) ? document.activeElement.dataset.i : null, first = !el._s;
  el._s = html; el.innerHTML = html;
  if (focus) $(`[data-i="${focus}"]`, el)?.focus({ preventScroll: true });
  if (first || S.got === 'hide' || secretive()) fit();
  if (first || picked < 0) return;
  $('.picked', el)?.scrollIntoView({ block: 'nearest' });
}
/** Makes the list as big as it can be without needing to scroll. */
function fit() {
  const el = $('#words');
  if (!el || el.hidden) return;
  for (let k = 1.2; k > 0.69; k -= 0.05) { el.style.fontSize = `${k}rem`; if (el.scrollHeight <= el.clientHeight + 1) break; }
}
addEventListener('resize', fit);

const marks = () => (S.fade || g.type === 'bendy' ? g.found.filter(Boolean).flat() : null);
const spotCells = () => { if (!g.spot || hint || picked < 0 || g.found[picked] || g.done) return null; const c = g.p.words[picked].w[0]; return [...g.p.grid].flatMap((x, i) => (x === c && (g.type !== 'bendy' || free(i)) ? [i] : [])); };
function paint() {
  if (view === 'create') return paintDraft();
  if (!onBoard()) return;
  const stop = view === 'game' ? stopNow(true) : null, scene = hint?.scenes?.[hint.at];
  if (g.spot && picked < 0 && !g.done && view === 'game' && !stop) picked = listOrder().find((i) => !g.found[i]) ?? -1;
  const spot = spotCells();
  if (spot && !paused) { g.seen[picked] = 1; g.usedSpot = true; }
  // The keyboard's selection runs from the first letter to wherever the cursor is.
  const reach = !sel.length || cursor < 0 || g.type === 'bendy' ? sel : B.between(anchor, cursor) || sel;
  const board = $('#board');
  board.classList.toggle('hide', paused);
  board.classList.toggle('marking', mode === 'mark');
  board.classList.toggle('dim', !!scene || !!lit);
  B.paint({
    pen: S.pen, found: g.order.map((i, k) => ({ at: g.found[i], k: S.rainbow ? k : -1, fresh: i === fresh })), used: new Set(g.found.filter(Boolean).flat()),
    sel: reach, cursor: hint || g.done ? -1 : cursor, dots: g.done ? null : g.dots, spot, only: stop?.only && !hint ? stop.only(g.p) : null, faint: marks(), lit, scene, area: hint && !scene ? hint.area : null, bad: film ? film.bad : bad,
  });
  if (view === 'replay') paintFilm();
  if (view !== 'game') { $('#hintbox').hidden = !hint; return hint && paintHint(); }

  // Header and controls
  const bits = [], own = g.kind === 'custom' && !g.theme;
  if (g.kind === 'practice') bits.push(skillById(g.practice).name); else if (g.kind === 'boss') bits.push(esc(g.p.title)); else if (g.kind !== 'tour' && !own) bits.push(grade(g.level, g.type));
  if (g.kind === 'daily') bits.push(shortDay(g.date));
  if (g.beat) bits.push(`Beat ${fmt(g.beat.t)}`);
  bits.push(`${count(g)} of ${g.p.words.length}`);
  if (g.mistakes && S.errors !== 'off' || S.limit && S.errors !== 'off') bits.push(S.limit && !g.noLimit ? `${g.mistakes} of ${S.limit} slips` : plural(g.mistakes, 'slip'));
  const sub = $('#sub');
  sub.textContent = reach.length > 1 ? spelt(reach) : bits.join(', ');
  sub.classList.toggle('live', reach.length > 1);
  $('#cover').hidden = !paused;
  tickLabel();

  const showHint = !!hint, riddle = $('#riddle'), { ask, say } = g.p;
  $('.tools').hidden = showHint || g.done;
  $('#words').hidden = showHint || (g.done && !!ask);
  riddle.hidden = showHint || !ask;
  if (ask) { const told = g.done && !lit, s = `<p>${ask}</p>${told ? `<strong>${say}</strong>` : lit ? `<strong>${spelt(lit)}</strong>` : `<small>The ${g.p.left.length} spare letters spell it out.</small>`}`; if (riddle._s !== s) { riddle._s = s; riddle.innerHTML = s; } riddle.classList.toggle('told', g.done); }
  $('#to-result').hidden = !g.done || won?.game !== g;
  $('#hintbox').hidden = !showHint;
  $('#guide').hidden = showHint || !stop;
  $('.game').toggleAttribute('data-led', led());
  if (showHint) return paintHint();
  paintWords();
  for (const b of $('.tools').children) b.classList.toggle('point', !!stop && b.dataset.act === stop.point);
  $('#t-spot').setAttribute('aria-pressed', g.spot);
  $('#t-mark').setAttribute('aria-pressed', mode === 'mark');
}

function limitReached() {
  g.noLimit = true; saveGame();
  openSheet(`<h2>That’s ${S.limit} wrong swipes</h2><p>You’ve hit your limit for this puzzle.</p><div class="stack">
    <button class="btn primary" data-act="doRestart">Start it again</button><button class="btn" data-act="closeSheet">Keep going without a limit</button><button class="btn" data-act="quit">Leave</button></div>`);
}
function restart() {
  g.replay ||= g.done;
  if (g.done) g.id = `${g.id}r`; // the finished game keeps its own replay
  Object.assign(g, { found: g.p.words.map(() => 0), order: [], log: [], told: {}, seen: {}, dots: [], asked: null, slipped: false, turn: 0, t: 0, mistakes: 0, hints: 0, usedSpot: false, noLimit: false, revealed: false, done: false, tour: g.lesson ? 0 : null });
  enterGame();
}
/** Turns the board to face a new way. */
function face(turn, spin) {
  g.turn = turn;
  const wrap = $('.board-wrap');
  wrap.style.cssText = B.wrapStyle(g.p, g.turn);
  $('#board').outerHTML = B.html(g.p, g.turn);
  fresh = -1; sel = []; anchor = -1;
  bindBoard();
  if (spin && animated()) fx.spin($('#board'), B.els());
}

// Practice, sent, revealed and repeated puzzles stay out of the stats.
const ranked = () => !g.revealed && !g.replay && (g.kind === 'normal' || g.kind === 'daily' || g.kind === 'boss');
function win() {
  g.done = true; g.tour = null; hint = null; won = null; mode = 'find'; sel = []; anchor = cursor = picked = -1; bad = null;
  games = games.filter((x) => x.id !== g.id);
  save('games', games);
  hideToast();
  const big = grand() && !g.revealed && animated(), cheer = () => { buzz([20, 60, 20, 60, 60]); tone([523, 659, 784, 1047], 0.22, 0.11); };
  let text = '', got = [], hat = false;
  const before = standing;
  const t = Math.floor(g.t), marked = marksOf(g.log);
  if (!g.revealed && g.order.length > 3 && g.kind !== 'practice' && g.kind !== 'tour') {
    const { id, type, level, theme, p, log, found } = g;
    replays = [{ id, type, level, theme, p, log, found, t }, ...replays.filter((x) => x.id !== id)].slice(0, 15);
    save('replays', replays);
  }
  if (g.kind === 'practice' && !g.revealed && !g.hints) { learnt(coach, g.practice); save('coach', coach); text = 'You found every one yourself.'; }
  if (g.beat) text = t < g.beat.t ? `You beat ${fmt(g.beat.t)} by ${fmt(g.beat.t - t)}.` : t === g.beat.t ? `A dead heat with ${fmt(g.beat.t)}.` : `${fmt(g.beat.t)} still stands. You were ${fmt(t - g.beat.t)} behind.`;
  if (ranked()) {
    const prev = bestTime(g.level, g.type);
    const rec = { id: g.id, d: g.level, v: g.type, th: g.theme, t, m: g.mistakes, h: g.hints, p: g.usedSpot ? 1 : 0, b: marked.join(''), at: Date.now(), ...(g.kind === 'daily' ? { k: g.date } : g.kind === 'boss' ? { boss: g.date } : { q: madeFrom(g.p) }) }; // enough to share this very puzzle later
    records.push(rec);
    records = rewards.trimmed(records);
    save('records', records);
    if (g.kind === 'daily' && !solvedOn(g.date, g.type, g.level)) {
      (daily[g.date] ||= {})[slot(g.type, g.level)] = { t, on: g.date === dayKey(), m: rec.m, h: rec.h, p: rec.p, marks: marked };
      save('daily', daily);
      hat = g.date === dayKey() && rewards.HAT.includes(g.level) && rewards.hatOn(daily, g.date, g.type).length === 3;
    }
    if (g.kind === 'boss' && !bosses[g.date]) { bosses[g.date] = { t, m: rec.m, h: rec.h, p: rec.p, marks: marked }; save('bosses', bosses); }
    if (t > 0 && t <= bestTime(g.level, g.type)) { const pace = rewards.paceOf({ log: g.log, t }); if (pace) { ghosts[slot(g.type, g.level)] = { t, pace }; save('ghosts', ghosts); } }
    standing = standingNow();
    text = prev === Infinity ? `Your first ${grade(g.level, g.type)}.` : t < prev ? `A new best, ${fmt(prev - t)} quicker than before.` : `Your best is ${fmt(prev)}.`;
    const sum = { n: records.length, last: { ...rec, clean: !rec.m && !rec.h }, rank: LEVELS.findIndex((l) => l.id === g.level), streak: streaks().now, small: g.type === 'mini', hat, bosses: standing.bosses, words: wordsIn(records),
      types: new Set(records.map((x) => x.v)).size, diffs: new Set(records.map((x) => x.d)).size, themes: new Set(records.map((x) => `${bankOf(x.v)}:${x.th}`)).size,
      sweep: g.kind === 'daily' && levelsFor(g.type).every((l) => solvedOn(g.date, g.type, l.id)) };
    got = BADGES.filter((b) => !badges[b.id] && b.ok(sum));
    got.forEach((b) => (badges[b.id] = Date.now()));
    if (got.length) save('badges', badges);
    got = [...earned(before, standing), ...got];
    if (hat) got.unshift({ art: '<span class="face">🎩</span>', name: 'Hat-trick!', how: 'Easy, Medium and Hard, all in one day' });
  }
  const mine = g, still = () => g === mine && view === 'game', from = g.found[g.order.at(-1)]?.[0] ?? 0;
  const result = () => { if (!still()) return; won = { game: g, text, got, hat, stuck: ['tour', 'practice'].includes(g.kind) || g.revealed ? null : stuckMoments(g.log, 1)[0] }; paint(); resultSheet(text, got, big); };
  const finale = () => {
    if (!still()) return;
    const show = { hats: hat, ready: result, burst: cheer, step: (k) => { buzz(12); tone([note(k % 15)], 0.16); } }, words = g.order.map((i, k) => ({ w: g.p.words[i].w, at: g.found[i], k }));
    if (big) return g.kind === 'boss' ? fx.slay($('#board'), B.els(), words, bossOf(g.date).face, fromMiddle, show) : fx.celebrate($('#board'), B.els(), words, g.p.grid, from, B.far, show);
    cheer();
    if (animated()) fx.wave(B.els(), from, B.far);
    setTimeout(result, animated() ? 750 : 100);
  };
  if (g.p.left && !g.revealed) return tellSecret(still, finale);
  paint();
  finale();
}
/** In Secret, the letters left over light up one by one to spell the message. */
function tellSecret(still, then) {
  const { left: spare } = g.p, gap = animated() ? Math.min(110, 2600 / spare.length) : 0;
  let k = 0;
  const next = () => {
    if (!still()) return;
    lit = spare.slice(0, gap ? ++k : (k = spare.length)); paint();
    if (gap) { tone([note((k % 10) + 3)], 0.06); buzz(5); }
    if (k < spare.length) return setTimeout(next, gap);
    setTimeout(() => { if (!still()) return; lit = null; paint(); then(); }, animated() ? 1300 : 600);
  };
  lit = []; paint();
  setTimeout(next, gap ? 500 : 0);
}
const howItWent = (m, h, p) => `${m ? upper(plural(m, 'wrong swipe')) : 'No wrong swipes'}, ${h ? plural(h, 'hint') : 'no hints'}${p ? ', with the spotlight' : ''}.`;
const gridHTML = (m) => `<pre class="emoji" aria-label="How each word went">${emojiGrid(m)}</pre><p class="hintline">🟩 clean, 🟦 spotlight, 🟨 hint, 🟥 wrong swipe first</p>`;
/** The result page for a daily finished earlier, from what was saved at the time. */
function dailyResult(k, type, level) {
  const r = solvedOn(k, type, level), id = records.find((x) => x.k === k && x.v === type && x.d === level)?.id;
  const btn = (act, text, more = '') => `<button class="btn" data-act="${act}" data-k="${k}" data-t="${type}" data-d="${level}" ${more}>${text}</button>`;
  const again = btn('againDaily', openDaily(k, type, level) ? 'Carry on' : 'Play again'), done = btn('closeSheet', 'Done');
  openSheet(`<div class="result"><h2>${grade(level, type)}</h2><p>${niceDay(k)}</p>
    <p class="time num">${fmt(r.t)}</p><p>${howItWent(r.m, r.h, r.p)}</p>${gridHTML(r.marks)}
    <div class="stack">${btn('shareDaily', 'Share result').replace('"btn"', '"btn primary"')}
    ${replays.some((x) => x.id === id) ? `<div class="duo">${btn('replayDaily', 'Watch it back', `data-id="${id}"`)}${again}</div>${done}` : `<div class="duo">${again}${done}</div>`}</div></div>`);
  if (animated()) fx.rain(sheet);
}
/** Where they searched for longest, and a way to practise for it. */
function stuckCard({ at, wait, i }) {
  const key = skillFor(g.p, i), way = g.type === 'bendy' ? '' : `, which runs ${HEADING[dirOf(g.found[i], g.p.cols)]}`;
  return `<div class="won stuck"><span><strong>Your sticking point</strong><span>You spent ${fmt(wait)} looking for ${g.p.words[i].w}${way}.</span>
    <span class="duo">${replays.some((x) => x.id === g.id) ? `<button class="btn small" data-act="seeStuck" data-n="${at}">See the moment</button>` : ''}<button class="btn small" data-act="practise" data-k="${key}">Practise it</button></span></span></div>`;
}
function resultSheet(text, got, big) {
  const stuck = won?.game === g && won.stuck, { kind } = g, name = levelById(g.level)?.name, tip = weakest(coach, 99).find((w) => g.asked?.[w.key]), marked = marksOf(g.log);
  const btn = (act, label, main, data = '') => `<button class="btn ${main ? 'primary' : ''}" data-act="${act}" ${data}>${label}</button>`;
  const own = kind === 'tour' && typeById(g.lesson), first = own && levelsFor(own.id)[0];
  const buttons = kind === 'boss' ? [btn('shareResult', 'Share result', 1)] : kind === 'practice' ? [btn('practise', 'Practise another', 1, `data-k="${g.practice}"`)]
    : kind === 'daily' ? [solvedOn(g.date, g.type, g.level) ? btn('shareResult', ranked() ? 'Share result' : 'Share your first result', ranked()) : '', btn('moreDaily', g.date === dayKey() ? 'Today’s other puzzles' : 'More from that day')]
      : (g.beat || kind === 'custom') && !g.revealed ? [btn('shareResult', 'Share result', 1), g.theme ? btn('again', `New ${name}`) : btn('own', 'Make another')]
        : kind === 'tour' ? [btn('again', own ? `Play ${/^[AEIOU]/.test(first.name) ? 'an' : 'a'} ${grade(first.id, own.id)}` : 'Play a Beginner puzzle', 1), g.lesson !== 'rules' ? '' : btn('tour', 'Learn tricks and tools', 0, 'data-k="tools"')]
          : [btn('again', `Another ${name}`, 1), g.revealed ? '' : btn('shareResult', 'Share result')];
  openSheet(`<div class="result ${big ? 'grand' : ''}"><h2>${g.revealed ? 'Here’s where they were' : kind === 'boss' ? `${bossOf(g.date).name}, beaten` : kind === 'tour' ? 'You did it!' : 'All found'}</h2>
    ${g.revealed ? '<p>This one won’t count in your stats.</p>' : kind === 'tour' ? `<p>${g.lesson === 'tools' ? 'You know every tool there is. Now for a puzzle of your own.' : own ? `That’s how ${own.name} works. The rest are the same, just with more words.` : 'That’s a whole word search finished. The others work the same way, just with more words.'}</p>` : `<p class="time num">${fmt(g.t)}</p><p>${text ? `${text} ` : ''}${howItWent(g.mistakes, g.hints, g.usedSpot)}</p>`}
    ${kind === 'daily' && ranked() && streaks().now > 1 ? `<p class="streak">${icon('flame')}${streaks().now} days in a row</p>` : ''}
    ${g.p.ask ? `<div class="riddle told"><p>${g.p.ask}</p><strong>${g.p.say}</strong></div>` : ''}
    ${!g.revealed && (ranked() || ['normal', 'custom', 'challenge'].includes(kind)) ? gridHTML(marked) : ''}
    ${got.map((b) => `<div class="won">${b.art || dots(9)}<span><strong>${b.name}</strong><span>${b.how}</span>${b.name === 'Hat-trick!' ? `<span class="duo"><button class="btn small" data-act="shareHat" data-k="${g.date}" data-t="${g.type}">Share your hat-trick</button></span>` : ''}</span></div>`).join('')}
    ${stuck ? stuckCard(stuck) : tip ? `<button class="row card" data-act="practise" data-k="${tip.key}">${icon('tabLearn')}<span class="grow"><strong>Practise ${inText(tip.key)}</strong><span>It’s needed ${tip.n} hints so far</span></span><span class="end">Go</span></button>` : ''}
    <div class="stack">${buttons.join('')}<div class="duo">${replays.some((x) => x.id === g.id) ? btn('replay', 'Watch it back', 0, `data-id="${g.id}" data-from="result"`) : ''}${kind === 'tour' && g.lesson === 'rules' && !g.revealed ? btn('shareFirst', 'Share') : ''}${btn('quit', 'Done')}</div></div></div>`);
  if (big) fx.countUp($('.time'), g.t, fmt);
  if (grand() && !g.revealed && animated()) fx.rain(sheet);
}

// ---- hints

/** The word they've chosen, or whichever is easiest to spot next. */
function openHint() {
  if (paused || g.done) return;
  hideToast();
  sel = []; anchor = cursor = -1; bad = null;
  const chosen = picked >= 0 && !g.found[picked], i = chosen ? picked : easiest(g.p, g.found), { w } = g.p.words[i];
  hint = { stage: 0, i, key: tactic(g.p, i, g.found), area: patch(g.p, i), title: 'Look here', text: `${!secretive() || g.told[i] ? w : chosen ? 'The one you picked' : 'One of the words'} starts somewhere in this patch.` };
  // Asked again about the same word: carry on from where they got to.
  if (g.told[i]) (g.told[i] === 2 ? showSteps : nameIt)();
  guard(); saveGame(); paint();
}
/** The first look is free. Naming the word or showing it counts, once per word. */
function spend(stage) {
  const { i } = hint, before = g.told[i];
  hint.stage = stage;
  g.told[i] = Math.max(before || 0, stage);
  // The steps talk about left, right, up and down, so the grid has to be the right way up.
  if (g.turn) face(0, true);
  if (before) return;
  g.hints++;
  if (g.kind !== 'tour' && g.kind !== 'practice') { const key = skillFor(g.p, i); asked(coach, key); save('coach', coach); (g.asked ||= {})[key] = 1; }
  saveGame();
}
function nameIt() {
  spend(1);
  Object.assign(hint, { title: g.p.words[hint.i].w, text: tell(g.p, hint.i, g.found, hint.key) });
}
/** Plays the explanation scene by scene. Buttons take over from the timer. */
function showSteps() {
  spend(2);
  Object.assign(hint, { title: g.p.words[hint.i].w, at: 0, scenes: explain(g.p, hint.i, g.found, hint.key), auto: animated() });
}
function queueScene() {
  clearTimeout(hint.timer);
  if (!hint.auto || hint.at >= hint.scenes.length - 1) return;
  const mine = hint, s = hint.scenes[hint.at];
  mine.timer = setTimeout(() => {
    if (hint !== mine || !mine.auto) return;
    if (!document.hidden && !paused) mine.at++;
    paint();
  }, 1300 + s.say.length * 34);
}
function moveScene(to) {
  hint.auto = false;
  hint.at = Math.max(0, Math.min(hint.scenes.length - 1, to));
  paint();
}
function paintHint() {
  const two = !!hint.scenes, box = $('#hintbox'), last = two && hint.at === hint.scenes.length - 1, focused = box.contains(document.activeElement) ? document.activeElement.dataset.act : null;
  const btn = (act, text, main = true) => `<button class="btn ${main ? 'primary' : ''}" data-act="${act}" ${hint.k ? `data-k="${hint.k}"` : ''}>${text}</button>`;
  box.innerHTML = `<div class="hint-text">${view === 'watch' ? '' : `<div class="hint-head"><h2>${hint.title}</h2><button class="icon-btn" data-act="hintClose" aria-label="Close">${icon('close')}</button></div>`}<p aria-live="polite">${two ? hint.scenes[hint.at].say : hint.text}</p></div>
    ${two && hint.scenes.length > 1 ? `<div class="player"><button class="icon-btn" data-act="sceneBack" aria-label="Previous step" ${hint.at ? '' : 'disabled'}>${icon('back')}</button>
      <span class="num">Step ${hint.at + 1} of ${hint.scenes.length}</span>
      ${last ? `<button class="icon-btn" data-act="sceneReplay" aria-label="Play again">${icon('undo')}</button>` : `<button class="icon-btn flip" data-act="sceneNext" aria-label="Next step">${icon('back')}</button>`}</div>` : ''}
    ${hint.stage === 0 ? `<div class="duo">${btn('hintName', 'Name it', false)}${btn('hintMore', 'Show me how')}</div>` : !two ? btn('hintMore', 'Show me how') : btn(hint.go || 'hintApply', hint.act || 'Mark it for me')}`;
  if (focused) (box.querySelector(`[data-act="${focused}"]:not(:disabled)`) || box.querySelector('.player button:not(:disabled)'))?.focus({ preventScroll: true });
  if (two) queueScene();
}
const applyHint = () => { const { i } = hint; hint = null; findWord(i, null, true); };

// ---- the guided lessons

let slip = ''; // why the last swipe in a lesson wasn't it

/** Where the lesson has got to, if there is one. `move` takes it on if they've done what it asked. */
function stopNow(move) {
  if (g?.tour == null) return null;
  const { stops } = LESSONS[g.lesson];
  if (move) guideOn(stops);
  return stops[g.tour];
}
const wordAt = (w) => g.p.words.findIndex((x) => x.w === w);
/** Is the lesson asking for something or explaining it? Then the rest of the screen isn't theirs yet. */
const led = () => { const s = view === 'game' && !g.done && stopNow(); return !!s && !s.done && !s.end; };
function guideOn(stops) {
  while (stops[g.tour].done?.(g, { pick: picked, hint, mode })) { g.tour++; saveGame(); }
  const s = stops[g.tour], box = $('#guide');
  if (box._stop !== g.tour) { box._stop = g.tour; slip = ''; if (!s.done) picked = s.find ? wordAt(s.find) : -1; }
  const right = !!s.find && !!g.found[wordAt(s.find)], say = right ? s.yes : slip || s.say;
  if (box._say === say) return;
  box._say = say;
  // The words stay put and only change, so that screen readers read each one out.
  box.firstChild || (box.innerHTML = '<p aria-live="polite"></p><div class="player"><button class="text-btn" data-act="tourEnd">Skip</button><span class="num"></span><button class="btn small primary"></button></div>');
  $('p', box).textContent = say;
  $('.num', box).textContent = `${g.tour + 1} of ${stops.length}`;
  $('.text-btn', box).style.visibility = s.end ? 'hidden' : '';
  const next = $('.primary', box);
  next.dataset.act = s.end ? 'tourEnd' : 'tourNext'; next.textContent = s.end ? s.go : 'Next';
  next.style.visibility = s.end || right || (!s.find && !s.done) ? '' : 'hidden';
  box.classList.toggle('yes', right);
}
/** A swipe made while a lesson wants a certain word. Anything else gets a reason. */
function answer(s, i, cells) {
  const want = wordAt(s.find), w = s.find, end = w[w.length - 1];
  if (g.found[want]) return paint();
  if (i === want) { slip = ''; return findWord(i, cells); }
  const got = spelt(cells);
  slip = i >= 0 ? `That’s ${g.p.words[i].w}, well spotted! We’ll come to that one. For now, find ${w}.`
    : w.startsWith(got) ? `Nearly. Don’t stop at the ${got[got.length - 1]}. Slide all the way to the ${end}.`
      : `That says ${got}. You’re after ${list([...w])}, ${g.type === 'bendy' ? 'one letter at a time' : 'in one straight line'}.`;
  miss(cells);
}

// ---- watching a technique, from the Learn page

function openWatch(key) {
  g = demo(generatePractice(key, 'learn'), { watch: key });
  go('watch');
}
function viewWatch() {
  app.innerHTML = `<div class="game">${backBar(skillById(g.watch).name)}${boardWrap()}<div class="controls" id="controls"><div class="hintbox" id="hintbox"></div></div></div>`;
  bindBoard();
  $('#sub').textContent = 'A worked example';
  hint = { stage: 2, scenes: example(g.p, g.watch).scenes, at: 0, auto: animated(), act: 'Practise this', go: 'practise', k: g.watch };
  sel = []; anchor = cursor = fresh = -1; bad = lit = null;
  paint();
}

// ---- watching a finished game back

function openReplay(id, from = 'home', back = from === 'result' && won) {
  const game = replays.find((x) => x.id === id);
  if (!game) return;
  closeSheet();
  film = { game, from, won: back, at: 0, bad: null, playing: animated(), stops: stuckMoments(game.log), seen: new Set(), pace: Math.max(350, Math.min(900, 20000 / game.log.length)) };
  g = demo(game.p);
  go('replay');
}
/** From a replay that was opened on the winning page, back to that page. */
function backToResult() {
  const { from, won: back } = film;
  if (back.daily) { go(from); return dailyResult(...back.daily); }
  won = back; g = won.game; sel = []; anchor = cursor = fresh = -1;
  go('game');
  resultSheet(won.text, won.got);
}
function viewReplay() {
  const { game, stops } = film, pc = (x) => `${Math.min(100, (x / Math.max(1, game.t)) * 100).toFixed(2)}%`;
  app.innerHTML = `<div class="game">${backBar(esc(game.p.title || 'Your puzzle'), '<span class="clock num" id="film-clock"></span>')}
  ${boardWrap()}
  <div class="controls" id="controls"><div class="film" id="film"><div class="say" id="film-say" aria-live="polite"></div>
    <div class="track" id="track" role="slider" tabindex="0" aria-label="Point in the game" aria-valuemin="0" aria-valuemax="${game.log.length}"><i class="rail"></i>${stops.map((x) => `<i class="slow" style="left:${pc(x.from)};width:${pc(x.wait)}"></i>`).join('')}<i class="fill"></i><i class="knob"></i></div>
    <div class="player"><button class="icon-btn" data-act="filmBack" aria-label="Previous move">${icon('back')}</button><button class="icon-btn big" data-act="filmPlay" id="film-play"></button><button class="icon-btn flip" data-act="filmNext" aria-label="Next move">${icon('back')}</button></div>
    ${stops.length ? `<div class="chips">${stops.map((x) => `<button class="btn small" data-act="filmStop" data-n="${x.at}" aria-label="Stuck at ${fmt(x.from)} for ${fmt(x.wait)}">Stuck ${fmt(x.wait)}</button>`).join('')}</div>` : ''}</div>
    <div class="hintbox" id="hintbox" hidden></div></div></div>`;
  bindBoard();
  $('#sub').textContent = `Finished in ${fmt(game.t)}`;
  const track = $('#track'), to = (e) => { const b = track.getBoundingClientRect(), x = (e.clientX - b.left) / b.width; film.playing = false; seek(x > 0.98 ? game.log.length : game.log.filter((l) => l[0] <= x * game.t).length); };
  track.onpointerdown = (e) => { try { track.setPointerCapture(e.pointerId); } catch {} to(e); track.onpointermove = to; };
  track.onpointerup = track.onpointercancel = () => { track.onpointermove = null; };
  sel = []; anchor = cursor = -1;
  seek(0);
}
function seek(n) {
  const { game } = film, { log } = game;
  film.at = n = Math.max(0, Math.min(log.length, n));
  const past = log.slice(0, n), last = past.at(-1);
  g.order = past.filter((l) => l[1] >= 0).map((l) => l[1]);
  g.found = game.p.words.map((_, i) => (g.order.includes(i) ? game.found[i] : 0));
  g.t = n === log.length ? game.t : last ? last[0] : 0;
  fresh = last?.[1] ?? -1;
  film.bad = last && last[1] < 0 ? B.between(last[2], last[3]) || [last[2], last[3]] : null;
  // Playing stops at each sticking point, so there's time to look.
  if (film.playing && film.stops.some((x) => x.at === n) && !film.seen.has(n)) { film.playing = false; film.seen.add(n); }
  if (n === log.length) film.playing = false;
  paint(); roll();
}
function roll() {
  const mine = film;
  clearTimeout(mine.timer);
  if (mine.playing) mine.timer = setTimeout(() => { if (film !== mine) return; if (document.hidden || hint) roll(); else seek(mine.at + 1); }, mine.pace);
}
function paintFilm() {
  const { game, at, stops, playing } = film, n = game.log.length, stop = stops.find((x) => x.at === at), pc = `${(g.t / Math.max(1, game.t)) * 100}%`, { words, cols } = game.p;
  $('#film').hidden = !!hint;
  $('#film-clock').textContent = fmt(g.t);
  const [, i, how] = game.log[at - 1] || [], way = i >= 0 && game.type !== 'bendy' ? HEADING[dirOf(game.found[i], cols)] : '';
  $('#film-say').innerHTML = stop ? `<p>You were stuck here for ${fmt(stop.wait)}${stop.hinted ? ', then took a hint' : ''}. The one you found next was <strong>${words[stop.i].w}</strong>.</p><button class="btn small primary" data-act="filmShow">Show me</button>`
    : `<p>${!at ? stops.length ? 'The shaded parts of the bar are where you got stuck.' : 'No long pauses in this one.' : at === n ? `${words[i].w}, and that’s the lot, in ${fmt(game.t)}.`
      : i < 0 ? 'A wrong swipe.' : `${words[i].w}${way ? `, ${way}` : ''}${how & 1 ? ', from a hint' : how & 4 ? ', with the spotlight' : ''}.`}</p>${at === n && film.won ? '<button class="btn small primary" data-act="leave">See your result</button>' : ''}`;
  const play = $('#film-play'), again = at === n;
  if (play._s !== `${playing}${again}`) { play._s = `${playing}${again}`; play.innerHTML = icon(playing ? 'pause' : again ? 'undo' : 'play'); play.setAttribute('aria-label', playing ? 'Pause' : again ? 'Play again' : 'Play'); }
  $('#track').setAttribute('aria-valuenow', at); $('#track').setAttribute('aria-valuetext', fmt(g.t));
  $('#track .fill').style.width = $('#track .knob').style.left = pc;
}
function showStuck() {
  const { i } = film.stops.find((x) => x.at === film.at);
  film.playing = false; film.bad = null;
  hint = { stage: 2, i, scenes: explain(g.p, i, g.found), at: 0, auto: animated(), title: g.p.words[i].w, act: 'Back to the replay', go: 'hintClose' };
  guard(); paint();
}

// ---- timer, pause, wake lock

const running = () => view === 'game' && g && !g.done && !paused && !document.hidden && !sheetOpen() && performance.now() > clockFrom;
let lastTick = performance.now(), ticks = 0;
setInterval(() => {
  const now = performance.now(), dt = (now - lastTick) / 1000;
  lastTick = now;
  if (!running()) return;
  g.t += Math.min(dt, 2);
  tickLabel();
  if (++ticks % 20 === 0) saveGame();
}, 500);
/** The line under the title: how far you are, and how far the ghost was by now. For a boss, its health. */
function race() {
  const el = $('#race'), boss = g.kind === 'boss';
  if (!el) return;
  el.hidden = g.done || !(boss || (g.ghost && S.ghost && S.timer));
  if (el.hidden) return;
  const me = filled(g), them = boss ? 100 - me : Math.round(rewards.ghostAt(g.ghost, g.t) * 1000) / 10, key = `${me} ${them}`;
  if (el._s === key) return;
  el._s = key;
  el.style.setProperty('--me', `${boss ? them : me}%`); el.style.setProperty('--them', `${them}%`);
  el.setAttribute('aria-label', boss ? `${them}% health left` : `You’ve found ${me}%. ${g.ghost.friend ? 'Your friend' : 'Your best game'} was at ${Math.round(them)}% by now.`);
}
function tickLabel() {
  race();
  const c = $('#clock');
  if (!c || c.hidden) return;
  const s = fmt(g.t);
  if (c._s === s + paused) return;
  c._s = s + paused;
  c.innerHTML = `${s}${icon(paused ? 'play' : 'pause')}`;
  c.setAttribute('aria-label', `${paused ? 'Resume' : 'Pause'}, ${s} played`);
}
function togglePause() { if (g.done) return; paused = !paused; if (paused) { hint = null; sel = []; anchor = -1; } saveGame(); paint(); }
let wake = null;
async function keepAwake() { if (S.awake && view === 'game' && !document.hidden) try { wake = await navigator.wakeLock?.request('screen'); } catch {} }
function releaseWake() { wake?.release?.().catch(() => {}); wake = null; }
document.addEventListener('visibilitychange', () => {
  if (view === 'game' && g) {
    if (document.hidden) { saveGame(); if (!g.done) { paused = true; paint(); } } else keepAwake();
  }
  if (!document.hidden && view === 'home') render();
});
addEventListener('pagehide', () => view === 'game' && saveGame());

// -------------------------------------------------- your own words, and paper

const LEAST = 4, MOST = 24; // sides of a grid from paper
/** Capital letters only. Accents come off, and spaces close up. */
const plain = (s) => String(s).normalize('NFD').toUpperCase().replace(/[^A-Z]/g, '');
const readWords = (s) => [...new Set(String(s).split(/[\n,;\t]+/).map(plain).filter(Boolean))].slice(0, 60);
const sizeUp = (d, rows, cols) => { const old = d.cells, was = d.cols; d.cells = Array.from({ length: rows * cols }, (_, i) => { const r = (i / cols) | 0, c = i % cols; return c < was && r * was + c < old.length ? old[r * was + c] : ''; }); Object.assign(d, { rows, cols, unsure: new Set() }); };
function startDraft(from = {}) {
  draft = { paper: true, rows: 12, cols: 12, cells: new Array(144).fill(''), title: '', words: '', ...from, unsure: new Set(from.unsure) };
  cursor = from.unsure?.[0] ?? 0;
  go('create');
}
let picker = null;
function pickPhoto() {
  picker = document.createElement('input');
  picker.type = 'file'; picker.accept = 'image/*';
  picker.onchange = () => { const [file] = picker.files; picker = null; if (file) readPhoto(file); };
  picker.oncancel = () => { picker = null; };
  picker.click();
}
/** Reads a page in the background, so the screen doesn't freeze. */
function scan(image) {
  return new Promise((ok, no) => {
    const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    w.onmessage = (e) => { w.terminate(); ok(e.data); };
    w.onerror = (e) => { w.terminate(); no(e); };
    w.postMessage(image);
  }).catch(async () => (await import('./scan.js')).scan(image));
}
/** Reads a printed puzzle. The picture is only ever looked at here, on the device. */
function readPhoto(file) {
  loading('Reading the letters', async () => {
    const src = URL.createObjectURL(file), img = new Image();
    try {
      img.src = src;
      await img.decode();
      const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      const x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(img, 0, 0, c.width, c.height);
      const { data, width, height } = x.getImageData(0, 0, c.width, c.height);
      return { got: await scan({ data, width, height }) };
    } catch (e) { console.warn(e); return {}; } finally { URL.revokeObjectURL(src); }
  }, ({ got }) => {
    if (!got) return openSheet(`<h2>Couldn’t read that one</h2><p>It works best with a printed grid that hasn’t been written on.</p><ul class="tips"><li>Lay the page flat, in even light.</li><li>Fill the picture with the grid of letters, and leave the word list out.</li><li>Hold still until it’s in focus.</li></ul><div class="stack"><button class="btn primary" data-act="scan">Try another photo</button><button class="btn" data-act="create">Enter it by hand</button></div>`);
    startDraft(got);
    toast(`Read ${got.rows} rows of ${got.cols}. Check them against the page${got.unsure.length ? ', starting with the outlined ones' : ''}.`, null, 6000);
  });
}
const KEYS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
function viewCreate() {
  const step = (n, name, v) => `<div class="stepper"><button class="icon-btn" data-act="draftSize" data-k="${n}" data-n="-1" aria-label="One ${n === 'rows' ? 'row' : 'column'} fewer" ${v <= LEAST ? 'disabled' : ''}>−</button><span><b class="num">${v}</b> ${name}</span><button class="icon-btn" data-act="draftSize" data-k="${n}" data-n="1" aria-label="One ${n === 'rows' ? 'row' : 'column'} more" ${v >= MOST ? 'disabled' : ''}>+</button></div>`;
  g = demo({ type: 'classic', rows: draft.rows, cols: draft.cols, grid: '', words: [] });
  app.innerHTML = `<div class="game create"><header class="bar"><button class="icon-btn" data-act="go" data-v="choose" aria-label="Back">${icon('back')}</button>
    <div class="title"><strong>From paper</strong><span id="sub"></span></div><button class="icon-btn" data-act="scan" aria-label="Scan from a photo">${icon('camera')}</button><button class="text-btn" data-act="draftPaste">Paste</button><button class="text-btn" data-act="draftClear">Clear</button></header>
  ${boardWrap()}
  <div class="controls"><div class="duo">${step('rows', 'rows', draft.rows)}${step('cols', 'across', draft.cols)}</div>
    <div class="qwerty">${KEYS.map((r, k) => `<div>${[...r].map((c) => `<button class="key" data-act="key" data-d="${c}">${c}</button>`).join('')}${k === 2 ? `<button class="key wide" data-act="key" data-d="" aria-label="Blank, and go back one">${icon('back')}</button>` : ''}</div>`).join('')}</div>
    <button class="btn primary" data-act="draftNext">Next: the words</button></div></div>`;
  B.bind({ ready(i) { cursor = i; paintDraft(); return false; }, swipe() {}, done() {} });
  paintDraft();
}
function paintDraft() {
  B.paint({ letters: draft.cells, cursor, unsure: draft.unsure, pen: 'fill' });
  const blank = draft.cells.filter((c) => !c).length;
  $('#sub').textContent = draft.unsure.size ? `${draft.unsure.size} to check` : blank ? `${blank} left to fill in` : 'All filled in';
}
function draftKey(c) {
  const n = draft.cells.length;
  if (!c) { if (!draft.cells[cursor]) cursor = (cursor + n - 1) % n; draft.cells[cursor] = ''; draft.unsure.delete(cursor); }
  else { draft.cells[cursor] = c; draft.unsure.delete(cursor); cursor = (cursor + 1) % n; }
  buzz(8); paintDraft();
}
/** Rows of letters, then maybe the words underneath. */
function readPage(text) {
  const lines = String(text).split(/\r?\n/), at = lines.findIndex((l, k) => plain(l).length >= LEAST && [1, 2, 3].every((d) => plain(lines[k + d] || '').length === plain(l).length));
  if (at < 0) return null;
  const cols = plain(lines[at]).length, rows = [];
  while (rows.length < MOST && plain(lines[at + rows.length] || '').length === cols) rows.push(plain(lines[at + rows.length]));
  return cols > MOST ? null : { rows: rows.length, cols, cells: [...rows.join('')], words: readWords([...lines.slice(0, at), ...lines.slice(at + rows.length)].join('\n')).filter((w) => w.length > 1).join('\n') };
}

/** The words themselves: for one they're making up, or to go with a grid from paper. */
function viewOwn() {
  const { paper } = draft;
  app.innerHTML = `<header class="bar"><button class="icon-btn" data-act="go" data-v="${paper ? 'create' : 'choose'}" aria-label="Back">${icon('back')}</button><div class="title"><strong>${paper ? 'The words' : 'Make a word search'}</strong></div></header>
  <form class="own" id="own"><label for="own-title">Name</label><input id="own-title" maxlength="40" autocomplete="off" placeholder="${paper ? 'Sunday paper' : 'Grandad’s birthday'}">
    <label for="own-words">Words <small id="own-count"></small></label><textarea id="own-words" rows="9" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="One to a line, or with commas between"></textarea>
    ${paper ? '' : `<h3 id="own-level">Difficulty</h3><div class="seg many" role="group" aria-labelledby="own-level">${LEVELS.map((l) => `<button type="button" data-act="ownLevel" data-v="${l.id}" aria-pressed="${draft.level === l.id}">${l.name}</button>`).join('')}</div><p class="hintline" id="own-blurb">${levelById(draft.level).blurb}</p>`}
    <div class="stack"><button class="btn primary" type="button" data-act="ownPlay">${paper ? 'Find them and play' : 'Play it'}</button>${paper ? '' : '<button class="btn" type="button" data-act="ownSend">Send it to someone</button>'}</div>
    <p class="hintline">${paper ? 'We’ll check each word is in the grid before you start.' : 'Spaces, accents and hyphens are left out, so ICE CREAM goes in as ICECREAM. The link holds the whole puzzle, so nothing is stored anywhere.'}</p></form>`;
  const title = $('#own-title'), words = $('#own-words'), tally = () => { const n = readWords(words.value).length; $('#own-count').textContent = n ? plural(n, 'word') : ''; };
  title.value = draft.title; words.value = draft.words; tally();
  $('#own').onsubmit = (e) => e.preventDefault();
  $('#own').oninput = () => { draft.title = title.value; draft.words = words.value; tally(); if (!paper) { prefs.own = { title: draft.title, words: draft.words, level: draft.level }; savePrefs(); } };
}
/** Makes the puzzle they've described, or says what's in the way. */
function makeOwn(then) {
  const all = readWords(draft.words), odd = all.filter((w) => w.length < 3 || w.length > 15), words = all.filter((w) => !odd.includes(w));
  if (words.length < 2) return toast(odd.length ? `Words need to be 3 to 15 letters long. ${odd[0]} isn’t.` : 'Put in at least two words first.', null, 5000);
  loading('Making a puzzle', () => ({ p: fromWords({ title: draft.title.trim() || 'Your puzzle', words, level: draft.level, seed: newSeed() }) }), ({ p }) => {
    if (!p) return toast('Those won’t all fit. Try fewer words, or shorter ones.', null, 5000);
    const out = [...odd, ...words.filter((w) => !p.words.some((x) => x.w === w))];
    then(p);
    if (out.length) toast(`Left out ${list(out)}. ${odd.length ? 'Words need 3 to 15 letters.' : 'Each one is hidden inside another word.'}`, null, 6000);
  });
}
/** A puzzle from paper. Any word that isn't there is probably a letter read wrongly. */
function playPaper() {
  const words = readWords(draft.words).filter((w) => w.length > 1);
  if (!words.length) return toast('Put in the words you have to find first.');
  const { p, missing } = fromPaper({ title: draft.title.trim() || 'From paper', rows: draft.rows, cols: draft.cols, grid: draft.cells.map((c) => c || '.').join(''), words });
  const play = () => openGame(p, { kind: 'custom' });
  if (!missing.length) { play(); return toast(p.words.length === 1 ? 'It’s in there.' : `All ${p.words.length} are in there.`); }
  openSheet(`<h2>${missing.length === 1 ? 'One word isn’t' : `${missing.length} words aren’t`} in the grid</h2><p>${list(missing)}. Check ${missing.length === 1 ? 'its' : 'their'} spelling, and check the letters against the page.</p><div class="stack"><button class="btn primary" data-act="fixLetters">Check the letters</button><button class="btn" data-act="closeSheet">Check the words</button>${p.words.length ? '<button class="btn" id="yes">Play without</button>' : ''}</div>`);
  if (p.words.length) $('#yes').onclick = () => { closeSheet(); play(); };
}

// ------------------------------------------------------------------ sharing

const baseURL = () => location.origin + location.pathname.replace(/index\.html$/, '');
async function share(text, url = '') {
  if (navigator.share) { try { await navigator.share(url ? { text, url } : { text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(`${text} ${url}`.trim()); toast('Copied. Paste it anywhere.'); } catch { toast('Sharing isn’t available in this browser.'); }
}
/** One square for each word, in the order they were found. */
function emojiGrid(m) {
  const n = m.length, w = [3, 4, 5, 6].find((x) => n % x === 0 && n / x <= x) || 5, sq = m.map((x) => (x & 2 ? '🟥' : x & 1 ? '🟨' : x & 4 ? '🟦' : '🟩'));
  return Array.from({ length: Math.ceil(n / w) }, (_, r) => sq.slice(r * w, r * w + w).join('')).join('\n');
}
const scoreLine = ({ m, h, p, streak = 0 }) => [m ? `❌ ${m}` : '', h ? `💡 ${h}` : '', p ? `🟦 Spotlight${m || h ? '' : ', no slips, no hints'}` : !m && !h ? '✨ No slips, no hints' : '', streak > 1 ? `🔥 ${streak}` : ''].filter(Boolean).join('  ');
/** Spoiler-free: no words, and nothing about where they were. */
function resultText({ title, name, level, type, t, m, h, p, marks: how, streak = 0, dare = '' }, url) {
  return [title, `${name ? `${name}: ` : ''}${level ? `${grade(level, type)} in ` : ''}${fmt(t)}`,
    scoreLine({ m, h, p, streak }),
    ...(how?.length ? ['', emojiGrid(how), ''] : ['']), ...(dare ? [dare] : []), url].join('\n');
}
const dayTitle = (k) => `${NAME} Daily, ${shortDay(k)}`;
const dailyLink = (k, type, level) => `${baseURL()}#daily=${k}.${level}${type === 'classic' ? '' : `.${type}`}`;
/** Several from one day: each type, then a digit for each of its levels. `#daily=2027-01-05.all.emoji123-mini1` */
const dayLink = (k, list) => `${baseURL()}#daily=${k}.all.${TYPES.map((v) => [v.id, list.filter((x) => x.type === v.id).map((x) => LEVELS.findIndex((l) => l.id === x.level)).join('')]).filter((x) => x[1]).map((x) => x.join('')).join('-')}`;
const readDay = (text = '') => text.split('-').flatMap((part) => { const [, type, ns] = /^([a-z]+)(\d+)$/.exec(part) || []; return typeById(type) ? [...new Set(ns)].filter((n) => levelsFor(type).includes(LEVELS[n])).map((n) => ({ type, level: LEVELS[n].id })) : []; });
/** What a friend finished in a day, each one a tap away. */
function linkedDay(k, list) {
  if (!list.length) return go('daily');
  if (list.length === 1) return playDaily(k, list[0].type, list[0].level);
  // Behind it, the Daily page for the same day and type.
  prefs.type = list[0].type; savePrefs(); go('daily');
  const one = list.every((x) => x.type === list[0].type), title = k === dayKey() ? 'today' : `on ${shortDay(k)}`;
  openSheet(sheetHead(`${one && list[0].type !== 'classic' ? typeName(list[0].type) : 'Dailies'} ${title}`) + `<p>These are the exact games that were shared. They’re the same for everyone.</p><div class="list">${list.map(({ type, level }) => {
    const r = solvedOn(k, type, level), open = openDaily(k, type, level);
    return `<button class="row" data-act="playLinked" data-k="${k}" data-t="${type}" data-d="${level}">${dots(LEVELS.findIndex((l) => l.id === level) + 1)}<span class="grow"><strong>${grade(level, type)}</strong></span><span class="end num">${r ? fmt(r.t) : open ? progress(open) : 'Play'}</span></button>`; }).join('')}</div>`);
}
function shareDaily(k, type, level) {
  const r = solvedOn(k, type, level);
  if (r) share(resultText({ title: dayTitle(k), level, type, t: r.t, m: r.m, h: r.h, p: r.p, marks: r.marks, streak: r.on ? streaks().now : 0 }, dailyLink(k, type, level)));
}
/** Three results in one message. Each has its own number of words, so their grids go one under another. */
function shareHat(k, type) {
  const st = streaks().now;
  share([`${NAME} Hat-trick 🎩 ${shortDay(k)}`, ...(type === 'classic' ? [] : [typeName(type)]), ...(st > 1 && k === dayKey() ? [`🔥 ${st}`] : []), ...rewards.HAT.flatMap((d) => { const r = solvedOn(k, type, d); return ['', `${levelById(d).name} ${fmt(r.t)}`, emojiGrid(r.marks)]; }), '', dayLink(k, rewards.HAT.map((level) => ({ type, level })))].join('\n'));
}
/** One result shares in full. Several share as a list. */
function shareDay(k) {
  const all = TYPES.flatMap((v) => levelsFor(v.id).map((l) => ({ v, l, r: solvedOn(k, v.id, l.id) }))).filter((x) => x.r);
  if (all.length < 2) return all[0] && shareDaily(k, all[0].v.id, all[0].l.id);
  const st = all.some((x) => x.r.on) ? streaks().now : 0;
  share([dayTitle(k), ...all.map(({ v, l, r }) => `${grade(l.id, v.id)} ${fmt(r.t)} ${[r.m ? `❌ ${r.m}` : '', r.h ? `💡 ${r.h}` : '', r.p ? '🟦' : ''].filter(Boolean).join(' ') || '✨'}`), ...(st > 1 ? [`🔥 ${st}`] : []), dayLink(k, all.map(({ v, l }) => ({ type: v.id, level: l.id })))].join('\n'));
}
const pack = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unpack = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
/** Made-up puzzles go in the link whole. The rest only need what they were made from. */
function puzzleLink(x, extra = '') {
  if (x.kind === 'daily') return dailyLink(x.date, x.type, x.level);
  if (x.kind === 'boss') return `${baseURL()}#boss=${x.date}`;
  return `${baseURL()}#${madeFrom(x.p)}${extra}`;
}
const madeFrom = (p) => (p.theme ? `p=${[p.type, p.level, p.seed, p.theme, p.gen || 1].join('.')}` : `own=${pack(JSON.stringify([p.title, p.rows, p.cols, p.grid, p.words.map((w) => w.w).join(' '), p.level]))}`);
function shareResult() {
  if (g.kind === 'daily') return shareDaily(g.date, g.type, g.level);
  if (g.kind === 'boss') return shareBoss(g.date);
  const t = Math.floor(g.t), mine = { name: g.p.title, level: g.theme && g.level, type: g.type, t, m: g.mistakes, h: g.hints, p: g.usedSpot, marks: marksOf(g.log) };
  if (g.beat) return share(resultText({ ...mine, title: t < g.beat.t ? `I beat your ${fmt(g.beat.t)}! 🏆` : t === g.beat.t ? 'Dead heat! 🤝' : `Your ${fmt(g.beat.t)} still wins 👏` }, puzzleLink(g)));
  dare(mine, g);
}
/** A result with the puzzle to try, if there's still a copy of it. */
function dare(r, x, q = x && madeFrom(x.p)) {
  const pace = x ? rewards.packPace(rewards.paceOf({ log: x.log, t: Math.max(1, r.t) })) : '';
  share(resultText({ ...r, title: NAME, dare: q && 'Can you beat that?' }, q ? `${baseURL()}#${q}&c=${Math.max(1, r.t)}.${r.h}${pace ? `.${pace}` : ''}` : baseURL()));
}
/** One of the recent games on the Stats page. */
function shareRecord(r) {
  if (r.k && solvedOn(r.k, r.v, r.d)) return shareDaily(r.k, r.v, r.d);
  if (r.boss && bosses[r.boss]) return shareBoss(r.boss);
  dare({ name: nameOf(r), level: r.d, type: r.v, t: r.t, m: r.m, h: r.h, p: r.p, marks: [...r.b].map(Number) }, replays.find((x) => x.id === r.id), r.q);
}
/** A friend's puzzle, with their time to beat. The clock waits until you're ready. */
function challenge(p, beat) {
  const open = games.find((x) => x.beat && x.p.grid === p.grid);
  if (open) { g = open; return enterGame(); }
  openSheet(`<h2>Can you beat ${fmt(beat.t)}?</h2><p>A friend finished ${p.theme ? `this ${grade(p.level, p.type)}, ` : ''}“${esc(p.title)}”, in ${fmt(beat.t)}${beat.h ? `, with ${plural(beat.h, 'hint')}` : ' with no hints'}. Your clock starts when you do.</p><div class="stack"><button class="btn primary" id="yes">Start the clock</button><button class="btn" data-act="closeSheet">Not now</button></div>`);
  $('#yes').onclick = () => { closeSheet(); openGame(p, { kind: 'challenge', beat }); };
}
/** A made-up puzzle out of a link. Anything that isn't one comes back as null. */
function readOwn(s) {
  try {
    const [title, rows, cols, grid, words, level] = JSON.parse(unpack(s)), ok = (n) => Number.isInteger(n) && n >= LEAST && n <= MOST;
    if (!ok(rows) || !ok(cols) || typeof grid !== 'string' || !/^[A-Z.]+$/.test(grid) || grid.length !== rows * cols) return null;
    const { p } = fromPaper({ title: String(title).slice(0, 40), rows, cols, grid, words: String(words).split(' ').map(plain).filter((w) => w.length > 1).slice(0, 60) });
    if (levelById(level)) p.level = level;
    return p.words.length ? p : null;
  } catch { return null; }
}
const isDay = (k) => /^\d{4}-\d\d-\d\d$/.test(k) && dayKey(fromKey(k)) === k;
function readHash() {
  const h = location.hash.slice(1);
  if (!h) return;
  try { history.replaceState(null, '', baseURL()); } catch {}
  // On an iPhone links always open in the browser, where a score wouldn't reach the app.
  if (isIOS && !standalone() && /^(p|own|daily|boss)(=|$)/.test(h) && h !== 'daily') return whichWay(h);
  openLink(h);
}
/** Someone's link has opened in the browser. Play it here, or take it to the app? */
function whichWay(h) {
  const btn = (act, text, main) => `<button class="btn ${main ? 'primary' : ''}" id="${act}">${text}</button>`, app = prefs.links === 'app';
  const both = [btn('play-here', 'Play here', !app), btn('to-app', 'Copy for the app', app)];
  openSheet(`<h2>Where do you want to play?</h2><p>If you have the ${NAME} app, play it there so your score counts. The app and the browser keep separate scores.</p><div class="stack">${(app ? both.reverse() : both).join('')}</div>`);
  $('#play-here').onclick = () => { prefs.links = 'here'; savePrefs(); closeSheet(); openLink(h); };
  $('#to-app').onclick = async () => {
    if (!await copy(`${baseURL()}#${h}`)) return;
    prefs.links = 'app'; savePrefs();
    openSheet('<h2>Link copied</h2><ol class="tips"><li>Open <strong>' + NAME + '</strong> from your home screen.</li><li>Tap <strong>Open a copied link</strong>, at the bottom.</li><li>If your phone asks, tap <strong>Paste</strong>.</li></ol><div class="stack"><button class="btn primary" data-act="closeSheet">Got it</button></div>');
  };
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { toast('Your browser won’t let us copy that.'); return false; }
}
/** Opens whatever was copied, a link or scores, whichever button was tapped. */
async function pasteIn(missing) {
  let text;
  try { text = await navigator.clipboard.readText(); } catch { return toast('Your phone didn’t let us see what you copied. Try again, and tap Paste if it asks.', null, 6000); }
  const all = unpackScores(text);
  if (all) return addScores(all);
  const link = (text.match(/https?:\/\/\S+/g) || []).find((x) => x.startsWith(`${baseURL()}#`));
  if (!link) return toast(missing, null, 6000);
  closeSheet(); openLink(link.slice(link.indexOf('#') + 1).replace(/[).,]+$/, ''));
}
function addScores(theirs) {
  if (view === 'game') saveGame();
  const fresh = isNew() && !games.length, { data, added } = merge({ records, daily, badges, bosses, ghosts, coach, replays, games, prefs }, theirs);
  ({ records, daily, badges, bosses, ghosts, coach, replays, prefs } = data);
  // The game on screen stays the one that's saved.
  games = g && !g.done && view === 'game' ? [g, ...data.games.filter((x) => x.id !== g.id && !(x.kind === g.kind && g.date && x.date === g.date && x.type === g.type && x.level === g.level))] : data.games;
  if (fresh && theirs.settings) { // nothing's been set up here yet, so take their settings too
    for (const [k, v] of Object.entries(theirs.settings)) if (Object.hasOwn(DEFAULTS, k) && typeof v === typeof DEFAULTS[k] && /^\w*$/.test(v)) S[k] = v;
    saveSettings(); applyTheme();
  }
  let ok = true;
  for (const [k, v] of Object.entries({ records, daily, badges, bosses, ghosts, coach, replays, games, prefs })) ok = save(k, v) && ok;
  standing = standingNow();
  closeSheet(); render();
  const got = [added.results ? plural(added.results, 'result') : '', added.games ? plural(added.games, 'unfinished game') : ''].filter(Boolean).join(' and ');
  toast(!ok ? 'There isn’t enough room on this device to keep all of that.' : got ? `Added ${got}. Everything already here is still here.` : 'All of those scores are already here.', null, 6000);
}
function openLink(h) {
  if (h === 'daily') return go('daily');
  if (h === 'boss') return playBoss();
  if (h.startsWith('boss=')) { const k = h.slice(5), ok = isDay(k) && bossDay(fromKey(k)) === k; if (ok && k > dayKey()) toast('That boss hasn’t woken up yet.'); return ok && k <= dayKey() ? playBoss(k) : undefined; }
  if (h === 'continue') return games[0] && actions.resume({ id: games[0].id });
  const q = new URLSearchParams(h);
  if (q.has('learn')) {
    const k = Object.hasOwn(LESSONS, q.get('learn')) ? q.get('learn') : 'rules', open = games.find((x) => x.kind === 'tour' && x.lesson === k);
    return open ? actions.resume({ id: open.id }) : actions.tour({ k });
  }
  if (q.has('daily')) {
    const [k, level, type = 'classic'] = q.get('daily').split('.');
    const real = isDay(k);
    if (real && k <= dayKey() && (!level || typeById(level))) {
      day = k; month = new Date(fromKey(k).getFullYear(), fromKey(k).getMonth(), 1);
      if (level) { prefs.type = level; savePrefs(); }
      return go('daily');
    }
    if (real && level === 'all' && k <= dayKey()) {
      day = k; month = new Date(fromKey(k).getFullYear(), fromKey(k).getMonth(), 1);
      return linkedDay(k, readDay(type));
    }
    if (real && level === 'all') { go('daily'); return toast('That day hasn’t started here yet.'); }
    if (!real || !typeById(type) || !levelsFor(type).some((l) => l.id === level)) return go('daily');
    if (k > dayKey()) { go('daily'); return toast('That day hasn’t started here yet.'); }
    return playDaily(k, type, level);
  }
  const said = (q.get('c') || '').split('.'), [t, hints = 0] = said.map(Number), beat = t > 0 && t < 1e5 && { t: Math.floor(t), h: Math.min(999, Math.max(0, Math.floor(hints) || 0)), pace: rewards.unpackPace(said[2]) };
  const start = (p) => (beat ? challenge(p, beat) : openGame(p, { kind: 'custom' }));
  if (q.has('own')) { const p = readOwn(q.get('own')); return p ? start(p) : toast('That puzzle link is incomplete.'); }
  if (!q.has('p')) return;
  const [type, level, seed, theme, gen] = q.get('p').split('.');
  if (!typeById(type) || !levelsFor(type).some((l) => l.id === level) || !/^[\w-]{1,40}$/.test(seed || '')) return toast('That puzzle link is incomplete.');
  // Either end can be a version behind, and then it might not be the same puzzle.
  if (!(+gen >= 1 && +gen <= GEN) || !themesFor(type).some((x) => x.id === theme)) return toast(+gen <= GEN ? 'That link is from an older version, and that puzzle has gone.' : 'That link needs a newer version. Close this and open it again to update.', null, 6000);
  make({ type, level, seed, theme, gen: +gen }, start);
}
addEventListener('hashchange', readHash);

// ----------------------------------------------------------------- settings

const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const ua = navigator.userAgent;
/** How to install in this particular browser. */
function installSteps() {
  if (installEvent) return null;
  if (/FBAN|FBAV|Instagram|Snapchat|TikTok|musical_ly|Line\//.test(ua)) return ['Open this page’s menu and choose the option to open it in your browser.', `Then, in ${isIOS ? 'Safari' : 'Chrome'}, come back here for the next step.`];
  if (isIOS && !/CriOS|FxiOS|EdgiOS/.test(ua)) return ['Tap <strong>Share</strong>, the square with an arrow. If you can’t see it, tap <strong>•••</strong> first.', 'Scroll down and tap <strong>Add to Home Screen</strong>.', 'Tap <strong>Add</strong>, then open it from your home screen.'];
  if (isIOS) return ['Tap <strong>Share</strong> in the address bar or menu.', 'Tap <strong>Add to Home Screen</strong>. If it isn’t there, open this page in Safari instead.', 'Tap <strong>Add</strong>, then open it from your home screen.'];
  if (/Android/.test(ua)) return ['Open the browser menu, usually <strong>⋮</strong> or <strong>☰</strong>.', 'Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.', 'Confirm, then open it from your home screen.'];
  if (/Firefox/.test(ua)) return ['Open this page in Chrome or Edge.', 'Click the install icon at the end of the address bar.'];
  if (/Safari/.test(ua) && !/Chrome|Edg/.test(ua)) return ['Open the <strong>File</strong> menu.', 'Choose <strong>Add to Dock</strong>.'];
  return ['Click the install icon at the end of the address bar, or open the browser menu.', `Choose <strong>Install ${NAME}</strong>.`];
}
function installSheet() {
  const steps = installSteps(), saved = records.length || games.length;
  openSheet(sheetHead(`Install ${NAME}`) + `<p>Put it on your ${/Mobi|Android/.test(ua) || isIOS ? 'home screen' : 'computer'} and it opens full screen, like any other app, and works with no signal.</p>
    ${steps ? `<ol class="tips">${steps.map((s) => `<li>${s}</li>`).join('')}</ol>` : ''}
    ${isIOS ? `<p class="hintline">Open it once while you’re online so it can save itself for offline play.${saved ? ' The installed app starts fresh. To bring your scores, copy them here, then tap Bring my scores in the app.' : ''}</p>${saved ? '<button class="btn wide" data-act="copyScores">Copy my scores</button>' : ''}` : ''}
    <div class="stack">${steps ? '' : '<button class="btn primary" data-act="install">Install</button>'}<button class="btn" data-act="closeSheet">${steps ? 'Got it' : 'Not now'}</button></div>`, () => { delete sheet.dataset.kind; });
  sheet.dataset.kind = 'install';
}
/** Asks by itself on the home screen, at most once a fortnight. */
function offerInstall() {
  if (standalone() || view !== 'home' || sheetOpen() || Date.now() - load('installAsked', 0) < 14 * 864e5) return;
  save('installAsked', Date.now());
  installSheet();
}
// ---- version

const VERSION_SAYS = {
  checking: 'Checking for a newer version…', latest: 'You’re on the latest version.', loading: 'A newer version is downloading.',
  ready: 'A newer version is ready. It goes in when you close this.',
  offline: 'You’re offline, so there’s no way to check for a newer version.', failed: 'Couldn’t check for a newer version. Try again in a moment.',
};
let askVersion = null; // set once the service worker is registered
const sayVersion = (state) => { const p = $('#version'); if (p) p.textContent = VERSION_SAYS[state]; };
/** Whether this is the installed app or a web page, and whether it would open with no signal. */
async function sayMode() {
  const own = standalone(), can = 'serviceWorker' in navigator && isSecureContext;
  // Ask the cache itself, because phones can clear it to free up space.
  const saved = offlineReady && await caches.match('js/app.js').then(Boolean, () => false), box = $('#mode');
  if (!box) return;
  const line = (ok, name, text) => `<li class="${ok ? 'ok' : ''}">${icon(ok ? 'tick' : 'close')}<span><strong>${name}</strong><span>${text}</span></span></li>`;
  box.innerHTML = (own ? line(1, 'Installed app', 'Running as its own app, not in a browser.') : line(0, 'Web page', 'Running in a browser. The app isn’t installed, or you didn’t open it from its icon.'))
    + (!can ? line(0, 'Won’t work offline', 'This browser can’t save it. Try Safari or Chrome.')
      : !saved ? line(0, 'Not ready for offline yet', 'Stay connected for a moment while it saves.')
        : own ? line(1, 'Works offline', 'Everything it needs is saved on this device.')
          : line(1, 'Works offline for now', 'Browsers clear out sites you haven’t opened in a while. Install it to keep it.'));
}
function aboutSheet() {
  openSheet(sheetHead(NAME) + `<p class="version"><strong>Version ${RELEASE.n}</strong><span>${fromKey(RELEASE.on).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}</span></p>
  <p class="hintline" id="version" role="status"></p>
  <ul class="mode" id="mode"></ul>${standalone() ? '' : '<button class="btn wide" data-act="install">Install the app</button>'}
  <h3>What’s new</h3><ul class="news">${RELEASE.news.map((x) => `<li>${x}</li>`).join('')}</ul>`);
  sayMode();
  if (askVersion) { sayVersion('checking'); askVersion().then(sayVersion); }
}

let offlineReady = false;
function settings() {
  const sw = (k, name, about = '') => `<button class="set" role="switch" aria-checked="${!!S[k]}" data-act="toggle" data-k="${k}"><span class="grow">${name}${about ? `<small>${about}</small>` : ''}</span><i class="switch"></i></button>`;
  const choose = (k, name, opts, about = '') => `<div class="set col"><span>${name}${about ? `<small>${about}</small>` : ''}</span><div class="seg" role="group" aria-label="${name}">${opts.map(([v, n]) => `<button data-act="pick" data-k="${k}" data-v="${v}" aria-pressed="${String(S[k]) === String(v)}">${n}</button>`).join('')}</div></div>`;
  /** A choice where some have to be won first. */
  const win = (k, name, opts) => `<div class="set col"><span>${name}</span><div class="seg ${opts.length > 4 ? 'many' : ''}" role="group" aria-label="${name}">${opts.map((v) => (owned(k, v) ? `<button data-act="pick" data-k="${k}" data-v="${v}" aria-pressed="${S[k] === v}">${upper(v)}</button>` : lockedBtn(`${k}:${v}`, upper(v)))).join('')}</div></div>`;
  const top = sheet.scrollTop, keep = sheet.dataset.kind === 'settings' && sheetOpen();
  openSheet(sheetHead('Settings') + `
  <h3>Slips</h3>${choose('errors', 'Wrong swipes', [['off', 'Don’t count'], ['count', 'Count them']], S.errors === 'off' ? 'Swipe as much as you like. Nothing is held against you.' : 'Swiping three letters or more that aren’t a word counts as a slip.')}
  ${S.errors === 'count' ? choose('limit', 'Limit', [[0, 'None'], [3, '3'], [5, '5'], [10, '10']]) : ''}${sw('near', 'Forgive near misses', 'Stopping one letter short or going one too far still counts as finding it.')}
  <h3>Word list</h3>${choose('got', 'Words I’ve found', [['strike', 'Cross off'], ['hide', 'Hide']])}${choose('order', 'Order', [['az', 'A to Z'], ['long', 'Longest first']], 'Clues, Emoji and Mystery stay in their own order, so it gives nothing away.')}${sw('spotDefault', 'Start with the spotlight on', 'You can switch it on or off in any game.')}
  <h3>Marking words</h3>${choose('pen', 'Mark words with', [['fill', 'Highlighter'], ['ring', 'Loop'], ['line', 'Line']])}${win('ink', 'Colours', ['bright', 'pastel', 'neon'])}${sw('rainbow', 'A new colour for each word')}${sw('fade', 'Fade letters I’ve used', 'Bendy always does this, because each letter is only used once.')}
  <h3>Appearance</h3>${choose('theme', 'Theme', [['auto', 'Auto'], ['day', 'Day'], ['paper', 'Paper'], ['night', 'Night'], ['black', 'Black']])}
  <div class="set col"><span>Pen colour</span><div class="inks" role="group" aria-label="Pen colour">${['blue', 'green', 'purple', 'pink', 'orange', 'red', 'teal', 'gold'].map((a) => (owned('accent', a) ? `<button data-act="pick" data-k="accent" data-v="${a}" data-accent="${a}" aria-pressed="${S.accent === a}" aria-label="${upper(a)}"><b>A</b></button>` : `<button data-act="locked" data-id="accent:${a}" data-accent="${a}" aria-label="${upper(a)}, locked">${icon('lock')}</button>`)).join('')}</div></div>
  ${choose('letters', 'Letter size', [['small', 'Small'], ['normal', 'Normal'], ['large', 'Large']])}${choose('lower', 'Letters', [[false, 'CAPITALS'], [true, 'small letters']])}${win('confetti', 'Confetti', ['paper', 'hearts', 'stars', 'snow', 'ghosts'])}${sw('motion', 'Animations')}
  <h3>Playing</h3>${sw('timer', 'Show the timer')}${sw('ghost', 'Race your best game', 'A ghost shows how far you’d got by now. Needs the timer.')}${sw('awake', 'Keep the screen on')}${navigator.vibrate ? sw('haptics', 'Vibrate') : ''}${sw('sounds', 'Sounds')}
  <h3>App and data</h3><div class="stack">${standalone() ? '' : '<button class="btn" data-act="install">Install the app</button>'}
  <div class="duo"><button class="btn" data-act="copyScores">Copy my scores</button><button class="btn" data-act="pasteScores">Paste my scores</button></div>
  <p class="hintline">The app and your browser keep separate scores. Copy them in one and paste them in the other. They’re added together, and nothing is wiped.</p>
  <button class="btn" data-act="backup">Save a backup</button><button class="btn" data-act="restore">Restore a backup</button><button class="btn danger" data-act="reset">Erase everything</button></div>
  <p class="hintline" id="offline">${offlineReady ? 'Ready to play offline.' : 'Not saved for offline play yet. Stay connected for a moment.'}</p>
  <p class="hintline">Games, stats, your own words and scanned photos stay on this device. Nothing is sent anywhere.</p>`, () => { delete sheet.dataset.kind; fresh = -1; render(); });
  sheet.dataset.kind = 'settings';
  if (keep) sheet.scrollTop = top;
}

// ------------------------------------------------------------------ actions

const actions = {
  go: (d) => go(d.v), settings, closeSheet,
  play: () => go('choose'),
  type: (d) => { prefs.type = d.v; savePrefs(); if (view === 'choose') return go('level'); render(); $(`[data-act=type][data-v=${d.v}]`)?.focus({ preventScroll: true }); },
  boss: () => playBoss(), bossAgain: (d) => { closeSheet(); playBoss(d.k, true); }, shareBoss: (d) => shareBoss(d.k), shareHat: (d) => shareHat(d.k, d.t),
  locked: (d) => { const u = rewards.UNLOCKS.find((x) => x.id === d.id); toast(`${u.name}: ${u.how[0].toLowerCase()}${u.how.slice(1)} to unlock ${d.id.startsWith('ink') ? 'them' : 'it'}.`); },
  seeStuck: (d) => { openReplay(g.id, 'result'); film.playing = false; seek(+d.n); },
  review: (d) => reviewSheet(+d.y || yearsPlayed(records)[0]), sharePoster, replayPoster: () => playPoster(),
  statType: (d) => { statType = d.v; render(); },
  themes: themeSheet,
  theme: (d) => { prefs.themes[bankOf(prefs.type)] = d.v; savePrefs(); closeSheet(); render(); },
  newGame: (d) => newGame(d.d),
  resume: (d) => { const x = games.find((y) => y.id === d.id); if (x) { closeSheet(); g = x; enterGame(); } },
  saved: () => openSheet(sheetHead('In progress') + `<div class="list">${games.map((x) => `<div class="saved"><button class="row" data-act="resume" data-id="${x.id}">${B.mini(x.p, x.found)}<span class="grow"><strong>${gameTitle(x)}</strong><span>${about(x)}, ${fmt(x.t)}, ${progress(x)}</span></span></button><button class="icon-btn" data-act="discard" data-id="${x.id}" aria-label="Delete ${gameTitle(x)}">${icon('close')}</button></div>`).join('')}</div>`, render),
  discard: (d) => { const old = games; games = games.filter((x) => x.id !== d.id); save('games', games); games.length ? actions.saved() : closeSheet(); toast('Game deleted.', { label: 'Undo', run: () => { games = old; save('games', games); if (sheetOpen()) actions.saved(); else render(); } }); },
  playLinked: (d) => { closeSheet(); playDaily(d.k, d.t, d.d); },
  playDaily: (d) => playDaily(d.k, prefs.type, d.d),
  pickDay: (d) => { day = d.k; render(); scrollTo({ top: 0, behavior: animated() ? 'smooth' : 'auto' }); },
  shareDay: (d) => shareDay(d.k),
  watch: (d) => openWatch(d.k),
  replay: (d) => openReplay(d.id, d.from), replayDaily: (d) => openReplay(d.id, view, { daily: [d.k, d.t, d.d] }),
  shareDaily: (d) => shareDaily(d.k, d.t, d.d), againDaily: (d) => { closeSheet(); playDaily(d.k, d.t, d.d, true); },
  month: (d) => { month = new Date(month.getFullYear(), month.getMonth() + +d.n, 1); render(); },
  practise: (d) => {
    closeSheet();
    openGame(generatePractice(d.k, newSeed()), { kind: 'practice', practice: d.k });
    toast({ across: 'Every word here runs from left to right.', down: 'Every word here runs from top to bottom.', diagonal: 'Every word here is on a slant.', backwards: 'Every word here runs from right to left.', upwards: 'Every word here climbs from bottom to top.', backdiagonal: 'Every word here is on a slant, and backwards.',
      pair: 'Look for each word’s first two letters together.', rare: 'Every word here has a rare letter in it. Start from that.', double: 'Every word here has a double letter. Look for the pair.', ends: 'Every word here is easier to find from its last letter.', long: 'Every word here has to cross the middle. Look there first.', trail: 'Follow each word one letter at a time.' }[d.k], null, 5000);
  },
  tour: ({ k = 'rules' }) => {
    closeSheet(); if (!typeById(k)) { prefs.taught = true; savePrefs(); }
    if (g && view === 'game' && !g.done) saveGame();
    games = games.filter((x) => x.kind !== 'tour' || x.lesson !== k);
    openGame(structuredClone(LESSONS[k].puzzle), { kind: 'tour', lesson: k, tour: 0, spot: false });
  },
  tourNext: () => { g.tour++; saveGame(); paint(); },
  tourEnd: () => { g.tour = null; picked = -1; saveGame(); render(); },
  filmBack: () => { film.playing = false; seek(film.at - 1); }, filmNext: () => { film.playing = false; seek(film.at + 1); },
  filmPlay: () => { film.playing = !film.playing; if (film.playing) { film.seen.add(film.at); if (film.at === film.game.log.length) { film.seen.clear(); return seek(0); } } paintFilm(); roll(); },
  filmStop: (d) => { film.playing = false; seek(+d.n); }, filmShow: showStuck,
  // game
  result: () => resultSheet(won.text, won.got),
  about: aboutSheet,
  leave: () => (film?.won ? backToResult() : go(view !== 'game' ? above() : g.kind === 'practice' ? 'learn' : ['daily', 'boss'].includes(g.kind) ? cameFrom : 'home')),
  quit: () => { closeSheet(); actions.leave(); }, moreDaily: () => { closeSheet(); day = g.date; prefs.type = g.type; savePrefs(); go('daily'); },
  again: () => { closeSheet(); if (g.kind === 'tour') return newGame(typeById(g.lesson) ? levelsFor(g.type)[0].id : 'beginner', g.type); newGame(g.level, g.type); },
  pause: togglePause,
  word: (d) => { if (paused || g.done || led()) return; picked = picked === +d.i ? (g.spot ? picked : -1) : +d.i; paint(); saveGame(); },
  spot: () => {
    if (paused || g.done || hint) return;
    g.spot = !g.spot;
    paint(); saveGame();
    if (g.spot && !g.spotTold && g.tour == null) { g.spotTold = true; toast(secretive() ? 'Lit letters are where the chosen word could start.' : `Lit letters are where ${g.p.words[picked].w} could start. Tap another word to switch.`, null, 5000); }
  },
  mark: () => { if (paused || g.done || hint) return; mode = mode === 'mark' ? 'find' : 'mark'; sel = []; anchor = -1; paint(); if (mode === 'mark' && !g.markTold && g.tour == null) { g.markTold = true; toast('Tap letters to leave a dot on them. Tap Mark again to go back to finding words.', null, 5000); } },
  turn: () => { if (paused || g.done || hint) return; face((g.turn + 1) % 4, true); buzz(8); saveGame(); paint(); },
  key: (d) => draftKey(d.d),
  hint: openHint, hintName: () => { nameIt(); paint(); }, hintMore: () => { showSteps(); paint(); },
  sceneBack: () => moveScene(hint.at - 1), sceneNext: () => moveScene(hint.at + 1), sceneReplay: () => { hint.at = 0; hint.auto = animated(); paint(); }, hintClose: () => { hint = null; paint(); }, hintApply: applyHint,
  menu: () => openSheet(sheetHead(gameTitle(g)) + `<div class="menu">
    ${g.dots.length && !g.done ? '<button data-act="clearDots">Clear all dots</button>' : ''}
    ${g.kind === 'practice' || g.kind === 'tour' ? '' : '<button data-act="sharePuzzle">Share this puzzle</button>'}${g.type === 'classic' || g.kind === 'tour' ? '' : `<button data-act="tour" data-k="${g.type}">How ${typeName(g.type)} works</button>`}<button data-act="settings">Settings</button><button data-act="askRestart">Start again</button>${g.done ? '' : '<button data-act="askReveal">Show me where they all are</button>'}</div>`),
  clearDots: () => { closeSheet(); g.dots = []; saveGame(); paint(); },
  sharePuzzle: () => { closeSheet(); share('Try this word search.', puzzleLink(g)); },
  shareResult, shareRecord: (d) => shareRecord(records[d.n]), shareFirst: () => share(`I just finished my first word search! 🎉\n${baseURL()}#learn=${g.lesson}`),
  askRestart: () => confirmSheet('Start again?', 'Every word you’ve found goes back, and the timer resets.', 'Start again', restart),
  doRestart: () => { closeSheet(); restart(); },
  askReveal: () => confirmSheet('Show every word?', 'This ends the game, and it won’t count in your stats.', 'Show them', () => { g.revealed = true; left().forEach((i) => { g.found[i] = g.p.words[i].at; g.order.push(i); }); paused = false; fresh = -1; win(); }),
  // your own words, and paper
  own: () => { closeSheet(); draft = { paper: false, title: '', words: '', level: 'medium', ...prefs.own }; go('own'); },
  ownLevel: (d) => { draft.level = d.v; prefs.own = { title: draft.title, words: draft.words, level: d.v }; savePrefs(); for (const b of $('#own .seg').children) b.setAttribute('aria-pressed', b.dataset.v === d.v); $('#own-blurb').textContent = levelById(d.v).blurb; },
  ownPlay: () => (draft.paper ? playPaper() : makeOwn((p) => openGame(p, { kind: 'custom' }))),
  ownSend: () => makeOwn((p) => share(`I made you a word search: ${p.title}`, puzzleLink({ p }))),
  create: () => { closeSheet(); startDraft(); }, scan: () => { closeSheet(); pickPhoto(); }, fixLetters: () => { closeSheet(); go('create'); },
  draftSize: (d) => { const n = { rows: draft.rows, cols: draft.cols }; n[d.k] += +d.n; sizeUp(draft, n.rows, n.cols); cursor = Math.min(cursor, draft.cells.length - 1); render(); $(`[data-act=draftSize][data-k=${d.k}][data-n="${d.n}"]`)?.focus({ preventScroll: true }); },
  draftClear: () => { draft.cells.fill(''); draft.unsure.clear(); cursor = 0; paintDraft(); },
  draftPaste: async () => { try { const got = readPage(await navigator.clipboard.readText()); if (!got) return toast('Copy the grid as rows of letters, all the same length, then tap Paste.', null, 5000); startDraft({ ...got, title: draft.title, words: got.words || draft.words }); } catch { toast('Your browser won’t let us read the clipboard.'); } },
  draftNext: () => {
    const blank = draft.cells.filter((c) => !c).length;
    if (blank > draft.cells.length / 2) return toast('Fill in the letters first.');
    if (blank && draft.warned !== blank) { draft.warned = blank; return toast(`${plural(blank, 'square')} still blank. Fill ${blank === 1 ? 'it' : 'them'} in, or tap Next again to leave ${blank === 1 ? 'it' : 'them'}.`, null, 5000); }
    go('own');
  },
  // settings
  toggle: (d) => { S[d.k] = !S[d.k]; saveSettings(); applyTheme(); if (d.k === 'sounds') tone([523, 784]); if (d.k === 'haptics') buzz(20); settings(); $(`[data-k="${d.k}"]`, sheet)?.focus({ preventScroll: true }); },
  pick: (d) => { S[d.k] = d.v === 'true' ? true : d.v === 'false' ? false : d.k === 'limit' ? +d.v : d.v; saveSettings(); applyTheme(); settings(); $(`[data-k="${d.k}"][data-v="${d.v}"]`, sheet)?.focus({ preventScroll: true }); },
  install: async () => {
    if (!installEvent) return installSheet();
    const e = installEvent; installEvent = null;
    closeSheet();
    try { await e.prompt(); } catch { installSheet(); }
  },
  openCopied: () => pasteIn(`Copy a ${NAME} link first, then tap this again.`),
  pasteScores: () => pasteIn(`No scores copied yet. In your browser, open ${NAME}, then Settings, and tap Copy my scores.`),
  copyScores: async () => { if (view === 'game') saveGame(); const all = exportAll(); Object.assign(all.data, { daily, settings: S }); if (await copy(packScores(all))) toast(standalone() ? 'Scores copied. Now open it in your browser and tap Paste my scores, in Settings.' : 'Scores copied. Now open the app and tap Paste my scores, in Settings.', null, 6000); },
  bring: () => openSheet(sheetHead('Bring your scores') + '<p>The app and your browser keep separate scores. If you’ve played in the browser, bring them across.</p><ol class="tips"><li>Open <strong>' + NAME + '</strong> in your browser.</li><li>Go to <strong>Settings</strong> and tap <strong>Copy my scores</strong>, near the bottom.</li><li>Come back here and tap the button.</li></ol><div class="stack"><button class="btn primary" data-act="pasteScores">Paste my scores</button></div>'),
  backup: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(exportAll())], { type: 'application/json' })); a.download = `words-backup-${dayKey()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); },
  restore: () => { const f = document.createElement('input'); f.type = 'file'; f.accept = '.json,application/json'; f.onchange = async () => { let ok = false; try { ok = importAll(JSON.parse(await f.files[0].text())); } catch {} if (ok) location.reload(); else toast(`That isn’t a ${NAME} backup.`); }; f.click(); },
  reset: () => confirmSheet('Erase everything?', 'Your games, stats, streaks and settings will be gone for good.', 'Erase', () => { g = null; view = 'home'; wipe(); location.reload(); }),
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (b && !b.disabled) actions[b.dataset.act](b.dataset);
  else if (e.target === sheetWrap && !$('.loading', sheet)) closeSheet();
});
document.addEventListener('contextmenu', (e) => { if (e.target.closest('.game')) e.preventDefault(); });

/** Moves the keyboard's place on the board, as it's showing. */
function step(dy, dx) {
  const [rows, cols] = B.shape(), [y, x] = cursor < 0 ? [rows >> 1, (cols >> 1) - dx] : B.place(cursor), to = B.cellAt((y + dy + rows) % rows, (x + dx + cols) % cols);
  // In Bendy, moving on with a word begun adds to it.
  if (view === 'game' && g.type === 'bendy' && sel.length && mode === 'find') {
    if (B.far(to, cursor) !== 1) return;
    if (sel[sel.length - 2] === to) sel = sel.slice(0, -1); else if (!sel.includes(to) && free(to)) sel = [...sel, to]; else return;
  }
  cursor = to;
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (sheetOpen()) closeSheet(); else if (view === 'watch') go('learn'); else if (hint) { hint = null; paint(); } else if (sel.length) { sel = []; anchor = -1; paint(); } else if (mode === 'mark') actions.mark(); return; }
  if (sheetOpen()) {
    if (e.key !== 'Tab') return;
    const f = [...sheet.querySelectorAll('button:not(:disabled)')], a = document.activeElement;
    if (!f.length) return e.preventDefault();
    if (e.shiftKey && (a === f[0] || a === sheet)) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    return;
  }
  if (view === 'replay' && !hint) {
    const n = { ArrowLeft: 'filmBack', ArrowRight: 'filmNext' }[e.key];
    if (n) { e.preventDefault(); actions[n](); }
    return;
  }
  if ((view !== 'game' && view !== 'create') || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase(), move = { arrowup: [-1, 0], arrowdown: [1, 0], arrowleft: [0, -1], arrowright: [0, 1] }[k];
  if (move) {
    e.preventDefault();
    if (hint || paused || (view === 'game' && (g.done || (led() && !stopNow().find)))) return;
    step(...move);
    return paint();
  }
  if (view === 'create') {
    if (/^[a-z]$/.test(k)) return draftKey(k.toUpperCase());
    if (k === 'backspace' || k === 'delete') { e.preventDefault(); draftKey(''); }
    return;
  }
  if (hint || paused || g.done) return;
  if ((k === 'enter' || k === ' ') && cursor >= 0 && !e.target.closest('button')) {
    e.preventDefault();
    if (mode === 'mark') return dot(cursor);
    if (!sel.length) { if (g.type === 'bendy' && !free(cursor)) return; anchor = cursor; sel = [cursor]; return paint(); }
    const cells = g.type === 'bendy' ? sel : B.between(anchor, cursor);
    if (!cells) return toast('Those two don’t line up. Words run straight, or on a slant.');
    return attempt(cells);
  }
  if (led()) return;
  const act = { s: 'spot', m: 'mark', t: 'turn', h: 'hint', p: 'pause' }[k];
  if (act) actions[act]();
});

// -------------------------------------------------------------------- start

addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault(); installEvent = e;
  if (sheetOpen() && sheet.dataset.kind === 'install') installSheet();
});
addEventListener('appinstalled', () => { installEvent = null; if (sheet.dataset.kind === 'install') closeSheet(); toast(`Installed. Look for ${NAME} with your other apps.`); });
setTimeout(offerInstall, 1500);
// Offline play needs https. Moves over by itself, but only if https answers.
if (location.protocol === 'http:' && !isSecureContext) { const to = location.href.replace(/^http:/, 'https:'); fetch(new URL('manifest.webmanifest', to), { mode: 'no-cors', cache: 'no-store' }).then(() => { if (view === 'home' && !sheetOpen()) location.replace(to); }).catch(() => {}); }
applyTheme();
// After an update, carry on from the same place.
let was = null;
try { was = JSON.parse(sessionStorage['words:at'] || 'null'); delete sessionStorage['words:at']; } catch {}
if (['choose', 'level', 'daily', 'stats', 'learn'].includes(was?.[0])) go(was[0]); else render();
if (was) scrollTo(0, was[1]);
readHash();
if (standalone()) navigator.storage?.persist?.().catch(() => {});

// New versions put themselves in, at a moment when nobody will notice: on one
// of the main pages, with nothing open and nobody mid-tap.
let pending = null, touched = 0;
for (const e of ['pointerdown', 'keydown', 'scroll']) addEventListener(e, () => { touched = performance.now(); }, { passive: true, capture: true });
const quiet = () => !onBoard() && view !== 'create' && view !== 'own' && !sheetOpen() && !picker && !toastEl.classList.contains('on') && performance.now() - touched > 1200;
function whenQuiet(fn) {
  pending = fn;
  if (whenQuiet.timer) return;
  whenQuiet.timer = setInterval(() => { if (!quiet()) return; clearInterval(whenQuiet.timer); whenQuiet.timer = 0; pending(); }, 500);
}
if ('serviceWorker' in navigator && isSecureContext) {
  let had = !!navigator.serviceWorker.controller; // false on a first visit, when there's nothing to replace
  let swapped = false; // a newer version has taken over, and this page is about to reload into it
  navigator.serviceWorker.ready.then(() => { offlineReady = true; const p = $('#offline'); if (p) p.textContent = 'Ready to play offline.'; sayMode(); });
  navigator.serviceWorker.register('sw.js').then((reg) => {
    // Installed apps can stay open for days, so look on return and now and then.
    const look = () => { if (!document.hidden && navigator.onLine) reg.update().catch(() => {}); };
    document.addEventListener('visibilitychange', look);
    setInterval(look, 36e5);
    const ready = (w) => had && whenQuiet(() => w.postMessage('update'));
    if (reg.waiting) ready(reg.waiting);
    const state = () => (swapped || (had && reg.waiting) ? 'ready' : had && reg.installing ? 'loading' : 'latest');
    askVersion = async () => {
      if (state() === 'latest') {
        if (!navigator.onLine) return 'offline';
        try { await reg.update(); } catch { return navigator.onLine ? 'failed' : 'offline'; }
      }
      const w = reg.installing;
      w?.addEventListener('statechange', () => sayVersion(w.state === 'redundant' ? 'failed' : state()));
      return state();
    };
    reg.addEventListener('updatefound', () => { const w = reg.installing; w.addEventListener('statechange', () => w.state === 'installed' && ready(w)); });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    swapped = had;
    if (had) whenQuiet(() => {
      try { sessionStorage['words:at'] = JSON.stringify([view, scrollY]); } catch {}
      location.reload();
    });
    had = true;
  });
}
