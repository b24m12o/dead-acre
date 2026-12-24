/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The frame rate test, part 2: the scenes, and who plays them. Each of the fifteen nights is set up as the campaign has
// it (its place, its boss or horde, the guns and people you'd have by then), then played ahead without drawing to its
// busiest moment. The dice are loaded the same way every time, so a scene is the same fight on every run.
import { GS } from '../../src/core/gs.js';
import { $ } from '../../src/core/errors.js';
import { clamp, rand } from '../../src/core/util.js';
import { keys, mouse } from '../../src/core/input.js';
import { update } from '../../src/core/update.js';
import { ZOOM, viewH, viewW, zoomK } from '../../src/render/sprites.js';
import { updateCamera } from '../../src/render/camera.js';
import { HELIPAD } from '../../src/world/map.js';
import { los, solidPt } from '../../src/world/nav.js';
import { tickWorld } from '../../src/world/tick.js';
import { stopAllRun } from '../../src/audio/audio.js';
import { AMMO_MAX, GUN_ORDER } from '../../src/game/arsenal.js';
import { LV, S, ammoMax, cam, equip, hasAmmo, magSize } from '../../src/game/state.js';
import { EVOS, choose, upgradePool } from '../../src/game/upgrades.js';
import { need, newRun } from '../../src/game/run.js';
import { STOPS, stopAt } from '../../src/game/route.js';
import { startWave } from '../../src/game/surges.js';
import { startEvac } from '../../src/game/evac.js';
import { nightCleared } from '../../src/game/night-flow.js';
import { wayOut } from '../../src/game/journey.js';
import { cineSkip } from '../../src/game/cine.js';
import { tryDash, useAbility } from '../../src/game/abilities.js';
import { budSetup, freeSpot, makeSurvivor, rollBud, spotNear } from '../../src/actors/backups.js';
import { begin } from '../../src/ui/hangar.js';
import { SCENES } from './list.js';
import { MOMENTS } from './moments.js';

const F = window.FPS;
// the same numbers for a scene each time (mulberry32). Only the game's own steps and frames draw them: the music and
// whatever else runs between those on timers has the real dice, or no two runs of a scene would be alike
const real = Math.random;
let mine = real,
  airs = real;
