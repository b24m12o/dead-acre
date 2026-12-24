/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What the men among the bosses do, as movement (fig3d.js giantFK poses it): the Fire Chief and his axe, the
// Gravekeeper and his spade, Patient Zero and the drip pole it swings by the top end. Each thing one does is a stretch
// of a recording of a man at work (motion-strokes.js) for his trunk and where his hands go, its beats brought to the
// fight's own; and, set by hand on top, the way what he holds points all through it: carried as he fights with it, so
// it never has to be turned end for end, its head trailing the hands on the way in, square to his front as the blow
// counts, and on past it after
import { FK } from './motion.js';
import { FKC } from './motion-cmu.js';
import { FKS } from './motion-strokes.js';

// ---- curves ----
// smooth through keys [time, a, b, ...] with no overshoot (a monotone cubic): what goes from beat to beat speeds up and
// slows down as a limb does, never in straight lines with corners
export function track(t, ...K) {
  const n = K.length,
    m = K[0].length;
  if (t <= K[0][0]) return K[0].slice(1);
  if (t >= K[n - 1][0]) return K[n - 1].slice(1);
  let i = 0;
  while (t > K[i + 1][0]) i++;
  const h = K[i + 1][0] - K[i][0],
    u = (t - K[i][0]) / h,
    out = [],
    d = (j, c) => (K[j + 1][c] - K[j][c]) / (K[j + 1][0] - K[j][0]),
    slope = (j, c) => {
      if (j === 0 || j === n - 1) return 0;
      const a = d(j - 1, c),
        b = d(j, c);
      return a * b <= 0 ? 0 : (3 * (a + b)) / ((2 * b + a) / a + (b + 2 * a) / b);
    };
  for (let c = 1; c < m; c++) {
    const m0 = slope(i, c) * h,
      m1 = slope(i + 1, c) * h,
      u2 = u * u,
      u3 = u2 * u;
    out.push(
      K[i][c] * (2 * u3 - 3 * u2 + 1) + m0 * (u3 - 2 * u2 + u) + K[i + 1][c] * (3 * u2 - 2 * u3) + m1 * (u3 - u2)
    );
  }
  return out;
}
const at = (t, ...K) => track(t, ...K)[0];
// a recording, its left for its right
const OTHER_SIDE = [0, 1, 2, 3, 4, 5, 10, 11, 12, 13, 6, 7, 8, 9, 18, 19, 20, 21, 14, 15, 16, 17],
  MIR = new Map();
export function mirrored(c) {
  if (!MIR.has(c))
    MIR.set(c, {
      ...c,
      frames: c.frames.map(f => {
        const q = [];
        for (let b = 0; b < 22; b++) {
          const s = OTHER_SIDE[b] * 4;
          q.push(-f[s], f[s + 1], -f[s + 2], f[s + 3]);
        }
        return q;
      }),
      root: c.root.map(r => [r[0], -r[1], r[2]]),
    });
  return MIR.get(c);
}

// ---- how each carries what he has ----
// haft: which way its head points (degrees: its bearing off his front, + to his right; its rise, over the top past 90),
// how far along it from its butt his right hand is and his left, and how much his left is on it
const CARRY = {
  chief: [0, -12, 15, 4, 0],
  grave: [-26, -14, -1, 13, 1], // as a man stands with a spade: its grip in his right, his left down the shaft
  pz: [-6, 146, 11, 4, 0], // over its right shoulder, as a man carries a bat: the wheeled foot of the pole behind its head
};
export const POLE = 49; // (the pole's length: from its hooks, where it's held, to its wheels)
export const HIT = 0.55; // a close swing counts this long after it starts (queen.js)

