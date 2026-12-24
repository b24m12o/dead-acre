/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The edge of a place. It's fenced off, chain-link on steel posts (iron railings round Hollow Hill), with bare trees
// standing in the dark past it; a river just runs on under it. Wherever a road crosses the edge there's a checkpoint
// somebody left: lengths of concrete barrier across it, not quite in line, and in the gap between them two road-closed
// barricades with their amber lamps still going. The road itself carries on into the dark. The convoy's truck goes out
// through that gap, and the barricades with it; walk out and they've been pulled aside for you (game/journey.js).
// On the map the edge is solid all the way (tiles of kind 1, two deep): this is only what stands there
import { GS } from '../core/gs.js';
import { clamp, lerp, rand } from '../core/util.js';
import { opt } from '../core/settings.js';
import { TILT } from '../core/scale.js';
import { MH, MW, ROAD, TILE, WH, WW, houses, trees, ttype } from './map.js';
import { R } from '../render/atlas.js';
import { addLight, lineQ, quad } from '../render/sprites.js';
import { chips, dust, part, shake, sparks } from '../render/effects.js';
import { sfx } from '../audio/sfx.js';

let DEEP = 80; // the edge is this deep, all round (two tiles: set once the map's sizes are there, buildEdge)
const GAP = 96, // the way through a checkpoint: a truck's width and a bit (4.8 m)
  BAR = 57, // one length of barrier, end to end with the next
  FH = 23; // how high the fence stands on the screen
// each side: how far along it a point is, and where a point so far along it and so far in from its line is
const SIDES = {
  w: { n: () => MH, at: (c, d) => [DEEP + d, c], tile: k => [2, k], a: Math.PI / 2, f: -Math.PI / 2 },
  e: { n: () => MH, at: (c, d) => [WW - DEEP - d, c], tile: k => [MW - 3, k], a: Math.PI / 2, f: Math.PI / 2 },
  n: { n: () => MW, at: (c, d) => [c, DEEP + d], tile: k => [k, 2], a: 0, f: 0 },
  s: { n: () => MW, at: (c, d) => [c, WH - DEEP - d], tile: k => [k, MH - 3], a: 0, f: Math.PI },
};
let mouths = [],
  open = new Set(); // tiles of the inner line with nothing on them: a checkpoint's, a river's
const h1 = (a, b) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
// where a road leaves on that side ('e' or 'w'): the main one, nearest the middle. { side, c: its middle }
export const roadMouth = side =>
  mouths.filter(m => m.side === side).sort((a, b) => Math.abs(a.c - WH / 2) - Math.abs(b.c - WH / 2))[0] || null;

