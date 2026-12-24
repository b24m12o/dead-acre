/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The Gravekeeper's own fight: the open graves. The sexton dug three for the morning's burials, each below its
// headstone with the spoil heaped beside it. You can't cross one and the dead go round them, but rounds fly over.
// Seeing, the Gravekeeper knows his hill and steps round them. Once his lantern is smashed he's blind and walks
// straight at the last gunshot he heard, so shoot from across an open grave and he walks into it. He's stuck in it
// to the chest, and every hit lands as on an opening, until he hauls himself out. The sides cave in behind him,
// and that grave is filled.
// And while he can see, there's no keeping him at arm's length: it's his hill. Kept off long enough he drives his spade in,
// goes down into the ground where he stands and hunts you under it, by your footsteps, faster than you can run. The turf
// heaves along his way, and cracks under you before he's out of it: get off it, and then he's yours for a moment. He's no
// quick turner under there, and he can't see: lead him across an open grave and he breaks out into it, stuck (delve).
import { GS } from '../core/gs.js';
import { GK } from '../core/scale.js';
import { angDiff, clamp, rand } from '../core/util.js';
import { MH, MW, ROAD, TILE, grid, ttype } from '../world/map.js';
import { reachPt } from '../world/nav.js';
import { sfx } from '../audio/sfx.js';
import { showStreak } from '../ui/callouts.js';
import { chips, decal, dust, floatText, shake } from '../render/effects.js';
import { radarTile } from '../ui/radar.js';
import { viewH, viewW } from '../render/sprites.js';
import { bossWarn, interruptBoss } from './bosses.js';
import { hurtPlayer } from '../game/combat.js';
import { freeAround, roofed } from '../game/boss-flow.js';
import { R } from '../render/atlas.js';
import { stoneAt } from '../render/decor.js';
import { thr } from '../audio/audio.js';

// n: graves dug; near: how far from you they're dug (px, life size); hold: how long he's stuck in one (by phase);
// out: how long he takes to haul himself out; sink: how far down he stands in it (his figure's units: waist-deep);
// dmg: how much harder he's hit down there
export const PIT = { n: 3, near: [170, 720], gap: 4, hold: [4.6, 4.1, 3.6], out: 0.9, sink: -30, dmg: 1.35 };

