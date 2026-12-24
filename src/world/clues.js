/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Daniel's way to County, left on the ground for whoever looks (the radio tells it later: audio/radio.js, DANIEL):
//  - the quarry road: his blue estate against a tree, its bonnet and windscreen blooded; on the road where the deer lay,
//    a pool of it, and out of the pool the deer's own prints, up and walking, along the road and down the ramp into the
//    pit (Roadkill comes up out of it); and his, the other way, on foot
//  - County Hospital: the ambulance from St. Mary's, backed off the doors and left there, its back open and its light
//    still on, the stretcher out behind it with the straps undone, and one man's barefoot trail from it to the entrance
// Come near enough, with nothing on you, and you say what you see; then Hale says something about it, or if she's lost,
// Reyes does.
import { GS } from '../core/gs.js';
import { TAU, rand } from '../core/util.js';
import { LAYOUT, TILE, cars } from './map.js';
import { PIT } from './layouts.js';
import { heroSay } from '../audio/barks.js';
import { CLUE_LINES, radio } from '../audio/radio.js';
import { addLight, quad } from '../render/sprites.js';
import { R } from '../render/atlas.js';

export const clueAt = () => CLUE[LAYOUT];
const CLUE = {
  quarry: { kind: 'deer', tx: 14, ty: 29 },
  hospital: { kind: 'amb', tx: 27.5, ty: 26 }, // (tiles)
};
const NEAR = 150, // how near you come to it
  ALONE = 230; // and how far off the nearest of the dead has to be: nobody looks at a car in a fight

// ---- set down (layouts.js) ----
export function putDaniel(k, car, tree) {
  tree(k, 16, 28);
  if (!car(k, 14, 28, { col: '#5b7d9c', burnt: false, jit: -0.1 })) return;
  const c = k.cars[k.cars.length - 1];
  c.x += 9; // (up against it)
  c.body = 'wagon';
  c.deer = true;
}
export function putAmbulance(k, car) {
  if (!car(k, 27, 23, { vert: true, flip: true, truck: true, amb: true, col: '#e6e4dc', burnt: false, jit: 0.05 }))
    return;
  k.cars[k.cars.length - 1].open = true;
  PIT.props.push({ kind: 'gurney', x: 26.5 * TILE, y: 27 * TILE, a: 2.2 });
}

