/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Route 9's truck stop, across the road from the pumps. Two things stand in it that you can use:
//  - four white refrigerated trailers. The first week, before anyone knew the dead get up, somebody loaded them with the
//    dead and chained the doors. Their motors are still running. Shoot a chain off and that trailer's dead fall out
//    frozen: white with it, slow for a good while, and a round breaks them like ice. Leave them, and each night two of
//    the motors die with the last surge: you see the frost go off the trailer and the water run out from under it, and
//    when it's gone they come out warm
// None of it is written over them. What they are is on the ground in front of their doors, in the words of whoever
// loaded them; the cold is there to see (frost, mist, ice); and the first time you come near, one chain gives by itself,
// so you've seen what comes out before there's anything to decide
//  - two log trailers, one each side of the yard those doors open on. Shoot a load's chain and it goes: nine logs across
//    the yard, over whatever is in their way, you too. They stay where they stop, three heaps of them, and the dead have
//    to come round
// The dead in the trailers come on top of the night's own: the two nights here were the easiest of their stretch by far.
// And a night's job here is done in the yard (parkSpot), so there's a reason to cross the road. Where it all stands is
// the layout's (world/layouts.js PARK).
import { GS } from '../core/gs.js';
import { TAU, clamp, rand } from '../core/util.js';
import { TILT } from '../core/scale.js';
import { PARK, PIT } from '../world/layouts.js';
import { MW, TILE, grid, ttype } from '../world/map.js';
import { gl } from '../render/gl.js';
import { addLight, flush, quad, setH, viewH, viewW } from '../render/sprites.js';
import { cam } from './state.js';
import { R } from '../render/atlas.js';
import { BLOOD } from '../render/draw-enemies.js';
import { glint } from '../render/glint.js';
import { drawPick3D, drawStreet3D, figFlush, pickTurn } from '../render/fig3d.js';
import { bleed, chips, dust, floatText, part, shake, sparks } from '../render/effects.js';
import { radarTile } from '../ui/radar.js';
import { sfx } from '../audio/sfx.js';
import { thr } from '../audio/audio.js';
import { RADIO, radio } from '../audio/radio.js';
import { makeEnemy } from '../actors/enemies.js';
import { hurtEnemy, hurtPlayer, tripOver } from './combat.js';
import { freshWave, outOfView } from './restock.js';
import { bossNight } from './waves.js';

export const COLD = {
  crowd: 7, // how many are in each
  chain: 30, // what its chain takes
  stiff: 16, // how long the cold holds them, s, from the moment they're out
  slow: 0.38, // their pace, fresh out of it; it comes back as they thaw
  warn: 22, // from a motor dying to the doors giving way, the cold going off it all that time
  warm: 0.22, // (less of the cold left than this, and they come out warm)
  hurt: 1.6, // what a round does to one of them frozen, against what it does to the rest
  crack: [58, 0.28], // one going to pieces: how far it cracks the frozen ones round it, and how much of their health that is
  show: 2.6, // the first chain, straining, till it gives by itself
  late: 45, // on a night without surges, when that is
  swing: 0.5, // the doors flying open
  gap: [0.5, 0.2], // from one falling out to the next: frozen, and warm
};
export const LOGS = {
  chain: 30,
  g: 760, // how hard they drop
  slow: 95, // how fast a rolling one loses its way, px/s²
  r: 7.5, // half as thick as one is
  half: 99, // and half as long
  dmg: [70, 26], // to the dead: and so much more a night
  you: 26,
  hurts: 55, // (slower than this it only shoves)
};
const FLOOR = 24, // how high a trailer's bed is
  // the load, as it's stacked: each log's way out from the middle, toward the yard, and its height; the first to go first
  STACK = [
    [0, 75],
    [15, 61.5],
    [0, 61.5],
    [7.5, 48.5],
    [-15, 61.5],
    [15, 35.5],
    [-7.5, 48.5],
    [0, 35.5],
    [-15, 35.5],
  ];
GS.park = null;
const live = () => GS.nightLive && !GS.nightDone && GS.state === 'play' && !(GS.RUN && GS.RUN.tut);
// what's left of the cold in it, 1 to 0
const cold = c => (c.st === 'cold' ? 1 : c.st === 'dry' ? clamp(c.t / COLD.warn, 0, 1) : 0);
const seen = c => c.x > cam.x + 60 && c.x < cam.x + viewW - 60 && c.y - 4 > cam.y && c.y + 60 < cam.y + viewH; // (its doors in view)
const lie = k => k.x + k.dir * TILE; // (a load's edge, on the yard's side)