export function resetPits() {
  for (const p of GS.pits || []) if (!p.filled) openTiles(p, false);
  GS.pits = [];
}
function openTiles(p, solid) {
  for (const i of p.tiles) {
    grid[i] = solid ? 1 : 0;
    ttype[i] = solid ? 11 : 0; // (11: like the river: you can't cross it, but shots and sight go over it)
    radarTile(i);
  }
  GS.flowTile = -1;
}
const freeT = (x, y) => x > 2 && y > 2 && x < MW - 3 && y < MH - 3 && !grid[y * MW + x] && !ROAD[y * MW + x];
// three graves dug below their headstones round where you stand as his night falls: one tile wide, two long
export function digPits(cx = GS.P.x, cy = GS.P.y) {
  resetPits();
  const spots = [];
  for (let ty = 3; ty < MH - 5; ty++)
    for (let tx = 3; tx < MW - 4; tx++) {
      if (ttype[ty * MW + tx] !== 8) continue; // a headstone
      const a = ty + 1,
        b = ty + 2;
      if (
        !freeT(tx, a) ||
        !freeT(tx, b) ||
        !freeT(tx - 1, a) ||
        !freeT(tx - 1, b) ||
        !freeT(tx + 1, a) ||
        !freeT(tx + 1, b)
      )
        continue; // (the ground either side free: a way round it, and the spoil heaped on the right)
      if (ttype[(ty + 3) * MW + tx] === 8) continue; // (and no stone at its foot: the next row's would stand up into it)
      const x = (tx + 0.5) * TILE,
        y = (ty + 2) * TILE,
        d = Math.hypot(x - cx, y - cy);
      if (d < PIT.near[0] || d > PIT.near[1]) continue;
      if (!reachPt(x - TILE, y) || !reachPt(x + TILE, y)) continue;
      // dug already, out of sight: not where you're looking (or as near it as there's ground for)
      const seen =
        Math.abs(x - GS.camX - viewW / 2) < viewW / 2 + 40 && Math.abs(y - GS.camY - viewH / 2) < viewH / 2 + 60;
      spots.push({ tx, ty: a, x, y, d: d + rand(0, 120) + (seen ? 600 : 0) });
    }
  spots.sort((p, q) => p.d - q.d);
  for (const s of spots) {
    if (GS.pits.length >= PIT.n) break;
    if (GS.pits.some(p => Math.abs(p.tx - s.tx) < PIT.gap && Math.abs(p.ty - s.ty) < PIT.gap + 1)) continue;
    const p = {
      tx: s.tx,
      ty: s.ty,
      x: s.x,
      y: s.y,
      tiles: [s.ty * MW + s.tx, (s.ty + 1) * MW + s.tx],
      filled: false,
      held: 0,
    };
    stoneAt((s.ty - 1) * MW + s.tx).kerb = false; // (dug up with it)
    openTiles(p, true);
    GS.pits.push(p);
  }
  return GS.pits.length;
}
// how far a point is from an open grave's edge (0 inside it)
function edgeD(p, x, y) {
  const dx = Math.max(0, Math.abs(x - p.x) - TILE / 2),
    dy = Math.max(0, Math.abs(y - p.y) - TILE);
  return Math.hypot(dx, dy);
}
// each frame of the Gravekeeper's on his feet: seeing, he goes round an open grave; blind, he goes in. True: he fell
export function pitStep(e, ph) {
  if (!GS.pits || !GS.pits.length || e.emerge < 1) return false;
  for (const p of GS.pits) {
    if (p.filled) continue;
    const d = edgeD(p, e.x, e.y);
    if (e.blindT > 0) {
      if (d < 6 * GK) {
        fallIn(e, p, ph);
        return true;
      }
      continue;
    }
    const keep = e.r * 0.45 + 8 * GK;
    if (d < keep) {
      // shouldered out to the edge, the way round it
      const ex = clamp(e.x, p.x - TILE / 2, p.x + TILE / 2),
        ey = clamp(e.y, p.y - TILE, p.y + TILE),
        ox = e.x - ex,
        oy = e.y - ey,
        L = Math.hypot(ox, oy) || 1;
      e.x = ex + (ox / L) * keep;
      e.y = ey + (oy / L) * keep;
    }
  }
  return false;
}
function fallIn(e, p, ph) {
  interruptBoss(e);
  e.st = 'pit';
  e.stT = PIT.hold[ph] ?? PIT.hold[0];
  e.busyT = e.stT;
  e.pit = p;
  e.pitZ = 0;
  e.tvx = e.tvy = e.vx = e.vy = e.kx = e.ky = 0;
  p.held++;
  openTiles(p, false); // (he fills it: the ground there is his till he's out)
  dust(p.x, p.y, 14, 90, 1.4, 1);
  chips(p.x, p.y, 10, [0.36, 0.28, 0.2], 4, 260);
  sfx.thump(p.x, p.y);
  sfx.dig(p.x, p.y);
  sfx.roar(p.x, p.y);
  shake(0.4);
  GS.hitstop = Math.max(GS.hitstop || 0, 0.05);
  showStreak('Into the grave', 'He is stuck · pour it on');
}
// down in it: he claws at the sides, the spade thrown up over the edge, and hauls himself out
export function tickPit(e, dt) {
  const p = e.pit;
  e.stT -= dt;
  e.x = p.x;
  e.y = p.y;
  e.tvx = e.tvy = e.vx = e.vy = e.kx = e.ky = 0;
  e.face = Math.atan2(GS.P.y - e.y, GS.P.x - e.x);
  const up = e.stT < PIT.out ? 1 - e.stT / PIT.out : 0;
  e.pitZ = Math.min(1, (e.pitZ || 0) + dt * 6) * (1 - up);
  e.z = PIT.sink * e.pitZ;
  if (Math.random() < dt * 5) dust(p.x + rand(-16, 16), p.y + rand(-30, 30), 1, 40, 1, 0.7);
  if (Math.random() < dt * 1.5) sfx.dig(p.x, p.y);
  if (e.stT <= 0) {
    e.z = 0;
    e.pit = null;
    p.filled = true;
    e.st = 'move';
    e.recT = 0.5;
    e.busyT = 0;
    dust(p.x, p.y, 12, 80, 1.3, 1);
    chips(p.x, p.y, 8, [0.36, 0.28, 0.2], 4, 220);
    sfx.roar(p.x, p.y);
    shake(0.3);
    floatText(p.x, p.y - 50, 'The grave caves in', '#c8b898', 14);
  }
}