// ---- on the ground (layouts.js paintLayout) ----
const dry = o => `rgba(${58 + Math.random() * 14},11,8,${o})`;
function blot(a, x, y, r, o) {
  const w = [];
  for (let k = 2; k < 8; k++) w.push([k, rand(0, TAU), (rand(0.4, 1) * 0.32) / Math.sqrt(k * k - 2)]);
  a.fillStyle = dry(o);
  a.beginPath();
  for (let k = 0; k <= 60; k++) {
    const g = (k / 60) * TAU,
      q = r * (0.85 + w.reduce((s, [f, p, m]) => s + m * Math.sin(g * f + p), 0));
    a[k ? 'lineTo' : 'moveTo'](x + Math.cos(g) * q, y + Math.sin(g) * q * 0.8);
  }
  a.fill();
}
// along pts at every step units: f(x, y, heading, how far along 0..1, left or right)
function walk(a, pts, step, f) {
  const seg = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1])),
    L = seg.reduce((s, v) => s + v, 0);
  for (let d = step * 0.5, n = 0; d < L; d += step * rand(0.88, 1.12), n++) {
    let i = 0,
      e = d;
    while (e > seg[i]) e -= seg[i++];
    const [p, q] = [pts[i], pts[i + 1]],
      t = e / seg[i];
    f(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, Math.atan2(q[1] - p[1], q[0] - p[0]), d / L, n % 2 ? 1 : -1);
  }
}
function hoof(a, x, y, g, s, o) {
  a.save();
  a.translate(x, y);
  a.rotate(g + rand(-0.16, 0.16));
  a.fillStyle = dry(o);
  for (const m of [-1, 1]) {
    // the two halves of it, their points together ahead
    a.beginPath();
    a.moveTo(5.2 * s, m * 0.5 * s);
    a.quadraticCurveTo(2 * s, m * 3.6 * s, -3.6 * s, m * 3 * s);
    a.quadraticCurveTo(-4.4 * s, m * 1.2 * s, -2.6 * s, m * 0.7 * s);
    a.closePath();
    a.fill();
  }
  a.restore();
}
function foot(a, x, y, g, side, o, bare) {
  a.save();
  a.translate(x - Math.sin(g) * 4.2 * side, y + Math.cos(g) * 4.2 * side);
  a.rotate(g + side * 0.12);
  a.fillStyle = dry(o);
  a.beginPath();
  a.ellipse(1.8, 0, 3.4, 1.9, 0, 0, TAU);
  a.ellipse(-3.2, 0, 1.9, 1.5, 0, 0, TAU);
  a.fill();
  if (bare)
    for (let i = 0; i < 5; i++) {
      a.beginPath();
      a.arc(5.8 - Math.abs(i - 1.2) * 0.55, (i - 2) * 0.95 * side, 0.62, 0, TAU);
      a.fill();
    }
  a.restore();
}
export function paintClues(a, id) {
  a.save();
  if (id === 'quarry') {
    const [px, py] = [11.2 * TILE, 30.1 * TILE]; // where it lay
    // his tyres, locked, from where he saw it: along the road, through it and off to the tree
    for (const o of [-6.5, 6.5]) {
      a.lineCap = 'butt';
      a.strokeStyle = 'rgba(12,12,13,0.5)';
      a.lineWidth = 3.6;
      a.beginPath();
      a.moveTo(7.2 * TILE, 30.6 * TILE + o);
      a.bezierCurveTo(9.5 * TILE, 30.6 * TILE + o, 11.4 * TILE, 30.2 * TILE + o, 13.9 * TILE, 28.75 * TILE + o);
      a.stroke();
    }
    for (const [dx, dy, r, o] of [
      [0, 0, 30, 0.62],
      [6, 3, 21, 0.5],
      [-16, 7, 13, 0.5],
      [22, -6, 11, 0.45],
    ])
      blot(a, px + dx, py + dy, r, o);
    for (let i = 0; i < 26; i++) {
      const g = rand(-0.9, 0.5),
        d = rand(26, 78);
      blot(a, px + Math.cos(g) * d, py + Math.sin(g) * d * 0.7, rand(0.8, 2.6), rand(0.3, 0.6));
    } // thrown the way he was going
    // and it gets up: short, dragging steps at first, then a walk, then longer than any deer's
    const way = [
      [px + 18, py + 6],
      [15 * TILE, 30.9 * TILE],
      [21 * TILE, 30.4 * TILE],
      [27 * TILE, 31.2 * TILE],
      [29.6 * TILE, 33.2 * TILE],
      [30.2 * TILE, 36.4 * TILE],
      [29.4 * TILE, 39.6 * TILE],
    ];
    walk(a, way, 15, (x, y, g, t, s) => {
      const k = 1.05 + t * 0.75,
        o = 0.72 - t * 0.34;
      hoof(a, x - Math.sin(g) * 5 * k * s, y + Math.cos(g) * 5 * k * s, g, k, o);
      if (t < 0.12) blot(a, x - Math.cos(g) * 6, y - Math.sin(g) * 6, rand(2, 4.5), 0.4);
      if (Math.random() < 0.3) blot(a, x + rand(-7, 7), y + rand(-7, 7), rand(0.8, 2.4), 0.45);
    });
    // his own: out of his door, over to look at it, and away back up the road, one arm dripping
    const his = [
      [14.6 * TILE, 27.3 * TILE],
      [12.9 * TILE, 27.6 * TILE],
      [11.7 * TILE, 29.1 * TILE],
      [9.6 * TILE, 29.3 * TILE],
      [6 * TILE, 29.8 * TILE],
      [2.4 * TILE, 29.9 * TILE],
    ];
    walk(a, his, 17, (x, y, g, t, s) => {
      if (t > 0.3) foot(a, x, y, g, s, 0.6 - t * 0.25, false);
      if (t > 0.3 && Math.random() < 0.7) blot(a, x - Math.sin(g) * 9, y + Math.cos(g) * 9, rand(0.7, 1.7), 0.55);
    });
  }
  if (id === 'hospital') {
    const from = [26.6 * TILE, 27.1 * TILE];
    blot(a, from[0], from[1] + 6, 17, 0.5);
    blot(a, from[0] + 12, from[1], 9, 0.5);
    const way = [
      [from[0] + 14, from[1] - 2],
      [28.6 * TILE, 26.7 * TILE],
      [29.1 * TILE, 25.4 * TILE],
      [29.2 * TILE, 22.1 * TILE],
    ];
    walk(a, way, 16, (x, y, g, t, s) => {
      foot(a, x, y, g, s, 0.72 - t * 0.22, true);
      if (Math.random() < 0.4) blot(a, x + rand(-8, 8), y + rand(-6, 6), rand(0.8, 2.4), 0.5);
    });
    a.strokeStyle = 'rgba(58,12,9,0.4)'; // the stand he had hold of, its wheel through it
    a.lineWidth = 1.3;
    a.beginPath();
    way.forEach(([x, y], i) => a[i ? 'lineTo' : 'moveTo'](x + 13, y + 3));
    a.stroke();
  }
  a.restore();
}

