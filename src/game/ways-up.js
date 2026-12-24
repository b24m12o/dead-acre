/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Two places where the dead have a way up of their own, so the night there isn't one line of them:
//  - the quarry: most of them walk up the haul ramp, but from the night's second rush on some climb the pit wall and
//    come over its edge by you. Loose stones go first
//  - Hollow Hill: from the second rush on, more and more of them get up out of the graves round you, and in the last one
//    most do. A headstone shakes, then its grave opens
// They are packs the night had anyway, brought up another way: no more of them than there were. Each shows itself a
// second before (WAY.lead), so where you stand is what you have to change, not how fast you shoot.
import { GS } from '../core/gs.js';
import { GK } from '../core/scale.js';
import { d2, rand } from '../core/util.js';
import { LAYOUT, MH, MW, TILE, ttype } from '../world/map.js';
import { blockPt, reachPt } from '../world/nav.js';
import { sfx } from '../audio/sfx.js';
import { showStreak } from '../ui/callouts.js';
import { asRunner } from '../actors/enemies.js';
import { chips, dust } from '../render/effects.js';

// lead: the warning (s); gap: between one and the next over the same stretch of edge; rim, grave: how many of the packs
// come that way (the graves: in the rush before the last, and in the last); run: how many of those come up
// running; each: how many get up from one, one after another; again: how long (s) before more come out of the same
// one; near, far: how far from you (the rim: at least; the graves: between), life size; wide: how far out the graves may
// be when too few are left closer (they're dug at random: some nights none is near)
export const WAY = {
  lead: 1.15,
  gap: 0.3,
  rim: 0.85,
  grave: [0.7, 0.8],
  run: { rim: 0.4, grave: 0.45 },
  each: 3,
  again: 2.4,
  near: 260,
  far: [170, 640],
  wide: 1050,
};
const EARTH = [0.22, 0.165, 0.11]; // (what's thrown up out of a grave: soil, not the street's pale dust)
const RIM = 36; // the row of rock along the pit's north edge (layouts.js quarry); the ramp goes up through x 28 to 32

// which of the two this night is, if either: a plain night of rushes at one of those places
export const ownWay = () =>
  GS.RUN && !GS.RUN.tut && !GS.RUN.practice && !GS.horde && GS.RUN.sig !== 'siege' && GS.RUN.sig !== 'horde'
    ? { quarry: 'rim', hill: 'grave' }[LAYOUT] || null
    : null;
const free = (x, y) => !blockPt(x, y) && reachPt(x, y);