export function rigged(fn, ...a) {
  Math.random = mine;
  try {
    return fn(...a);
  } finally {
    Math.random = real;
  }
}
function dice(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- whoever plays: aims at the nearest it can see, keeps moving off from the crowd, rolls out when it closes in. It
// can't die, and nothing stops the night for a card to be picked
const DT = 1 / 60;
export function keepUp() {
  const P = GS.P;
  P.hp = S.maxHp;
  GS.xp = 0;
  if (GS.nightDone && !P.ride) GS.interT = 99; // (won early: the next night doesn't start)
  for (const b of GS.buddies) if (!(b.down > 0)) b.hp = b.max;
  for (const t of Object.keys(AMMO_MAX)) P.ammo[t] = ammoMax(t);
  GS.crates.length = 0; // (a crate opens a panel over the game)
  if (GS.state === 'levelup') {
    GS.luOpenT = 0;
    choose(0);
  }
  if (GS.state === 'cine') cineSkip();
}
export function play() {
  const P = GS.P;
  if (!P || GS.state !== 'play') return;
  let near = null,
    nd = 1e9,
    aim = null,
    ad = P.ride ? 700 : 520,
    mx = 0,
    my = 0;
  for (const e of GS.enemies) {
    if (e.dead || e.emerge < 1) continue;
    const dx = P.x - e.x,
      dy = P.y - e.y,
      d = Math.hypot(dx, dy) || 1;
    if (d < nd) {
      nd = d;
      near = e;
    }
    if (d < ad && (P.ride || los(P.x, P.y, e.x, e.y))) {
      ad = d;
      aim = e;
    }
    if (d < 200) {
      const w = ((200 - d) / 200) * (e.big ? 2 : 1);
      mx += (dx / d) * w;
      my += (dy / d) * w;
    }
  }
  mouse.seen = true;
  if (aim) {
    mouse.x = (aim.x - cam.x) * ZOOM;
    mouse.y = (aim.y - cam.y) * ZOOM;
  }
  mouse.down = !!aim && GS.time % 2 < 1; // (in bursts, and no better than a person: aiming this well all the time, no crowd ever gets near)
  keys.clear();
  if (P.ride) return;
  // round in a wide circle about where it started, and off from whoever is near
  const H = P._home || (P._home = [P.x, P.y]),
    hx = H[0] - P.x,
    hy = H[1] - P.y,
    hd = Math.hypot(hx, hy) || 1,
    pull = clamp((hd - 90) / 120, -0.3, 1);
  mx += (hx / hd) * pull * 0.6 - (hy / hd) * 0.35;
  my += (hy / hd) * pull * 0.6 + (hx / hd) * 0.35;
  const l = Math.hypot(mx, my) || 1;
  let ax = mx / l,
    ay = my / l;
  for (const r of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8, 2.5, -2.5]) {
    const c = Math.cos(r),
      s = Math.sin(r),
      bx = (mx / l) * c - (my / l) * s,
      by = (mx / l) * s + (my / l) * c;
    if (!solidPt(P.x + bx * 36, P.y + by * 36) && !solidPt(P.x + bx * 18, P.y + by * 18)) {
      ax = bx;
      ay = by;
      break;
    }
  }
  if (ax > 0.38) keys.add('d');
  if (ax < -0.38) keys.add('a');
  if (ay > 0.38) keys.add('s');
  if (ay < -0.38) keys.add('w');
  if (near && nd < 40 && !(P.dashCd > 0)) tryDash();
  if (aim && ad < 260 && !(P.abT > 0)) useAbility();
  if (!hasAmmo(P.gun)) equip(P.owned[P.owned.length - 1], true);
}
export const step = () => rigged(oneStep);
function oneStep() {
  keepUp();
  play();
  if (F.sim !== null) F.sim += 1000 * DT;
  update(DT);
  const was = Math.random; // (the ash, the rats, the far-off noises: some carry over from the last scene, so theirs are their own dice)
  Math.random = airs;
  tickWorld(DT);
  Math.random = was;
  updateCamera(DT);
}

// ---- how busy it is: the dead on screen count most (they are drawn, and think), those off it and the bodies less, fires
// and smoke are many lights and layers, and a boss goes for a crowd of its own (its fight is what its night is for)
export function count() {
  const m = 40,
    on = e => e.x > cam.x - m && e.x < cam.x + viewW + m && e.y > cam.y - m && e.y < cam.y + viewH + m;
  let seen = 0,
    all = 0,
    down = 0;
  for (const e of GS.enemies)
    if (!e.dead) {
      all++;
      if (on(e)) seen++;
    }
  for (const e of GS.corpses) if (on(e)) down++;
  return { seen, all, down };
}
export const load = (c = count()) =>
  c.seen +
  0.25 * c.all +
  0.3 * c.down +
  2 * GS.firePools.length +
  0.03 * GS.parts.length +
  (GS.boss && !GS.boss.dead ? 60 : 0);