// ---- on the car (cars.js carMarks): its bonnet, and what came up over the glass ----
export function deerMarks(c, top) {
  const ca = Math.cos(c.a),
    sa = Math.sin(c.a);
  for (const [u, v, s, r, o] of [
    [28, -5, 0.3, 0.6, 0.9],
    [21, 4, 0.24, 2.4, 0.85],
    [33, 6, 0.16, 4, 0.8],
    [8, -3, 0.17, 1.4, 0.8],
  ]) {
    const x = c.x + u * ca - v * sa,
      y = c.y + u * sa + v * ca - top(u, v);
    quad(R['splat' + (Math.floor(r) % 4)], x, y, r, s, s * 0.8, 0.34, 0.05, 0.04, o, 0, 0, 0, 0);
  }
}
// the light left on in the back of the ambulance (moments.js momentLights)
export function clueLights() {
  if (LAYOUT !== 'hospital') return;
  const c = cars.find(q => q.open && !q.burnt);
  if (!c || c.fire > 0.5) return;
  const f = Math.sin(GS.time * 31) * Math.sin(GS.time * 4.7) > 0.72 ? 0.35 : 1;
  addLight(c.x - Math.cos(c.a) * 82, c.y - Math.sin(c.a) * 82, 170, 1.15 * f, 1.25 * f, 1.1 * f);
}

// ---- said ----
export function tickClues() {
  const C = CLUE[LAYOUT],
    P = GS.P,
    U = GS.RUN;
  if (!C || !P || !U || !U.journey || GS.state !== 'play' || P.ride) return;
  const T = (U.told = U.told || {});
  if (T[C.kind] || Math.hypot(P.x - C.tx * TILE, P.y - C.ty * TILE) > NEAR) return;
  if (GS.enemies.some(e => !e.dead && Math.hypot(e.x - P.x, e.y - P.y) < ALONE)) return;
  const c = cars.find(q => (C.kind === 'deer' ? q.deer : q.open));
  if (!c || c.burnt || c.fire > 0) return; // (burnt out: nothing left to see)
  if (!heroSay(C.kind)) return; // (someone else is talking: in a moment)
  T[C.kind] = 1;
  const L = CLUE_LINES[C.kind]();
  GS.later.push({ t: P.say ? P.say.end - GS.time - 0.5 : 3, fn: () => radio(L[1], L[0], 2) });
}
