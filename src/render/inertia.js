/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// No pose jumps. A figure's pose is worked out afresh each frame from what it's doing, and when what it's doing
// changes (a lunge starts, a stagger ends, a gun is swapped, a reload begins) the new pose can be a long way from the
// last. When a joint turns further in a frame than it ever does in motion, the jump is taken out and given back over a fifth of
// a second: each joint's turn (against its parent) held where it was and eased into the new one, the skeleton put
// back together from the hips out, so every bone keeps its length. The hero is watched in his arms and legs only (his trunk
// turns with the aim at once, as it should), and his gun stays in his hand while they ease. The dead are watched
// whole: where their hips are on them and which way they're turned as well as their joints.
import { GS } from '../core/gs.js';

const T = 0.2; // how long a jump takes to ease out (or as long as asked: e._ease, set where one pose is swapped for another)
const QUICK = 12, // the fastest a joint's own turn is carried on into an ease, radians a second
  HALF = Math.cos(0.5), // (a loading hand's beats are quick, but not that from rest in a frame)
  STILL = [0, 0, 0],
  ONE = [1, 0, 0, 0, 1, 0, 0, 0, 1];
// rotation of a row (its 3×3 without the bone's scale), and the joint the row carries (where rest[b] lands)
const mTm = (A, B) => {
    // Aᵀ·B
    const O = new Array(9);
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) O[i * 3 + j] = A[i] * B[j] + A[3 + i] * B[3 + j] + A[6 + i] * B[6 + j];
    return O;
  },
  mm = (A, B) => {
    const O = new Array(9);
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) O[i * 3 + j] = A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j];
    return O;
  },
  mv = (M, v) => [
    M[0] * v[0] + M[1] * v[1] + M[2] * v[2],
    M[3] * v[0] + M[4] * v[1] + M[5] * v[2],
    M[6] * v[0] + M[7] * v[1] + M[8] * v[2],
  ],
  mTv = (M, v) => [
    M[0] * v[0] + M[3] * v[1] + M[6] * v[2],
    M[1] * v[0] + M[4] * v[1] + M[7] * v[2],
    M[2] * v[0] + M[5] * v[1] + M[8] * v[2],
  ];
const rotOf = (D, q, k) => [
    D[q] / k[0],
    D[q + 1] / k[1],
    D[q + 2] / k[2],
    D[q + 4] / k[0],
    D[q + 5] / k[1],
    D[q + 6] / k[2],
    D[q + 8] / k[0],
    D[q + 9] / k[1],
    D[q + 10] / k[2],
  ],
  at9 = (F, b) => {
    const i = b * 9;
    return [F[i], F[i + 1], F[i + 2], F[i + 3], F[i + 4], F[i + 5], F[i + 6], F[i + 7], F[i + 8]];
  }; // (one of a body's turns, kept nine numbers each in one long array)
