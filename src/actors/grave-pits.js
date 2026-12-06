/* Dead Acre · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The Gravekeeper's own fight: the open graves. The sexton dug three for the morning's burials, each below its
// headstone with the spoil heaped beside it. You can't cross one and the dead go round them, but rounds fly over.
// Seeing, the Gravekeeper knows his hill and steps round them. Once his lantern is smashed he's blind and walks
// straight at the last gunshot he heard, so shoot from across an open grave and he walks into it. He's stuck in it
// to the chest, and every hit lands as on an opening, until he hauls himself out. The sides cave in behind him,
// and that grave is filled.
import { GS } from '../core/gs.js';
import { GK } from '../core/scale.js';
import { clamp, rand } from '../core/util.js';
import { MH, MW, ROAD, TILE, grid, ttype } from '../world/map.js';
import { reachPt } from '../world/nav.js';
import { sfx } from '../audio/sfx.js';
import { showStreak } from '../ui/callouts.js';
import { chips, dust, floatText, shake } from '../render/effects.js';
import { radarTile } from '../ui/radar.js';
import { viewH, viewW } from '../render/sprites.js';
import { interruptBoss } from './bosses.js';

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