// once a place is laid out (world/map.js generateMap)
export function buildEdge() {
  DEEP = 2 * TILE;
  mouths = [];
  open = new Set();
  low = new Set();
  for (const side in SIDES) {
    const S = SIDES[side],
      at = k => {
        const [x, y] = S.tile(k);
        return y * MW + x;
      },
      line = k =>
        side === 'w' ? k * MW + 1 : side === 'e' ? k * MW + MW - 2 : side === 'n' ? MW + k : (MH - 2) * MW + k;
    for (let k = 2; k < S.n() - 2; k++) {
      if (ttype[at(k)] === 11) open.add(line(k)); // (the river runs on)
      if (!ROAD[at(k)]) continue;
      const k0 = k;
      while (k < S.n() - 2 && ROAD[at(k)]) k++;
      const n = k - k0;
      if (n < 2 || n > 14) continue; // (a yard, not a road)
      const core = [];
      for (let q = k0; q < k; q++) if (ROAD[at(q)] === 1 || ROAD[at(q)] === 3) core.push(q);
      const c = core.length ? ((core[0] + core[core.length - 1] + 1) / 2) * TILE : (k0 + n / 2) * TILE;
      for (let q = k0; q < k; q++) {
        open.add(line(q));
        const [ix, iy] = S.tile(q),
          r = ROAD[iy * MW + ix];
        for (const o of [1, 2])
          ROAD[
            side === 'w' || side === 'e'
              ? iy * MW + ix + (side === 'w' ? -o : o)
              : (iy + (side === 'n' ? -o : o)) * MW + ix
          ] = r;
      } // (and the road runs on into the dark)
      mouths.push({ side, c, c0: k0 * TILE, c1: k * TILE });
    }
  }
  for (const m of mouths) checkpoint(m);
  // the concrete barriers standing along the highway's middle: two rows of them to a tile, back to back
  if (GS.RUN && GS.RUN.district === 'highway')
    for (const ty of [28, 32])
      for (let tx = 2; tx < MW - 2; tx++) {
        const t0 = tx;
        while (tx < MW - 2 && ttype[ty * MW + tx] === 5 && !houses.some(o => inHouse(o, tx, ty)))
          low.add(ty * MW + tx++);
        const L = (tx - t0) * TILE,
          n = Math.max(1, Math.round(L / BAR));
        if (!L) continue;
        for (let k = 0; k < n; k++)
          for (const sd of [-1, 1]) {
            const x = t0 * TILE + ((k + 0.5) * L) / n + 5 * (h1(tx, k * 2 + sd) - 0.5);
            GS.decor.push({
              kind: 'jersey',
              x,
              y: (ty + 0.5) * TILE + sd * 11.5,
              tx: Math.floor(x / TILE),
              ty,
              a: (h1(k + 3 * sd, tx) - 0.5) * 0.09,
              tile: ty * MW + Math.floor(x / TILE), // (gone when its tile is blown away)
            });
          }
      }
  // the trees past the fence
  for (const side in SIDES) {
    const S = SIDES[side],
      n = S.n() * TILE;
    for (let c = 90 + rand(0, 120); c < n - 60; c += rand(130, 300)) {
      if (mouths.some(m => m.side === side && c > m.c0 - 70 && c < m.c1 + 70)) continue;
      const [x, y] = S.at(c, -rand(34, 74)),
        [ix, iy] = S.tile(clamp(Math.floor(c / TILE), 2, S.n() - 3));
      if (ttype[iy * MW + ix] === 11) continue;
      trees.push({
        tx: Math.floor(x / TILE),
        ty: Math.floor(y / TILE),
        x,
        y,
        v: Math.floor(rand(0, 3)),
        rot: rand(0, 6.28),
        s: rand(0.8, 1.2),
        fade: 1,
        sway: rand(0, 6.28),
      });
    }
  }
}
const inHouse = (o, x, y) => x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h;
let low = new Set(); // the highway's waist-high barriers, by tile: solid, but you see and shine a light over them
export const isBarrier = i => low.has(i);
function checkpoint(m) {
  const S = SIDES[m.side],
    put = (kind, c, d, a) => {
      const [x, y] = S.at(c, d);
      GS.decor.push({
        kind,
        x,
        y,
        tx: Math.floor(x / TILE),
        ty: Math.floor(y / TILE),
        a,
        edge: m.side,
        c,
        ph: h1(c, 3),
      });
    };
  for (const [from, to, dir] of [
    [m.c - GAP / 2, m.c0 - 6, -1],
    [m.c + GAP / 2, m.c1 + 6, 1],
  ]) {
    const len = Math.abs(to - from),
      n = Math.round(len / BAR);
    for (let i = 0; i < n; i++) {
      const c = from + dir * (i + 0.5) * (len / n),
        near = i === 0; // (the ones by the gap swung back a little: you drove in round them)
      put('jersey', c, -11 - 5 * h1(c, 1) - (near ? 9 : 0), S.a + (h1(c, 2) - 0.5) * 0.16 + (near ? dir * 0.24 : 0));
    }
  }
  for (const k of [-1, 1]) put('horse', m.c + k * 23.5, -14 - 5 * h1(m.c, k + 4), S.f + (h1(m.c, k + 7) - 0.5) * 0.2);
}
// the way out opened for you on foot: the barricades on that side pulled round against the barriers
export function openWay(side, dt) {
  const S = SIDES[side],
    m = roadMouth(side);
  if (!m) return;
  for (const d of GS.decor) {
    if (d.kind !== 'horse' || d.edge !== side || Math.abs(d.c - m.c) > GAP) continue;
    if (!d.from) d.from = [d.x, d.y, d.a];
    d.mv = Math.min(1, (d.mv || 0) + dt / 0.9);
    const e = d.mv * d.mv * (3 - 2 * d.mv),
      sg = d.c < m.c ? -1 : 1,
      [x, y] = S.at(m.c + sg * (GAP / 2 + 4), -46);
    d.x = lerp(d.from[0], x, e);
    d.y = lerp(d.from[1], y, e);
    d.a = d.from[2] + sg * 1.2 * e;
  }
}
// the truck through them (hit: is a point under it): splintered planks and frames thrown along the road
export function ramWay(T, hit) {
  for (const d of GS.decor) {
    if (d.kind !== 'horse' || d.gone || !hit(d.x, d.y)) continue;
    d.gone = true;
    const c = Math.cos(T.a),
      s = Math.sin(T.a),
      v = Math.max(90, (T.ride && T.ride.v) || 0);
    chips(d.x, d.y, 9, [0.85, 0.42, 0.14], 3, 240);
    chips(d.x, d.y, 7, [0.88, 0.86, 0.8], 3, 220);
    sparks(d.x, d.y - 12, [1, 0.7, 0.3], 8, 240);
    dust(d.x, d.y, 5, 70, 0.8, 0.6);
    part({
      k: 12,
      m3d: 'st_horse',
      ms: 1,
      x: d.x,
      y: d.y,
      z: 12,
      vz: rand(60, 110),
      vx: c * v * 1.15 - s * rand(-70, 70),
      vy: s * v * 1.15 + c * rand(-70, 70),
      life: 8,
      max: 8,
      size: 1,
      rot: d.a,
      vr: rand(-6, 6),
      drag: 1.6,
      c: [1, 1, 1],
    });
    sfx.crate(d.x, d.y);
    sfx.crunch(d.x, d.y);
    shake(0.22);
  }
}
const lampOn = d => (opt.flash ? 0.7 : (GS.time * 0.9 + d.ph) % 1 < 0.42 ? 1 : 0.06),
  lampAt = (d, k) => [d.x + Math.cos(d.a) * 18 * k, d.y + Math.sin(d.a) * 18 * k];