// one of the refrigerated trailers: dry, the night its motor dies; open, if it's been opened already
function trailer(i, dry, open) {
  const [tx, ty] = PARK.cold[i];
  return {
    i,
    x: (tx + 0.5) * TILE,
    y: (ty + 6) * TILE + 2, // its doors
    st: open ? 'open' : 'cold',
    t: 0,
    hp: COLD.chain,
    open: open ? 1 : 0,
    mist: rand(0, 1),
    bang: rand(1, 4),
    dry,
    wet: open ? 1 : 0, // the frost off it, run out over the ground
    spill: 0, // the cold that came out with them, lying on the ground: 1 as the doors open, gone as they thaw
  };
}
// one of the log trailers, its load still chained on
function load(i) {
  const [tx, ty, dir] = PARK.logs[i],
    x = (tx + 0.5) * TILE,
    y = (ty + 3) * TILE;
  return {
    i,
    dir,
    x,
    y,
    st: 'up',
    t: 0,
    hp: LOGS.chain,
    was: new Map(), // the ground under its heaps, as it was
    logs: STACK.map(([u, z], k) => ({
      id: 20400 + i * 9 + k,
      still: true,
      m: 'st_log' + ((k + i) % 2),
      k,
      x: x + dir * u,
      y: y + rand(-3, 3),
      z,
      vx: 0,
      vz: 0,
      roll: rand(0, TAU),
      ax: Math.PI / 2 + rand(-0.012, 0.012),
      wait: 0.04 + k * 0.13,
      on: true, // still on the trailer
      to: (tx + 0.5 + dir * PARK.rest[2 - ((k / 3) | 0)]) * TILE + [-7.6, 7.6, 0][k % 3],
      top: k % 3 === 2, // the last of three comes to rest on the other two
      hit: null,
      done: false,
    })),
  };
}
// a new map (run.js). What was opened or let go earlier in the run stays so (a Continue)
export function parkReset() {
  GS.park = null;
  if (!PARK.on) return;
  const was = (GS.RUN && GS.RUN.park) || { cold: [], logs: [], dry: null },
    dry = was.dry || (Math.random() < 0.5 ? [0, 1, 0, 1] : [1, 0, 1, 0]); // (which of the two nights each motor lasts)
  GS.park = {
    night: 0, // how many nights you've been here already
    cold: PARK.cold.map((_, i) => trailer(i, dry[i], was.cold[i])),
    logs: PARK.logs.map((_, i) => {
      const L = load(i);
      if (was.logs[i]) {
        L.st = 'done';
        for (const o of L.logs) settle(L, o);
      }
      return L;
    }),
  };
  keep(dry);
}
function keep(dry) {
  const K = GS.park;
  if (!GS.RUN || !K) return;
  GS.RUN.park = {
    ...GS.RUN.park,
    cold: K.cold.map(c => c.st === 'open'),
    logs: K.logs.map(l => l.st !== 'up'),
    dry: dry || GS.RUN.park.dry,
  };
}
// where a job is, here: the generator in the middle of the yard, before the trailers' doors and between the two loads;
// whoever you go out for, over by the workshop (objectives.js)
export function parkSpot(job) {
  if (!GS.park) return null;
  const [tx, ty] = PARK.jobs[job];
  return grid[ty * MW + tx] ? null : [(tx + 0.5) * TILE, (ty + 0.5) * TILE];
}
// tonight (setpieces.js), and its last surge (surges.js)
export function parkNight() {
  const K = GS.park;
  if (!K) return;
  const R0 = GS.RUN.park;
  if (R0.from === undefined) R0.from = GS.wave; // (the first night here)
  K.night = GS.wave - R0.from;
  if (freshWave()) K.again = true;
  if (bossNight(GS.wave) || GS.horde || GS.RUN.sig === 'horde')
    GS.later.push({ t: COLD.late, fn: () => live() && runDry() });
}
export function parkSurge(last) {
  if (last && live()) runDry();
}
function runDry() {
  const K = GS.park;
  if (!K) return;
  const n = K.cold.filter(c => c.st === 'cold' && c.dry <= K.night);
  for (const c of n) {
    c.st = 'dry';
    c.t = COLD.warn + c.i * 0.35;
    sfx.motorDies(c.x, c.y - 200);
  }
  const T = (GS.RUN.told = GS.RUN.told || {});
  if (n.length && !T.thaw) {
    T.thaw = 1;
    radio(RADIO.place.thaw, 'Reyes', 2);
  }
}

