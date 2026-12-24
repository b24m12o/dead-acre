/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The Gravekeeper's own fight: the open graves. The sexton dug three for the morning's burials, each below its
// headstone with the spoil heaped beside it. You can't cross one and the dead go round them, but rounds fly over.
// Seeing, the Gravekeeper knows his hill and steps round them. Once his lantern is smashed he's blind and walks
// straight at the last gunshot he heard, so shoot from across an open grave and he walks into it. He's stuck in it
// to the chest, and every hit lands as on an opening, until he hauls himself out. The sides cave in behind him,
// and that grave is filled.
// And while he can see, there's no keeping him at arm's length: it's his hill. Kept off long enough he drives his spade in,
// goes down into the ground where he stands, and comes up out of a grave by you. The turf heaves along his way and the
// grave cracks open before he's out of it: get off it, and then he's yours for a moment (delve).
import { GS } from '../core/gs.js';
import { GK } from '../core/scale.js';
import { clamp, rand } from '../core/util.js';
import { MH, MW, ROAD, TILE, grid, ttype } from '../world/map.js';
import { reachPt } from '../world/nav.js';
import { sfx } from '../audio/sfx.js';
import { showStreak } from '../ui/callouts.js';
import { chips, decal, dust, floatText, shake } from '../render/effects.js';
import { radarTile } from '../ui/radar.js';
import { viewH, viewW } from '../render/sprites.js';
import { bossWarn, interruptBoss } from './bosses.js';
import { hurtPlayer } from '../game/combat.js';
import { R } from '../render/atlas.js';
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
// far: how far off he has to be (px, life size) and for how long (s); every: by phase; down: going under; pace: under there,
// px a second; up: from the first crack at the other end to his being out; near: how far from you the grave may be; r: what
// he throws off it as he comes up; rest: how long he's open after, before he goes on at you
export const DELVE = {
  far: 330,
  wait: 2.2,
  every: [12, 10, 8.5],
  down: 0.55,
  pace: 460,
  up: 1.15,
  near: [26, 150],
  r: 78,
  rest: 1,
  deep: -118,
};
// a grave by you to come up out of: the ground before a headstone, the one nearest to a couple of steps from you
function graveBy(e) {
  const P = GS.P,
    R = DELVE.near[1];
  let best = null,
    bd = 1e9;
  for (let ty = Math.floor((P.y - R) / TILE); ty <= Math.floor((P.y + R) / TILE); ty++)
    for (let tx = Math.floor((P.x - R) / TILE); tx <= Math.floor((P.x + R) / TILE); tx++) {
      if (tx < 3 || ty < 3 || tx >= MW - 3 || ty >= MH - 4 || ttype[ty * MW + tx] !== 8) continue;
      const x = (tx + 0.5) * TILE,
        y = (ty + 1.5) * TILE,
        d = Math.hypot(x - P.x, y - P.y);
      if (d < DELVE.near[0] || d > R || grid[(ty + 1) * MW + tx] || !reachPt(x, y)) continue;
      if (Math.hypot(x - e.x, y - e.y) < 120) continue; // (not the one he's standing on)
      const w = Math.abs(d - 60);
      if (w < bd) {
        bd = w;
        best = [x, y];
      }
    }
  return best;
}
// kept off long enough: is this the moment? (bosses.js bossGrave)
export function delveStart(e, dist, dt, ph) {
  e.dvT = (e.dvT ?? 5) - dt;
  e.dvF = dist > DELVE.far * GK ? (e.dvF || 0) + dt : 0;
  if (e.dvT > 0 || e.dvF < DELVE.wait || e.blindT > 0) return false;
  const g = graveBy(e);
  if (!g) {
    e.dvT = 1.5;
    return false;
  }
  e.dvT = DELVE.every[ph];
  e.dvF = 0;
  interruptBoss(e);
  e.st = 'delve';
  e.dv = {
    x0: e.x,
    y0: e.y,
    x: g[0],
    y: g[1],
    t: 0,
    go: Math.hypot(g[0] - e.x, g[1] - e.y) / DELVE.pace,
    k: 0,
    up: false,
    n: 0,
  };
  e.busyT = 9;
  e.tvx = e.tvy = e.vx = e.vy = e.kx = e.ky = 0;
  sfx.dig(e.x, e.y);
  sfx.grunt(e.x, e.y, true);
  if (GS.RUN && !GS.RUN.delveTold) {
    GS.RUN.delveTold = true;
    showStreak('He knows this hill', 'Under it as well · watch the graves by you', true);
  }
  return true;
}
// each frame of it (queen.js): down, along, and up
export function tickDelve(e, dt) {
  const D = e.dv,
    down = DELVE.down,
    t1 = down + D.go, // there
    t2 = t1 + DELVE.up;
  D.t += dt;
  e.tvx = e.tvy = e.vx = e.vy = e.kx = e.ky = 0;
  e.under = D.t > down * 0.7 && D.t < t2 - 0.12;
  if (D.t < down) {
    e.x = D.x0;
    e.y = D.y0;
    e.z = DELVE.deep * (D.t / down) ** 2;
    if (Math.random() < dt * 40) dust(e.x + rand(-18, 18), e.y + rand(-6, 14), 1, 60, 1.1, 0.9);
    if (Math.random() < dt * 14) chips(e.x, e.y, 2, [0.36, 0.28, 0.2], 4, 240);
  } else if (D.t < t1) {
    const u = (D.t - down) / D.go;
    e.x = D.x0 + (D.x - D.x0) * u;
    e.y = D.y0 + (D.y - D.y0) * u;
    e.z = DELVE.deep;
    // the turf over him
    while (D.k < u * D.go * DELVE.pace) {
      D.k += 13;
      const q = D.k / (D.go * DELVE.pace),
        x = D.x0 + (D.x - D.x0) * q + rand(-5, 5),
        y = D.y0 + (D.y - D.y0) * q + rand(-5, 5);
      if (++D.n % 2) decal(R.hole, x, y, rand(0.34, 0.5), [0.6, 0.48, 0.34, 0.75], [0, 0, 0], 60);
      dust(x, y, 1, 45, 0.9, 0.8);
      chips(x, y, 1, [0.36, 0.28, 0.2], 3, 150);
    }
    if (thr('delve', 150)) sfx.scrape(e.x, e.y);
  } else {
    e.x = D.x;
    e.y = D.y;
    if (!D.up) {
      // the grave by you cracks
      D.up = true;
      e.z = DELVE.deep;
      bossWarn({ x: D.x, y: D.y, r: DELVE.r / GK, dur: DELVE.up - 0.2, k: 'dead' });
      sfx.bell(D.x, D.y);
    }
    const u = clamp((D.t - (t2 - 0.32)) / 0.32, 0, 1);
    if (!u && Math.random() < dt * 30) dust(D.x + rand(-24, 24), D.y + rand(-18, 18), 1, 40, 0.9, 0.7);
    e.z = DELVE.deep * (1 - u) ** 2;
    e.face = Math.atan2(GS.P.y - e.y, GS.P.x - e.x);
    if (u > 0.35 && !D.hit) {
      D.hit = true;
      decal(R.hole, D.x, D.y, 1.7, [0.55, 0.42, 0.3, 0.95], [0, 0, 0], 120);
      dust(D.x, D.y, 16, 130, 1.5, 1.1);
      chips(D.x, D.y, 18, [0.36, 0.28, 0.2], 5, 380);
      sfx.dig(D.x, D.y);
      sfx.thump(D.x, D.y);
      sfx.roar(D.x, D.y, 'grave');
      shake(0.45);
      const dx = GS.P.x - D.x,
        dy = GS.P.y - D.y,
        d = Math.hypot(dx, dy) || 1;
      if (GS.state === 'play' && d < DELVE.r && GS.P.inv <= 0) {
        hurtPlayer(e.dmg * 0.8, D.x, D.y, 'the Gravekeeper');
        GS.P.vx += (dx / d) * 420 * GK;
        GS.P.vy += (dy / d) * 420 * GK;
      }
    }
    if (D.t >= t2) {
      e.z = 0;
      e.dv = null;
      e.under = false;
      e.st = 'move';
      e.recT = DELVE.rest;
      e.busyT = 0.4;
      // straight into it from there: a spadeful in your eyes, then the hook
      e.tailT = Math.min(e.tailT, 0.1);
      e.hkT = Math.min(e.hkT ?? 3, 0.8);
      e._ax = null; // (his joints from here, not swept over from where he went down)
    }
  }
}
