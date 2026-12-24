/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { GS } from '../core/gs.js';
import { GK } from '../core/scale.js';
import { clamp, d2 } from '../core/util.js';
import { gl } from '../render/gl.js';
import { rigNose } from '../game/truck-dims.js';
import { MH, MW, TILE, TRAD, WH, WW, cars, grid, isWall, ttype } from './map.js';
export function texFromCanvas(c, mip, premul = true) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premul);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  if (mip) {
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

/* ---------- Collision / pathing ---------- */
function unstick(o) {
  const tx = Math.floor(o.x / TILE),
    ty = Math.floor(o.y / TILE);
  let best = null,
    bd = 1e18;
  for (let R = 1; R <= 8 && !best; R++)
    for (let dy = -R; dy <= R; dy++)
      for (let dx = -R; dx <= R; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== R) continue;
        const x = tx + dx,
          y = ty + dy;
        if (x < 3 || y < 3 || x >= MW - 3 || y >= MH - 3 || isWall(x, y)) continue;
        const cx = (x + 0.5) * TILE,
          cy = (y + 0.5) * TILE,
          d = (cx - o.x) ** 2 + (cy - o.y) ** 2;
        if (d < bd) {
          bd = d;
          best = [cx, cy];
        }
      }
  if (!best) {
    best = [clamp(o.x, 3.5 * TILE, WW - 3.5 * TILE), clamp(o.y, 3.5 * TILE, WH - 3.5 * TILE)];
  }
  o.x = best[0];
  o.y = best[1];
  o.vx = o.vy = 0;
  if (o.kx !== undefined) o.kx = o.ky = 0;
  return true;
}
// pushes o out of walls. r: its radius against walls (default its crowd radius); only: which tile kinds stop it
// a fence tile's run: 1 along x, 2 along y (both at a corner), 0 standing alone (then it is a post, round like the rest)
const isFence = (tx, ty) =>
  tx >= 0 && ty >= 0 && tx < MW && ty < MH && grid[ty * MW + tx] === 1 && ttype[ty * MW + tx] === 9;
const fenceRun = (tx, ty) =>
  (isFence(tx - 1, ty) || isFence(tx + 1, ty) ? 1 : 0) | (isFence(tx, ty - 1) || isFence(tx, ty + 1) ? 2 : 0);
export const fenceAt = (x, y) => isFence(Math.floor(x / TILE), Math.floor(y / TILE));
const shut = (tx, ty) => isWall(tx, ty) && !isFence(tx, ty);
const FENCE_W = 4; // half its thickness: posts and wire
// A wall is the square block that is drawn (it used to be a round post in each tile, touching the next: a body
// caught on every joint walking along one, and slipped between two that met corner to corner). A car or a truck is
// the box that is drawn, turned as it sits (render/cars.js: 78 by 38, a truck 118 by 44), its overhang past its own
// tiles included; a wreck stays where it burnt.
export const SQUARE = t => t === 1 || t === 5 || t === 13 || t === 14; // (13, 14: a building's furniture, world/buildings.js)
export const carHalf = c => (c.truck ? [59, 22] : [39, 19]);
let CM = null,
  CMfor = null,
  CMn = -1,
  CMb = 0,
  CMl = null;
// the roadblock's wrecks are cars too: solid by their boxes as drawn, where they stand now (rammed, they move). They
// weren't in the street's cars, so the tiles under them fell back to the round post every other prop is, 20 px round
// each tile's middle, standing out past the wrecks into the road and onto the kerb where nothing is drawn
// the roadblock that's there: on the ride, the one the truck is ramming (shoved along and apart, it blocks where it's
// drawn, not where it first stood); otherwise the one across the way out from the moment you arrive
export const liveBlock = () =>
  (GS.truck && GS.truck.ride && !GS.truck.gone && GS.truck.ride.block) ||
  (GS.blockade && GS.blockade.cars && !(GS.truck && GS.truck.ride) ? GS.blockade : null);