// ---- what a round or a blast does to the chains ----
const binders = L => [-56, 56].map(d => [L.x + L.dir * 27, L.y + d]);
// a round (actors/player-weapons.js): true if it stopped here
export function parkShot(b) {
  const K = GS.park;
  if (!K || b.small) return false; // (small: one of your people's, who leave the chains to you)
  for (const L of K.logs)
    if (L.st === 'up') {
      for (const [x, y] of binders(L))
        if (Math.abs(b.x - x) < 9 && Math.abs(b.y - y) < 14) {
          strike(L, b, x, y, 34);
          return true;
        }
      // the logs themselves: they take it, and creak against the chain that holds them
      const u = (b.x - L.x) * L.dir;
      if (u > 12 && u < 36 && Math.abs(b.y - L.y) < LOGS.half) {
        chips(b.x, b.y - 14, 4, [0.45, 0.33, 0.2], 3, 200);
        sfx.impact(b.x, b.y, 'wood');
        L.shook = GS.time;
        sfx.logCreak(b.x, b.y);
        const [cx, cy] = binders(L).sort((p, q) => Math.abs(p[1] - b.y) - Math.abs(q[1] - b.y))[0];
        strike(L, b, cx, cy, 34, 0.35); // (and some of it goes to the chain: shoot at them long enough and they go)
        return true;
      }
    }
  for (const c of K.cold)
    if ((c.st === 'cold' || c.st === 'dry') && b.y < c.y + 16 && b.y > c.y - 8) {
      const u = Math.abs(b.x - c.x);
      if (u < 10) {
        strike(c, b, c.x, c.y + 4, 42);
        return true;
      }
      // the doors either side of the chain: it takes half of it, they jolt, and what's in there answers
      if (u < 25) {
        c.hitT = GS.time;
        c.bang = Math.min(c.bang, 0.25);
        sfx.impact(b.x, b.y, 'metal');
        strike(c, b, b.x, c.y + 4, 42, 0.5);
        return true;
      }
    }
  return false;
}
function strike(o, b, x, y, h, k = 1) {
  sparks(x, y - h * TILT, [1, 0.8, 0.45], 5, 240, Math.atan2(-b.vy, -b.vx), 1);
  sfx.ting();
  if (!live()) return;
  o.hp -= b.dmg * k;
  o.hitT = GS.time;
  if (o.hp > 0) return;
  if (o.logs) letGo(o);
  else openUp(o, true);
}
// a blast, R as it is on the ground (combat.js explode, projectiles.js)
export function parkBlast(x, y, Rg) {
  const K = GS.park;
  if (!K || !live()) return;
  for (const L of K.logs)
    if (L.st === 'up' && binders(L).some(([bx, by]) => Math.hypot(bx - x, by - y) < Rg + 14))
      GS.later.push({ t: 0.1, fn: () => letGo(L) });
  for (const c of K.cold)
    if ((c.st === 'cold' || c.st === 'dry') && Math.hypot(c.x - x, c.y - y) < Rg + 14)
      GS.later.push({ t: 0.1, fn: () => openUp(c, true) });
}
// what the aim settles on (player-weapons.js): each chain, at the height it hangs
export function parkAims(look) {
  const K = GS.park;
  if (!K) return;
  for (const L of K.logs) if (L.st === 'up') for (const [x, y] of binders(L)) look(x, y, 9, 46);
  for (const c of K.cold) if (c.st === 'cold' || c.st === 'dry') look(c.x, c.y + 2, 9, 56);
}