// two places a pack climbs over the edge: on your side of it, by you, but never right on top of you
export function rimSpots() {
  const P = GS.P,
    up = P.y < (RIM + 0.5) * TILE, // you're up in the yard: they come up to you. Down in the pit: over the edge, down onto you
    out = [];
  for (let x = 9; x <= 51; x++) {
    if ((x > 25 && x < 35) || ttype[RIM * MW + x] !== 2) continue;
    const y = up ? RIM - 0.4 : ttype[(RIM + 1) * MW + x] === 2 ? RIM + 2.4 : RIM + 1.4,
      X = (x + 0.5) * TILE,
      Y = y * TILE,
      d = Math.sqrt(d2(X, Y, P.x, P.y));
    if (d < WAY.near * GK || !free(X, Y)) continue;
    out.push({ x: X, y: Y, d: d + rand(0, 110), up });
  }
  out.sort((a, b) => a.d - b.d);
  const a = out[0],
    b = out.find(q => a && Math.abs(q.x - a.x) > 3 * TILE);
  return a ? [a, b || a] : null;
}
// the graves a pack gets up from: n of them, round you on every side; ones not opened yet first, then, once it has had
// time to empty (WAY.again), more out of the same hole
export function graveSpots(n, reach = WAY.far[1]) {
  const P = GS.P,
    lo = WAY.far[0] * GK,
    hi = reach * GK,
    used = (GS.risen = GS.risen || new Map()),
    all = [];
  for (let ty = Math.max(3, Math.floor((P.y - hi) / TILE)); ty <= Math.min(MH - 4, Math.floor((P.y + hi) / TILE)); ty++)
    for (
      let tx = Math.max(3, Math.floor((P.x - hi) / TILE));
      tx <= Math.min(MW - 4, Math.floor((P.x + hi) / TILE));
      tx++
    ) {
      const i = ty * MW + tx;
      if (ttype[i] !== 8 || GS.time - (used.get(i) ?? -99) < WAY.again) continue;
      const x = (tx + 0.5) * TILE,
        y = (ty + 1) * TILE + 6,
        d = Math.sqrt(d2(x, y, P.x, P.y));
      if (d < lo || d > hi || !free(x, y)) continue;
      all.push({ i, x, y, d: d + rand(0, 90) + (used.has(i) ? 120 : 0), side: Math.floor(((Math.atan2(y - P.y, x - P.x) + Math.PI) / (Math.PI * 2)) * 4) % 4 }); // prettier-ignore
    }
  if (all.length < Math.min(5, n) && reach < WAY.wide) return graveSpots(n, WAY.wide);
  if (all.length < Math.min(2, n)) return null;
  // the nearest of each side in turn, so they're round you and not in one row
  all.sort((a, b) => a.d - b.d);
  const out = [],
    took = [0, 0, 0, 0];
  while (out.length < n && all.length) {
    const lo2 = Math.min(...took.filter((_, s) => all.some(q => q.side === s))),
      k = all.findIndex(q => took[q.side] === lo2);
    took[all[k].side]++;
    out.push(all.splice(k, 1)[0]);
  }
  for (const q of out) used.set(q.i, GS.time);
  return out;
}
// a pack of n walkers' way up tonight, or null: they come out of the dark like the rest. Gives where each comes up and
// how long till it does; the warning is given here
export function wayUp(SG, n, runners) {
  const way = SG && !SG.horde && !SG.lull && ownWay(),
    last = way && SG.i >= SG.cuts.length;
  if (!way || SG.i < 1 || (runners && !last)) return null;
  if (Math.random() > (way === 'rim' ? WAY.rim : WAY.grave[last ? 1 : 0])) return null;
  const at = way === 'rim' ? rimSpots() : graveSpots(Math.ceil(n / WAY.each));
  if (!at) return null;
  if (SG.told !== way) {
    SG.told = way;
    if (way === 'rim')
      showStreak('They climb up the wall', 'They come over the edge of the pit · falling stones show you where', true);
    else {
      showStreak('The graves open', 'Shoot or shove a loose headstone, and it falls over the hole', true);
      sfx.bell(GS.P.x, GS.P.y);
    }
  }
  const out = [];
  for (let k = 0; k < n; k++) {
    const s = at[k % at.length],
      row = (k / at.length) | 0;
    out.push(
      way === 'rim'
        ? { x: s.x + (row % 2 ? 1 : -1) * rand(4, 13), y: s.y, t: WAY.lead + row * WAY.gap + rand(0, 0.12), way, s }
        : { x: s.x, y: s.y, t: WAY.lead + (k % at.length) * 0.09 + row * 0.8, way, s }
    );
  }
  if (way === 'rim') for (const s of new Set(at)) stones(s, 3);
  else for (const s of at) shakeStone(s);
  return out;
}
// loose stones off the edge, once and again while they climb
function stones(s, n) {
  const y = RIM * TILE + 16;
  chips(s.x, y, 5, [0.5, 0.47, 0.41], 4, 90);
  dust(s.x, y, 3, 34, 1, 0.8);
  sfx.scrape(s.x, y);
  if (n > 1) GS.later.push({ t: 0.38, fn: () => stones(s, n - 1) });
}
function shakeStone(s) {
  (GS.shook = GS.shook || new Map()).set(s.i, GS.time);
  dust(s.x, s.y, 2, 30, 1, 0.5, EARTH);
  chips(s.x, s.y, 3, [0.36, 0.28, 0.2], 3, 80);
  sfx.dig(s.x, s.y);
}
// how far a headstone has been shaken to the side just now (decor.js drawGrave), in px
export function stoneShake(i) {
  const t0 = GS.shook && GS.shook.get(i);
  if (t0 === undefined) return 0;
  const t = GS.time - t0;
  if (t > WAY.lead + 0.5 || t < 0) return 0;
  const k = t < WAY.lead ? 0.35 + (0.65 * t) / WAY.lead : 1 - (t - WAY.lead) / 0.5;
  return Math.sin(t * 52 + i) * 1.9 * k;
}
// one of them comes up, there (e: made by the night's own hand, core/update.js)
export function cameUp(e, q) {
  e.emerge = 0;
  e.aw = 9;
  e.hunt = true;
  e.a = Math.atan2(GS.P.y - e.y, GS.P.x - e.x);
  if (!e.run && !e.elite && !e.shield && Math.random() < WAY.run[q.way]) asRunner(e);
  if (q.way === 'rim') {
    e.emRate = 1.5; // hauling itself over
    dust(e.x, e.y, 3, 40, 1, 0.8);
    if (Math.random() < 0.4) sfx.scrabble(e.x, e.y);
  } else {
    e.emRate = 1.3;
    if (!(GS.burst || (GS.burst = [])).some(b => b.x === q.x && b.y === q.y))
      GS.burst.push({ x: q.x, y: q.y, a: rand(-0.35, 0.35), t: GS.time }); // (it stays open: draw-props.js drawFlatPits)
    dust(q.x, q.y, 6, 60, 1, 0.8, EARTH);
    chips(q.x, q.y, 6, [0.42, 0.34, 0.24], 4, 200);
    sfx.dig(q.x, q.y);
  }
}