// every body's turns go through here every frame (inert), a crowd of hundreds: long arrays of plain numbers, nothing made
let RS = new Float64Array(32 * 9);
// the turns of the rows in D (at o; the hips' at h), their scale taken out
function turnsInto(O, D, o, h, nb) {
  for (let b = 0, i = 0; b < nb; b++, i += 9) {
    const q = b ? o + b * 12 : h,
      kx = 1 / (Math.sqrt(D[q] * D[q] + D[q + 4] * D[q + 4] + D[q + 8] * D[q + 8]) || 1),
      kz = 1 / (Math.sqrt(D[q + 2] * D[q + 2] + D[q + 6] * D[q + 6] + D[q + 10] * D[q + 10]) || 1);
    O[i] = D[q] * kx;
    O[i + 1] = D[q + 1] * kx;
    O[i + 2] = D[q + 2] * kz;
    O[i + 3] = D[q + 4] * kx;
    O[i + 4] = D[q + 5] * kx;
    O[i + 5] = D[q + 6] * kz;
    O[i + 6] = D[q + 8] * kx;
    O[i + 7] = D[q + 9] * kx;
    O[i + 8] = D[q + 10] * kz;
  }
}
// and each against its parent's
function localsInto(O, R, par, nb) {
  for (let i = 0; i < 9; i++) O[i] = R[i];
  for (let b = 1, i = 9; b < nb; b++, i += 9) {
    const p = par[b] * 9,
      a0 = R[p],
      a1 = R[p + 1],
      a2 = R[p + 2],
      a3 = R[p + 3],
      a4 = R[p + 4],
      a5 = R[p + 5],
      a6 = R[p + 6],
      a7 = R[p + 7],
      a8 = R[p + 8];
    for (let j = 0; j < 3; j++) {
      const x = R[i + j],
        y = R[i + 3 + j],
        z = R[i + 6 + j];
      O[i + j] = a0 * x + a3 * y + a6 * z;
      O[i + 3 + j] = a1 * x + a4 * y + a7 * z;
      O[i + 6 + j] = a2 * x + a5 * y + a8 * z;
    }
  }
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  nrm = a => {
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  };
// the least turn taking a onto b
export function rotTo(a, b) {
  a = nrm(a);
  b = nrm(b);
  const v = cross(a, b),
    c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  if (c < -0.9999) return [1, 0, 0, 0, -1, 0, 0, 0, -1];
  const k = 1 / (1 + c);
  return [
    v[0] * v[0] * k + c,
    v[0] * v[1] * k - v[2],
    v[0] * v[2] * k + v[1],
    v[1] * v[0] * k + v[2],
    v[1] * v[1] * k + c,
    v[1] * v[2] * k - v[0],
    v[2] * v[0] * k - v[1],
    v[2] * v[1] * k + v[0],
    v[2] * v[2] * k + c,
  ];
}
// a turn as an axis times its angle, and back (by way of its quaternion, from its longest part: sound at a half turn)
function logR(R) {
  const q = [R[0] + R[4] + R[8], R[0] - R[4] - R[8], R[4] - R[0] - R[8], R[8] - R[0] - R[4]];
  let m = 0;
  for (let i = 1; i < 4; i++) if (q[i] > q[m]) m = i;
  const p = Math.sqrt(Math.max(1e-12, 1 + q[m])),
    a = R[7] - R[5],
    b = R[2] - R[6],
    c = R[3] - R[1],
    d = R[1] + R[3],
    e = R[2] + R[6],
    f = R[5] + R[7],
    pp = p * p,
    [w, x, y, z] = m === 0 ? [pp, a, b, c] : m === 1 ? [a, pp, d, e] : m === 2 ? [b, d, pp, f] : [c, e, f, pp],
    l = Math.hypot(x, y, z);
  if (l < 1e-6 * p) return [0, 0, 0];
  const t = (2 * Math.atan2(l, Math.abs(w)) * (w < 0 ? -1 : 1)) / l;
  return [x * t, y * t, z * t];
}
function expR(v) {
  const a = Math.hypot(v[0], v[1], v[2]);
  if (a < 1e-6) return [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const x = v[0] / a,
    y = v[1] / a,
    z = v[2] / a,
    c = Math.cos(a),
    s = Math.sin(a),
    C = 1 - c;
  return [
    c + x * x * C,
    x * y * C - z * s,
    x * z * C + y * s,
    y * x * C + z * s,
    c + y * y * C,
    y * z * C - x * s,
    z * x * C - y * s,
    z * y * C + x * s,
    c + z * z * C,
  ];
}

// whether bone b is of an arm from bone own on (a throw's)
const armOf = (b, own) => b >= own && b < 14;
// where the hips' joint is, by its row
const hipsAt = (D, q, r) => {
  const p = rowJ(D, q, r[0]);
  return [D[q + 3] + p[0], D[q + 7] + p[1], D[q + 11] + p[2]];
};
// a bone's row (at q of D): its turn M scaled as the bone is, and placed so its rest joint v lands at j
function row(D, q, M, j, v, k) {
  const j0 = mv(M, [k[0] * v[0], k[1] * v[1], k[2] * v[2]]);
  for (let i = 0; i < 3; i++) {
    D[q + i * 4] = M[i * 3] * k[0];
    D[q + i * 4 + 1] = M[i * 3 + 1] * k[1];
    D[q + i * 4 + 2] = M[i * 3 + 2] * k[2];
    D[q + i * 4 + 3] = j[i] - j0[i];
  }
}
// the skeleton put back together from the hips out: each joint's turn against its parent (loc), the hips' joint at J0,
// the bones' scale k; written over the rows in D (at o), but for the bones it has lost. Rw, J: each bone's turn and
// joint, out. own: what each bone's own scale and its joint from its parent's are, where they aren't all the one build's
// (a spitter's swollen belly: its arms were put back at the belly's size, seven metres of them)
function build(D, o, MM, k, loc, J0, Rw, J, lost = 0, own = null) {
  const r = MM.rest,
    par = MM.par;
  for (let b = 0; b < loc.length; b++) {
    const q = o + b * 12;
    Rw[b] = b ? mm(Rw[par[b]], loc[b]) : loc[b];
    if (b === 0) J[0] = J0;
    else {
      const p = par[b],
        d = mv(
          Rw[p],
          own ? own.d[b] : [(r[b][0] - r[p][0]) * k[0], (r[b][1] - r[p][1]) * k[1], (r[b][2] - r[p][2]) * k[2]]
        );
      J[b] = [J[p][0] + d[0], J[p][1] + d[1], J[p][2] + d[2]];
    }
    if ((lost >> b) & 1) continue;
    row(D, q, Rw[b], J[b], r[b], own ? own.k[b] : k);
  }
}
// each bone's own scale, and its joint from its parent's (in the parent's turn), as posed; null if they're all of one build
function builds(D, o, MM, k, R) {
  const r = MM.rest,
    K = [],
    d = [];
  let odd = false;
  for (let b = 0; b < r.length; b++) {
    const q = o + b * 12,
      x = Math.hypot(D[q], D[q + 4], D[q + 8]) || k[0],
      z = Math.hypot(D[q + 2], D[q + 6], D[q + 10]) || k[2];
    K[b] = [x, x, z];
    if (Math.abs(x / k[0] - 1) > 0.02 || Math.abs(z / k[2] - 1) > 0.02) odd = true;
  }
  if (!odd) return null;
  const J = r.map((v, b) => {
    const q = o + b * 12,
      j = rowJ(D, q, v);
    return [D[q + 3] + j[0], D[q + 7] + j[1], D[q + 11] + j[2]];
  });
  for (let b = 1; b < r.length; b++) {
    const p = MM.par[b];
    d[b] = mTv(at9(R, p), [J[b][0] - J[p][0], J[b][1] - J[p][1], J[b][2] - J[p][2]]);
  }
  return { k: K, d };
}
// the pose in A (at a) taken the part w of the way to the one in B (at b), into O (at o): joint by joint, each turned
// between its two turns, so no bone is squashed on the way (as mixing the rows themselves would). n: only its first n bones
export function blendPose(A, a, B, b, w, O, o, MM, n = MM.rest.length) {
  const r = MM.rest,
    kOf = (D, q) => {
      const x = Math.hypot(D[q], D[q + 4], D[q + 8]);
      return [x, x, Math.hypot(D[q + 2], D[q + 6], D[q + 10])];
    },
    ka = kOf(A, a),
    kb = kOf(B, b),
    ja = hipsAt(A, a, r),
    jb = hipsAt(B, b, r),
    Ra = [],
    Rb = [],
    loc = [];
  for (let i = 0; i < n; i++) {
    Ra[i] = rotOf(A, a + i * 12, ka);
    Rb[i] = rotOf(B, b + i * 12, kb);
    const la = i ? mTm(Ra[MM.par[i]], Ra[i]) : Ra[0],
      lb = i ? mTm(Rb[MM.par[i]], Rb[i]) : Rb[0],
      v = logR(mTm(la, lb));
    loc[i] = mm(la, expR([v[0] * w, v[1] * w, v[2] * w]));
  }
  build(
    O,
    o,
    MM,
    ka,
    loc,
    [0, 1, 2].map(i => ja[i] + (jb[i] - ja[i]) * w),
    [],
    []
  );
}

// a boss's legs going from one way of posing them (how: which) to another, as he comes up out of the ground, steps down
// off something or leaps: from how they were shown last, each joint's turn from its parent's, over a quarter of a second
const LEG0 = 14;
export function easeLegs(e, D, o, MM, how) {
  const r = MM.rest,
    par = MM.par,
    nb = r.length,
    kx = Math.hypot(D[o], D[o + 4], D[o + 8]),
    k = [kx, kx, Math.hypot(D[o + 2], D[o + 6], D[o + 10])],
    turn = b => rotOf(D, o + b * 12, k),
    t = GS.time,
    loc = [];
  for (let b = LEG0; b < nb; b++) loc[b] = mTm(turn(par[b]), turn(b));
  let S = e._lgs;
  if (!S || t - S.t > 0.1 || t < S.t) S = e._lgs = { how, t, t0: -9, from: null, loc };
  if (S.how !== how) {
    S.how = how;
    S.from = S.loc;
    S.t0 = S.t;
  }
  S.t = t;
  const u = (t - S.t0) / 0.25;
  if (S.from && u < 1) {
    const w = u * u * (3 - 2 * u),
      Rw = { 0: turn(0) },
      J = { 0: hipsAt(D, o, r) };
    for (let b = LEG0; b < nb; b++) {
      const p = par[b],
        v = logR(mTm(S.from[b], loc[b])),
        d = mv(Rw[p], [(r[b][0] - r[p][0]) * k[0], (r[b][1] - r[p][1]) * k[1], (r[b][2] - r[p][2]) * k[2]]);
      loc[b] = mm(S.from[b], expR([v[0] * w, v[1] * w, v[2] * w]));
      Rw[b] = mm(Rw[p], loc[b]);
      J[b] = [J[p][0] + d[0], J[p][1] + d[1], J[p][2] + d[2]];
      row(D, o + b * 12, Rw[b], J[b], r[b], k);
    }
  } else S.from = null;
  S.loc = loc;
}

// a bone lying along d (d0, unturned), its turn last frame was, and its turn now is, near enough but for how it's twisted
// about its own length: that brought round from the one to the other by lim at most
export function twistOn(was, is, d0, d, lim) {
  const C = mm(rotTo(mv(was, d0), d), was),
    ax = nrm(d),
    a = Math.abs(d0[0]) > Math.abs(d0[2]) ? cross(d0, [0, 0, 1]) : cross(d0, [1, 0, 0]), // (a direction across it)
    u = mv(C, a),
    v = mv(is, a),
    x = cross(u, v),
    t = Math.atan2(x[0] * ax[0] + x[1] * ax[1] + x[2] * ax[2], u[0] * v[0] + u[1] * v[1] + u[2] * v[2]),
    w = Math.max(-lim, Math.min(lim, t));
  return mm(expR([ax[0] * w, ax[1] * w, ax[2] * w]), C);
}

// figure e's rows in D (at o) eased out of a jump. MM: its model (rest joints, bones' parents); hero: watch only his
// arms and legs (and keep his gun in his hand); lost: the bones it has lost, a bit each; loose: however quick, no jump
export function inert(e, D, o, MM, hero, lost = 0, loose = false) {
  const r = MM.rest,
    nb = r.length,
    par = MM.par,
    h = o + (lost & 1 ? 12 : 0), // (cut in half, its hips are gone: the waist stands for them)
    k = [Math.hypot(D[h], D[h + 4], D[h + 8]), 0, Math.hypot(D[h + 2], D[h + 6], D[h + 10])];
  k[1] = k[0];
  if (!(k[0] > 0) || !(k[2] > 0)) return;
  // this frame's turns: each bone's against its parent (the hips' against the world)
  // (each bone's turn into scratch, and its turn from its parent's into this body's spare buffer: nothing made anew
  // a frame while it's only being watched for a jump, as nearly all of the time)
  if (RS.length < nb * 9) RS = new Float64Array(nb * 9);
  const R = RS;
  turnsInto(R, D, o, h, nb);
  let S = e._in;
  const t = GS.time,
    fresh = !S || t - S.t > 0.1 || t < S.t || S.nb !== nb,
    j0 = hipsAt(D, h, r);
  j0[0] -= e.x;
  j0[1] -= e.y;
  if (fresh)
    S = e._in = {
      t,
      nb,
      last: null,
      back: null,
      spare: null,
      off: null,
      vel: null,
      prv: null,
      pdt: 0,
      t0: 0,
      cur: null,
      J: j0,
      cJ: null,
      offJ: null,
      free: null,
    };
  const loc = S.spare || new Float64Array(nb * 9);
  localsInto(loc, R, par, nb);
  // (three turned about: this frame's, the last's and the one before it)
  S.spare = S.back;
  S.back = S.last;
  if (fresh) {
    S.last = loc;
    return;
  }
  const dt = t - S.t;
  S.t = t;
  // (the frame after a jump: how fast the new pose is itself moving, known only now, is taken off what's carried on of the
  // old one. A stride's swing smoothed over halfway, both its old way and its new were added up, and it went at twice its speed)
  if (S.off && S.met && dt > 0) {
    for (let b = 0; b < nb; b++) {
      if (S.off[b] === STILL) continue;
      const v = logR(mm(at9(loc, b), mTm(at9(S.last, b), ONE))),
        w = Math.min(1 / dt, 4 / S.T / (Math.hypot(v[0], v[1], v[2]) || 1));
      S.vel[b] = S.vel[b].map((x, i) => x - v[i] * w);
      S.off[b] = S.off[b].map((x, i) => x + v[i] * w * dt);
    }
  }
  S.met = false;
  // (its fall takes up from how it was last shown, whatever was being eased out then in that already: eased out of the
  // fall as well, one knocked over as it crouched had its legs thrown a metre in a frame)
  if (loose && S.off) S.off = S.cur = null;
  // (a throwing arm is meant to be that quick: it's left to its path, whatever the rest eases out)
  const quick = hero && !(e._ldT >= e.throwT) && t - (e.throwT ?? -9) < (e.throwLite ? 0.34 : 0.6),
    haul = !hero && (e.crawl || e.half) && e.dying === undefined && !(e.cfall > 0), // (dragging itself on, its hands are quick too, and hold where they're put: its arms are fig3d.js's haulArms' to smooth)
    swap = hero && e._sw && !quick, // (changing guns: his hands go where they go, one with each gun)
    load = hero && !quick && e.reload > 0 && e._rollY === undefined, // (nor is the hand at a reload, but in a roll: out to the pouch and back, the bolt snatched back and let go)
    club = !hero && e.lunge > 0 && e.type === 'beetle', // (a brute's blow comes over that quick too)
    swing = !hero && e.lunge > 0 && !club && !haul, // (and anyone's swipe: eased, its hand stopped halfway through, then leapt)
    own = quick ? (e.throwLite ? 10 : 6) : haul || swap || club || swing ? 6 : load ? 10 : 99, // (the arms its throw moves: the free one flicking, or both, the gun changing hands)
    lim = Math.cos(hero ? Math.max(0.6, 24 * dt) : Math.max(0.6, 30 * dt)),
    fling = Math.cos(Math.min(3, Math.max(quick && dt > 0 ? 2.5 : 1.1, 66 * dt))); // (the wind-up turns his forearm over in a few frames)
  // (or not so far, but all at once: at rest or nearly the frame before, and round by that much in this one. A joint in
  // motion gets there by way of slower ones)
  // (a forearm, a shin, a hand or a foot is short: its end isn't far off till it's turned further, and in a stride or an
  // arm's pump it does turn that quick)
  const start = Math.cos(Math.max(0.28, 17 * dt)),
    start2 = Math.cos(Math.max(0.52, 31 * dt)),
    short = b => b > 7 && b !== 10 && b !== 11 && b !== 14 && b !== 18,
    older = S.spare,
    // (what's judged is what is shown: with a jump being eased out already, the pose eased, against the last two as
    // they were shown. A pose that takes two or three frames to change passed for one in motion after the first)
    u0 = S.off ? (t - S.t0) / S.T : 1,
    f0 = u0 < 1 ? (1 - u0) * (1 - u0) * (1 + 2 * u0) : 0, // (eased out: smooth at both ends)
    g0 = u0 < 1 ? (t - S.t0) * (1 - u0) * (1 - u0) : 0, // (and its own way carried on, dying away)
    eased = b =>
      (b || !hero) && !(armOf(b, S.own) && armOf(b, own))
        ? mm(expR(S.off[b].map((x, i) => x * f0 + S.vel[b][i] * g0)), at9(loc, b))
        : at9(loc, b),
    before = S.cur && S.prv;
  const now = u0 < 1 ? Array.from({ length: nb }, (_, b) => eased(b)) : null;
  const rolls = nb !== 22 || (hero && e._rollY !== undefined); // (a dog's gallop, or a roll, tucked up and thrown open: all of it's that quick)
  const sudden = (b, c) => {
    if (!older || !(S.pdt > 0) || rolls) return false;
    const A = S.cur ? S.cur[b] : S.last,
      ia = S.cur ? 0 : b * 9,
      B = before ? before[b] : older,
      ib = before ? 0 : b * 9;
    let tr = 0;
    for (let i = 0; i < 9; i++) tr += A[ia + i] * B[ib + i];
    return Math.acos(Math.max(-1, c)) / dt > 3 * (Math.acos(Math.min(1, Math.max(-1, (tr - 1) / 2))) / S.pdt) + 6;
  };
  const ask = e._ease || 0;
  e._ease = 0;
  let jump =
      ask > 0 ||
      (!hero && !loose && Math.hypot(j0[0] - S.J[0], j0[1] - S.J[1], j0[2] - S.J[2]) > Math.max(5, 300 * dt)),
    // (a jump no throw makes, a reload begun halfway through one, say: his arms are eased whatever they're at; and with
    // them eased already, a leg that jumps on the way doesn't drop them)
    all = u0 < 1 && S.own > 14;
  // (every joint looked at till one has jumped, and his arms still, if they're ones a move leaves out: a leg caught first,
  // a hand that jumped with it went through)
  for (let b = 0; b < nb && !(jump && (all || own > 14)) && !loose; b++) {
    if (jump && !armOf(b, own)) continue;
    if (hero && b < 6) continue;
    if (b && (lost >> b) & 1) continue; // (a part it has lost isn't posed: whatever its row does is no jump of the body's)
    // (the turn between last frame's and this one's, by its trace: cos of its angle)
    // (a dog's at a gallop, or his in a roll, as posed and not as shown: eased, they'd be taken for jumps over and over)
    const A = S.cur && !rolls ? S.cur[b] : S.last,
      ia = S.cur && !rolls ? 0 : b * 9,
      N = now && !rolls ? now[b] : loc,
      n0 = now && !rolls ? 0 : b * 9;
    let tr = 0;
    for (let i = 0; i < 9; i++) tr += A[ia + i] * N[n0 + i];
    const c = (tr - 1) / 2;
    if ((haul || swap) && armOf(b, own)) continue;
    if (
      c < (armOf(b, own) ? fling : lim) ||
      (c < (armOf(b, own) ? (load || swing ? HALF : -2) : short(b) ? start2 : start) && sudden(b, c))
    ) {
      jump = true;
      all = all || armOf(b, own);
    }
  }
  if (jump) {
    // from here, what it was showing: each joint's turn from the new one back to where it was (the hips' left be:
    // where the body faces is the game's)
    // (and how fast each was turning as it was shown, carried on into the ease: from a dead stop each time, a move quick
    // enough to be taken for a jump some frames running stood still for all of them, then leapt)
    const pdt = S.pdt || 0;
    S.off = [];
    S.vel = [];
    S.own = all ? 99 : own; // (the arms left out of it)
    for (let b = 0; b < nb; b++) {
      const shown = S.cur ? S.cur[b] : at9(S.last, b);
      S.off[b] = S.vel[b] = STILL;
      if (!(b || !hero) || (b && (lost >> b) & 1) || armOf(b, S.own)) continue;
      S.off[b] = logR(mm(shown, mTm(at9(loc, b), ONE)));
      const p = before ? before[b] : older && at9(older, b);
      if (!p || !(pdt > 0)) continue;
      const v = logR(mm(shown, mTm(p, ONE))),
        k = Math.min(1 / pdt, QUICK / (Math.hypot(v[0], v[1], v[2]) || 1));
      S.vel[b] = [v[0] * k, v[1] * k, v[2] * k];
    }
    const c = S.cJ || S.J;
    S.offJ = hero ? null : [c[0] - j0[0], c[1] - j0[1], c[2] - j0[2]];
    S.t0 = t - dt; // (on its way already this frame)
    S.T = ask || T;
    S.met = true;
  }
  S.last = loc;
  S.J = j0;
  S.prv = S.cur;
  S.pdt = dt;
  S.cur = S.cJ = null;
  if (!S.off) return;
  // (from here, rare: a jump being eased out)
  const u = (t - S.t0) / S.T;
  if (u >= 1) {
    S.off = null;
    return;
  }
  const f = (1 - u) * (1 - u) * (1 + 2 * u),
    g = (t - S.t0) * (1 - u) * (1 - u);
  S.f = f;
  S.dt = dt;
  // the skeleton put back together, hips out: each joint's turn the new one turned back toward the old by f
  const Rw = [],
    J = [],
    cur = jump ? [] : now,
    gb = hero && e._gunL ? 13 : 9, // (the hand the gun's in: his left while he throws)
    gj = hero ? rowJ(D, o + gb * 12, r[gb]) : null,
    hand = hero
      ? { R: at9(R, gb), J: [D[o + gb * 12 + 3] + gj[0], D[o + gb * 12 + 7] + gj[1], D[o + gb * 12 + 11] + gj[2]] }
      : null;
  for (let b = 0; jump && b < nb; b++)
    cur[b] =
      (b || !hero) && !(armOf(b, S.own) && armOf(b, own))
        ? mm(expR(S.off[b].map((x, i) => x * f + S.vel[b][i] * g)), at9(loc, b))
        : at9(loc, b);
  if (S.offJ) S.cJ = [j0[0] + S.offJ[0] * f, j0[1] + S.offJ[1] * f, j0[2] + S.offJ[2] * f];
  const c = S.cJ || j0;
  build(D, o, MM, k, cur, [e.x + c[0], e.y + c[1], c[2]], Rw, J, lost, lost ? null : builds(D, o, MM, k, R));
  S.cur = cur;
  // the gun with the hand it's in
  if (hero && e._grip && e._gunR) {
    const g = mTv(hand.R, [e._grip[0] - hand.J[0], e._grip[1] - hand.J[1], e._grip[2] - hand.J[2]]),
      gR = mTm(hand.R, e._gunR),
      p = mv(Rw[gb], g);
    e._grip = [J[gb][0] + p[0], J[gb][1] + p[1], J[gb][2] + p[2]];
    e._gunR = mm(Rw[gb], gR);
  }
}
// where a row puts rest point v, less its translation (row q of D, scaled)
const rowJ = (D, q, v) => [
  D[q] * v[0] + D[q + 1] * v[1] + D[q + 2] * v[2],
  D[q + 4] * v[0] + D[q + 5] * v[1] + D[q + 6] * v[2],
  D[q + 8] * v[0] + D[q + 9] * v[1] + D[q + 10] * v[2],
];
