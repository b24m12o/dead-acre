/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { deerMarks } from '../world/clues.js';
import { TILT } from '../core/scale.js';
import { GS } from '../core/gs.js';
import { clamp } from '../core/util.js';
import { quad, setH } from './sprites.js';
import { R } from './atlas.js';
import { cars } from '../world/map.js';
import { carTop, drawCar3D } from './fig3d.js';
import { fuelMarks } from '../world/fuel.js';
export function carKey(c) {
  return c.y + Math.abs(Math.sin(c.a)) * (c.truck ? 58 : 39) + Math.abs(Math.cos(c.a)) * 20;
}
export function carHits(x, y, a, truck) {
  const L = truck ? 118 : 78,
    W = truck ? 44 : 38,
    cs = (o, l) => {
      const ca = Math.cos(o.a),
        sa = Math.sin(o.a),
        k = l / 4;
      return [-1.5, -0.5, 0.5, 1.5].map(t => [o.x + ca * t * k, o.y + sa * t * k]);
    },
    me = cs({ x, y, a }, L);
  for (const c of cars) {
    const l2 = c.truck ? 118 : 78,
      w2 = c.truck ? 44 : 38,
      them = cs(c, l2),
      r = (W + w2) / 2 - 2;
    for (const [ax, ay] of me) for (const [bx, by] of them) if ((ax - bx) ** 2 + (ay - by) ** 2 < r * r) return true;
  }
  return false;
} // four circles along each car: a parked car never sits inside another
export function drawCar(c) {
  if (!(c.jx || c.jy || c.ja)) drawCar0(c);
  else {
    const ox = c.x,
      oy = c.y,
      oa = c.a;
    c.x += c.jx;
    c.y += c.jy;
    c.a += c.ja;
    drawCar0(c);
    c.x = ox;
    c.y = oy;
    c.a = oa;
  }
  if (!GS.SHMODE && c.hasAlarm && !c.alarmUsed && !c.dead && !c.burnt && (GS.time * 0.9 + c.x * 0.013) % 1 < 0.08)
    quad(
      R.glow,
      c.x + Math.cos(c.a) * 9 + (c.jx || 0),
      c.y + Math.sin(c.a) * 9 + (c.jy || 0),
      0,
      0.035,
      0.035,
      0,
      0,
      0,
      1,
      2.6,
      0.12,
      0.08,
      0
    ); // armed alarm: a red LED blinking on the dash
}
function drawCar0(c) {
  const reg =
      c.burnt || c.fire > 0.5
        ? R.carburn
        : c.tanker
          ? c.truck
            ? R.tanker
            : R.fuelvan
          : c.police
            ? R.police
            : c.truck
              ? R.truck
              : R[c.body] || R.car,
    sc = (c.burnt || c.fire > 0.5) && c.truck ? 1.45 : 1;
  if (GS.SHMODE && drawCar3D(c)) return; // its shadow, from the mesh
  if (GS.SHMODE) {
    setH(c.truck ? 24 : 16);
    quad(reg, c.x, c.y, c.a, sc, sc, 1, 1, 1, 1, 0, 0, 0, 0);
    return;
  }
  if (drawCar3D(c)) {
    if (!GS.SHMODE) carMarks(c);
    return;
  }
  const t = c.police || c.tanker || c.burnt || c.fire > 0.5 ? [1, 1, 1] : c.tint,
    fl = c.flash > 0 ? 1 : 0;
  const lit = c.lights ? (c.hp < c.max * 0.5 && Math.sin(GS.time * 23 + c.x) > 0.3 ? 0.2 : 1.8) : 0;
  const hk = (c.burnt ? 1 : 0.62 + 0.38 * clamp(c.hp / c.max, 0, 1)) * (c.fire ? 0.85 : 1); // a car on fire is a blistered, blackening shell under the flames
  setH(c.truck ? 24 : 14);
  // seen at the camera's tilt: the picture from above stacked up the screen to the car's height, the lower layers in
  // the shade of its sides, so it stands on the road as a solid thing (core/scale.js: TILT)
  const up = (c.truck ? 64 : 22) * TILT,
    n = Math.max(2, Math.ceil(up / 0.55));
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1),
      d = i < n - 1 ? 0.38 + 0.22 * f : 1;
    quad(
      reg,
      c.x,
      c.y - up * f,
      c.a,
      sc,
      sc,
      t[0] * hk * d,
      t[1] * hk * d,
      t[2] * hk * d,
      1,
      i < n - 1 ? 0 : lit,
      i < n - 1 ? 0 : lit,
      i < n - 1 ? 0 : lit,
      fl
    );
  }
  const yU = c.y - up; // its top, where the holes and the lightbar sit
  if (c.holes && !c.burnt) {
    const ca = Math.cos(c.a),
      sa = Math.sin(c.a);
    for (const h of c.holes)
      quad(
        h.g ? R.gcrack : R.bhole,
        c.x + h.u * ca - h.v * sa,
        yU + h.u * sa + h.v * ca,
        h.r,
        h.g ? 0.5 : 0.32,
        h.g ? 0.5 : 0.32,
        h.g ? 0.8 : 0.5,
        h.g ? 0.85 : 0.5,
        h.g ? 0.9 : 0.5,
        h.g ? 0.7 : 1,
        0,
        0,
        0,
        0
      );
  }
  if (c.amb && !c.burnt) {
    setH(26);
    quad(R.lightbar2, c.x + Math.cos(c.a) * 34, yU + Math.sin(c.a) * 34, c.a, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0); // its dead lightbar, over the cab
  }
  if (c.police && !c.burnt) {
    const on = Math.sin(GS.time * 14) > 0;
    setH(16);
    quad(
      on ? R.lightbar : R.lightbar2,
      c.x - Math.cos(c.a) * 2,
      yU - Math.sin(c.a) * 2,
      c.a,
      1,
      1,
      1,
      1,
      1,
      1,
      3.5,
      3.5,
      3.5,
      0
    );
  }
}
export function drawWreck(w) {
  if (GS.SHMODE) {
    setH(10);
    quad(R.carburn, w.x, w.y, w.a, w.s, w.s, 1, 1, 1, 1, 0, 0, 0, 0);
    return;
  }
  setH(12 * w.s);
  const up = 18 * w.s * TILT,
    n = Math.max(2, Math.ceil(up / 0.55));
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1),
      d = i < n - 1 ? 0.3 + 0.2 * f : 0.9;
    quad(R.carburn, w.x, w.y - up * f, w.a, w.s, w.s, d, d, d, 1, 0, 0, 0, 0);
  } // a burnt-out shell standing on its rims, the same way
}
// what sits on a 3D car's skin: the bullet holes and the cracks in its glass, each where the shot struck it (at the
// height of the car there, up the screen at the camera's tilt), and a police car's light bar, flashing
function carMarks(c) {
  const ca = Math.cos(c.a),
    sa = Math.sin(c.a);
  if (c.holes && !c.burnt)
    for (const h of c.holes) {
      const z = carTop(c, h.u, h.v) * TILT;
      quad(
        h.g ? R.gcrack : R.bhole,
        c.x + h.u * ca - h.v * sa,
        c.y + h.u * sa + h.v * ca - z,
        h.r,
        h.g ? 0.42 : 0.26,
        h.g ? 0.42 : 0.26,
        h.g ? 0.8 : 0.5,
        h.g ? 0.85 : 0.5,
        h.g ? 0.9 : 0.5,
        h.g ? 0.7 : 1,
        0,
        0,
        0,
        0
      );
    }
  if (c.tanker) fuelMarks(c); // (what it carries, and what it's losing: world/fuel.js)
  if (c.open && !c.burnt) {
    const z = carTop(c, 14, 0) * TILT;
    quad(R.stmarys, c.x + ca * 14, c.y + sa * 14 - z, c.a + Math.PI / 2, 1, 1, 0.8, 0.8, 0.8, 0.92, 0, 0, 0, 0);
  } // whose it is
  if (c.deer && !c.burnt) deerMarks(c, (u, v) => carTop(c, u, v) * TILT);
  if (c.police && !c.burnt && !(c.fire > 0.5)) {
    const on = Math.sin(GS.time * 14) > 0,
      u = -4,
      z = (carTop(c, u, 0) + 0.5) * TILT;
    for (const s of [-1, 1])
      quad(
        R.glow,
        c.x + u * ca - s * 5 * sa,
        c.y + u * sa + s * 5 * ca - z,
        0,
        0.05,
        0.05,
        0,
        0,
        0,
        1,
        s > 0 === on ? 2.4 : 0.1,
        0.1,
        s > 0 === on ? 0.1 : 2.4,
        0
      );
  }
}