export function edgeLights() {
  for (const d of GS.decor)
    if (d.kind === 'horse' && !d.gone) {
      const v = lampOn(d);
      if (v > 0.1) addLight(d.x, d.y, 120, 0.95 * v, 0.5 * v, 0.1 * v);
    }
}
export function horseLamps(d) {
  const v = lampOn(d);
  for (const k of [-1, 1]) {
    const [x, y] = lampAt(d, k),
      yy = y - 23.2 * TILT;
    quad(R.pixel, x, yy, 0, 0.75, 0.62, 0, 0, 0, 1, 3.2 * v, 1.7 * v, 0.3 * v, 1);
    if (v > 0.1) quad(R.glow, x, yy, 0, 0.13, 0.13, 0, 0, 0, 1, 1.2 * v, 0.6 * v, 0.1 * v, 0);
  }
}
// one tile of the edge (render/blocks.js drawBlock): the fence on its inner line, a post a tile
export function drawEdge(i, shadow = false) {
  const tx = i % MW,
    ty = (i / MW) | 0;
  if (open.has(i)) return;
  const W = tx === 1 && ty > 0 && ty < MH - 1,
    E = tx === MW - 2 && ty > 0 && ty < MH - 1,
    N = ty === 1 && tx > 0 && tx < MW - 1,
    S = ty === MH - 2 && tx > 0 && tx < MW - 1;
  if (!(W || E || N || S)) return;
  const iron = GS.RUN && GS.RUN.district === 'cemetery',
    r = h1(tx, ty),
    x0 = tx * TILE,
    y0 = ty * TILE;
  if (shadow) {
    if (N || S) {
      const y = N ? DEEP - 7 : WH - DEEP + 7;
      quad(R.pixel, x0 + 20, y, 0, 10.2, 0.4, 1, 1, 1, 0.7, 0, 0, 0, 0);
      quad(R.pixel, x0 + 20, y, 0, 0.5, 0.5, 1, 1, 1, 0.9, 0, 0, 0, 0);
    } else quad(R.pixel, W ? DEEP - 7 : WW - DEEP + 7, y0 + 20, Math.PI / 2, 10.2, 0.4, 1, 1, 1, 0.7, 0, 0, 0, 0);
    return;
  }
  const col = iron ? [0.075, 0.075, 0.08] : [0.62, 0.62, 0.58],
    bar = (ax, ay, bx, by, w, k = 1, al = 1) =>
      lineQ(ax, ay, bx, by, w, col[0] * k, col[1] * k, col[2] * k, al, 0, 0, 0, 0, R.pixel);
  if (W || E) {
    // seen along its length: the posts one behind another, the rail over them, the foot of it in the grass
    const x = W ? DEEP - 7 : WW - DEEP + 7,
      top = (N || ty === 1 ? DEEP - 7 : y0) - FH,
      bot = (S || ty === MH - 2 ? WH - DEEP + 7 : y0 + TILE) - FH;
    bar(x, top + FH, x, bot + FH, 1.6, 0.35, 0.6);
    bar(x, top + 6, x, bot + 6, 0.9, 0.7, 0.8);
    bar(x, y0 + 20, x, y0 + 20 - FH - 2, 2.6, 0.75);
    bar(x - 0.7, y0 + 20, x - 0.7, y0 + 20 - FH - 2, 0.8, 1.35);
    bar(x, top, x, bot, 1.3, 0.8, 0.9);
    if (!iron) {
      // arms leaning out over the far side, three strands of barbed wire on them
      const o = W ? -1 : 1;
      bar(x, y0 + 20 - FH - 2, x + o * 11, y0 + 20 - FH - 7, 2, 0.95);
      bar(x, y0 + 21.4 - FH - 2, x + o * 11, y0 + 21.4 - FH - 7, 0.9, 0.3);
      for (const k of [4, 7.5, 11]) bar(x + o * k, top - k * 0.45, x + o * k, bot - k * 0.45, 0.8, 0.85, 0.75);
      quad(R.pixel, x, y0 + 20.5, 0, 1.1, 0.8, 0.5, 0.49, 0.46, 1, 0, 0, 0, 0); // the post's concrete footing
      for (let q = y0 + 3 + 4 * r; q < y0 + TILE; q += 8)
        bar(x + o * 5, q - FH - 3.4, x + o * 7.4, q - FH - 2, 0.6, 0.9, 0.6);
    }
    if (!(N || S)) return;
  }
  const y = N ? DEEP - 7 : WH - DEEP + 7,
    xa = tx === 1 ? DEEP - 7 : x0,
    xb = tx === MW - 2 ? WW - DEEP + 7 : x0 + TILE,
    sag = !iron && r < 0.12 ? 5 : 0; // (here and there a length has been leaned on)
  bar(xa, y, xb, y, 2, 0.3, 0.5);
  if (iron) {
    for (let x = xa + 3.3; x < xb; x += 6.6) bar(x, y, x, y - FH - 2, 1.1);
    bar(xa, y - FH + 3, xb, y - FH + 3, 1.6);
    bar(xa, y - 5, xb, y - 5, 1.6);
  } else {
    for (let q = -FH; q < xb - xa; q += 5.4) {
      // the wire: diamonds, thin enough to see the dark through
      const l = Math.max(0, q),
        u = Math.min(xb - xa, q + FH);
      if (u <= l) continue;
      bar(xa + l, y - (l - q), xa + u, y - (u - q), 0.7, 0.85, 0.55);
      bar(xa + l, y - FH + (l - q), xa + u, y - FH + (u - q), 0.7, 0.85, 0.55);
    }
    bar(xa, y - FH, (xa + xb) / 2, y - FH + sag, 1.5);
    bar((xa + xb) / 2, y - FH + sag, xb, y - FH, 1.5);
    if (tx % 9 === 4 && xb - xa > 30) {
      // a notice wired to it
      const sx = x0 + 20,
        sy = y - 13;
      quad(R.pixel, sx, sy, 0, 3.4, 2.4, 0.62, 0.6, 0.54, 1, 0, 0, 0, 0);
      quad(R.pixel, sx, sy - 2.9, 0, 3.4, 0.9, 0.5, 0.1, 0.07, 1, 0, 0, 0, 0);
      for (const k of [0.4, 2.2]) quad(R.pixel, sx, sy + k, 0, 2.4, 0.22, 0.16, 0.15, 0.14, 1, 0, 0, 0, 0);
    }
  }
  bar(x0 + 20, y, x0 + 20, y - FH - 2.5, 2.8, 0.72);
  bar(x0 + 19.2, y, x0 + 19.2, y - FH - 2.5, 0.9, 1.35);
}
