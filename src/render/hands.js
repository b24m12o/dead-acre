/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The living's hands (yours and your people's): a mesh of their own at the end of each forearm (tools/mesh/hands.mjs),
// with bones in the palm, the fingers and the thumb. What a hand is on (a hold: fig3d.js says which) gives the way it
// lies and how far each finger is closed; it's turned and closed to it here, never at a jump, and the wrist put where
// that hand would have it. A hand's own frame: a along it to the fingers, b to the thumb's side, pm out of the palm
import { clamp } from '../core/util.js';

// how far each finger bends at its three joints (the forefinger first), and the thumb; and where, from the wrist, what
// it holds is: along the hand, and out of the palm
const all = f => [f, f, f, f];
const SHAPE = {
  gun: { f: [[0.3, 0.75, 0.4], ...all([1.15, 1.45, 0.7]).slice(1)], t: [0.55, 0.35, 0.3], at: [2.5, 1.0] }, // a pistol grip, the forefinger along to the trigger
  bar: { f: all([1.2, 1.5, 0.75]), t: [0.95, 0.55, 0.4], at: [2.9, 0.95] }, // a rung, a handle
  fore: { f: all([0.7, 1.05, 0.5]), t: [0.2, 0.2, 0.1], at: [2.5, 1.2] }, // a gun's fore-end, lying in it
  over: { f: all([1.0, 1.2, 0.5]), t: [0.35, 0.2, 0.2], at: [2.7, 1.6] }, // over the other hand
  flat: { f: all([-0.1, 0.08, 0.05]), t: [-0.1, 0, 0], at: [2.0, 0.5] },
  open: { f: all([0.25, 0.4, 0.25]), t: [0, 0.1, 0.1], at: [2.9, 1.4] }, // on its way to something
  easy: { f: all([0.5, 0.65, 0.4]), t: [0.2, 0.2, 0.15], at: [2.9, 1.4] }, // the same, at its ease: to the pouch and back
  work: {
    f: [
      [0.45, 0.6, 0.35],
      [0.5, 0.7, 0.4],
      [0.55, 0.7, 0.4],
      [0.6, 0.7, 0.4],
    ],
    t: [0.4, 0.3, 0.2],
    at: [4.2, 1.2],
  },
  loose: {
    f: [
      [0.25, 0.45, 0.25],
      [0.35, 0.55, 0.3],
      [0.45, 0.6, 0.3],
      [0.55, 0.65, 0.35],
    ],
    t: [0.3, 0.2, 0.1],
    at: [5.4, 0.6],
  },
};
for (const S of Object.values(SHAPE)) S.v = [...S.f.flat(), ...S.t, ...S.at];
const NV = 17; // (twelve joints of the fingers, three of the thumb, and the two of where)
export const WRIST = 0.77; // how far down the forearm's bone the wrist is (that bone runs on into the palm: fk22.mjs)

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  nrm = a => {
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  },
  // a less what of it is along b
  off = (a, b) => {
    const d = dot(a, b);
    return [a[0] - b[0] * d, a[1] - b[1] * d, a[2] - b[2] * d];
  };
// one hand (side 1 the right, -1 the left) on a hold: { at: what it holds, b: the way its thumb goes along that, a: the
// way its fingers point, if it's all the same to the arm, wa: how far the forearm's own way counts, k: its shape }. S:
// this hand's own, kept from frame to frame; yaw: the way he faces (it's kept against that: he turns, it goes with him);
// fd: the way the forearm goes. Gives where the wrist goes, s the size of him
export function handOn(S, H, side, fd, yaw, dt, s) {
  const sh = SHAPE[H.k],
    c = Math.cos(yaw),
    n = Math.sin(yaw),
    b = nrm(H.b),
    w = H.wa ?? 0.6,
    a = nrm(off([H.a[0] + fd[0] * w, H.a[1] + fd[1] * w, H.a[2] + fd[2] * w], b)),
    own = v => [v[0] * c + v[1] * n, -v[0] * n + v[1] * c, v[2]],
    out = v => [v[0] * c - v[1] * n, v[0] * n + v[1] * c, v[2]];
  if (!S.a || dt <= 0 || dt >= 0.1) {
    // (new, or left to itself till now: handAlong)
    if (!S.a || dt > 0) {
      S.a = own(a);
      S.b = own(b);
      S.v = sh.v.slice();
    }
  } else {
    const g = 1 - Math.exp(-dt * (H.quick ? 40 : 18)),
      a1 = own(a),
      b1 = own(b);
    S.a = nrm(S.a.map((v, i) => v + (a1[i] - v) * g));
    S.b = nrm(
      off(
        S.b.map((v, i) => v + (b1[i] - v) * g + 1e-4 * (i === 2)),
        S.a
      )
    );
    for (let i = 0; i < NV; i++) S.v[i] += (sh.v[i] - S.v[i]) * g;
  }
  const A = out(S.a),
    B = out(S.b),
    P = cross(A, B).map(v => v * side);
  S.R = [A[0], B[0], P[0], A[1], B[1], P[1], A[2], B[2], P[2]];
  return H.at.map((v, i) => v - (A[i] * S.v[15] + P[i] * S.v[16]) * s);
}
// a hand left to itself, as the bone it's on goes: R that bone's turn, a0 the way the bone lies at rest
export function handAlong(S, R, a0, side, k) {
  const go = v => [0, 3, 6].map(i => R[i] * v[0] + R[i + 1] * v[1] + R[i + 2] * v[2]),
    A = go(a0),
    B = go(nrm(off([1, 0, 0], a0))),
    P = cross(A, B).map(v => v * side);
  S.R = [A[0], B[0], P[0], A[1], B[1], P[1], A[2], B[2], P[2]];
  S.v = SHAPE[k].v.slice();
  S.a = null;
}
// the thumb closes across the palm, not as the fingers do
const TD = nrm([1, 0.9, 0.32]),
  TX = nrm(cross(TD, nrm([0.75, -0.15, 0.65])));
function about(k, th) {
  const c = Math.cos(th),
    s = Math.sin(th),
    t = 1 - c,
    [x, y, z] = k;
  return [
    t * x * x + c,
    t * x * y - s * z,
    t * x * z + s * y,
    t * x * y + s * z,
    t * y * y + c,
    t * y * z - s * x,
    t * x * z - s * y,
    t * y * z + s * x,
    t * z * z + c,
  ];
}
const FX = [0, -1, 0]; // (about the knuckles: toward the palm)
const mm = (A, B) => {
  const C = new Array(9);
  for (let i = 0; i < 9; i += 3)
    for (let j = 0; j < 3; j++) C[i + j] = A[i] * B[j] + A[i + 1] * B[3 + j] + A[i + 2] * B[6 + j];
  return C;
};
// its bones, for its row: each one's turn and where its joint is; W the wrist, s its size. put(b, R, J) writes one
export function handBones(S, MM, W, s, put) {
  const r = MM.rest,
    par = MM.par,
    R = [S.R],
    J = [W];
  put(0, S.R, W);
  for (let b = 1; b < r.length; b++) {
    const q = par[b],
      Q = R[q],
      d = [0, 1, 2].map(i => (r[b][i] - r[q][i]) * s);
    J[b] = [0, 3, 6].map((i, j) => J[q][j] + Q[i] * d[0] + Q[i + 1] * d[1] + Q[i + 2] * d[2]);
    R[b] = mm(Q, about(b < 13 ? FX : TX, clamp(S.v[b - 1], -0.3, 1.7)));
    put(b, R[b], J[b]);
  }
}