// ---- under the hill ----
// far: how far off he has to be (px, life size) and for how long (s) before he goes under; every: by phase; down: going
// under. Under there he hunts you by your feet: run: his pace while he's a way off, near: by you (px a second, faster
// than you run), within: what "by you" is; turn: how sharply he can come round, a way off and by you (radians a second: he
// overruns you if you cut across him); max: how long he keeps it up. at: this near your feet the ground cracks, up: how
// long till he's out of it, lead: how far on along your way it cracks (s), r: what he throws off it. rest: how long he's
// open after; sly: hurt, he only comes up if you're still over him: off it too soon and he's after you again, this many
// times, by phase, before he comes up whatever you do (so it's the last moment to roll, not the first). again: how many
// more times, by phase, he goes straight back under if you've got clear of him (past clear)
export const DELVE = {
  far: 330,
  wait: 1.6,
  every: [10, 8.5, 7],
  down: 0.55,
  run: 330,
  near: 165,
  within: 130,
  turn: [5, 2.6],
  max: 5,
  at: 30,
  up: 0.8,
  lead: 0.35,
  r: 60,
  rest: 1.1,
  again: [1, 1, 2],
  sly: [0, 1, 2],
  clear: 200,
  deep: -118,
};
const EARTH = [0.3, 0.23, 0.16];
// ground he can come up through: open, clear of the walls and the stones, and somewhere you could walk to
const soft = (x, y) => freeAround(x, y, 18) && reachPt(x, y) && !roofed(x, y);
// kept off long enough: is this the moment? (bosses.js bossGrave)
export function delveStart(e, dist, dt, ph) {
  e.dvT = (e.dvT ?? 5) - dt;
  e.dvF = dist > DELVE.far * GK ? (e.dvF || 0) + dt : 0;
  if (e.blindT > 0) return false;
  const again = e.dvN > 0 && dist > DELVE.clear * GK;
  if (e.recT > 0 || (!again && (e.dvT > 0 || e.dvF < DELVE.wait))) return false;
  e.dvN = again ? e.dvN - 1 : DELVE.again[ph];
  e.dvT = DELVE.every[ph];
  e.dvF = 0;
  interruptBoss(e);
  e.st = 'delve';
  e.dv = {
    x: e.x,
    y: e.y,
    ok: [e.x, e.y], // (the last place he passed that he could come up through)
    a: Math.atan2(GS.P.y - e.y, GS.P.x - e.x),
    t: 0,
    k: 0,
    n: 0,
    sly: DELVE.sly[ph],
    heave: [], // (the turf up over him: render/draw-props.js)
    up: null,
  };
  e.busyT = 9;
  e.tvx = e.tvy = e.vx = e.vy = e.kx = e.ky = 0;
  sfx.dig(e.x, e.y);
  sfx.grunt(e.x, e.y, true);
  if (GS.RUN && !GS.RUN.delveTold) {
    GS.RUN.delveTold = true;
    showStreak('He hunts you under the hill', 'Get off the ground that cracks, or lead him into an open grave', true);
  }
  return true;
}
// the turf sunk again behind him: the furrow he leaves
const furrow = h => decal(R.hole, h.x, h.y, rand(0.3, 0.42), [0.5, 0.4, 0.28, 0.8], [0, 0, 0], 60);
// where the ground cracks: a little on along your way, or the nearest to it he can come up through
function crackAt(D) {
  const P = GS.P,
    x = P.x + P.vx * DELVE.lead,
    y = P.y + P.vy * DELVE.lead;
  if (soft(x, y)) return [x, y];
  for (let r = 16; r <= 64; r += 16)
    for (let k = 0; k < 8; k++) {
      const a = D.a + Math.PI + (k * Math.PI) / 4,
        x1 = P.x + Math.cos(a) * r,
        y1 = P.y + Math.sin(a) * r;
      if (soft(x1, y1)) return [x1, y1];
    }
  return null;
}
// each frame of it (queen.js): down, after you, and up
export function tickDelve(e, dt, ph) {
  const D = e.dv,
    P = GS.P;
  D.t += dt;
  e.tvx = e.tvy = e.vx = e.vy = e.kx = e.ky = 0;
  e.unw = null;
  e.under = D.t > DELVE.down * 0.7 && !(D.up && D.t > D.up - 0.12);
  if (D.t < DELVE.down) {
    e.z = DELVE.deep * (D.t / DELVE.down) ** 2;
    if (Math.random() < dt * 40) dust(e.x + rand(-18, 18), e.y + rand(-6, 14), 1, 60, 1.1, 0.9, EARTH);
    if (Math.random() < dt * 14) chips(e.x, e.y, 2, [0.36, 0.28, 0.2], 4, 240);
  } else if (!D.up) {
    // after your feet: fast from a way off, then no quicker to turn than a thing that size can be
    const dx = P.x - D.x,
      dy = P.y - D.y,
      d = Math.hypot(dx, dy),
      by = d < DELVE.within,
      sp = by ? DELVE.near : DELVE.run,
      w = DELVE.turn[by ? 1 : 0] * dt;
    D.a += clamp(angDiff(D.a, Math.atan2(dy, dx)), -w, w);
    D.x = clamp(D.x + Math.cos(D.a) * sp * dt, 4 * TILE, (MW - 4) * TILE);
    D.y = clamp(D.y + Math.sin(D.a) * sp * dt, 4 * TILE, (MH - 4) * TILE);
    if (soft(D.x, D.y)) D.ok = [D.x, D.y];
    e.z = DELVE.deep;
    // the turf over him
    D.k += sp * dt;
    while (D.k > 9) {
      D.k -= 9;
      const x = D.x + rand(-5, 5),
        y = D.y + rand(-5, 5);
      D.heave.push({ x: D.x, y: D.y, a: D.a, s: ++D.n });
      if (D.heave.length > 9) furrow(D.heave.shift());
      if (D.n % 3 === 0) dust(x, y, 1, 30, 0.7, 0.7, EARTH);
      chips(x, y, 1, EARTH, 3, 130);
    }
    if (thr('delve', 150)) sfx.scrape(D.x, D.y);
    // he can't see under there: an open grave across his way, and he breaks out into it
    const pit = (GS.pits || []).find(p => !p.filled && edgeD(p, D.x, D.y) < 3);
    if (pit) {
      D.heave.forEach(furrow);
      e.dv = null;
      e.under = false;
      e.dvN = 0;
      fallIn(e, pit, ph);
      e.pitZ = 1; // (up into it from below)
      return;
    }
    const late = D.t > DELVE.down + DELVE.max,
      at = d < DELVE.at || late ? (late ? D.ok : crackAt(D)) : null;
    if (at) {
      [D.x, D.y] = at;
      D.up = D.t + DELVE.up;
      bossWarn({ x: D.x, y: D.y, r: DELVE.r / GK, dur: DELVE.up - 0.2, k: 'dead' });
      sfx.bell(D.x, D.y);
      sfx.dig(D.x, D.y);
    }
  } else if (D.sly > 0 && D.t >= D.up - 0.32 && !D.set && Math.hypot(P.x - D.x, P.y - D.y) > DELVE.r) {
    // you were off it too soon: after you again
    D.sly--;
    D.up = null;
    D.a = Math.atan2(P.y - D.y, P.x - D.x);
    sfx.grunt(D.x, D.y);
  } else {
    if (D.t >= D.up - 0.32) D.set = true;
    const u = clamp((D.t - (D.up - 0.32)) / 0.32, 0, 1);
    if (!u && Math.random() < dt * 40) dust(D.x + rand(-24, 24), D.y + rand(-18, 18), 1, 40, 0.9, 0.7, EARTH);
    e.z = DELVE.deep * (1 - u) ** 2;
    e.face = Math.atan2(P.y - e.y, P.x - e.x);
    if (u > 0.35 && !D.hit) {
      D.hit = true;
      D.heave.splice(0).forEach(furrow);
      decal(R.hole, D.x, D.y, 1.7, [0.55, 0.42, 0.3, 0.95], [0, 0, 0], 120);
      dust(D.x, D.y, 16, 130, 1.5, 1.1, EARTH);
      chips(D.x, D.y, 18, [0.36, 0.28, 0.2], 5, 380);
      sfx.thump(D.x, D.y);
      sfx.roar(D.x, D.y, 'grave');
      shake(0.45);
      const dx = P.x - D.x,
        dy = P.y - D.y,
        d = Math.hypot(dx, dy) || 1;
      if (GS.state === 'play' && d < DELVE.r && P.inv <= 0) {
        hurtPlayer(e.dmg * 0.8, D.x, D.y, 'the Gravekeeper');
        P.vx += (dx / d) * 420 * GK;
        P.vy += (dy / d) * 420 * GK;
      }
    }
    if (D.t >= D.up) {
      e.z = 0;
      e.dv = null;
      e.under = false;
      e.st = 'move';
      e.recT = DELVE.rest;
      e.busyT = 0;
      // straight into it from there, before you've your roll back: a spadeful in your eyes, wide, then the hook
      e.tailT = 0;
      e.hkT = Math.min(e.hkT ?? 3, 0.8);
      e.mortT = Math.max(e.mortT, 1.2);
      e.k2T = Math.max(e.k2T ?? 7, 1.5);
      e.knT = Math.max(e.knT ?? 4, 3);
      e._ax = null; // (his joints from here, not swept over from where he went down)
    }
  }
  if (e.dv) {
    e.x = D.x;
    e.y = D.y;
  }
}
