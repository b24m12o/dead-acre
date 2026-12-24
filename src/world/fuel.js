/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The fuel tanker (fire.js picks one truck in every place): what it is, there to see. It's marked as a load of fuel is
// marked, it drips, and a round through the tank lets a stream of it out onto the road, where it spreads. By the time
// it catches there's a pool of it round the truck, and that burns first.
import { GS } from '../core/gs.js';
import { clamp } from '../core/util.js';
import { TILT } from '../core/scale.js';
import { cars } from './map.js';
import { firePool } from './fire.js';
import { lineQ, quad } from '../render/sprites.js';
import { R } from '../render/atlas.js';
import { carTop } from '../render/fig3d.js';
import { glint } from '../render/glint.js';
import { sfx } from '../audio/sfx.js';
import { RADIO, radio } from '../audio/radio.js';
import { hordeLive } from '../game/horde.js';

const TANK = c => (c.truck ? [-54, 26, 19] : [-36, 6, 15]); // (from here to there along it, and half its width)
const STREAMS = 7, // no more than so many running at once
  FULL = 14; // so many seconds of one hole for all the pool there'll be
let one = null,
  at = -1;
export function tanker() {
  if (one && cars[at] === one && one.tanker) return one;
  at = cars.findIndex(c => c.tanker);
  return (one = at < 0 ? null : cars[at]);
}
const inTank = (c, h) => {
  const [a, b] = TANK(c);
  return h.u > a && h.u < b;
};
const streams = c => (c.holes || []).filter(h => inTank(c, h)).slice(-STREAMS);
export function tickFuel(dt) {
  const c = tanker(),
    P = GS.P;
  if (!c || c.dead || c.burnt || !P) return;
  const n = streams(c).length,
    d = Math.hypot(P.x - c.x, P.y - c.y);
  c.fuel = Math.min(1, (c.fuel ?? 0.1) + (dt * n) / FULL / 3);
  if (n && d < 420) sfx.pour(c.x, c.y, Math.min(1, n / 4));
  if (c.fire && !c.lit) {
    c.lit = true;
    if (c.fuel > 0.25)
      for (let i = 0; i < 3; i++) {
        const g = c.a + Math.PI / 2 + i * 2.1;
        firePool(c.x + Math.cos(g) * 52, c.y + Math.sin(g) * 40, 26 + 14 * c.fuel, 6);
      }
  } // the pool catches with it
  const T = (GS.RUN.told = GS.RUN.told || {});
  if (!T.tanker && GS.nightLive && !GS.nightDone && !(GS.RUN && GS.RUN.tut) && d < 380 && hordeLive()) {
    T.tanker = 1;
    const hawk = GS.RUN.voice === 'Hawk';
    radio(RADIO.place.tanker, hawk ? 'Hawk' : 'Reyes', 2);
  } // (on a horde's night, when it's worth the most)
}
// under everything (render.js): the pool of it, dark and wet, with the colours fuel has on water
export function fuelGround(vis) {
  const c = tanker();
  if (!c || c.dead || c.burnt || !vis(c.x, c.y, 260)) return;
  const f = Math.sqrt(c.fuel ?? 0.1),
    ca = Math.cos(c.a),
    sa = Math.sin(c.a),
    p = (i, u, v, s, k, a) => {
      const x = c.x + u * ca - v * sa,
        y = c.y + u * sa + v * ca;
      quad(R['puddle' + i], x, y, c.a + a, s, s * k, 0.55, 0.46, 0.36, 0.95, 0, 0, 0, 0);
      quad(R['puddle' + i], x + 2, y - 1, c.a + a, s * 0.8, s * k * 0.76, 0, 0, 0, 0, 0.1, 0.035, 0.12, 0);
      quad(R['puddle' + i], x - 3, y + 1, c.a + a + 0.2, s * 0.55, s * k * 0.5, 0, 0, 0, 0, 0, 0.1, 0.085, 0);
    };
  p(0, -34, 4, 0.5 + 1.9 * f, 1.25, 0.2);
  p(1, 6, -6, 0.2 + 2.1 * f, 1.1, 1.2);
  p(2, -14, 10, 0.3 + 2.3 * f, 0.9, -0.3);
}
// on it (cars.js): the signs it carries, and what runs out of the holes in it
export function fuelMarks(c) {
  if (c.burnt || c.dead) return;
  const ca = Math.cos(c.a),
    sa = Math.sin(c.a),
    [a, b, w] = TANK(c),
    m = (a + b) / 2,
    up = Math.cos(c.a) >= 0 ? c.a : c.a + Math.PI, // (never upside down)
    k = c.truck ? 1 : 0.62,
    hk = 0.55 + 0.45 * clamp(c.hp / c.max, 0, 1),
    pt = (u, v) => [c.x + u * ca - v * sa, c.y + u * sa + v * ca - carTop(c, u, v) * TILT];
  const near = Math.cos(c.a) >= 0 ? 1 : -1, // (its side toward you)
    [tx, ty] = pt(m, near * w * 0.5);
  quad(R.flammable, tx, ty, up, k, k * 0.86, hk, hk, hk, 0.9, 0, 0, 0, 0);
  const [hx, hy] = pt(a + 7 * k, 0);
  quad(R.hazard, hx, hy, up, 1.05 * k, 1.05 * k, hk, hk, hk, 1, 0, 0, 0, 0);
  if (c.fire) return;
  for (const [i, h] of streams(c).entries()) {
    const s = h.v < 0 ? -1 : 1,
      z = Math.max(8, carTop(c, h.u, h.v)),
      edge = w - Math.abs(h.v), // over the tank's shoulder, clinging to it, a dark wet run; then off it, and down
      out = edge + 7 + 2 * Math.sin(GS.time * 5 + i * 2.3),
      drift = 2.4 * Math.sin(h.r * 3);
    let q = null;
    for (let j = 0; j <= 12; j++) {
      const t = j / 12,
        over = out * Math.min(1, t * 1.5) ** 0.8,
        v = h.v + s * over,
        g = over < edge ? Math.max(8, carTop(c, h.u, h.v + s * Math.min(over, edge - 2))) : 0,
        fall = clamp((t - 0.45) / 0.55, 0, 1),
        hgt = Math.max(g, z * 0.72 * (1 - fall * fall)) * (j === 12 ? 0 : 1),
        u = h.u + drift * t + 0.7 * t * Math.sin(GS.time * 6 - j * 0.45 + i * 2),
        x = c.x + u * ca - v * sa,
        y = c.y + u * sa + v * ca - hgt * TILT,
        lit = 0.8 + 0.35 * Math.sin(GS.time * 26 - j * 1.4 + i * 2);
      if (q)
        lineQ(
          q[0],
          q[1],
          x,
          y,
          1.5 - 0.8 * t,
          0.46 * lit,
          0.36 * lit,
          0.2 * lit,
          0.7 - 0.25 * t,
          0.03,
          0.024,
          0.014,
          0,
          R.limb
        );
      q = [x, y];
    }
  }
  if (hordeLive()) glint(...pt(m, 0), 0.2, 420);
}