// what he's doing. id: a new one eases in from the last (fade, s); c, t: the recording and where in it (loop: round and
// round; still: how he stands, when he's stopped); arms: another recording for his arms alone; yaw: its turn to his
// front; soft: his trunk only partly with it; haft: as CARRY, or null, dip: in his right alone, as his forearm carries
// it, so far below level; arm: where a hand is put over the recording (from its shoulder, in arm's lengths: ahead, out,
// up); lean, tw: how much of his own weight-shift (fig3d.js giantPose) goes on top, aw: how much of the lean his arms go
// with; edge: 1 the blade led by the way it's swung, 0 as it falls
export function giantMove(e, t, key, fkT) {
  const st = e.st,
    act = st === 'act' ? e.act : null,
    pz = key === 'pz',
    grave = key === 'grave',
    X = e._gx || (e._gx = {}),
    hv = Math.sin(t * 7),
    stT = Math.max(0, e.stT || 0),
    K0 = CARRY[key],
    C = FK.clips;
  if (X.st !== st || stT > (X.sT || 0) + 0.05) {
    X.st = st;
    X.n = (X.n || 0) + 1; // (which go at it this is: the same thing done twice running eases from one to the other too)
    X.d0 = stT; // (how long it has to go, at its start; a second slam straight after the first starts again)
  }
  X.sT = stT;
  const walk = pz ? FKC.zwalk : C.walk,
    go = {
      id: 'go',
      c: walk,
      t: fkT(walk, e._fph || 0),
      loop: 1,
      still: pz ? C.zidle : C.idle,
      fade: 0.35,
      lean: 0.8,
      tw: 0.6,
      aw: 0.25,
      haft: K0,
      ...(grave
        ? { arms: { c: FKS.dig, t: 1.44 } }
        : pz
          ? { arm: { r: [0.36, 0.02, -0.12] } }
          : { haft: null, dip: 0.22, u: K0[2] }),
    };
  if (e.stunT > 0)
    return {
      ...go,
      id: 'stun',
      c: FKC.drunk,
      t: t * 0.8,
      still: null,
      arms: null,
      fade: 0.25,
      lean: 1,
      tw: 1,
      aw: 0.35,
      arm: grave || pz ? null : { r: [0.24, 0.34, -0.82] },
      dip: 0.45,
      haft: grave ? [24, -44, -1, 13, 0] : pz ? [24, -46, 11, 4, 0] : null,
    };
  // ---- a two-handed blow down: raised over what time there is, down in the last of it (R), and left where it landed
  if (st === 'chop' || st === 'gslam' || act === 'knell' || act === 'line') {
    X.c0 = t - (X.d0 - stT);
    X.cR = X.d0;
    X.cn = X.n;
    X.cE = t;
  }
  if (
    X.cE !== undefined &&
    (t - X.cE < 0.02 || (st === 'move' && (e.stuckT > 0 || e.recT > 0.25 || t - X.cE < 0.45)))
  ) {
    const R = X.cR,
      D = t - X.c0,
      up = Math.max(0.12, R - 0.17),
      tug = e.stuckT > 0 ? hv : 0, // (he hauls at it)
      [a0, r0, uR, uL] = K0;
    return {
      id: 'down' + (X.cn % 2),
      c: grave ? FKS.maul : FKS.chop,
      t:
        at(D, [0, 0.05], [up, grave ? 0.68 : 0.5], [R, grave ? 0.85 : 0.67], [R + 0.6, grave ? 0.96 : 1.1]) +
        0.03 * tug,
      fade: 0.22,
      lean: at(D, [0, 0.4], [up, 0.25], [R, 0.6], [R + 0.5, 0.55]),
      tw: 0.1,
      aw: 0.5,
      haft: track(
        D,
        [0, a0, r0, uR, uL, 1],
        [up * 0.4, a0 * 0.6, 40, grave ? -1 : 14, grave ? uL : 7, 1],
        [up * 0.75, 0, 88, grave ? -1 : 12, grave ? 12 : 4, 1],
        [up, 0, 116, grave ? -1 : 11, grave ? 12 : 3, 1],
        [R - 0.06, 0, 62, grave ? -1 : 9, grave ? 10 : 3, 1],
        [R, 0, -33 + 3 * tug, grave ? -1 : 8, grave ? 9 : 3, 1],
        [R + 0.5, 0, -35 + 3 * tug, grave ? -1 : 8, grave ? 9 : 3, 1]
      ),
    };
  }
  X.cE = undefined;
  // ---- a thing flung with his left (flares, an extinguisher), the axe in his right the while: let go when it leaves
  if (e.toss) {
    const i = e.toss.findIndex(q => t < q + 0.22);
    if (i < 0) e.toss = null;
    else {
      const r = t - e.toss[i];
      if (r > -0.4)
        return {
          ...go,
          id: 'toss' + Math.round(e.toss[i] * 50),
          soft: 0.55,
          arm: { r: [0.25, 0.42, -0.72] },
          c: mirrored(C.throw),
          t: at(r, [-0.4, 0.02], [-0.13, 0.24], [0, 0.36], [0.22, 0.43]),
          loop: 0,
          still: null,
          fade: 0.18,
          lean: 0.4,
          tw: 0,
          aw: 0.6,
        };
    }
  }
  if (act === 'restock')
    return {
      ...go,
      id: 'restock' + (Math.floor(t / 1.4) % 2), // (each one he takes eases into the next)
      c: C.push,
      t: 0.6 + (t % 1.4),
      still: null,
      lean: 0.6,
      aw: 0.8,
      arm: { r: [0.1, 0.36, -0.84] },
    };
  // ---- the spade dug in: a spadeful flung, a headstone levered up, the hook (thrust out low, and dragged back)
  const dig = (tt, o = {}) => ({
    id: 'dig' + (X.dn % 2),
    c: FKS.dig,
    t: tt,
    rec: -1, // (the spade lies along the line of the recorded hands: his left the nearer its blade)
    haft: K0,
    fade: 0.22,
    lean: 0.4,
    tw: 0.15,
    aw: 1,
    yaw: 0.5, // (the man recorded dug across himself: squared up)
    ...o,
  });
  if (act === 'hook' || act === 'spear' || act === 'shovel' || act === 'rip') {
    X.dk = act;
    X.dE = t;
    X.dR = X.d0;
    X.dn = X.n;
  }
  const dg = act === X.dk || st === 'move' ? X.dk : null,
    dD = act ? X.d0 - stT : X.dR + (t - X.dE); // (since it began)
  if (dg && (act || (e._actT !== undefined && t - X.dE < 0.75))) {
    const R = X.dR,
      D = dD;
    if (dg === 'shovel')
      return dig(at(D, [0, 0.12], [R * 0.45, 0.56], [R * 0.7, 0.72], [R, 1.0], [R + 0.16, 1.18], [R + 0.6, 1.44]), {
        lean: 0.35,
      });
    if (dg === 'rip')
      return dig(at(D, [0, 0.2], [0.18, 0.57], [R, 0.86], [R + 0.16, 1.16], [R + 0.6, 1.44]) + (act ? 0.03 * hv : 0), {
        lean: act ? 0.6 : 0.3,
      });
    if (dg === 'hook')
      return dig(at(D, [0, 0.05], [R - 0.06, 0.36], [R + 0.06, 0.57], [R + 0.3, 0.66], [R + 0.75, 1.0]), {
        id: 'hook' + (X.dn % 2),
        rec: 0,
        haft: track(
          D,
          [0, ...K0],
          [R - 0.06, -14, -4, -1, 13, 1],
          [R + 0.06, -2, -30, -1, 13, 1],
          [R + 0.3, -4, -30, -1, 13, 1],
          [R + 0.75, ...K0]
        ),
        lean: at(D, [0, 0.4], [R - 0.06, 0.2], [R + 0.08, 0.8], [R + 0.4, 0.5]),
        aw: 0.7,
      });
    // Patient Zero: off its shoulder and down level at its side, drawn back, and driven out at you, wheels first
    return {
      id: 'spear' + (X.dn % 2),
      c: FKS.bat,
      t: at(D, [0, 0.2], [R - 0.08, 0.5], [R + 0.05, 0.68], [R + 0.4, 0.68], [R + 0.75, 0.6]),
      yaw: 1.0,
      fade: 0.18,
      lean: at(D, [0, 0.4], [R - 0.08, 0.1], [R + 0.05, 0.75], [R + 0.4, 0.6]),
      tw: 0,
      aw: 0.2,
      arm: {
        now: 1,
        r: track(
          D,
          [0, 0.36, 0.02, -0.12],
          [R * 0.5, 0.35, 0.2, -0.45],
          [R - 0.08, 0.02, 0.3, -0.5],
          [R + 0.05, 0.86, -0.12, -0.32],
          [R + 0.35, 0.82, -0.12, -0.38],
          [R + 0.75, 0.42, 0.1, -0.25]
        ),
      },
      haft: track(
        D,
        [0, ...K0],
        [R * 0.5, 4, 40, 13, 4, 1],
        [R - 0.08, 0, 0, 14, 4, 1],
        [R + 0.05, 0, -6, 13, 4, 1],
        [R + 0.35, 0, -10, 13, 4, 1],
        [R + 0.75, -2, 40, 12, 4, 1]
      ),
    };
  }
  X.dk = null;
  if (st === 'pswing')
    return {
      id: 'whirl' + (X.n % 2), // whirled round by the top end at arm's length, its wheels out ahead: the whole of it goes round (drawGiant3D)
      c: FKS.bat,
      t: 0.7,
      haft: track(X.d0 - stT, [0, 60, 40, 11, 4, 0.6], [0.16, -16, -4, 11, 4, 1]),
      fade: 0.2,
      lean: 0.8,
      tw: 0,
      aw: 0.3,
      yaw: 1.2,
      edge: 1,
    };
  // ---- the close swing: wound back, through his front as it counts (HIT), and on round after
  if (e.clawT > 0 && !(e.toss && e.toss.length)) {
    if (!(t - X.sE < 0.05) || e.clawT > X.cT + 0.05) {
      X.s0 = t - Math.max(0, (e.clawW || 0.75) - e.clawT);
      X.sn = (X.sn || 0) + 1;
    }
    X.sE = t;
    X.cT = e.clawT;
  }
  if (X.sE !== undefined && t - X.sE < 0.3 && (e.clawT > 0 || !(e.recT > 0.25 && t - X.sE > 0.12))) {
    const D = t - X.s0;
    if (pz)
      // off its shoulder and straight down on you, a club
      return {
        id: 'club' + (X.sn % 2),
        c: FKS.maul,
        t: at(D, [0, 0.42], [0.36, 0.7], [HIT + 0.02, 0.85], [0.85, 0.92], [1.15, 1.0]),
        fade: 0.22,
        lean: at(D, [0, 0.5], [0.36, 0.1], [HIT, 0.55], [0.85, 0.5], [1.15, 0.8]),
        tw: 0.2,
        aw: 0.4,
        haft: track(
          D,
          [0, ...K0.slice(0, 4), 1],
          [0.36, -4, 128, 11, 4, 1],
          [0.47, -2, 92, 11, 4, 1],
          [0.535, 0, 0, 11, 4, 1],
          [0.6, 0, -30, 11, 4, 1],
          [0.85, 0, -32, 11, 4, 1],
          [1.15, -4, 40, 11, 4, 0.6]
        ),
      };
    // (the Chief from his right, the Gravekeeper, his left hand the nearer the blade, from his left)
    const sd = grave ? -1 : 1,
      [a0, r0, uR, uL] = K0,
      R1 = grave ? -1 : 9, // (his hands along it as it's swung)
      L1 = grave ? 6 : 3;
    return {
      id: 'swing' + (X.sn % 2),
      c: grave ? mirrored(FKS.bat) : FKS.bat,
      t: at(D, [0, 0.25], [0.4, 0.54], [HIT, 0.665], [0.66, 0.76], [0.85, 0.85], [1.15, 0.88]),
      fade: 0.22,
      lean: 0.35,
      tw: 0,
      aw: 0.7,
      yaw: 1.2 * sd,
      edge: sd,
      haft: track(
        D,
        [0, a0, r0, uR, uL, 1],
        [0.24, 105 * sd, 10, grave ? -1 : 12, grave ? 12 : 3, 1],
        [0.41, 152 * sd, 20, R1, L1, 1],
        [0.49, 92 * sd, 4, R1, L1, 1],
        [HIT, 4 * sd, -8, R1, L1, 1],
        [0.62, -78 * sd, -4, R1, L1, 1],
        [0.76, -128 * sd, 10, R1, L1, 1],
        [0.95, -140 * sd, 16, R1, L1, 1],
        [1.15, -96 * sd, 0, grave ? -1 : 12, grave ? 12 : 3, 1]
      ),
    };
  }
  X.sE = undefined;
  if (st === 'rear' || st === 'roar' || st === 'inhale') {
    const q = 0.03 * Math.sin(t * 13),
      in_ = st === 'inhale';
    return {
      ...go,
      id: 'roar',
      c: C.idle,
      t,
      still: null,
      arms: null,
      fade: st === 'roar' ? 0.55 : 0.22, // (his arms thrown wide to roar: at leisure, there's no blow in it)
      lean: 1,
      tw: 1,
      aw: 0.6,
      haft: [grave ? 62 : 48, grave ? 24 : 38, K0[2], K0[3], 0],
      arm: { r: in_ ? [0.25, 0.5, -0.5] : [0.14, 0.74, -0.2 + q], l: in_ ? [0.2, 0.5, -0.6] : [0.14, 0.74, -0.2 - q] },
    };
  }
  if (st === 'pit')
    return {
      ...go,
      id: 'pit',
      c: C.zidle,
      t,
      still: null,
      arms: null,
      lean: 1,
      arm: { r: [0.75, 0.2, 0.25 + 0.2 * Math.sin(t * 6)], l: [0.75, 0.15, 0.25 - 0.2 * Math.sin(t * 6)] },
      haft: [0, 28, 8, 13, 0],
    };
  if (st === 'brace')
    return {
      id: 'brace' + (X.n % 2),
      c: FKS.bat,
      t: at(X.d0 - stT, [0, 0.25], [X.d0, 0.5]),
      haft: track(X.d0 - stT, [0, 0, -12, 15, 4, 1], [X.d0 * 0.6, 118, 6, 12, 3, 1], [X.d0, 132, 10, 11, 3, 1]),
      fade: 0.2,
      lean: 0.8,
      tw: 0,
      aw: 0.6,
      yaw: 1.2,
      edge: 1,
    };
  if (st === 'rush' || st === 'charge' || st === 'sprint' || act === 'bolt')
    return {
      ...go,
      id: 'run',
      c: C.jog,
      t: (((((e._fph || 0) + C.jog.ph0) % 1) + 1) % 1) * C.jog.dur,
      still: null,
      arms: null,
      fade: 0.2,
      lean: 1,
      tw: 1,
      aw: 0.35,
      arm: null,
      haft: null,
      dip: 0.1,
      u: pz ? 24 : grave ? 14 : K0[2],
    };
  if (e.recT > 0.25)
    // spent: stooped, his breath heaving; the spade or the pole stood on the ground before him, and leant on
    return {
      ...go,
      id: 'spent',
      c: C.zidle,
      t,
      still: null,
      arms: null,
      fade: 0.35,
      lean: grave ? 0.5 : 0.9,
      aw: 0.45,
      ...(key === 'chief'
        ? {}
        : {
            haft: grave ? [0, -78, 0, 5, 1] : [0, -80, 9, 4, 1],
            arm: { r: [0.62, -0.12, grave ? -0.42 : -0.2], l: [0.62, -0.12, grave ? -0.42 : -0.2] },
          }),
    };
  if (e.blindT > 0) return { ...go, id: 'blind', haft: [28 * Math.sin(t * 1.7), -26, -1, 13, 1] }; // feeling ahead with it
  return go;
}
