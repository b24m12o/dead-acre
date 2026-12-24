/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { momentsSurge } from './moments.js';
import { parkSurge } from './truckpark.js';
import { placeNight } from './setpieces.js';
import { ownWay } from './ways-up.js';
import { GK } from '../core/scale.js';
import { GS } from '../core/gs.js';
import { $ } from '../core/errors.js';
import { TAU, clamp, d2, pick, rand } from '../core/util.js';
import { saveMeta } from '../core/settings.js';
import { nextGuns } from './arsenal.js';
import { MW, TILE, WH, WW, cars, crystals, grid, isWall, ttype } from '../world/map.js';
import { flow } from '../world/nav.js';
import { MUS } from '../audio/audio.js';
import { sfx } from '../audio/sfx.js';
import { showStreak } from '../ui/callouts.js';
import { banner, bossNight, buildWave, lastNight, spawnPoint, spawnRing, crowdK } from './waves.js';
import { shake, sparks } from '../render/effects.js';
import { dropCrate } from './combat.js';
import { startAlarm } from './noise.js';
import { FINAL_NIGHT } from './districts.js';
import { statMax } from './challenges.js';
import { nightSetup, objKey, objName } from './objectives.js';
import { EV_NAME, RADIO, radio, radioPhase, tip } from '../audio/radio.js';
import { OBJ_TIP } from './objective-flow.js';
import { BOSS_PRE, bossEntrance, bossName, bossType } from './boss-flow.js';
import { digPits } from '../actors/grave-pits.js';
import { tutStart, tutWanted } from './tutorial.js';
import { dirReset } from './director.js';
import { turnedNight } from '../actors/turned.js';
import { freeSpot } from '../actors/backups.js';
import { LV } from './state.js';
import { UP } from './upgrades.js';
// nobody starts this road alone for long: a little way into the first night one of the eight comes in off the street
// and stays (after the training, if there's any). They're who the rest of it is about (actors/turned.js)
function firstOne() {
  if (!GS.RUN || !GS.RUN.journey || GS.RUN.hm || GS.RUN.practice || GS.wave > 1 || GS.buddies.length) return;
  if (GS.state === 'over' || GS.state === 'menu') return;
  const at = GS.state === 'play' && !GS.RUN.tut && !GS.streakCur && freeSpot(560, 900, true); // (no further: past 950 they are fetched to you, core/update.js)
  if (!at) return void GS.later.push({ t: 1.5, fn: firstOne });
  LV.buddy = (LV.buddy || 0) + 1;
  UP.find(u => u.id === 'buddy').apply();
  const b = GS.buddies[GS.buddies.length - 1];
  [b.x, b.y] = at; // from out of sight, at a run
}
// a night comes in surges, each bigger than the last, with a breather between: two on the first nights, three from
// the third, the last of them near half the night. Where each breaks moves a little, so a night can't be counted ahead
function surgeCuts(m, w) {
  const at = w <= 2 ? [rand(0.4, 0.5)] : [rand(0.2, 0.26), rand(0.48, 0.55)]; // the last is the biggest, near half the night
  return at.map(f => Math.round(m * f));
}
// the time between spawns, against the night's own: a surge starts with a few and builds to its end, and the last
// surge of the night builds to the hardest of them
export function surgeRate(SG) {
  if (!SG || SG.horde) return 1;
  const a = SG.i ? SG.cuts[SG.i - 1] : 0,
    last = SG.i >= SG.cuts.length,
    b = last ? SG.m : SG.cuts[SG.i],
    p = clamp((SG.m - GS.queue.length - a) / Math.max(1, b - a), 0, 1); // how far into this surge, 0 to 1
  return last ? 1 - 0.6 * p : 1.2 - 0.5 * p;
}
export const BREATH = 5, // a breather: this long with the street all but clear before the next surge
  BREATH_MAX = 25; // and never longer than this after a surge's last one is out, whatever is still about