// ---- the trailers ----
function openUp(c, byChain) {
  if (c.st === 'open') return;
  const left = byChain ? cold(c) : 0,
    warm = left < COLD.warm;
  c.st = 'open';
  c.t = 0;
  c.spill = left;
  keep();
  sfx.chainOff(c.x, c.y);
  sfx.signClang(c.x, c.y);
  sparks(c.x, c.y - 18, [1, 0.8, 0.45], 14, 320);
  shake(0.12);
  for (let k = 0; k < COLD.crowd; k++)
    GS.later.push({
      t: 0.32 + k * COLD.gap[warm ? 1 : 0],
      fn: () => GS.state === 'play' && fallOut(c, k, warm ? 0 : left),
    });
  if (!warm) for (let k = 0; k < 16; k++) GS.later.push({ t: 0.1 + k * 0.14, fn: () => mist(c, 4, 1.25) });
  sfx.groan(c.x, c.y);
}
function fallOut(c, k, left) {
  const warm = !left,
    side = k % 2 ? 1 : -1,
    e = makeEnemy('skitter', c.x + side * rand(3, 13), c.y + rand(6, 12));
  e.emerge = 1;
  e.aw = 9;
  e.a = Math.PI / 2;
  if (warm) {
    if (Math.random() < 0.5) {
      e.run = true;
      e.sp *= 1.5;
    }
  } else {
    e.run = false;
    e.cold = COLD.stiff * left + rand(-1.5, 1.5);
  }
  e.kx = side * rand(30, 190);
  e.ky = rand(80, 230);
  e.z = FLOOR;
  (GS.park.drop = GS.park.drop || []).push({ e, v: 20 });
  if (!warm || Math.random() < 0.35) tripOver(e, Math.PI / 2 + side * rand(0.1, 0.8));
}
// the cold rolling out of it, low along the ground
function mist(c, n, k) {
  for (let i = 0; i < n; i++)
    part({
      k: 2,
      x: c.x + rand(-18, 18),
      y: c.y + rand(-2, 8),
      vx: rand(-26, 26) * k,
      vy: rand(16, 78) * k,
      life: rand(1.2, 2.4),
      max: 2.4,
      size: rand(0.5, 0.9) * (0.7 + 0.5 * k),
      grow: 1.7,
      drag: 1.4,
      rot: rand(0, TAU),
      vr: rand(-0.4, 0.4),
      c: [0.5, 0.62, 0.76],
      wind: 0.4,
    });
}
// how much of its pace the cold leaves one of them (enemy-ai.js), and how white it is with it (fig3d.js), 0 to 1
export const frost = e => clamp((e.cold || 0) / (COLD.stiff * 0.8), 0, 1);
export function thaw(e, dt) {
  const f = frost(e);
  e.cold = Math.max(0, e.cold - dt * (e.burn > 0 ? 12 : 1)); // (fire sees to that)
  if (Math.random() < dt * 2.4 * f)
    part({
      k: 2,
      x: e.x + rand(-7, 7),
      y: e.y - rand(4, 16),
      vx: rand(-5, 5),
      vy: rand(-4, 8),
      life: rand(0.7, 1.3),
      max: 1.3,
      size: rand(0.16, 0.3),
      grow: 0.7,
      drag: 1,
      rot: rand(0, TAU),
      vr: 0,
      c: [0.52, 0.64, 0.78],
      wind: 0.6,
    });
  if (thr('iceStep', 700) && f > 0.4 && Math.random() < 0.5) sfx.iceCreak(e.x, e.y);
  return 1 - (1 - COLD.slow) * Math.sqrt(f);
}
// frozen hard enough to break (combat.js): what a round does to it is more, and it dies in pieces
export const brittle = e => frost(e) > 0.35;
// one of them going to pieces: ice, and what was frozen in it, over the street; no blood, it's as hard as the rest. And
// it cracks the ones it stood among
export function shatter(e, dx, dy) {
  const f = frost(e),
    l = Math.hypot(dx, dy) || 1;
  e.cold = 0;
  for (let i = 0; i < 22; i++) {
    const a = rand(0, TAU),
      v = rand(30, 210);
    part({
      k: 3,
      reg: R['ice' + (i % 3)],
      x: e.x + rand(-7, 7),
      y: e.y + rand(-5, 5),
      z: rand(4, 44),
      vz: rand(20, 190),
      vx: Math.cos(a) * v + (dx / l) * 130,
      vy: Math.sin(a) * v * 0.8 + (dy / l) * 130,
      life: rand(3.5, 7),
      max: 7,
      size: rand(0.35, 1.15),
      rot: rand(0, TAU),
      vr: rand(-10, 10),
      drag: 2.6,
      c: [0.86, 0.95, 1.04],
    });
  }
  sparks(e.x, e.y - 16, [0.7, 0.9, 1.2], 9, 260);
  for (let i = 0; i < 7; i++)
    part({
      k: 2,
      x: e.x + rand(-9, 9),
      y: e.y - rand(0, 20),
      vx: rand(-40, 40) + (dx / l) * 30,
      vy: rand(-30, 30) + (dy / l) * 30,
      life: rand(0.5, 1),
      max: 1,
      size: rand(0.35, 0.7),
      grow: 1.4,
      drag: 2,
      rot: rand(0, TAU),
      vr: rand(-0.5, 0.5),
      c: [0.62, 0.74, 0.88],
    });
  GS.decals.push({
    reg: R.rime,
    x: e.x,
    y: e.y,
    rot: rand(0, TAU),
    s: 0.5 + 0.2 * f,
    tint: [0.62, 0.68, 0.74, 0.4],
    emit: [0, 0, 0],
    life: 9,
    max: 9,
  });
  sfx.iceBreak(e.x, e.y);
  for (const o of GS.enemies)
    if (o !== e && !o.dead && brittle(o) && Math.hypot(o.x - e.x, o.y - e.y) < COLD.crack[0])
      GS.later.push({
        t: rand(0.05, 0.14),
        fn: () =>
          !o.dead && hurtEnemy(o, (o.maxHp * COLD.crack[1]) / COLD.hurt, false, o.x - e.x, o.y - e.y, 0.6, 'ice'),
      });
}

