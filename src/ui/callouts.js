/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { GS } from '../core/gs.js';
import { $ } from '../core/errors.js';
import { clamp } from '../core/util.js';
GS.streakQ = [];
GS.streakCur = null;
const STREAK_URGENT = { "They didn't make it": 1, 'It is stuck': 1, 'Scream stopped': 1 };
const HUDR = { t: -1, boss: null };
export function hudDomRects() {
  const n = performance.now();
  if (n - HUDR.t < 220) return HUDR;
  HUDR.t = n;
  const bb = $('bossBox');
  HUDR.boss = bb && !bb.hidden ? bb.getBoundingClientRect() : null;
  for (const id of ['banner', 'streak']) {
    const el = $(id);
    HUDR[id] = el.classList.contains('show') ? el.getBoundingClientRect() : null;
  }
  return HUDR;
}
export function placeStreak() {
  const el = $('streak'),
    r = hudDomRects().boss,
    top = r
      ? Math.max(innerHeight * 0.19, r.bottom + 14 + ($('banner').classList.contains('show') ? 110 : 0)) + 'px'
      : '';
  if (el.style.top !== top) el.style.top = top;
} // follows the boss panel as it appears, grows or moves, so the two never overlap
// The queue of callouts waiting their turn behind a banner or each other. Each entry: [title, sub, valid, night,
// dawn?, urgent, queued-at]. Up to six wait; when it's full the oldest ordinary one goes, never an urgent one. An
// ordinary one that has waited 12 s is old news and goes too, as does one whose night has turned to dawn (or the
// dawn to night), or whose own check (valid) no longer holds (tick.js)
const QMAX = 6;
function enqueue(entry, front) {
  if (GS.streakQ.some(q => q[0] === entry[0])) return;
  if (front) GS.streakQ.unshift(entry);
  else GS.streakQ.push(entry);
  while (GS.streakQ.length > QMAX) {
    const i = GS.streakQ.findIndex(q => !q[5]);
    GS.streakQ.splice(i < 0 ? GS.streakQ.length - 1 : i, 1);
  }
}
// the callout on screen, cut off by a banner, a card screen or something urgent: it comes back only if it had barely
// been seen (under 1.2 s); a line already read is not said twice
export function requeueStreak() {
  const c = GS.streakCur;
  if (c && (GS.streakDur || 0) - GS.streakT < 1.2) enqueue(c, true);
}
// a line that no longer needs saying (another one says it better)
export function dropStreak(re) {
  GS.streakQ = GS.streakQ.filter(q => !re.test(q[0]));
  if (GS.streakCur && re.test(GS.streakCur[0]) && GS.streakT > 0) GS.streakT = Math.min(GS.streakT, 0.05);
}
// In a fight the big words in the middle of the screen are kept for real danger. Everything else is a short line at
// the bottom edge, and the running commentary (a surge coming, an elite down, a chain's name) isn't said at all: the
// fight speaks for itself. At dawn, on the menu and in training, everything is said as it always was
const FIGHT_BIG = new Set([
  "They didn't make it",
  'It is stuck',
  'Scream stopped',
  'Grabbed',
  'They saw you',
  'Dragged off',
  'Horde',
  'Surrounded',
  'Ambush',
  'Another one',
  'Generator under attack',
  // (and, the first time you have one, what tonight's job asks of you: surges.js)
  'Defend the generator',
  'Rescue the survivor',
  'Hold the house',
  'A board is broken',
  'One got in',
  'The last attack',
  'Bring in Dr. Hale',
  'Defend the radio generator',
  // (the ride to the bridge: chase.js)
  'The truck is nearly broken',
  'It blocks the road',
  'All of them are coming',
]);
// (and one of your own, by name: turned.js, backups.js)
const YOURS = / (is down|is dead|has turned|is at rest|is here)$/;
const FIGHT_QUIET = new Set([
  'Here they come',
  'Last surge',
  'Elite down',
  'Quiet kill',
  'Killing spree',
  'Rampage',
  'Butcher',
  'Corpse collector',
  'Massacre',
]);
export const inFight = () => GS.state === 'play' && !!GS.nightLive && !GS.nightDone && GS.wave > 0 && !GS.RUN.tut;
// The line at the bottom edge. One at a time, each up long enough to read before the next takes its place: they used
// to wipe each other off (what the school bell does was gone within a second, under a challenge's name). What tells you
// something waits its turn; the pats on the back only show if nothing else has anything to say. Nothing is counted down
// while a card or the pause screen hides it, and what waited past its use is dropped
const LINE_LOW = /^(Challenge complete|\d+ kills in a row)$/,
  LINE_WAIT = 14; // seconds a line is still worth reading after it was sent
let lineT = 0,
  lineAt = 0,
  lineQ = [],
  line = null;
