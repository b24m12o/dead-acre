/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Up the ladder on the back of the box truck and onto its roof: where his hips, hands and feet are at each moment, on
// the truck itself (u along it, its nose at +u; v across, to its right; z up off the street). As people climb one: square to it,
// close in, a foot and the opposite hand at a time, each from one rung (or edge) to the next and still in between; then
// both palms down on the roof, his weight forward over them, the right foot up beside them, the left through into his
// first step. journey.js moves him by it, fig3d.js poses him by it
import { clamp } from '../core/util.js';

export const LADDER = {
  u: -62.6, // the ladder's plane, on the back doors (its mesh: tools/mesh/vehicles.mjs)
  v: 11, // its middle, across the truck
  off: 12.5, // how far back from it he stands
  roof: 54.5,
  time: 2.7, // from the foot of it to his first step on the roof
  walk: 0.9, // along the roof to the gun
  gun: 0.95, // to take it up
  wait: 4, // how long, at most, he waits up there for the last of your people
};
export const PICK = 0.45; // how far through taking up the truck's gun he has hold of it
const U = LADDER.u,
  V = LADDER.v,
  T0 = 3, // (the moments below are out of this)
  STAND = 25; // his hips' height, standing
const ease = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
// his hips (u from the ladder, v across the truck, z) and how far he's bent forward
const HIPS = [
  [0, -12.5, 11, 25, 0.05],
  [0.36, -12.5, 11, 24.6, 0.12],
  [0.68, -13, 11, 34, 0.16],
  [0.98, -13.2, 11, 40.5, 0.24],
  [1.28, -13.2, 11, 46.5, 0.45],
  [1.58, -12.8, 11, 52.5, 0.8],
  [1.86, -11.2, 11, 58.5, 1.08],
  [2.28, -4.8, 10.6, 65.3, 1.15],
  [2.52, 2.2, 9.6, 71.5, 0.8],
  [2.76, 9, 8.4, 77, 0.35],
  [3, 16, 7, 79.5, 0.05],
];
// a smooth line through them (each moment's pace the mean of the two either side of it)
const slope = (k, j) => {
  if (k === 0) return 0;
  if (k === HIPS.length - 1) return j === 1 ? 32 : j === 2 ? -6 : 0; // (straight on into his walk)
  const a = HIPS[k - 1],
    b = HIPS[k + 1],
    d0 = (HIPS[k][j] - a[j]) / (HIPS[k][0] - a[0]),
    d1 = (b[j] - HIPS[k][j]) / (b[0] - HIPS[k][0]);
  return d0 * d1 <= 0 ? 0 : (2 * d0 * d1) / (d0 + d1);
};
function along(t, j) {
  let k = 0;
  while (k < HIPS.length - 2 && HIPS[k + 1][0] < t) k++;
  const a = HIPS[k],
    b = HIPS[k + 1],
    h = b[0] - a[0],
    x = clamp((t - a[0]) / h, 0, 1),
    x2 = x * x,
    x3 = x2 * x;
  return (
    a[j] * (2 * x3 - 3 * x2 + 1) +
    slope(k, j) * h * (x3 - 2 * x2 + x) +
    b[j] * (3 * x2 - 2 * x3) +
    slope(k + 1, j) * h * (x3 - x2)
  );
}
// each foot (its ankle) and hand (its fingers): when it leaves where it is, when it's down, and where: on a rung (the
// ball of the foot on it, the ankle back and above), the roof's edge, or the roof
const rung = (z, s) => [-4.7, V + s * 2.7, z + 2.4],
  grip = (z, s) => [0, V + s * 2.9, z],
  ANK = LADDER.roof + 2.4;