function surgePlan(w) {
  if (bossNight(w) || w < 1 || GS.RUN.tut || GS.RUN.practice || GS.horde) return null; // a horde night has no surges: the horde is the night
  const m = GS.queue.length,
    sg = {
      m,
      i: 0,
      n: 0,
      cuts: surgeCuts(m, w),
      lull: 0,
      quiet: 0,
      horde: null,
      piece: null,
    };
  if (w >= 4 && GS.RUN.sig !== 'siege' && sg.cuts.length >= 2) pairSurge(sg, w);
  if (GS.RUN.sig === 'alarm') sg.piece = GS.RUN.sig;
  else if (w >= 6 && !GS.RUN.sig && !ownWay() && Math.random() < 0.3)
    // (not where the dead have a way up of their own: ways-up.js)
    sg.piece = Math.random() < 0.6 || !cars.some(c => c.hasAlarm && !c.alarmUsed && !c.dead) ? 'horde' : 'alarm';
  return sg;
}
// the middle surge of a night from the fourth on is a pairing: a wall (brutes, riot cops) comes at you from one side
// while flankers (dogs, climbers, a few runners) come round the other. Alone each is easy; together you can't hold a
// line against the one while the other is at your back. The night's own brutes, cops, dogs and climbers are moved
// into it, so nothing is added: it's the same night, arranged
const WALL = { beetle: 1, shield: 1 },
  FLANK = { hound: 1, climb: 1, runpack: 1 };