const lineUp = () => !!line && $('ticker').classList.contains('show');
export function ticker(t, sub) {
  if (!$('ticker')) return;
  const n = String(t).length + String(sub || '').length,
    low = LINE_LOW.test(t),
    // (a line on its own, no title: the convoy's tip, said once ever; it waits as long as it has to)
    e = {
      t,
      sub,
      low,
      keep: !sub,
      at: GS.time,
      live: !!GS.nightLive && !GS.nightDone,
      min: Math.max(2, n * 0.045),
      max: Math.max(4, n * 0.065),
    };
  if (!lineUp()) {
    lineQ = [];
    return lineShow(e);
  }
  if (line.t === t && line.sub === sub) return;
  if (low) return;
  if (line.low) return lineShow(e);
  if (lineQ.some(q => q.t === t && q.sub === sub)) return;
  if (sub && line.keep) {
    if (line.up < line.min) lineQ.push(line); // (what's happening now comes before a tip, and the tip comes back after it)
    return lineShow(e);
  }
  if (sub && line.t === t) return lineShow(e); // (the newest word on the same thing, such as what your shot just did to it)
  lineQ.push(e);
  if (lineQ.length > 4) {
    const i = lineQ.findIndex(q => !q.keep);
    lineQ.splice(i < 0 ? 0 : i, 1);
  }
}
function lineShow(e) {
  const el = $('ticker');
  line = e;
  e.up = 0;
  lineAt = Date.now();
  el.innerHTML = e.sub ? `<b>${e.t}</b> · ${e.sub}` : `<b>${e.t}</b>`;
  el.classList.remove('show');
  // up over the radio when a voice is on and they'd overlap (narrower than about 1600 px, the radio's box and the
  // line ran into each other)
  el.style.bottom = '';
  const R = $('radio');
  if (R && R.classList.contains('show')) {
    const a = el.getBoundingClientRect(),
      b = R.getBoundingClientRect();
    if (a.left < b.right + 8) el.style.bottom = Math.round(innerHeight - b.top + 8) + 'px';
  }
  void el.offsetWidth;
  el.classList.add('show');
  clearInterval(lineT);
  lineT = setInterval(lineTick, 200);
}
function lineTick() {
  if (!lineUp()) {
    clearInterval(lineT);
    line = null;
    return;
  }
  // by the clock, not by the call: on a machine that can hardly keep up the calls come late, and a line stayed for ages
  const now = Date.now(),
    dt = clamp((now - lineAt) / 1000, 0, 1);
  lineAt = now;
  if (GS.state !== 'play' && GS.state !== 'wheel') {
    if (GS.state === 'over' || GS.state === 'won' || GS.state === 'menu') {
      lineQ = []; // (the run is over)
      line.up = line.max;
    }
    return;
  }
  line.up += dt;
  const night = !!GS.nightLive && !GS.nightDone;
  lineQ = lineQ.filter(q => q.keep || (GS.time - q.at < LINE_WAIT && q.live === night));
  if (lineQ.length && line.up >= line.min) {
    const i = lineQ.findIndex(q => !q.keep);
    lineShow(lineQ.splice(Math.max(0, i), 1)[0]);
  } else if (line.up >= line.max) {
    $('ticker').classList.remove('show');
    clearInterval(lineT);
    line = null;
  }
}
export function showStreak(t, sub, urgent = STREAK_URGENT[t], valid = null) {
  // the wait for the helicopter is a fight like any other; and on the truck's gun or the helicopter's, the middle of the
  // screen is for what to shoot, not for how well you're doing
  if (GS.evac || (GS.P && GS.P.ride)) {
    if (LINE_LOW.test(t)) return ticker(t, sub);
    if (FIGHT_QUIET.has(t) && t !== 'Here they come') return;
  }
  if ((inFight() || (GS.evac && !GS.P.ride)) && !FIGHT_BIG.has(t) && !YOURS.test(t)) {
    if (!FIGHT_QUIET.has(t)) ticker(t, sub);
    return;
  }
  if (urgent && GS.state === 'play' && GS.streakT > 0.25 && GS.streakCur && !STREAK_URGENT[GS.streakCur[0]]) {
    requeueStreak();
    GS.streakT = 0;
  } // urgent news cuts in front
  const entry = [t, sub, valid, GS.wave, !!GS.nightDone, !!urgent, GS.time];
  if (GS.state !== 'play' || GS.streakT > 0.25 || GS.bannerT > -0.45) {
    if (!GS.streakCur || GS.streakCur[0] !== t || GS.streakT <= 0) enqueue(entry, !!urgent);
    return;
  }
  GS.streakCur = entry;
  const el = $('streak');
  HUDR.t = -1;
  placeStreak();
  el.innerHTML = `${t}<small>${sub}</small>`;
  el.classList.add('show');
  GS.streakT = GS.streakDur = clamp(1.3 + (String(t).length + String(sub || '').length) * 0.04, 1.6, 4.5);
} // long lines stay up long enough to read
export function hideCallouts() {
  if (GS.streakT > 0 && GS.streakCur) requeueStreak();
  GS.streakT = 0;
  GS.streakCur = null;
  $('streak').classList.remove('show');
  GS.bannerT = -1;
  $('banner').classList.remove('show');
}

/* ---------- Enemies ---------- */