// ---- the logs ----
function letGo(L) {
  if (L.st !== 'up') return;
  L.st = 'roll';
  L.t = 0;
  L.killed = 0;
  L.got = new Set();
  keep();
  sfx.chainOff(lie(L), L.y);
  sfx.logs(lie(L), L.y);
  shake(0.3);
  for (const [x, y] of binders(L)) sparks(x, y - 16, [1, 0.8, 0.45], 12, 320);
  for (const o of L.logs) {
    const D = Math.abs(o.to - lie(L));
    o.v0 = Math.sqrt(2 * LOGS.slow * D) * 1.02; // (just fast enough to get there)
  }
}
function settle(L, o) {
  o.x = o.to;
  o.z = o.top ? LOGS.r * 2.72 : LOGS.r;
  o.vx = o.vz = 0;
  o.on = false;
  o.done = true;
  const kin3 = L.logs.filter(q => ((q.k / 3) | 0) === ((o.k / 3) | 0));
  if (!kin3.every(q => q.done)) return;
  // the heap lies where it is: solid from now on, though you can see over it
  const tx = Math.floor((o.to - [-7.6, 7.6, 0][o.k % 3]) / TILE);
  for (let ty = PARK.rows[0]; ty <= PARK.rows[1]; ty++) {
    const at = ty * MW + tx;
    if (!L.was.has(at)) L.was.set(at, [grid[at], ttype[at]]);
    grid[at] = 1;
    ttype[at] = 14;
    radarTile(at);
  }
  GS.flowTile = -1;
}
// Horde Mode (restock.js): new loads on the two trailers and the heaps cleared away, and the cold ones filled and chained
// again, each once it's out of view
function restock(K) {
  let left = 0;
  K.logs.forEach((L, i) => {
    if (L.st === 'up') return;
    left++;
    const far = L.x + L.dir * PARK.rest[2] * TILE;
    if (L.st !== 'done' || !outOfView(Math.min(L.x, far), L.y - 160, Math.max(L.x, far), L.y + 160)) return;
    for (const [at, [g, t]] of L.was) {
      grid[at] = g;
      ttype[at] = t;
      radarTile(at);
    }
    GS.flowTile = -1;
    K.logs[i] = load(i);
  });
  K.cold.forEach((c, i) => {
    if (c.st === 'cold') return;
    left++;
    if (c.st === 'open' && c.open >= 1 && outOfView(c.x, c.y - 240, c.x, c.y + 60))
      K.cold[i] = trailer(i, K.night + (i % 2)); // (two of the motors last a wave longer, as ever)
  });
  K.again = left > 0;
  keep(K.cold.map(c => c.dry));
}
function sweep(L, o) {
  const v = Math.abs(o.vx);
  if (v < 12 || o.z > 34) return;
  const at = q => Math.abs(q.y - o.y) < LOGS.half + 4 && Math.abs(q.x - o.x) < LOGS.r + (q.r || 10) * 0.8,
    hit = o.hit || (o.hit = new Set());
  for (const e of GS.enemies) {
    if (e.dead || e.fly || e.under || !(e.emerge >= 1) || !at(e)) continue;
    if (v < LOGS.hurts) {
      e.x = o.x + L.dir * (LOGS.r + (e.r || 10) * 0.8);
      continue;
    }
    if (hit.has(e)) continue;
    hit.add(e);
    e.cold = 0;
    const heavy = e.type === 'queen' || e.type === 'beetle' || e.big;
    hurtEnemy(
      e,
      (LOGS.dmg[0] + LOGS.dmg[1] * GS.wave) * clamp(v / 180, 0.6, 1.3),
      false,
      L.dir,
      0,
      heavy ? 1 : 2.4,
      'boom'
    );
    if (e.dead) L.killed++;
    else if (!heavy) tripOver(e, L.dir > 0 ? 0 : Math.PI);
    sfx.thump(e.x, e.y);
    dust(e.x, e.y, 2, 50, 0.8, 0.5);
  }
  if (v < LOGS.hurts) return;
  const P = GS.P;
  if (at(P) && !P.ride && !L.got.has(P)) {
    L.got.add(P); // (once a load, not once a log)
    if (hurtPlayer(LOGS.you, o.x - L.dir * 30, P.y, 'a rolling log')) {
      P.x += L.dir * 10;
      shake(0.4);
    }
  }
  for (const b of GS.buddies)
    if (at(b) && !(b.down > 0) && !L.got.has(b)) {
      L.got.add(b);
      b.hp -= LOGS.you; // (backups.js sees to it if that puts them down)
      b.inv = 0.6;
      b.hurt = 0.15;
      bleed(b.x, b.y, 16, L.dir, 0, 6, BLOOD, 200);
    }
}
function tickLogs(L, dt) {
  L.t += dt;
  let left = 0;
  for (const o of L.logs) {
    if (o.done) continue;
    left++;
    if (L.t < o.wait) {
      if (o.wait - L.t < 0.25) o.roll += L.dir * dt * 1.5; // (it stirs before it goes)
      continue;
    }
    if (o.on && !o.vx) o.vx = L.dir * 46;
    const edge = (o.x - lie(L)) * L.dir;
    if (o.on) {
      // over the others and off the side, the stakes gone from under it
      o.vx = L.dir * Math.min(o.v0, Math.abs(o.vx) + 520 * dt);
      if (edge > -22) o.on = false;
    }
    if (!o.on) {
      const near = (o.to - o.x) * L.dir,
        rest = o.top && near < 24 ? LOGS.r + (LOGS.r * 1.72 * (24 - near)) / 24 : LOGS.r; // (up onto the two before it)
      if (o.z > rest || o.vz > 0) {
        o.vz -= LOGS.g * dt;
        o.z += o.vz * dt;
      }
      if (o.z <= rest) {
        if (o.vz < -120) {
          sfx.logDown(o.x, o.y, clamp(-o.vz / 300, 0.3, 1));
          shake(0.1);
          for (let i = -2; i < 3; i++) dust(o.x + rand(-6, 6), o.y + i * 40 + rand(-18, 18), 1, 60, 0.8, 0.35);
          chips(o.x, o.y + rand(-80, 80), 4, [0.35, 0.25, 0.16], 3, 160);
          o.vz *= -0.24;
        } else o.vz = 0;
        o.z = rest;
      }
      if (near > 0) {
        const v = Math.sqrt(2 * LOGS.slow * near); // slowing all the way, to stop there
        o.vx = L.dir * Math.max(9, Math.min(v, Math.abs(o.vx) + 380 * dt));
      }
      if (near <= 0.4) {
        sfx.logDown(o.x, o.y, 0.25);
        settle(L, o);
        continue;
      }
    }
    o.x += o.vx * dt;
    o.roll += (o.vx * dt) / LOGS.r;
    sweep(L, o);
  }
  if (!left) {
    L.st = 'done';
    if (L.killed > 2) floatText(L.x + L.dir * 180, L.y - 60, `${L.killed} killed by the logs`, '#ffcf7a', 18);
  }
}