// where a wreck of it stands now: shoved apart across the road and on down it by the rams (draw-props.js draws it here)
export function wreckPose(c, B) {
  const d = (B.push || 0) * c.k,
    f = B.fwd || 0,
    o = c._at || (c._at = { x: 0, y: 0, a: 0 });
  o.x = c.x + c.px * d + (B.dx || 0) * f;
  o.y = c.y + c.py * d + (B.dy || 0) * f;
  o.a = c.a + d * 0.005; // (turned a little as it's shoved, not spun)
  return o;
}
const blockSig = B => {
  let s = 1;
  for (const c of B.cars) {
    const o = wreckPose(c, B);
    s += (o.x | 0) * 7 + (o.y | 0) * 13 + ((o.a * 100) | 0) * 31;
  }
  return s;
};
// (which tiles a car's box reaches into: the cars near each, looked up by tile)
function carsNear(tx, ty) {
  const B = liveBlock(),
    sig = B ? blockSig(B) : 0;
  if (CMfor !== cars || CMn !== cars.length || CMb !== sig || !CM) {
    CMfor = cars;
    CMn = cars.length;
    CMb = sig;
    CM = new Int32Array(MW * MH).fill(-1);
    CMl = [];
    for (const c of B ? cars.concat(B.cars.map(w => w._at)) : cars) {
      const [hl, hw] = carHalf(c),
        R = Math.hypot(hl, hw) + 2;
      for (let y = Math.floor((c.y - R) / TILE); y <= Math.floor((c.y + R) / TILE); y++)
        for (let x = Math.floor((c.x - R) / TILE); x <= Math.floor((c.x + R) / TILE); x++) {
          if (x < 0 || y < 0 || x >= MW || y >= MH) continue;
          const i = y * MW + x;
          if (CM[i] < 0) {
            CM[i] = CMl.length;
            CMl.push([c]);
          } else CMl[CM[i]].push(c);
        }
    }
  }
  if (tx < 0 || ty < 0 || tx >= MW || ty >= MH) return null;
  const k = CM[ty * MW + tx];
  return k < 0 ? null : CMl[k];
}
// a point against a car's box, in its own frame: [along, across, half length, half width]
function inCar(c, x, y) {
  const [hl, hw] = carHalf(c),
    ca = Math.cos(c.a),
    sa = Math.sin(c.a),
    dx = x - c.x,
    dy = y - c.y,
    v = -dx * sa + dy * ca,
    n = c.rig ? rigNose(v) / 2 : 0; // (the ram on its nose)
  return [dx * ca + dy * sa - n, v, hl + n, hw, ca, sa];
}
export function inCarPt(x, y, pad = 0) {
  const L = carsNear(Math.floor(x / TILE), Math.floor(y / TILE));
  if (!L) return false;
  for (const c of L) {
    const [u, v, hl, hw] = inCar(c, x, y);
    if (Math.abs(u) < hl + pad && Math.abs(v) < hw + pad) return true;
  }
  return false;
}
function pushOutCar(o, r, c) {
  const [u, v, hl, hw, ca, sa] = inCar(c, o.x, o.y);
  if (Math.abs(u) >= hl + r || Math.abs(v) >= hw + r) return false;
  let nu, nv, pen;
  if (Math.abs(u) < hl && Math.abs(v) < hw) {
    // inside the box: out by the nearest side
    const pu = hl - Math.abs(u),
      pv = hw - Math.abs(v);
    if (pu < pv) {
      nu = u < 0 ? -1 : 1;
      nv = 0;
      pen = pu + r;
    } else {
      nu = 0;
      nv = v < 0 ? -1 : 1;
      pen = pv + r;
    }
  } else {
    const qu = u - clamp(u, -hl, hl),
      qv = v - clamp(v, -hw, hw),
      d = Math.hypot(qu, qv);
    if (d >= r) return false;
    nu = qu / (d || 1);
    nv = qv / (d || 1);
    pen = r - d;
  }
  const ux = nu * ca - nv * sa,
    uy = nu * sa + nv * ca;
  o.x += ux * pen;
  o.y += uy * pen;
  const vn = o.vx * ux + o.vy * uy;
  if (vn < 0) {
    o.vx -= vn * ux;
    o.vy -= vn * uy;
  }
  return true;
}
export function collide(o, r = o.cr || o.r, only = null) {
  let hit = false;
  {
    const cx = Math.floor(o.x / TILE),
      cy = Math.floor(o.y / TILE);
    if (
      isWall(cx, cy) &&
      (cx < 0 || cy < 0 || cx >= MW || cy >= MH || SQUARE(ttype[cy * MW + cx]) || ttype[cy * MW + cx] === 11)
    )
      return unstick(o);
  } // the centre is inside solid wall (or off the map): back to open ground, not on through the wall
  // the cars about it, by their boxes (only = a test of the tile kind: cars are kind 6)
  if (!only || only(6)) {
    const seen = [];
    for (let ty = Math.floor((o.y - r) / TILE); ty <= Math.floor((o.y + r) / TILE); ty++)
      for (let tx = Math.floor((o.x - r) / TILE); tx <= Math.floor((o.x + r) / TILE); tx++) {
        const L = carsNear(tx, ty);
        if (L)
          for (const c of L)
            if (!seen.includes(c)) {
              seen.push(c);
              if (pushOutCar(o, r, c)) hit = true;
            }
      }
    // and the truck come for you, where it stands or drives (not on the ride, nor for you climbing aboard)
    const T = GS.truck;
    if (T && !T.gone && !T.ride && !(o === GS.P && (T.climb || GS.P.ride)) && d2(o.x, o.y, T.x, T.y) < 120 ** 2)
      if (pushOutCar(o, r, T)) hit = true;
  }
  const tx0 = Math.floor((o.x - r) / TILE),
    tx1 = Math.floor((o.x + r) / TILE),
    ty0 = Math.floor((o.y - r) / TILE),
    ty1 = Math.floor((o.y + r) / TILE);
  for (let ty = ty0; ty <= ty1; ty++)
    for (let tx = tx0; tx <= tx1; tx++) {
      if (!isWall(tx, ty)) continue;
      const inside = tx >= 0 && ty >= 0 && tx < MW && ty < MH,
        t = inside ? ttype[ty * MW + tx] : 1;
      if (only && !only(t)) continue;
      if (t === 9 && fenceRun(tx, ty)) {
        // a run of fence is a line along the tile, edge to edge: the posts used to be round blocks with gaps between
        // them a person at life size could slip through
        const cx = (tx + 0.5) * TILE,
          cy = (ty + 0.5) * TILE,
          k = fenceRun(tx, ty);
        for (const hz of [true, false]) {
          if (!(k & (hz ? 1 : 2))) continue;
          const nx = hz ? clamp(o.x, tx * TILE, tx * TILE + TILE) : cx,
            ny = hz ? cy : clamp(o.y, ty * TILE, ty * TILE + TILE),
            rad = FENCE_W + r;
          let dx = o.x - nx,
            dy = o.y - ny;
          const dd = Math.hypot(dx, dy);
          if (dd >= rad) continue;
          let d = dd;
          if (d < 0.001) {
            dx = hz ? 0 : o.vx > 0 ? -1 : 1;
            dy = hz ? (o.vy > 0 ? -1 : 1) : 0;
            d = 1;
          }
          const pen = rad - dd,
            ux = dx / d,
            uy = dy / d;
          o.x += ux * pen;
          o.y += uy * pen;
          const vn = o.vx * ux + o.vy * uy;
          if (vn < 0) {
            o.vx -= vn * ux;
            o.vy -= vn * uy;
          }
          hit = true;
        }
        continue;
      }
      if (t === 6 && carsNear(tx, ty)) continue; // (its car's box, above)
      if (!SQUARE(t) && t !== 11) {
        const cx = (tx + 0.5) * TILE,
          cy = (ty + 0.5) * TILE,
          dx = o.x - cx,
          dy = o.y - cy,
          rad = TRAD(t) + r,
          dd = Math.hypot(dx, dy);
        if (dd >= rad) continue;
        // (dead on the middle of a round one, there's no way out to take: out the way it was coming from, or up)
        const vl = Math.hypot(o.vx || 0, o.vy || 0),
          d = dd || 0.001,
          pen = rad - d,
          ux = dd > 0.001 ? dx / d : vl > 0 ? -o.vx / vl : 0,
          uy = dd > 0.001 ? dy / d : vl > 0 ? -o.vy / vl : -1;
        o.x += ux * pen;
        o.y += uy * pen;
        const vn = o.vx * ux + o.vy * uy;
        if (vn < 0) {
          o.vx -= vn * ux;
          o.vy -= vn * uy;
        }
        hit = true;
        continue;
      }
      const nx = clamp(o.x, tx * TILE, tx * TILE + TILE),
        ny = clamp(o.y, ty * TILE, ty * TILE + TILE);
      let dx = o.x - nx,
        dy = o.y - ny;
      const dd = dx * dx + dy * dy;
      if (dd < r * r) {
        let d = Math.sqrt(dd);
        if (d < 0.001) {
          dx = 0;
          dy = -1;
          d = 1;
        }
        const pen = r - d,
          ux = dx / d,
          uy = dy / d;
        o.x += ux * pen;
        o.y += uy * pen;
        const vn = o.vx * ux + o.vy * uy;
        if (vn < 0) {
          o.vx -= vn * ux;
          o.vy -= vn * uy;
        }
        hit = true;
      }
    }
  return hit;
}
export function solidPt(x, y) {
  const tx = Math.floor(x / TILE),
    ty = Math.floor(y / TILE);
  if (!isWall(tx, ty)) return inCarPt(x, y, 1); // (a turned car's end, over the next tile)
  if (tx < 0 || ty < 0 || tx >= MW || ty >= MH) return true;
  const t = ttype[ty * MW + tx];
  if (SQUARE(t)) return true;
  if (t === 11) return false; // water: you can't wade it, but shots and sight go over it
  if (t === 6 && carsNear(tx, ty)) return inCarPt(x, y, 1);
  return Math.hypot(x - (tx + 0.5) * TILE, y - (ty + 0.5) * TILE) < TRAD(t) + 1 || inCarPt(x, y, 1); // (or a wreck shoved over it)
}
// a point you can walk to from where you are (the flow field is kept to you)
export function reachPt(x, y) {
  const tx = Math.floor(x / TILE),
    ty = Math.floor(y / TILE);
  return tx >= 0 && ty >= 0 && tx < MW && ty < MH && flow[ty * MW + tx] < 65535;
}
// solid, or the river: nowhere to set anything down or stand anyone
export function blockPt(x, y) {
  if (solidPt(x, y)) return true;
  const tx = Math.floor(x / TILE),
    ty = Math.floor(y / TILE);
  return isWall(tx, ty) && ttype[ty * MW + tx] === 11;
}
// Along a straight line, the first point that's solid, or where it would squeeze between two square blocks that
// meet corner to corner (no gap there, though no one point on the line is inside either): { x, y, pinch }, or null.
// Ends left out with skip (a body touching a wall at either end still sees past it)
const sq = (tx, ty) => tx < 0 || ty < 0 || tx >= MW || ty >= MH || (isWall(tx, ty) && SQUARE(ttype[ty * MW + tx]));
export function firstSolid(x0, y0, x1, y1, step = 6, skip = false) {
  const dx = x1 - x0,
    dy = y1 - y0,
    n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / step));
  let px = Math.floor(x0 / TILE),
    py = Math.floor(y0 / TILE);
  for (let i = 1; i <= n - (skip ? 1 : 0); i++) {
    const x = x0 + (dx * i) / n,
      y = y0 + (dy * i) / n,
      tx = Math.floor(x / TILE),
      ty = Math.floor(y / TILE);
    if (tx !== px && ty !== py && sq(px, ty) && sq(tx, py)) return { x: x - dx / n, y: y - dy / n, pinch: true }; // (stopped short of it)
    if (solidPt(x, y)) return { x, y, pinch: false };
    px = tx;
    py = ty;
  }
  return null;
}
export function los(x0, y0, x1, y1) {
  return !firstSolid(x0, y0, x1, y1, 14, true);
}
// nothing between that a body can't walk through (sight goes over water, and through a chain-link fence)
export function walkLine(x0, y0, x1, y1) {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (TILE / 2)));
  for (let i = 1; i < n; i++)
    if (isWall(Math.floor((x0 + ((x1 - x0) * i) / n) / TILE), Math.floor((y0 + ((y1 - y0) * i) / n) / TILE)))
      return false;
  return true;
}
export let flow;
let flowAt;
let dens, heap;
// crowd-aware flow field: Dijkstra from the target where a tile costs more the more zombies already stand in it,
// so a crowd spills into side streets and alleys and comes at you from several sides instead of in one queue
export function dijk(out, seeds, crowd, blk = grid, pen = null, step = null) {
  out.fill(65535);
  let n = 0;
  const push = k => {
    let i = n++;
    heap[i] = k;
    while (i > 0) {
      const pi = (i - 1) >> 1;
      if (heap[pi] <= heap[i]) break;
      const t = heap[pi];
      heap[pi] = heap[i];
      heap[i] = t;
      i = pi;
    }
  };
  const pop = () => {
    const top = heap[0],
      last = heap[--n];
    if (n > 0) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1,
          r = l + 1;
        let m = i;
        if (l < n && heap[l] < heap[m]) m = l;
        if (r < n && heap[r] < heap[m]) m = r;
        if (m === i) break;
        const t = heap[m];
        heap[m] = heap[i];
        heap[i] = t;
        i = m;
      }
    }
    return top;
  };
  for (const st of seeds) {
    out[st] = 0;
    push(st);
  }
  while (n) {
    const k = pop(),
      c = k & 4095,
      dc = k >> 12;
    if (dc > out[c]) continue;
    const cx = c % MW,
      cy = (c / MW) | 0;
    for (let q = 0; q < 4; q++) {
      const nb =
        q === 0
          ? cx > 0
            ? c - 1
            : -1
          : q === 1
            ? cx < MW - 1
              ? c + 1
              : -1
            : q === 2
              ? cy > 0
                ? c - MW
                : -1
              : cy < MH - 1
                ? c + MW
                : -1;
      if (nb < 0 || blk[nb] || (step && !step(c, nb))) continue;
      const nd = dc + 2 + (crowd ? Math.min(6, dens[nb] * 2) : 0) + (pen ? pen[nb] : 0);
      if (nd < out[nb]) {
        out[nb] = nd;
        if (n < heap.length) push((nd << 12) | nb);
      }
    }
  }
}
export function buildFlow(px, py) {
  const st = Math.floor(py / TILE) * MW + Math.floor(px / TILE);
  if (st === GS.flowTile && GS.time - flowAt < 0.35 && GS.time >= flowAt) return;
  GS.flowTile = st;
  flowAt = GS.time;
  dens.fill(0);
  for (const e of GS.enemies)
    if (!e.dead && !e.fly && !e.big) {
      const t = Math.floor(e.y / TILE) * MW + Math.floor(e.x / TILE);
      if (t >= 0 && t < MW * MH && dens[t] < 250) dens[t]++;
    }
  dijk(flow, [st], true);
  if (GS.enemies.some(e => e.big && !e.dead)) {
    // the giants' own map: they wade through fences, graves and hedges but go round buildings, and need two tiles' width
    // to do it. Right along a building's wall there's room, but it's dearer: they keep to the middle of a street
    const wl = (x, y) => {
      if (x < 3 || y < 3 || x >= MW - 3 || y >= MH - 3) return true; // (it never goes right up to the place's edge: enemy-ai.js)
      const i = y * MW + x;
      return !!grid[i] && GIANT_STOP(ttype[i]);
    };
    gblk.fill(1);
    gwin.fill(0);
    gpen.fill(0);
    for (let y = 0; y < MH - 1; y++)
      for (let x = 0; x < MW - 1; x++) {
        if (wl(x, y) || wl(x + 1, y) || wl(x, y + 1) || wl(x + 1, y + 1)) continue;
        const i = y * MW + x;
        gwin[i] = 1;
        gblk[i] = gblk[i + 1] = gblk[i + MW] = gblk[i + MW + 1] = 0;
      }
    // and round whatever it can't stand in the middle of: a dumpster, a wardrobe, water, an open grave (collide, below)
    for (let i = 0; i < MW * MH; i++) if (grid[i] && (SQUARE(ttype[i]) || ttype[i] === 11)) gblk[i] = 1;
    for (let y = 1; y < MH - 1; y++)
      for (let x = 1; x < MW - 1; x++) {
        const i = y * MW + x;
        if (gblk[i]) continue;
        for (let j = -1; j <= 1; j++)
          for (let k = -1; k <= 1; k++) if (gblk[i + j * MW + k] && wl(x + k, y + j)) gpen[i] = 3;
      }
    // you somewhere it can't stand or can't get to (an alley, a room with one narrow door): it makes for the nearest
    // place to you that it can. What it can get to: spread out from where it is
    let seeds = [st];
    const B = GS.enemies.find(e => e.big && !e.dead);
    greach.fill(0);
    {
      const q = [],
        bx = Math.floor(B.x / TILE),
        by = Math.floor(B.y / TILE);
      for (let r = 0; r <= 3 && !q.length; r++)
        for (let y = by - r; y <= by + r; y++)
          for (let x = bx - r; x <= bx + r; x++) {
            const j = y * MW + x;
            if (x < 0 || y < 0 || x >= MW || y >= MH || gblk[j] || greach[j]) continue;
            greach[j] = 1;
            q.push(j);
          }
      while (q.length) {
        const j = q.pop();
        for (const k of [j - 1, j + 1, j - MW, j + MW])
          if (k >= 0 && k < MW * MH && !gblk[k] && !greach[k] && gStep(j, k)) {
            greach[k] = 1;
            q.push(k);
          }
      }
    }
    GS.bigShut = !greach[st];
    if (GS.bigShut) {
      const cx = st % MW,
        cy = (st / MW) | 0;
      let bd = 1e9;
      seeds = [];
      for (let y = 3; y < MH - 3; y++)
        for (let x = 3; x < MW - 3; x++) {
          const j = y * MW + x;
          if (!greach[j]) continue;
          const d = (x - cx) ** 2 + (y - cy) ** 2;
          if (d > bd + 2) continue;
          if (d < bd) bd = d;
          seeds.push(j);
        }
      seeds = seeds.filter(j => ((j % MW) - cx) ** 2 + (((j / MW) | 0) - cy) ** 2 <= bd + 2);
      if (!seeds.length) seeds = [st];
    }
    dijk(flowBig, seeds, false, gblk, gpen, gStep);
  }
}
// the walls that stop a giant: buildings and the edge of the map
export const GIANT_STOP = t => t === 1 || t === 5;
export let flowBig, gblk;
let gwin; // where two tiles by two are clear, by the top left one
let gpen, greach; // greach: what it can get to; gpen: what a tile costs a giant over and above: along a wall
// is the straight way there wide enough for a giant? (all but the last of it, where it's on you)
function gWide(x0, y0, x1, y1) {
  const d = Math.hypot(x1 - x0, y1 - y0),
    n = Math.ceil(Math.max(0, d - 70) / 16);
  for (let i = 1; i <= n; i++) {
    const k = (i * 16) / d,
      t = Math.floor((y0 + (y1 - y0) * k) / TILE) * MW + Math.floor((x0 + (x1 - x0) * k) / TILE);
    if (gblk[t] || gpen[t]) return false;
  }
  return true;
}
// two tiles side by side can both have room for a giant and still have none between them (each at its own side of a gap):
// it can step from one to the other only where two by two clear tiles hold them both
function gStep(a, b) {
  const ax = a % MW,
    ay = (a / MW) | 0,
    bx = b % MW,
    by = (b / MW) | 0,
    i = Math.min(ay, by) * MW + Math.min(ax, bx);
  if (gwin[i]) return true;
  if (ay === by) return ay > 0 && !!gwin[i - MW];
  return ax === bx && ax > 0 && !!gwin[i - 1];
}
export let N8;
export function steer(e, tx, ty, fld, inView) {
  const dx = tx - e.x,
    dy = ty - e.y,
    d = Math.hypot(dx, dy) || 1;
  if (e.fly || inView) return [dx / d, dy / d, d];
  if (e.big) {
    if (!(GS.time < (e.gLosT || 0))) {
      e.gLosT = GS.time + 0.25;
      e.gLos = los(e.x, e.y, tx, ty) && gWide(e.x, e.y, tx, ty);
    }
    if (e.gLos || fld) return [dx / d, dy / d, d];
    const cx = Math.floor(e.x / TILE),
      cy = Math.floor(e.y / TILE);
    let best = flowBig[cy * MW + cx],
      bx = cx,
      by = cy;
    for (const [ox, oy] of N8) {
      const nx = cx + ox,
        ny = cy + oy;
      if (nx < 0 || ny < 0 || nx >= MW || ny >= MH || gblk[ny * MW + nx]) continue;
      if (!gblk[cy * MW + cx] && !gStep(cy * MW + cx, ny * MW + nx)) continue;
      const v = flowBig[ny * MW + nx] + (ox && oy ? 0.8 : 0);
      if (v < best) {
        best = v;
        bx = nx;
        by = ny;
      }
    }
    if (bx === cx && by === cy) return [dx / d, dy / d, d];
    const wl = (x, y) => x < 3 || y < 3 || x >= MW - 3 || y >= MH - 3 || GIANT_STOP(ttype[y * MW + x]),
      // (its shoulders clear of a wall beside the way it takes)
      gx = (bx + 0.5 + (wl(bx - 1, by) ? 0.3 : 0) - (wl(bx + 1, by) ? 0.3 : 0)) * TILE - e.x,
      gy = (by + 0.5 + (wl(bx, by - 1) ? 0.3 : 0) - (wl(bx, by + 1) ? 0.3 : 0)) * TILE - e.y,
      g = Math.hypot(gx, gy) || 1;
    return [gx / g, gy / g, d];
  } // a giant walks straight at you when it can see you, and round the block when it can't
  if ((fld ? d < 150 * GK : e.los && d < 520 * GK) && !(GS.time < (e.flowT || 0)))
    return d < e.r * 2 + 24 ? [dx / d, dy / d, d] : crowdDir(e, dx, dy, d, tx, ty);
  const F = fld || flow,
    cx = Math.floor(e.x / TILE),
    cy = Math.floor(e.y / TILE),
    run = isFence(cx, cy) ? fenceRun(cx, cy) : 0;
  let best = F[cy * MW + cx],
    bx = cx,
    by = cy;
  for (const [ox, oy] of N8) {
    const nx = cx + ox,
      ny = cy + oy;
    if (isWall(nx, ny)) continue;
    if (run) {
      // (up against a fence, in its own tile: not to the far side of it. It pushed at the wire for a minute on end)
      if (
        (run & 1 && oy && oy > 0 !== e.y > (cy + 0.5) * TILE) ||
        (run & 2 && ox && ox > 0 !== e.x > (cx + 0.5) * TILE)
      )
        continue;
      if (ox && oy && (shut(cx + ox, cy) || shut(cx, cy + oy))) continue;
    } else if (ox && oy && (isWall(cx + ox, cy) || isWall(cx, cy + oy))) continue;
    const v = F[ny * MW + nx] + (ox && oy ? 0.8 : 0);
    if (v < best) {
      best = v;
      bx = nx;
      by = ny;
    }
  }
  if (bx === cx && by === cy) return [dx / d, dy / d, d];
  const gx = (bx + 0.5) * TILE - e.x,
    gy = (by + 0.5) * TILE - e.y,
    g = Math.hypot(gx, gy) || 1;
  return [gx / g, gy / g, d];
}
function crowdDir(e, dx, dy, d, tx, ty) {
  // in the open: fan out into an arc, and walk round whoever is already in the way
  let ux = dx / d,
    uy = dy / d;
  const sd = e.fl || (e.fl = e.id & 1 ? 1 : -1);
  if (d > 120 * GK) {
    const off = Math.min(110, (d - 120) * 0.35) * (0.5 + ((e.id * 37) % 10) / 20),
      gx = dx - uy * off * sd,
      gy = dy + ux * off * sd,
      gl = Math.hypot(gx, gy) || 1;
    if (!solidPt(e.x + (gx / gl) * (e.r + 20), e.y + (gy / gl) * (e.r + 20))) {
      ux = gx / gl;
      uy = gy / gl;
    }
  }
  if (!(GS.time - (e.blkAt ?? -9) < 0.12) || GS.time < e.blkAt) {
    e.blkAt = GS.time;
    const ax = e.x + ux * (e.r + 12),
      ay = e.y + uy * (e.r + 12);
    e.blk = false;
    query(ax, ay, 26 * GK, o => {
      if (o !== e && !o.dead && !o.fly && d2(o.x, o.y, ax, ay) < (o.r + 8) ** 2 && d2(o.x, o.y, tx, ty) < d * d) {
        e.blk = true;
        return true;
      }
    });
  }
  if (e.blk) {
    const c = Math.cos(0.9 * sd),
      sn = Math.sin(0.9 * sd),
      nx = ux * c - uy * sn,
      ny = ux * sn + uy * c;
    ux = nx;
    uy = ny;
  }
  return [ux, uy, d];
}
let HC, HW, cells;
export function rebuildHash() {
  for (const c of cells) c.length = 0;
  for (const e of GS.enemies) {
    if (e.dead) continue;
    cells[clamp(Math.floor(e.y / HC), 0, HW - 1) * HW + clamp(Math.floor(e.x / HC), 0, HW - 1)].push(e);
  }
}
export function query(x, y, r, cb) {
  const x0 = clamp(Math.floor((x - r) / HC), 0, HW - 1),
    x1 = clamp(Math.floor((x + r) / HC), 0, HW - 1),
    y0 = clamp(Math.floor((y - r) / HC), 0, HW - 1),
    y1 = clamp(Math.floor((y + r) / HC), 0, HW - 1);
  for (let cy = y0; cy <= y1; cy++)
    for (let cx = x0; cx <= x1; cx++) {
      const c = cells[cy * HW + cx];
      for (let i = 0; i < c.length; i++) if (cb(c[i]) === true) return;
    }
}

/* ---------- IK legs ---------- */

// runs once, in order with every other part's init, when the game starts (see src/index.js)
export function init() {
  flow = new Uint16Array(MW * MH);
  flowBig = new Uint16Array(MW * MH);
  gblk = new Uint8Array(MW * MH);
  gpen = new Uint8Array(MW * MH);
  greach = new Uint8Array(MW * MH);
  gwin = new Uint8Array(MW * MH);
  GS.flowTile = -1;
  flowAt = -9;
  dens = new Uint8Array(MW * MH);
  heap = new Int32Array(MW * MH * 5);
  N8 = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ];
  HC = 80;
  HW = Math.ceil(WW / HC);
  cells = Array.from({ length: HW * HW }, () => []);
}