// ---- setting a scene up
function kitFor(w) {
  const P = GS.P,
    guns =
      w >= 13
        ? ['shotgun', 'smg', 'rifle', 'auto', 'hunter', 'lever', 'lmg']
        : w >= 9
          ? ['shotgun', 'smg', 'rifle', 'auto', 'hunter']
          : w >= 7
            ? ['shotgun', 'smg', 'rifle']
            : w >= 2
              ? ['shotgun', 'rifle']
              : []; // (as boss practice has it: practice.js)
  for (const g of guns) if (!P.owned.includes(g)) P.owned.push(g);
  P.owned.sort((a, b) => GUN_ORDER.indexOf(a) - GUN_ORDER.indexOf(b));
  const n = Math.round(w * 1.2);
  for (let i = 0; i < n; i++) {
    const evo = EVOS.find(v => !LV[v.id] && Object.entries(v.need).every(([k, m]) => (LV[k] || 0) >= m)),
      pool = upgradePool(),
      u = evo || pool[Math.floor(Math.random() * pool.length)];
    if (!u) break;
    LV[u.id] = (LV[u.id] || 0) + 1;
    u.apply();
  }
  S.maxHp = 9999; // (one hit can't end the run)
  GS.level = n + 1;
  GS.xpNeed = need(GS.level);
  for (const g of P.owned) P.mag[g] = magSize(g);
  while (GS.buddies.length < Math.min(3, Math.floor((w + 1) / 2))) {
    const b = Object.assign(makeSurvivor(...spotNear(P)), { a: rand(0, 6.28), cd: 0, aim: 0 });
    budSetup(b, rollBud(w));
    GS.buddies.push(b);
  }
  equip(guns.includes('rifle') ? 'rifle' : P.owned[P.owned.length - 1], true);
}
export function setUp(sc) {
  F.sim += 60000; // (nothing heard in the last scene still holds a sound back in this one)
  rigged(lay, sc);
}
function lay(sc) {
  stopAllRun();
  GS.state = 'menu';
  GS.HM = false;
  GS.PRACTICE = null;
  GS.meta.tutDone = true;
  for (const id of ['menu', 'over', 'won', 'pause', 'levelup']) $(id).hidden = true;
  zoomK(1);
  if (begin() === false) throw new Error('the game is still loading');
  const at = stopAt(sc.w);
  GS.RUN.stop = at;
  GS.RUN.layout = STOPS[at].id;
  GS.RUN.district = STOPS[at].map;
  // from here on it is the same every time: begin() may have kept the street behind the menu, which is not, so the place
  // is laid out again; and the game's clock, which runs on from one run to the next, starts from the same second
  mine = Math.random = dice(9000 + SCENES.indexOf(sc) * 101);
  airs = dice(7);
  GS.time = 100;
  GS.aiTick = 0;
  newRun();
  GS.RUN.tut = null;
  GS.state = 'play';
  $('hud').hidden = false;
  if (solidPt(GS.P.x, GS.P.y)) [GS.P.x, GS.P.y] = freeSpot(60, 400);
  GS.wave = sc.w - 1;
  kitFor(sc.w);
  GS.nightDone = true;
  GS.interT = 99;
  oneStep();
  if (sc.ride) {
    // the night just won: the truck, fuelled and boarded in one go
    GS.wave = sc.w;
    GS.queue = [];
    GS.enemies.length = 0;
    GS.nightLive = true;
    GS.nightDone = false;
    nightCleared();
    let i = 0;
    for (; i < 60 * 90 && !GS.P.ride; i++) {
      const W = wayOut();
      if (W && i % 12 === 0 && !(GS.truck && GS.truck.climb)) {
        GS.P.x = W.x;
        GS.P.y = W.y;
      }
      if (GS.truck && !GS.P.ride) GS.enemies.length = 0;
      oneStep();
    }
    if (!GS.P.ride) throw new Error('never got on the truck');
  } else if (sc.evac) {
    GS.wave = 15;
    GS.queue = [];
    GS.enemies.length = 0;
    GS.nightLive = true;
    GS.nightDone = false;
    GS.ev = 'blood';
    GS.RUN.lz = HELIPAD ? HELIPAD.slice() : null;
    startEvac();
    [GS.P.x, GS.P.y] = [GS.evac.x - 60, GS.evac.y];
    GS.P._home = null;
  } else startWave();
}
// the way to a scene's busiest moment, a slice at a time: true once it is there
export function ahead(sc, st, ms) {
  const M = MOMENTS[sc.id] || { at: 40, load: 1e9 },
    t0 = F.now();
  while (F.now() - t0 < ms) {
    for (let i = 0; i < 10; i++, st.n++) step();
    const t = st.n * DT;
    // (the crowd's way in depends a little on the window's shape: there when it is as busy as it was when found)
    if (t >= M.at * 1.25 || (t >= M.at * 0.8 && load() >= M.load * 0.92)) return true;
  }
  return false;
}