export function tickPark(dt) {
  const K = GS.park,
    P = GS.P;
  if (!K || !P) return;
  if (K.again) restock(K);
  const T = (GS.RUN.told = GS.RUN.told || {});
  for (const c of K.cold) {
    const d = Math.hypot(P.x - c.x, P.y - c.y);
    if (c.st === 'open') {
      c.open = Math.min(1, c.open + dt / COLD.swing);
      if (c.spill > 0) c.spill = Math.max(0, c.spill - dt / COLD.stiff);
      c.wet = Math.min(1, c.wet + dt / 20);
      continue;
    }
    if (c.st === 'dry') c.wet = Math.min(1, c.wet + dt / COLD.warn);
    if (d < 700) {
      const k = cold(c);
      if ((c.mist -= dt) <= 0) {
        c.mist = rand(0.16, 0.4) / Math.max(0.3, k);
        mist(c, 1, 0.3 + 0.25 * k);
      } // it pours out from under the doors, and less of it as the cold goes
      if (c.st === 'cold' && d < 420) sfx.motor(c.x, c.y - 220);
      if ((c.bang -= dt * (c.st === 'dry' ? 2 + 5 * (1 - k) : 1)) <= 0) {
        c.bang = rand(2, 7);
        if (d < 520) {
          c.hitT = GS.time;
          sfx.boxBang(c.x, c.y);
        }
      } // (the warmer they get, the harder they beat on it)
      if (d < 520 && live() && !T.cold) {
        T.cold = 1;
        K.said = GS.time;
        radio(RADIO.place.cold, 'Reyes', 2);
      }
      if (c.st === 'cold' && live() && !T.show && seen(c) && GS.time - (K.said ?? GS.time) > 6) {
        T.show = 1;
        c.show = COLD.show;
      }
    }
    if (c.show > 0 && live()) {
      if ((c.beat = (c.beat || 0) - dt) <= 0) {
        c.beat = 0.34;
        c.hitT = GS.time;
        sfx.boxBang(c.x, c.y);
        sparks(c.x, c.y - 17, [1, 0.8, 0.45], 3, 160);
        mist(c, 2, 0.8);
      }
      if ((c.show -= dt) <= 0) openUp(c, true);
      continue;
    } // all of them at the doors at once, and the chain goes
    if (c.st === 'dry' && live() && (c.t -= dt) <= 0) openUp(c, false);
  }
  for (const L of K.logs) if (L.st === 'roll') tickLogs(L, dt);
  if (K.drop) {
    for (const q of K.drop) {
      q.v -= 620 * dt;
      q.e.z += q.v * dt;
      if (q.e.z <= 0 || q.e.dead) {
        q.e.z = 0;
        q.off = true;
        dust(q.e.x, q.e.y, 2, 40, 0.8, 0.5);
        sfx.thump(q.e.x, q.e.y);
      }
    }
    K.drop = K.drop.filter(q => !q.off);
  }
}
// the ones the cold is going off, while they're out of sight: which way they are, no more (ui/markers.js)
export function parkMarks() {
  if (!GS.park || !live()) return [];
  return GS.park.cold
    .filter(c => c.st === 'dry')
    .map(c => ({ x: c.x, y: c.y, col: '#ffb35c', label: 'TRAILER', far: true }));
}