const FEET = [
  [
    [-1, 0, [-12, V + 3.6, 2.4]],
    [0.12, 0.38, rung(12, 1)],
    [0.68, 0.98, rung(24, 1)],
    [1.28, 1.58, rung(36, 1)],
    [1.86, 2.28, [9, V + 2.6, ANK]],
  ],
  [
    [-1, 0, [-12.5, V - 3.6, 2.4]],
    [0.38, 0.68, rung(18, -1)],
    [0.98, 1.28, rung(30, -1)],
    [1.58, 1.86, rung(42, -1)],
    [2.28, 2.76, [19, V - 6, ANK]],
  ],
];
const PALM = LADDER.roof;
const HANDS = [
  // (his left, then his right)
  [
    [-1, 0.2, grip(48, -1)],
    [0.7, 0.98, [4, V - 5, PALM]],
    [1.3, 1.56, [10, V - 6.5, PALM]],
  ],
  [
    [-1, 0.3, grip(42, 1)],
    [0.4, 0.68, [0.8, V + 4, PALM]],
    [1, 1.28, [9, V + 6.5, PALM]],
  ],
];
function limb(E, t, foot) {
  let k = 0;
  while (k < E.length - 1 && E[k + 1][0] <= t) k++;
  const [a, b, to] = E[k];
  if (!k || t >= b) return { at: to, go: 0, to };
  const from = E[k - 1][2],
    x = (t - a) / (b - a),
    up = Math.sin(Math.PI * x),
    onto = to[0] > from[0] + 3, // (over the edge: up first, then in)
    z = ease(0, onto ? 0.62 : 0.85, x),
    u = onto ? ease(0.35, 1, x) : ease(0, 1, x),
    back = foot ? (onto ? 5 : 3.4) : 2.2; // (drawn back clear of the rungs on its way past them)
  return {
    at: [
      from[0] + (to[0] - from[0]) * u - back * Math.sin(Math.PI * Math.min(1, x * (onto ? 1.7 : 1))) ** 2,
      from[1] + (to[1] - from[1]) * ease(0, 1, x),
      from[2] + (to[2] - from[2]) * z + up * (onto ? 3 : foot ? 1 : 0.6),
    ],
    go: x,
    to,
  };
}
// the climb at t seconds up it. All of it to the truck; k: how much of him goes by it (in off the street and out into his
// walk he's his own, a part of it each way)
export function climbAt(sec) {
  const t = clamp((sec / LADDER.time) * T0, 0, T0),
    F = FEET.map(E => limb(E, t, true)),
    H = HANDS.map(E => limb(E, t, false)),
    sw = F.map(f => Math.sin(Math.PI * f.go)),
    on = 1 - ease(2.3, 2.7, t), // (off the ladder, no more of its sway)
    lr = (sw[1] - sw[0]) * on, // + his weight on the right foot, - on the left
    z = along(t, 3);
  return {
    k: ease(0, 0.24, t) * (1 - ease(2.72, 3, t)),
    hip: [U + along(t, 1), along(t, 2) + 1.3 * lr, z],
    up: clamp(z - STAND, 0, LADDER.roof), // (his feet's own floor, as good as)
    bend: along(t, 4),
    roll: 0.05 * lr,
    yaw: 0.09 * lr,
    feet: F.map(f => [U + f.at[0], f.at[1], f.at[2]]),
    toe: F.map(f => 0.4 * Math.sin(Math.PI * f.go)),
    // (the left foot's last step is already his walk's; the right one's leaves the roof into it)
    footK: [ease(0.02, 0.2, t) * (1 - ease(2.74, 3, t)), ease(0.02, 0.2, t) * (1 - ease(2.5, 2.8, t))],
    // (which of them are flat on the roof, or going there; and how far each is on its way)
    flat: H.map(h => h.to[2] >= PALM && (!h.go || h.go > 0.4)),
    handGo: H.map(h => h.go),
    hands: H.map(h => [U + h.at[0], h.at[1], h.at[2]]),
    // (let go of the roof as he comes up off it)
    handK: [ease(0, 0.2, t) * (1 - ease(2.26, 2.6, t)), ease(0.05, 0.3, t) * (1 - ease(2.34, 2.68, t))],
    walk: ease(2.4, 2.9, t),
  };
}
// where on the roof you stand to the truck's gun, along it; and while nobody has it, where it lies up there, on its
// bipod: its grip, and the way it points
export const GUN_U = -30;
export function gunSpot(T) {
  const c = Math.cos(T.a),
    s = Math.sin(T.a),
    u = GUN_U + 11,
    v = 3.5;
  return { x: T.x + u * c - v * s, y: T.y + u * s + v * c, z: LADDER.roof + 3, a: T.a - 0.12 };
}
