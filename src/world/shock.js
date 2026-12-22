/* Dead Acre · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What a blast does to the street beyond what it breaks outright (physics.js blastWorld), each thing by how far off
// it stands, in the order the shock gets there. Right under it the surface is dug up: a hole in the road, the paving
// or the dirt, its pieces thrown out and left lying. A little further, a door is blown in, a hydrant's top goes, brick
// is pocked. Further still, glass goes: shop windows and the shelter's, all over the pavement; a car's glass stars
// and its alarm goes off, which the dead hear as they always do (game/noise.js). Furthest, the grass and the trees
// bend away from it, loose paper is thrown up, and the street lamps stutter. The holes, the glass and the pieces are
// painted into the ground once they've lain a while (render/remains.js): the street at dawn shows where you fought.
import { GS } from '../core/gs.js';
import { GK } from '../core/scale.js';
import { TAU, clamp, d2, rand } from '../core/util.js';
import { R } from '../render/atlas.js';
import { WHT, WST, WSTN, WVAR, WVN, isBlock, windows } from '../render/blocks.js';
import { burstHydrant } from '../render/decor.js';
import { decal, part } from '../render/effects.js';
import { startAlarm } from '../game/noise.js';
import { blowDoors } from '../game/doors.js';
import { MH, MW, ROAD, TILE, cars, grassCells, houses, lamps, ttype } from './map.js';
import { blowSheets } from './life.js';
import { breakWindow, wallHit } from './wear.js';

// how far each goes, against the blast's own reach (a grenade's: two and a half metres)
export const SHOCK = {
  crater: 0.5, // the hole and its cracks
  hydrant: 0.7,
  door: 1,
  star: 1.4, // a car's glass
  pock: 1.6, // brick and render
  glass: 2.4, // a window's
  alarm: 2.4, // a parked car's
  bend: 3.2, // grass, trees, paper
  lamp: 4.5, // the street lamps
  speed: 900, // the front, units a second: slower than in life, so you see it go
};
let craters = [];
const fronts = []; // the last few shocks, for what bends to them
export function resetShock() {
  craters = [];
  fronts.length = 0;
}
export const cratersNow = () => craters;

// what's underfoot: 'a' the road, 'c' concrete (the pavement, a floor), 'd' dirt and grass
export function surfaceAt(x, y) {
  const tx = Math.floor(x / TILE),
    ty = Math.floor(y / TILE),
    r = ROAD[ty * MW + tx];
  if (r === 1) return 'a';
  if (r === 2) return 'c';
  if (r) return 'd';
  return houses.some(h => tx >= h.x && tx < h.x + h.w && ty >= h.y && ty < h.y + h.h) ? 'c' : 'd';
}
const BITS = { a: [0.58, 0.58, 0.62], c: [0.95, 0.92, 0.86], d: [0.62, 0.53, 0.4] };

// a piece thrown out, that stays where it comes to rest
function lump(x, y, a, sp, size, c, reg, vz = rand(110, 330)) {
  part({
    k: 4,
    x,
    y,
    z: 0,
    vz,
    vx: Math.cos(a) * sp,
    vy: Math.sin(a) * sp,
    life: rand(1.5, 2.2),
    max: 2.2,
    size,
    rot: rand(0, TAU),
    vr: rand(-11, 11),
    drag: 1.4,
    c,
    tc: c, // (its colour: render.js draws a piece in its tc)
    reg,
    stay: true,
  });
}
export function dropGlass(x, y, k = 1, rot = rand(-0.12, 0.12)) {
  const d = decal(R.glassfall, x, y, (rand(0.8, 1) * k) / GK, [1, 1, 1, 0.9], [0, 0, 0], 60);
  d.rot = rot;
  return d;
}

// dig: it blew on or in the ground (your grenades, mines and pipe bombs), so it leaves a hole. Fuel going up (a car,
// a drum) burns the road and doesn't dig it
export function shockStreet(x, y, Rg, dig) {
  const busy = GS.parts.length > 1400 ? 0.4 : 1, // a big fight: fewer pieces, the same marks
    after = (d, fn) => GS.later.push({ t: d / SHOCK.speed, fn });
  const S0 = surfaceAt(x, y),
    n = Math.round((9 + Rg * 0.12) * busy);
  if (fronts.length > 5) fronts.shift();
  fronts.push({ x, y, r: Rg * SHOCK.bend, t: GS.time });
  if (dig) {
    const r = Rg * SHOCK.crater;
    decal(R.scorch, x, y, Rg / 50 / GK, [1, 1, 1, 0.8], [0, 0, 0], 60); // the soot, round it and under what it threw out
    if (!craters.some(c => d2(c.x, c.y, x, y) < ((c.r + r) * 0.45) ** 2 && c.r > r * 0.65)) {
      // (blown up again: the same hole, not a second one through it)
      craters.push({ x, y, r, s: S0 });
      decal(R['crater_' + S0], x, y, (r * 2) / 100 / GK, [1, 1, 1, 1], [0, 0, 0], 60);
      bareGrass(x, y, r * 0.7);
    }
    for (let i = 0; i < n; i++)
      lump(x, y, rand(0, TAU), rand(1, 5) * Rg, i < n / 5 ? rand(1.2, 1.9) : rand(0.45, 1.1), BITS[S0]);
  }
  singe(x, y, Rg * 0.95);
  // the skirt of dust along the ground, out ahead of the smoke
  for (let i = 0, m = Math.round(14 * busy); i < m; i++) {
    const a = (i / m) * TAU + rand(-0.15, 0.15);
    part({
      k: 2,
      x: x + Math.cos(a) * Rg * 0.4,
      y: y + Math.sin(a) * Rg * 0.4,
      vx: (Math.cos(a) * Rg * 5) / GK,
      vy: (Math.sin(a) * Rg * 5) / GK,
      life: rand(0.6, 1),
      max: 1.1,
      size: rand(0.5, 0.8) * clamp(Rg / 50, 0.8, 1.8),
      grow: 2,
      rot: rand(0, TAU),
      vr: rand(-1, 1),
      drag: 4.5,
      c: S0 === 'd' ? [0.3, 0.25, 0.19] : [0.36, 0.34, 0.32],
    });
  }
  walls(x, y, Rg);
  let bell = true; // (one shop's alarm at the most, however many windows go)
  for (const w of windows) {
    if (w.broke) continue;
    const wy = w.y - TILE * 0.6,
      d = Math.hypot(w.x - x, wy - y);
    if (d > Rg * SHOCK.glass || y < wy - 6) continue; // (from behind the wall it's the bricks that take it)
    const b = bell;
    bell = false;
    after(d, () => !w.broke && breakWindow(w.i, b));
  }
  blowDoors(x, y, Rg * SHOCK.door);
  for (const d of GS.decor) {
    const q = d2(d.x, d.y, x, y);
    if (d.kind === 'hydrant' && q < (Rg * SHOCK.hydrant) ** 2) burstHydrant(d);
    else if (d.kind === 'bus' && !d.smashed && q < (Rg * SHOCK.glass) ** 2) {
      d.smashed = true;
      dropGlass(d.x - 8, d.y + 14);
      dropGlass(d.x + 22, d.y + 15, 0.8);
    }
  }
  let al = null,
    ald = Rg * SHOCK.alarm;
  for (const c of cars) {
    if (c.dead || c.burnt) continue;
    const d = Math.hypot(c.x - x, c.y - y) - 24;
    if (d < 8) continue; // (it went up itself, or it's blown from under)
    if (d < Rg * SHOCK.star) starCar(c, x, y);
    if (c.hasAlarm && !c.alarmUsed && !(c.alarm > 0) && d < ald) {
      al = c;
      ald = d;
    }
  }
  if (al && GS.state === 'play')
    after(ald + 60, () => GS.state === 'play' && !al.dead && !al.alarmUsed && startAlarm(al));
  if (GS.ev !== 'blackout')
    for (const L of lamps) {
      const d = Math.hypot(L.bx - x, L.by - y);
      if (d < Rg * SHOCK.lamp && !L.off && !L.shot && !L.down && !L.broken) after(d, () => !L.off && (L.on = GS.time));
    }
  blowSheets(x, y, Rg * SHOCK.bend);
}
// the grass in the hole goes with the ground; round it, it's burnt black where it stands
function each(x, y, r, fn) {
  for (let ty = Math.max(0, Math.floor((y - r) / TILE)); ty <= Math.min(MH - 1, Math.floor((y + r) / TILE)); ty++)
    for (let tx = Math.max(0, Math.floor((x - r) / TILE)); tx <= Math.min(MW - 1, Math.floor((x + r) / TILE)); tx++)
      fn(ty * MW + tx);
}
function bareGrass(x, y, r) {
  each(x, y, r + 8, i => {
    if (grassCells[i] && grassCells[i].length)
      grassCells[i] = grassCells[i].filter(g => d2(g.x, g.y - 4, x, y) > r * r);
  });
}
function singe(x, y, r) {
  each(x, y, r, i => {
    for (const g of grassCells[i] || [])
      if (!g.burnt && !(g.burn > 0) && Math.hypot(g.x - x, g.y - y) < r * rand(0.6, 1)) g.burnt = true;
  });
}
// the fronts of walls that face it: pocked by what it threw, bits of them on the pavement
function walls(x, y, Rg) {
  const r = Rg * SHOCK.pock;
  each(x, y, r, i => {
    if (!isBlock(ttype[i]) || !WHT[i] || ttype[i] === 9) return;
    const cx = ((i % MW) + 0.5) * TILE,
      cy = (((i / MW) | 0) + 0.5) * TILE,
      d = Math.hypot(cx - x, cy + 20 - y),
      st = WSTN[WST[i]];
    if (d > r || y < cy + 14 || (WVN[st] && WVN[st][WVAR[i]] === 'win')) return;
    for (let k = Math.ceil(5 * (1 - d / r)); k > 0; k--) wallHit(i, cx + rand(-17, 17), cy + 20);
    for (let k = 0; k < 2; k++)
      lump(cx + rand(-16, 16), cy + 21, rand(0.4, Math.PI - 0.4), rand(40, 160), rand(0.5, 1.1), BITS.c);
  });
}
// a car's glass stars on the side it came from, and some of it is on the road
function starCar(c, x, y) {
  const ca = Math.cos(c.a),
    sa = Math.sin(c.a),
    dx = x - c.x,
    dy = y - c.y,
    d = Math.hypot(dx, dy) || 1,
    u = ((dx * ca + dy * sa) / d) * 14 - 4,
    v = ((-dx * sa + dy * ca) / d) * 11;
  c.holes = c.holes || [];
  if (c.shocked) return;
  c.shocked = true;
  if (!c.truck && !c.tanker)
    for (let i = 0; i < 3; i++) {
      const vv = Math.abs(v) < 9.6 && Math.abs(u + 4) < 11 ? 10.5 * (Math.sign(v) || 1) : v; // (off the roof's steel)
      c.holes.push({ u: clamp(u + rand(-5, 5), -20, 13), v: vv + rand(-0.8, 0.8), r: rand(0, TAU), g: true });
    }
  const e = c.truck ? 30 : 23;
  dropGlass(c.x + (dx / d) * e, c.y + (dy / d) * e, 0.62, Math.atan2(-dy, -dx) + Math.PI / 2);
}
// a car going up throws what's loose on it: its bonnet, end over end, and the spare, rolling off down the road
export function carBits(c) {
  if (c.tanker) return;
  const ca = Math.cos(c.a),
    sa = Math.sin(c.a),
    a = rand(0, TAU),
    t = c.tint || [0.7, 0.7, 0.72],
    m = Math.max(...t, 0.01);
  lump(
    c.x + ca * 26,
    c.y + sa * 26,
    a,
    rand(260, 420),
    (c.truck ? 1.2 : 0.95) / GK,
    t.map(q => 0.12 + (0.5 * q) / Math.max(1, m)),
    R.bonnet,
    rand(420, 520)
  );
  const b = c.a + Math.PI + rand(-0.9, 0.9),
    x = c.x - ca * 46,
    y = c.y - sa * 46,
    v = rand(230, 330);
  GS.decor.push({
    kind: 'tire',
    tx: Math.floor(x / TILE),
    ty: Math.floor(y / TILE),
    x,
    y,
    a: b,
    vx: Math.cos(b) * v,
    vy: Math.sin(b) * v,
    va: 0,
  });
}
// how far something that bends is leaning, left or right, from the shocks that have just gone over it
export function shockLean(x, y) {
  let s = 0;
  for (const f of fronts) {
    const dx = x - f.x,
      d = Math.hypot(dx, y - f.y),
      t = GS.time - f.t - d / SHOCK.speed;
    if (d < f.r && t > 0 && t < 1.2) s += (dx / (d + 8)) * (1 - d / f.r) * Math.exp(-t * 4) * Math.cos(t * 11);
  }
  return s;
}
export const shocking = () => fronts.length > 0 && GS.time - fronts[fronts.length - 1].t < 1.6;