// ---- drawn ----
// the lamp over its doors: an icy white while its motor runs; the motor dead, amber, guttering out
const lampOf = c =>
  c.st === 'cold'
    ? [0.55, 0.85, 1.15]
    : c.st === 'dry'
      ? Math.sin(GS.time * 9 + 2 * Math.sin(GS.time * 23)) > -0.3
        ? [1.2, 0.5, 0.1]
        : null
      : null;
function drawCold(c) {
  const jolt = Math.max(0, 1 - (GS.time - (c.hitT ?? -9)) * 6) * (c.st === 'open' ? 0 : 1);
  drawStreet3D('reefer', c.x, c.y - 122, Math.PI / 2, 1, 0, 0, 0, 0, 'cold' + c.i);
  const e = 1 - (1 - c.open) ** 2,
    sw = 2.1 * e + (c.open > 0 && c.open < 1 ? 0.12 * Math.sin(c.open * 9) : 0) + 0.05 * jolt;
  drawStreet3D('rdoora', c.x + 22, c.y - 1, Math.PI / 2 - sw, 1, 0, 0, 0, 0, 'colda' + c.i);
  drawStreet3D('rdoorb', c.x - 22, c.y - 1, Math.PI / 2 + sw * 0.94, 1, 0, 0, 0, 0, 'coldb' + c.i);
  const k = cold(c),
    strain = c.show > 0 ? 1.2 * Math.abs(Math.sin(GS.time * 40)) : 0;
  if (c.st !== 'open')
    drawStreet3D(
      'rchain',
      c.x + 1.6 * jolt * Math.sin(GS.time * 60),
      c.y + 1.5 + 1.5 * jolt + strain,
      Math.PI / 2,
      1,
      0,
      0,
      0,
      0,
      'coldc' + c.i
    );
  if (GS.SHMODE) return;
  figFlush();
  if (k > 0.02) {
    // rime: over the back of its roof, and round the edges of its doors
    const w = 0.85 * Math.min(1, k * 1.3),
      top = c.y - 77 * TILT,
      wh = [1.1, 1.15, 1.2];
    setH(2);
    quad(R.rime, c.x, top - 18, 0, 0.43, 0.46, ...wh, w, 0, 0, 0, 0);
    quad(R.rime, c.x - 4, top - 62 * k, 1.7, 0.6 * k, 0.4, ...wh, 0.7 * w, 0, 0, 0, 0);
    for (const sd of c.st === 'open' ? [] : [-1, 1]) {
      quad(R.rime, c.x + sd * 15, c.y - 27 * TILT, sd, 0.13, 0.12, ...wh, w, 0, 0, 0, 0);
      quad(R.rime, c.x + sd * 9, c.y - 70 * TILT, -sd, 0.16, 0.08, ...wh, w, 0, 0, 0, 0);
    }
  }
  if (c.st !== 'open') glint(c.x, c.y - 38 * TILT, c.i);
  const l = lampOf(c);
  if (l) {
    const y = c.y - 79 * TILT;
    quad(R.pixel, c.x, y, 0, 0.9, 0.7, 0, 0, 0, 1, l[0] * 2.6, l[1] * 2.6, l[2] * 2.6, 1);
    quad(R.glow, c.x, y, 0, 0.16, 0.16, 0, 0, 0, 0, l[0] * 0.8, l[1] * 0.8, l[2] * 0.8, 0);
  }
}
// a round in it: the load rocks against its chains, and settles
const jolted = L => {
  const t = GS.time - (L.hitT ?? -9);
  return t < 0.7 ? Math.sin(t * 34) * (1 - t / 0.7) ** 2 : 0;
};
function drawLoad(L) {
  drawStreet3D(
    L.st === 'up' ? 'logtr' : 'logtrd',
    L.x,
    L.y,
    (L.dir > 0 ? -Math.PI / 2 : Math.PI / 2) + 0.012 * jolted(L),
    1,
    0,
    0,
    0,
    0,
    'load' + L.i
  );
  if (L.st !== 'up' || GS.SHMODE) return;
  figFlush();
  for (const [i, [x, y]] of binders(L).entries()) glint(x, y - 36 * TILT, L.i * 2 + i + 0.4);
}
function drawLog(o) {
  drawPick3D(
    o,
    o.m,
    pickTurn(o.ax + (o.k % 3 === 1 ? Math.PI : 0), o.ax, o.roll),
    o.x + (o.on ? 1.6 * jolted(GS.park.logs[o.id >= 20409 ? 1 : 0]) : 0),
    o.y,
    o.z,
    1,
    1,
    GS.gA ?? 1,
    9999
  );
}
// on the ground before their doors, under everything (render.js): the frost they keep, and creeping back as the cold goes;
// what came out with the dead; and the water it all turns to
export function parkGround(vis) {
  const K = GS.park;
  if (!K) return;
  for (const c of K.cold) {
    if (!vis(c.x, c.y, 260)) continue;
    const k = cold(c),
      s = Math.sqrt(c.spill);
    if (c.wet > 0.02) {
      const w = Math.sqrt(c.wet);
      quad(R['puddle' + (c.i % 4)], c.x + 4, c.y + 20, 0.1, 1.5 * w, 1.15 * w, 0.8, 0.85, 0.95, 0.85 * w, 0, 0, 0, 0);
      quad(
        R['puddle' + ((c.i + 1) % 4)],
        c.x - 12,
        c.y + 38 * w,
        1.4,
        1.1 * w,
        0.7 * w,
        0.8,
        0.85,
        0.95,
        0.7 * w,
        0,
        0,
        0,
        0
      );
    }
    if (k > 0.02) {
      quad(R.rime, c.x, c.y + 14, 0.4 + c.i, 1.0 * k, 0.62 * k, 0.75, 0.8, 0.88, 0.8, 0, 0, 0, 0);
      quad(R.rime, c.x + 9, c.y + 8, 2 + c.i, 0.75 * k, 0.5 * k, 0.75, 0.8, 0.88, 0.6, 0, 0, 0, 0);
    }
    if (s > 0.02) {
      const o = Math.min(1, c.open * 1.2);
      quad(R.rime, c.x, c.y + 44, 1.1 + c.i, 2.1 * s * o, 1.5 * s * o, 0.62, 0.68, 0.76, 0.85, 0, 0, 0, 0);
      quad(R.rime, c.x + 14, c.y + 78, 2.7 + c.i, 1.6 * s * o, 1.2 * s * o, 0.62, 0.68, 0.76, 0.6, 0, 0, 0, 0);
    }
  }
}
// with the street's things, back to front (draw-props.js)
export function parkProps(push, vis) {
  const K = GS.park;
  if (!K) return;
  for (const c of K.cold) if (vis(c.x, c.y - 122, 260)) push(c.y - 3, drawCold, c);
  for (const L of K.logs) {
    if (vis(L.x, L.y, 260)) push(L.y + 104, drawLoad, L);
    for (const o of L.logs)
      if (vis(o.x, o.y, 260)) push(o.on ? L.y + 105 + o.z * 0.1 : o.y + 60 + o.z * 0.1, drawLog, o);
  }
}
// the moon on their roofs: in the shadow picture (render.js) each trailer's own shadow lies over it, all but a strip, so
// it's taken off the roofs again (their backs stay in the shade, facing away from the moon as they do)
export function parkRoofs() {
  const K = GS.park;
  if (!K) return;
  flush();
  gl.blendEquation(gl.FUNC_ADD);
  gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_COLOR);
  GS.SHS = 1;
  setH(0);
  const roof = (x, y, w, h) => quad(R.pixel, x, y - 77 * TILT, 0, w, h, 1, 1, 1, 1, 0, 0, 0, 0);
  for (const c of K.cold) roof(c.x, c.y - 122, 46.8 / 4, 238 / 4);
  for (const q of PIT.props) if (q.kind === 'boxtr') roof(q.x, q.y, 238 / 4, 46.8 / 4);
  flush();
  gl.blendEquation(gl.MAX);
  gl.blendFunc(gl.ONE, gl.ONE);
}
export function parkLights() {
  const K = GS.park;
  if (!K) return;
  for (const c of K.cold) {
    const l = lampOf(c);
    if (l) addLight(c.x, c.y + 16, 120, l[0] * 0.42, l[1] * 0.42, l[2] * 0.42);
    if (c.spill > 0) addLight(c.x, c.y + 50, 190, 0.34 * c.spill, 0.5 * c.spill, 0.7 * c.spill); // (the cold white light in it, on the mist)
  }
}