function pairSurge(sg, w) {
  const q = GS.queue,
    c0 = sg.cuts[0],
    c1 = sg.cuts[1],
    pre = q.slice(0, c0),
    mid = q.slice(c0, c1),
    post = q.slice(c1);
  const take = (test, n) => {
    const got = [];
    for (const arr of [post, mid, pre])
      for (let i = arr.length - 1; i >= 0 && got.length < n; i--) if (test(arr[i])) got.push(...arr.splice(i, 1));
    return got;
  };
  const walls = take(t => WALL[t], 2 + (w >= 8 ? 1 : 0)),
    flank = take(t => FLANK[t], 3);
  if (!walls.length) return; // nothing to hold a line with: an ordinary surge
  let runs = 2 + (w >> 2); // and a few of its walkers come as runners, round the side
  for (let i = mid.length - 1; i >= 0 && runs > 0; i--)
    if (mid[i] === 'skitter') {
      mid[i] = 'runpack';
      runs--;
    }
  const runp = mid.filter(t => t === 'runpack'),
    rest = mid.filter(t => t !== 'runpack'),
    seg = [...walls, ...rest.slice(0, 2), ...flank, ...runp, ...rest.slice(2)];
  GS.queue = [...pre, ...seg, ...post];
  sg.cuts = [pre.length, pre.length + seg.length, ...sg.cuts.slice(2)];
  sg.pair = { i: 1, a: rand(0, TAU) };
}
// where the next one comes from: in the pairing, the wall from its side and the flankers round the other
export function pairSpot(SG, t) {
  if (!SG || !SG.pair || SG.i !== SG.pair.i) return null;
  if (FLANK[t]) {
    const side = Math.random() < 0.5 ? 1 : -1;
    return spawnRing(560, 900, SG.pair.a + side * rand(Math.PI * 0.55, Math.PI * 0.85), 0.2);
  }
  return spawnRing(560, 900, SG.pair.a, 0.4);
}
export function surgeLull(SG, dt) {
  SG.lull -= dt;
  let alive = 0; // only the ones still in it: near you, or onto you. A few wandering far off, unaware, don't hold the next surge back
  for (const e of GS.enemies)
    if (!e.dead && !e.dormant && (e.aw > 0 || e.los || d2(e.x, e.y, GS.P.x, GS.P.y) < (600 * GK) ** 2)) alive++;
  // (an ordinary night doesn't wait for the last few: with its packs bigger, waves.js, that made it longer, not busier)
  const K = crowdK(GS.wave);
  if (alive <= (K > 1 ? Math.round(5 * K) : 3)) SG.quiet = (SG.quiet || 0) + dt * K;
  if (SG.quiet >= BREATH || SG.lull <= 0) surgeGo(SG);
} // the surge's dead are still coming in when its last one is out: the breather starts once they are down, not before
function surgeGo(SG) {
  SG.lull = 0;
  SG.quiet = 0;
  GS.spawnT = 0.4;
  const last = SG.i >= SG.cuts.length;
  momentsSurge(SG.i, last);
  parkSurge(last);
  MUS.sting = true;
  MUS.floor = last && SG.piece === 'horde' ? 0.85 : last ? 0.65 : 0.5;
  MUS.floorT = GS.time + (last ? 16 : 10);
  if (last && SG.piece === 'horde') {
    const a = rand(0, TAU),
      dir = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'][
        Math.round((((a % TAU) + TAU) % TAU) / (TAU / 8)) % 8
      ];
    SG.horde = { a, x: GS.P.x + Math.cos(a) * 640 * GK, y: GS.P.y + Math.sin(a) * 640 * GK, t: GS.time + 8 };
    showStreak('Horde', `They are coming up out of the ground to the ${dir}`, true);
    radio('Nine, big group breaking through on your ' + dir + ' side. Find a choke point.');
    sfx.rumble(GS.P.x + Math.cos(a) * 400, GS.P.y + Math.sin(a) * 400);
    shake(0.12);
    return;
  }
  if (last && SG.piece === 'alarm') {
    const c = cars
      .filter(
        c =>
          c.hasAlarm &&
          !c.alarmUsed &&
          !c.dead &&
          d2(c.x, c.y, GS.P.x, GS.P.y) > (220 * GK) ** 2 &&
          d2(c.x, c.y, GS.P.x, GS.P.y) < (700 * GK) ** 2
      )
      .sort(() => Math.random() - 0.5)[0];
    if (c) {
      startAlarm(c);
      showStreak('Car alarm', 'Something set one off · it pulls them in, use it');
      return;
    }
  }
  sfx.growl && sfx.growl(GS.P.x + rand(-300, 300), GS.P.y + rand(-300, 300));
}
export function hordeSpot(H) {
  // up out of the ground in one stretch of the map, the way the horde came
  for (let k = 0; k < 30; k++) {
    const a = H.a + rand(-0.45, 0.45),
      d = rand(560, 760) * GK,
      x = clamp(GS.P.x + Math.cos(a) * d, 4 * TILE, WW - 4 * TILE),
      y = clamp(GS.P.y + Math.sin(a) * d, 4 * TILE, WH - 4 * TILE),
      tx = Math.floor(x / TILE),
      ty = Math.floor(y / TILE);
    let ok = flow[ty * MW + tx] < 65535;
    for (let j = -1; j <= 1 && ok; j++)
      for (let i = -1; i <= 1; i++)
        if (isWall(tx + i, ty + j)) {
          ok = false;
          break;
        }
    if (ok) return [x, y];
  }
  return spawnPoint(460, false);
}
export function startWave() {
  radioPhase('night'); // (what the dawn still had to say goes, or keeps for the next one: radio.js)
  for (const c of GS.crates) if (c.dawn) c.dawn = false; // last dawn's drop is just a crate now
  GS.nightLive = true;
  GS.nightT0 = GS.time; // when tonight began: the radio has its say at the start, then keeps quiet (radio.js)
  GS.wave++;
  for (const g in GS.RUN.fired || {}) GS.RUN.fired[g] *= 0.5; // what you fired most of late counts most (upgrades.js yourGuns)
  GS.queue = buildWave(GS.wave);
  GS.spawnT = 0.3;
  const qb = bossNight(GS.wave),
    last = lastNight(GS.wave);
  nightSetup();
  placeNight(); // what this place does tonight (setpieces.js)
  GS.RUN.sg = surgePlan(GS.wave);
  dirReset(); // the director starts each night fresh
  const evTxt = GS.ev ? EV_NAME[GS.ev] + ' · ' : '',
    why = '';
  if (qb) {
    const bt = bossType();
    banner(last ? `Night ${GS.wave} · the last night` : `Night ${GS.wave}`, BOSS_PRE[bt], true);
    if (bt === 'grave') digPits(); // the sexton's open graves, dug for the morning (actors/grave-pits.js)
    bossEntrance(bt);
  } else
    banner(
      GS.RUN.hm ? `Horde ${GS.wave}` : `Night ${GS.wave}`,
      GS.RUN.hm
        ? `${GS.horde ? GS.horde.n : ''} of them${GS.wave === 1 ? ' · lay your traps before they come' : ''}`
        : GS.wave === 1 && true && !GS.RUN.endless
          ? `Survive till dawn · ${FINAL_NIGHT} nights to the evac`
          : (GS.obj
              ? evTxt + objName()
              : evTxt +
                (GS.RUN.low ? `Lying low · ${GS.queue.length} dead walking` : `${GS.queue.length} dead walking`)) + why,
      GS.ev === 'blood',
      why ? 3.6 : 2.2
    );
  if (GS.obj && true) {
    GS.meta.tips = GS.meta.tips || {};
    const o = objKey();
    if (!GS.meta.tips[o]) {
      GS.meta.tips[o] = 1;
      saveMeta();
      const nm = objName();
      const full = (o === 'hale' || o === 'rescue') && GS.buddies.length >= 3,
        tx = full
          ? o === 'hale'
            ? 'Reach Dr. Hale and keep her alive till dawn. Your team is full: she rides with the convoy'
            : 'Reach them and keep them alive till dawn. Your team is full: they head for the convoy'
          : OBJ_TIP[o];
      GS.later.push({ t: 0.5, fn: () => showStreak(nm, tx) });
    }
  }
  {
    radio(
      GS.wave === 1 && !GS.RUN.endless
        ? RADIO.n1
        : last && !qb // (the last night is a boss's: its warning is the line, the banner says it's the last)
          ? RADIO.last
          : qb
            ? null
            : GS.ev
              ? RADIO.ev[GS.ev]
              : !GS.obj && Math.random() < 0.55
                ? pick(RADIO.nightNow())
                : null,
      null,
      GS.wave === 1 || last ? 2 : 1
    );
    if (GS.obj) {
      const ro = RADIO.obj[objKey()];
      radio(typeof ro === 'function' ? ro() : ro);
    }
  }
  if (qb) {
    const bb = $('bossBox').firstElementChild;
    if (bb) bb.textContent = bossName();
  }
  for (const b of GS.barrels)
    if (b.dead && Math.random() < 0.5) {
      b.dead = false;
      b.hp = 20;
    }
  // the first gun, a few seconds into the first night (in the training, when it's taught): a pistol all night was slow.
  // The rest of the convoy's drops come at dawn, for the night ahead (dawnDrops: the second night's is then this one)
  if (GS.wave === 1 && GS.RUN.journey && !tutWanted() && !GS.RUN.practice && !GS.RUN.lcase && nextGuns().length) {
    GS.RUN.tutCase = true;
    GS.later.push({
      t: 4,
      fn: () => {
        const gs = nextGuns();
        if (GS.state === 'play' && gs.length) dropCrate(gs[0], gs[1]);
      },
    });
  }
  for (const c of crystals)
    if (
      !c.alive &&
      Math.random() < 0.45 &&
      d2(c.x, c.y, GS.P.x, GS.P.y) > (90 * GK) ** 2 &&
      !GS.enemies.some(e => d2(c.x, c.y, e.x, e.y) < (e.r + 30 * GK) ** 2)
    ) {
      c.alive = true;
      c.hp = 40 + GS.wave * 8;
      c.grow = 1;
      sparks(c.x, c.y - 8, [1, 0.85, 0.5], 8, 200);
      const i = c.ty * MW + c.tx;
      grid[i] = 1;
      ttype[i] = 4;
      GS.flowTile = -1;
    }
  turnedNight(); // (the last night: those you left behind: actors/turned.js)
  if (GS.wave === 1) GS.later.push({ t: 9, fn: firstOne });
  if (tutWanted()) tutStart();
  if (!GS.RUN.tut && !GS.RUN.practice && GS.wave <= 2) GS.later.push({ t: 6, fn: () => tip('ability') });
  if (!GS.RUN.hm) statMax('maxNight', GS.wave - 1); // Horde Mode's waves are not nights of the campaign
}
/* ---------- objectives in play ---------- */
