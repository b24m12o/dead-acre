/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// How the Abomination moves. Its body is a mesh like everyone else's (tools/mesh/abomination.mjs) drawn with them
// (fig3d.js); here its 29 bones are posed, every frame, from the fight the game already plays: where it's going, what
// it's doing, how it's hurt. Its four hands are held flat on the street where they come down, and never go through it;
// everything with weight is on a spring, so it sinks into a crouch, leans into its turns, rocks from hits and drops
// when it dies. Its tail is its own spine, and swings after the rest of it. Its entrance is a clip of its own
// (clipAbom): it climbs out of the street.
// Worked out in the model's own units (x forward, y to its right, z up), then set on the street at its size (abomK).
import { GS } from '../core/gs.js';
import { angDiff, clamp, lerp } from '../core/util.js';
import { queenTail, tailUp } from '../actors/queen-tail.js';
import { figK } from '../core/scale.js';

// ---------- vectors; turns (three columns: forward, right, up); two-bone reach ----------
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  len = a => Math.hypot(a[0], a[1], a[2]),
  nrm = a => {
    const l = len(a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  },
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  sm = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
// a turn: yaw round the up axis, then pitch (nose up), then roll
function rot(yaw, pitch = 0, roll = 0) {
  const cy = Math.cos(yaw),
    sy = Math.sin(yaw),
    cp = Math.cos(pitch),
    sp = Math.sin(pitch),
    X = [cy * cp, sy * cp, sp],
    Y0 = [-sy, cy, 0],
    Z0 = cross(X, Y0),
    cr = Math.cos(roll),
    sr = Math.sin(roll),
    Y = add(mul(Y0, cr), mul(Z0, sr));
  return [X, Y, cross(X, Y)];
}
const turn = (R, l) => add(mul(R[0], l[0]), add(mul(R[1], l[1]), mul(R[2], l[2]))),
  xf = (R, P, l) => add(P, turn(R, l)),
  // B's turn within A's
  within = (A, B) => [turn(A, B[0]), turn(A, B[1]), turn(A, B[2])];
// R turned the least it takes to bring direction a (as it is now) onto b
function aim(R, a, b) {
  a = nrm(a);
  b = nrm(b);
  const v = cross(a, b),
    c = dot(a, b);
  if (c < -0.9995) return R;
  const k = 1 / (1 + c);
  return R.map(u => add(add(u, cross(v, u)), mul(cross(v, cross(v, u)), k)));
}
// where the middle joint goes, and the end, two bones long (L1, L2) reaching from h for f, bent toward pole
function ik(h, f, L1, L2, pole) {
  let v0 = sub(f, h),
    d = len(v0);
  const mx = (L1 + L2) * 0.995,
    mn = Math.abs(L1 - L2) + 1;
  if (d > mx || d < mn) {
    const to = clamp(d, mn, mx);
    f = add(h, mul(nrm(d > 0.01 ? v0 : [0, 0, -1]), to));
    v0 = sub(f, h);
    d = to;
  }
  const dir = mul(v0, 1 / d),
    a = (L1 * L1 - L2 * L2 + d * d) / (2 * d),
    hh = Math.sqrt(Math.max(0, L1 * L1 - a * a)),
    pp = nrm(sub(pole, mul(dir, dot(pole, dir))));
  return [add(h, add(mul(dir, a), mul(pp, hh))), f];
}
const track = keys => t => {
  if (t <= keys[0][0]) return keys[0][1];
  const n = keys.length;
  if (t >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 0;
  while (keys[i + 1][0] < t) i++;
  const [t1, p1] = keys[i],
    [t2, p2] = keys[i + 1],
    p0 = i > 0 ? keys[i - 1][1] : p1,
    p3 = i + 2 < n ? keys[i + 2][1] : p2,
    u = (t - t1) / (t2 - t1),
    u2 = u * u,
    u3 = u2 * u;
  return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3);
}; // a smooth path through [time, value] keys (Catmull-Rom), held flat at the ends
// a number on a spring (S.s[key]): what everything of it that has weight moves on. z: how much of the swing is damped
function spring(S, key, to, K, dt, z = 0.62) {
  const o = S.s[key] || (S.s[key] = { x: to, v: 0 }),
    n = Math.max(1, Math.ceil(dt / 0.008)),
    h = dt / n,
    c = 2 * z * Math.sqrt(K);
  for (let i = 0; i < n; i++) {
    o.v += ((to - o.x) * K - o.v * c) * h;
    o.x += o.v * h;
  }
  return o.x;
}

// whether it draws in 3D now (the figures' own switch: fig3d.js says)
let drawn3d = () => false;
export const abomWhen = f => (drawn3d = f);
export const abom3dOn = () => drawn3d();

// ---------- its build ----------
export const abomK = e => figK(e) * 2 * (e.sc || 1) || 1; // a unit of its model on the street
const MID = [0, 0, 26], // the middle of its body, and how high that is as it stands
  STAND = 26,
  LOW = 15.5, // (lower than this its belly would be in the street)
  CHIN = 7.5, // the middle of its mouth, its chin on the street
  ANKLE = 4.6, // its wrists over its hands, flat on the street
  // the order its legs go in here: front left, front right, back left, back right; the first bone of each
  LEG_B = [8, 5, 14, 11],
  ARM_B = [20, 17], // left, right
  TAIL_B = 23,
  SIDE = [-1, 1, -1, 1],
  // where each hand rests about its middle, and which way its fingers point off its nose
  REST = [
    [26, -45],
    [26, 45],
    [-32, -43],
    [-32, 43],
  ],
  TOE = [0.72, 0.72, 1.62, 1.62],
  PAIR = [0, 1, 1, 0]; // crosswise: two at a time

// ---------- its hands on the street ----------
// each held where it comes down till it's put down again somewhere else: the pair furthest from where it ought to be
// goes first, quicker as it goes faster
const REACH = 21;
function plantFeet(S, e, yaw, k, dt, vx, vy) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    sp = Math.hypot(vx, vy),
    dur = clamp(0.3 - sp * 0.0015, 0.12, 0.3),
    lead = dur * 0.5 + 0.12,
    F = S.feet || (S.feet = REST.map((_, i) => ({ t: 1, x: NaN, y: NaN, a: yaw + TOE[i] * SIDE[i] }))),
    busy = [false, false],
    far = [0, 0];
  F.forEach((L, i) => {
    if (L.t < 1) busy[PAIR[i]] = true;
  });
  const to = F.map((L, i) => {
      const rx = e.x + (REST[i][0] * c - REST[i][1] * s) * k,
        ry = e.y + (REST[i][0] * s + REST[i][1] * c) * k,
        g = [rx + vx * lead, ry + vy * lead],
        a = yaw + TOE[i] * SIDE[i];
      if (!(Math.hypot(L.x - rx, L.y - ry) < 90 * k)) {
        // (first seen, or moved a long way at once)
        L.x = rx;
        L.y = ry;
        L.a = a;
        L.t = 1;
      }
      far[PAIR[i]] = Math.max(
        far[PAIR[i]],
        Math.hypot(L.x - g[0], L.y - g[1]) + Math.abs(angDiff(L.a, a)) * 22 * k // (or twisted on the spot as it turns)
      );
      return [...g, a];
    }),
    next = busy[0] || busy[1] ? -1 : far[0] >= far[1] ? 0 : 1;
  F.forEach((L, i) => {
    const [gx, gy, ga] = to[i];
    if (L.t < 1) {
      L.t = Math.min(1, L.t + dt / dur);
      const u = sm(L.t);
      L.x = lerp(L.sx, gx, u);
      L.y = lerp(L.sy, gy, u);
      L.a = L.sa + angDiff(L.sa, ga) * u;
    } else if (PAIR[i] === next && far[next] > REACH * k) {
      L.t = 0;
      L.sx = L.x;
      L.sy = L.y;
      L.sa = L.a;
    }
  });
  return F.map(L => (L.t < 1 ? Math.sin(L.t * Math.PI) : 0));
}

// ---------- what it's doing, as a body does it ----------
// S: what it keeps from frame to frame. Gives its pose: body (turn R, middle P), its back bent (by, bp), neck and head,
// jaw, hands, blades, tail; everything on the street, in street units
function poseLive(e) {
  const now = GS.time,
    // (not drawn a while, off the screen: begun afresh from what it's doing now)
    S =
      e.p3 && e.p3.s && Math.abs(now - e.p3.t) < 0.4
        ? e.p3
        : (e.p3 = { s: {}, vx: 0, vy: 0, af: 0, t: now, g: 0, st: e.st }),
    dt = clamp(now - S.t, 0, 0.05),
    k = abomK(e);
  S.t = now;
  const st = e.st,
    dying = e.dying !== undefined,
    dd = dying ? e.dying : 0,
    air = st === 'leap' && !dying,
    lt = air ? clamp(1 - Math.max(0, e.stT) / (e.ldur || 0.8), 0, 1) : 0,
    act = st === 'act' ? e.act : null,
    wind = dying ? 0 : clamp(e.wind || 0, 0, 1),
    claw = dying ? 0 : clamp(e.claw || 0, 0, 1),
    first = (e.atk || 0) % 2 ? 1 : -1, // (which blade leads the strike: by turns)
    free = !(e.stunT > 0) && !(e.recT > 0.25);
  if (S.act === 'volley' && act !== 'volley') S.spit = now;
  if (S.st === 'leap' && !air) S.land = now;
  S.act = act;
  S.st = st;
  const spat = now - (S.spit ?? -9) < 0.34,
    vx = e.vx || 0,
    vy = e.vy || 0,
    sp = Math.hypot(vx, vy),
    going = !dying && free && st === 'move' && !(wind > 0) && !(claw > 0) && sp > 6;
  // galloping (its charge): a bound's phase, by the ground it covers
  if (st === 'charge') S.g += (sp * dt) / (78 * k);
  const gal = spring(S, 'gal', st === 'charge' && !dying ? 1 : 0, 120, dt, 1),
    ga = S.g * Math.PI * 2,
    F = S.lift || [0, 0, 0, 0];
  // where its body wants to be: how high (z), nose up or down, tipped to a side, ahead over its hands (fw), turned off
  // its way (yo), its back bent up (bp) or round (bw); its head up or down (hp) and round (hy), tipped (hr); its jaw;
  // its tail raised (cock); and how hard it goes there (K)
  let z = STAND + 0.7 * Math.sin(now * 1.8),
    pitch = 0,
    roll = 0,
    fw = 0,
    yo = 0,
    bp = 0,
    bw = 0,
    hp = 0.02 + 0.05 * Math.sin(now * 0.9),
    hy = 0.12 * Math.sin(now * 0.7) * (going ? 0.4 : 1),
    hr = 0.1 * Math.sin(now * 0.53 + 1) + (Math.sin(now * 0.37) > 0.93 ? 0.16 * Math.sin(now * 31) : 0), // (a shiver goes through it now and then)
    jaw = 0.1 + 0.07 * Math.sin(now * 1.8),
    swell = 1 + 0.018 * Math.sin(now * 1.8),
    cock = 0,
    K = 85;
  if (e.stunT > 0) {
    // reeling: it can hardly keep up on its hands
    z = 18.5 + 1.6 * Math.sin(now * 3.1);
    pitch = -0.14 + 0.06 * Math.sin(now * 2.3);
    roll = 0.17 * Math.sin(now * 1.9 + 0.8);
    yo = 0.16 * Math.sin(now * 1.9);
    fw = -3 + 4 * Math.sin(now * 2.6 + 1.2);
    hp = -0.4;
    hy = 0.45 * Math.sin(now * 2.7);
    hr = 0.35 * Math.sin(now * 1.9);
    jaw = 0.45;
    K = 50;
  } else if (st === 'crouch') {
    // gathered to spring: down on its haunches, its weight back, its hindquarters working
    const q = sm(1 - e.stT / 0.7);
    z = 17.5;
    pitch = 0.05 * q;
    bp = 0.12 * q;
    fw = -13 * q;
    bw = 0.07 * Math.sin(now * 20) * q;
    hp = 0.02;
    hy = 0;
    hr = 0;
    jaw = 0.05;
    cock = 1;
    K = 130;
  } else if (st === 'rear') {
    // reared up at you, clawing the air, before it comes
    z = 32;
    pitch = 0.42;
    bp = 0.16;
    fw = -10;
    hp = -0.22 + 0.06 * Math.sin(now * 19);
    hy = 0.1 * Math.sin(now * 9);
    jaw = 0.5;
    cock = 0.8;
  } else if (st === 'roar') {
    z = 33;
    pitch = 0.32;
    bp = 0.14;
    fw = -7;
    roll = 0.018 * Math.sin(now * 43);
    hp = -0.08;
    hy = 0.2 * Math.sin(now * 7);
    hr = 0.1 * Math.sin(now * 37);
    jaw = 0.78 + 0.05 * Math.sin(now * 51);
    swell = 1.06;
    cock = 1;
  } else if (act === 'volley') {
    // it swells and draws its head back, and heaves
    const u = sm(1 - e.stT / 0.4);
    z = STAND + 3 * u;
    pitch = 0.14 * u;
    bp = 0.2 * u;
    fw = -13 * u;
    bw = 0.05 * Math.sin(now * 17) * u; // (gagging)
    hp = 0.34 * u;
    hy = 0.12 * Math.sin(now * 17) * u;
    jaw = 0.1 + 0.2 * u;
    swell = 1 + 0.11 * u;
    K = 140;
  } else if (spat) {
    z = 22;
    pitch = -0.1;
    bp = -0.12;
    fw = 15;
    hp = -0.16;
    hy = hr = 0;
    jaw = 0.85;
    swell = 0.95;
    K = 420;
  } else if (act === 'hosewind' || act === 'hose') {
    // braced low under its tail as it comes up over, shaken by what goes through it, turning with the sweep
    z = 20 + (act === 'hose' ? 0.6 * Math.sin(now * 51) : 0);
    pitch = -0.12;
    bp = 0.1;
    fw = -3;
    hp = -0.12;
    jaw = 0.3;
    if (act === 'hose' && Number.isFinite(e.hoseNow)) yo = clamp(angDiff(e.a, e.hoseNow), -0.9, 0.9) * 0.4;
    K = 150;
  } else if (act === 'lay') {
    // straining, its hindquarters down on the street
    const b = Math.max(0, Math.sin(now * 7.5));
    z = 21.5;
    pitch = 0.2 + 0.03 * Math.sin(now * 15);
    fw = 2 - 5 * b;
    bw = 0.1 * Math.sin(now * 3.7);
    hp = -0.1 + 0.2 * b;
    jaw = 0.2 + 0.4 * b;
    swell = 1.02 + 0.05 * b;
    cock = 0.6;
  } else if (claw > 0) {
    // down and through behind its blades
    z = 21.5;
    pitch = -0.12;
    bp = -0.1;
    fw = 14;
    yo = -first * 0.16;
    bw = -first * 0.12;
    hp = 0.05;
    jaw = 0.6;
    K = 380;
  } else if (wind > 0) {
    z = STAND + 6 * wind;
    pitch = 0.24 * wind;
    bp = 0.12 * wind;
    fw = -10 * wind;
    yo = first * 0.13 * wind;
    bw = first * 0.1 * wind;
    hp = -0.12 * wind;
    jaw = 0.1 + 0.3 * wind;
    cock = 0.5 * wind;
    K = 120;
  } else if (e.recT > 0.25) {
    // spent: leant on its blades, heaving for breath
    z = 21 + 1.6 * Math.sin(now * 6);
    pitch = -0.08;
    fw = 3;
    hp = -0.3 + 0.07 * Math.sin(now * 6);
    jaw = 0.4 + 0.12 * Math.sin(now * 6);
    swell = 1.01 + 0.035 * Math.sin(now * 6);
    K = 70;
  } else if (going) {
    // walking, low and heavy: it sinks onto the pair that's down as the other lifts, its back winding from side to side
    // after its hands as a lizard's does, its head held steady against it
    const up = (F[0] + F[1] + F[2] + F[3]) / 2,
      w = F[0] - F[1];
    z = STAND + 0.6 - 2.6 * up;
    bw = -0.13 * w;
    yo = 0.05 * w;
    roll = 0.07 * w;
    pitch = -0.03 + 0.03 * (F[0] + F[1] - F[2] - F[3]);
    fw = 2;
    hp = 0.02 - 0.05 * up;
    hy -= yo;
    jaw = 0.12 + 0.1 * up;
    K = 110;
  }
  if (gal > 0.01) {
    // its charge: a gallop, its back bowed and stretched with each bound
    z = lerp(z, 24.5 + 6 * Math.sin(ga + 1.1), gal);
    pitch = lerp(pitch, 0.15 * Math.sin(ga), gal);
    bp = lerp(bp, 0.2 * Math.sin(ga + 2.2), gal);
    hp = lerp(hp, -0.12 * Math.sin(ga) + 0.04, gal);
    jaw = lerp(jaw, 0.4, gal);
    fw = lerp(fw, 5, gal);
    K = lerp(K, 380, gal);
  }
  if (e.ph === 2 && !dying) hr += Math.sin(now * 3.1) * 0.06;
  // weight: it leans into its speed and its turns, and a hit rocks it
  const c = Math.cos(e.a),
    s = Math.sin(e.a),
    fwd = vx * c + vy * s,
    fwd0 = S.vx * c + S.vy * s;
  S.af += ((dt ? (fwd - fwd0) / dt : 0) - S.af) * Math.min(1, dt * 6);
  S.vx = vx;
  S.vy = vy;
  if (!dying) {
    pitch += clamp(-S.af * 0.0006, -0.12, 0.12);
    roll += clamp(-(e.av || 0) * sp * 0.0018, -0.14, 0.14);
    bw += clamp((e.av || 0) * 0.1, -0.2, 0.2); // (its back bent into the turn)
  }
  const rx = e.rcx || 0,
    ry = e.rcy || 0;
  pitch += (rx * c + ry * s) * -0.022;
  roll += (-rx * s + ry * c) * 0.022;
  const dir = e.dieDir || 1;
  if (dying) {
    // shot out from under itself: up on its back legs with a shriek, over, down on its side with all its weight, and
    // still, but for a twitch
    const tw = dd > 0.9 && dd < 3 ? Math.max(0, Math.sin(dd * 23) * Math.sin(dd * 2.9)) * (3 - dd) * 0.5 : 0,
      up = dd < 0.32;
    z = up ? 34 : 14.5 + tw;
    pitch = up ? 0.42 : -0.05;
    roll = up ? -dir * 0.12 : dir * 0.36;
    fw = up ? -9 : 3;
    yo = up ? 0 : dir * 0.14;
    bw = up ? 0 : dir * 0.24;
    hp = up ? 0.3 : -0.2 + tw * 0.3;
    hy = up ? 0.3 * Math.sin(dd * 40) : dir * 0.4;
    hr = up ? 0 : dir * 0.55;
    jaw = up ? 0.85 : 0.42;
    swell = 1 - 0.05 * sm((dd - 0.6) / 2);
    K = up ? 160 : 230;
  }
  if (air) {
    // off its back legs, nose up; over the top; down on you nose first
    S.s.z = { x: STAND, v: 0 };
    pitch = 0.42 * Math.cos(lt * Math.PI) - 0.06;
    bp = -0.16 + 0.3 * sm((lt - 0.4) / 0.4);
    fw = 0;
    hp = -0.1 + 0.25 * lt;
    hy = hr = 0;
    jaw = 0.75 * sm(lt / 0.5);
    K = 240;
  } else if (S.land === now && S.s.z) {
    S.s.z.v = -230; // (it lands hard: down into its limbs, and up)
    S.s.pitch.v = -2.4;
  }
  const bz = spring(S, 'z', air ? S.s.z.x : z, K, dt, dying ? 0.5 : 0.55),
    q = {
      pitch: spring(S, 'pitch', pitch, K, dt),
      roll: spring(S, 'roll', roll, K, dt),
      bp: spring(S, 'bp', bp, K, dt),
      bw: spring(S, 'bw', bw, K, dt),
      hp: spring(S, 'hp', hp, K * 1.2, dt),
      hr: spring(S, 'hr', hr, 70, dt),
    },
    bf = spring(S, 'fw', fw, K, dt),
    by = spring(S, 'yo', yo, K, dt),
    bhy = spring(S, 'hy', hy, 70, dt),
    br = spring(S, 'br', swell, 200, dt),
    ck = spring(S, 'cock', cock, 60, dt),
    zv = clamp(S.s.z.v, -150, 150);
  if (S.s.z.x < LOW - 2) S.s.z.x = LOW - 2; // (the street stops it)
  const lift = air ? e.z || 0 : 0,
    yaw = e.a + (e.tw || 0) * 0.5 + by,
    R = rot(yaw, q.pitch, q.roll),
    P = [e.x + rx * 0.7 * k + c * bf * k, e.y + ry * 0.7 * k + s * bf * k, Math.max(dying ? 13 : LOW, bz) * k + lift],
    Y = rot(yaw),
    // a place about it on the street: ahead, to its right, up (over the street, or in the air over where the street would be)
    at = (f, o, h) => add([P[0], P[1], h * k + lift], add(mul(Y[0], f * k), mul(Y[1], o * k)));
  // its tail swings after its turns, and against its back's winding (queenTail reads it: what you see is what you hit)
  e.tlag = spring(S, 'tl', dying ? 0 : clamp(-(e.av || 0) * 0.35 - q.bw * 0.9 - by, -0.5, 0.5), 34, dt, 0.42);
  // ---- its hands: down where each is held on the street, lifted as it steps; bounding, the front pair and then the
  // back pair; trailing in a leap, then reaching for the street; thrown out from under it as it dies
  const gz = air || dying ? null : plantFeet(S, e, e.a, k, dt, vx, vy);
  if (gz) S.lift = gz;
  if (air) S.feet = null;
  const legs = REST.map((r0, i) => {
    const sd = SIDE[i],
      front = i < 2,
      rest = at(r0[0], r0[1], ANKLE);
    let p = rest,
      a = yaw + TOE[i] * sd,
      droop = 0; // (its fingers hanging, off the street)
    if (air) {
      const back = xf(R, P, mul([r0[0] - 26, sd * 34, -17], k)),
        fore = xf(R, P, mul([r0[0] + (front ? 6 : 14), r0[1] * 0.92, -17], k));
      p = mix3(mix3(rest, back, sm(lt / 0.22)), fore, sm((lt - 0.4) / 0.35));
      p = mix3(p, rest, sm((lt - 0.8) / 0.2));
      droop = lerp(0.9, -0.35, sm((lt - 0.4) / 0.35)) * sm(lt / 0.15);
    } else if (S.feet) {
      const L = S.feet[i],
        h = gz ? gz[i] : 0;
      p = [L.x, L.y, (ANKLE + h * 11) * k];
      a = L.a;
      droop = h * (L.t < 0.55 ? 0.85 : -0.1);
      if (gal > 0.01) {
        const u = ga + (front ? 0 : 2.6) + sd * 0.25,
          up = Math.max(0, Math.sin(u));
        p = mix3(p, at(r0[0] + 23 * Math.cos(u), r0[1] * 0.86, ANKLE + up * 15), gal);
        a = a + angDiff(a, yaw + TOE[i] * sd * 0.7) * gal;
        droop = lerp(droop, up * (Math.cos(u) < 0 ? 0.9 : 0), gal);
      }
      if ((st === 'rear' || st === 'roar') && front) {
        // (reared: its front hands come up off the street with it, and claw at the air)
        const u = spring(S, 'pw' + i, 1, 60, dt, 0.8),
          w = now * (st === 'rear' ? 11 : 5) + i * Math.PI;
        p = mix3(p, xf(R, P, mul([31 + 5 * Math.cos(w), sd * 33, -9 + 6 * Math.sin(w)], k)), u);
        p[2] = Math.max(ANKLE * k, p[2]);
        droop = lerp(droop, 0.5, u);
      } else if (S.s['pw' + i]) spring(S, 'pw' + i, 0, 160, dt, 1);
    }
    if (dying) {
      const fold = (i + (dir > 0 ? 0 : 1)) % 2 === 0, // (the side it falls on folds under it, the other's thrown out)
        tw =
          dd > 0.8 && dd < 2.8 ? Math.sin(dd * 31 + i * 2) * Math.max(0, Math.sin(dd * 3.3 + i)) * (2.8 - dd) * 2 : 0,
        to = fold ? at(r0[0] * 0.8, sd * 33, ANKLE) : at(r0[0] * 1.24, r0[1] * 1.05 + (front ? 0 : sd * 2), ANKLE),
        u = sm((dd - 0.3 - i * 0.05) / (fold ? 0.8 : 0.4));
      p = mix3(p, to, u);
      p[0] += tw * k;
      p[2] = Math.max(ANKLE * k, p[2] + Math.abs(tw) * 0.3 * k);
      a += (fold ? -0.5 : 0.35) * sd * u;
    }
    return { p, a, droop, up: dying ? 0.55 : 1 };
  });
  // ---- its blades, folded before it as it goes, swinging a little against its hands; drawn up and back, and brought
  // down one after the other; leant on; clawing at the air; thrown wide as it roars; out before it in a leap. Each a
  // place for the wrist about its body and a way for the blade to point, on springs
  const arms = [0, 1].map(i => {
    const sd = i ? 1 : -1;
    let h,
      b,
      Kh = 150;
    if (dying) {
      const up = dd < 0.32,
        under = i === (dir > 0 ? 1 : 0);
      h = up ? [30, sd * 44, 54 + 7 * Math.sin(dd * 50 + i)] : under ? [48, sd * 30, 5] : [32, sd * 46, 5];
      b = up ? [0.3, 0.6 * sd, 0.8] : under ? [0.8, 0.45 * sd, -0.05] : [0.35, 0.9 * sd, -0.05];
      Kh = up ? 200 : 130;
    } else if (e.stunT > 0) {
      h = [42 + 4 * Math.sin(now * 2.1 + i), sd * 35, 12];
      b = [0.85, 0.4 * sd, -0.26];
      Kh = 60;
    } else if (air) {
      h = lt < 0.55 ? [50, sd * 24, 40] : [58, sd * 28, 18];
      b = lt < 0.55 ? [0.9, 0.05 * sd, 0.35] : [0.66, -0.1 * sd, -0.72];
      Kh = 300;
    } else if (claw > 0) {
      const u = sm(clamp(claw * 1.7 - (sd === first ? 0 : 0.7), 0, 1));
      h = [lerp(38, 60, u), sd * lerp(34, 10, u), lerp(58, 21, u)];
      b = [0.74, -0.4 * sd * u, lerp(0.6, -0.6, u)];
      Kh = 1000;
    } else if (wind > 0) {
      const w = sd === first ? wind : wind * 0.75;
      h = [44 - 12 * w, sd * (25 + 13 * w), 35 + 27 * w];
      b = [lerp(0.62, 0.45, w), sd * lerp(-0.35, 0.25, w), lerp(-0.7, 0.85, w)];
      Kh = 200;
    } else if (st === 'rear') {
      const a = now * 12 + (i ? Math.PI : 0);
      h = [45 + 7 * Math.cos(a), sd * 31, 54 + 10 * Math.sin(a)];
      b = [0.72, 0.1 * sd, 0.1 + 0.6 * Math.sin(a)];
      Kh = 400;
    } else if (st === 'roar') {
      h = [31, sd * 47, 56 + 1.5 * Math.sin(now * 37 + i)];
      b = [0.4, 0.7 * sd, 0.6];
    } else if (gal > 0.3) {
      const a = ga + 0.5 + sd * 0.25;
      h = [48 + 9 * Math.cos(a), sd * 26, 36 + 8 * Math.sin(a)];
      b = [0.8, -0.1 * sd, -0.45 + 0.3 * Math.sin(a)];
      Kh = 600;
    } else if (act === 'hosewind' || act === 'hose' || act === 'lay' || st === 'crouch' || e.recT > 0.25) {
      // leant on them, points in the street
      h = [st === 'crouch' ? 46 : 49, sd * 33, 31];
      b = [0.3, 0.12 * sd, -0.94];
      Kh = 230;
    } else {
      // carried folded, points down before it: they swing against its steps, and never quite rest
      const sw = going ? (F[i] - F[1 - i]) * 0.9 : 0;
      h = [
        45 + sw * 4 + 1.2 * Math.sin(now * 1.7 + i * 2.1),
        sd * (24.5 + 0.8 * Math.sin(now * 1.1 + i)),
        35 + sw * 2.5 + 1.6 * Math.sin(now * 1.3 + i * 2.6),
      ];
      b = [0.62 + 0.1 * sw, -0.33 * sd, -0.7 + 0.1 * Math.sin(now * 0.9 + i * 1.7) + 0.12 * sw];
    }
    const w = [0, 1, 2].map(j => spring(S, 'h' + i + j, h[j], Kh, dt, 0.72)),
      bd = nrm([0, 1, 2].map(j => spring(S, 'b' + i + j, b[j], Math.min(Kh, 800), dt, 0.8))),
      p = at(w[0], w[1], Math.max(4, w[2]));
    return { p, d: turn(Y, bd) };
  });
  // ---- its tail: along the curve you can shoot (queenTail), carried off the street, a wave running down it; whipping
  // up or down after the body, raised, or reared right over its back to hose; let go, it lies on the street
  const pts = queenTail(e),
    limp = spring(S, 'limp', dying ? (dd > 0.4 ? 1 : 0) : e.tailLimp > 0 ? 1 : 0, 40, dt, 0.8),
    base = xf(R, P, mul([-23, 0, 1], k)),
    tail = pts.map((p, i) => {
      const u = i / (pts.length - 1),
        hr = e.hoseR || 0,
        w = xf(Y, [P[0], P[1], 0], [p[0] * 0.5 * k, p[1] * 0.5 * k, 0]);
      const carry =
          lerp(base[2], 17 * k + lift, Math.min(1, u * 1.5)) +
          u * u * (ck * 32 + clamp(-zv * 0.16, -18, 26)) * k +
          Math.sin(now * 2.1 - u * 4.4) * 2.6 * u * k,
        lie = lerp(base[2], 5.7 * k, Math.min(1, u * 2.1));
      w[2] = Math.max(
        5.6 * k, // (as thick as it is: none of it goes into the street)
        lerp(lerp(carry, lie, clamp(limp, 0, 1)), base[2] + tailUp(i) * 0.5 * k, hr)
      );
      return w;
    });
  const tw = clamp((dying ? 0 : angDiff(yaw, e.face || e.a) * 0.7) + bhy, -0.9, 0.9);
  return {
    ...q,
    R,
    P,
    k,
    tw,
    jaw: spring(S, 'jaw', jaw, 240, dt, 0.7),
    swell: br,
    legs,
    arms,
    tail,
    hole: null,
  };
}

// ---------- its entrance: climbing out of the street ----------
// the body's way out, about the hole: ahead of its middle (u), how high (z), nose up (pitch)...
const CU = track([
    [0, -16],
    [1.0, -15],
    [1.7, -9],
    [2.5, 1],
    [3.3, 18],
    [4.0, 29],
    [4.7, 31],
    [6, 32],
  ]),
  CZ = track([
    [0, -78],
    [0.9, -64],
    [1.7, -36],
    [2.5, -8],
    [3.3, 14],
    [4.0, 25],
    [4.7, 29],
    [5.3, 30],
    [6, 26],
  ]),
  CP = track([
    [0, 1.05],
    [1.0, 1.0],
    [1.7, 0.86],
    [2.5, 0.56],
    [3.3, 0.2],
    [4.0, 0.02],
    [4.45, -0.04],
    [4.8, 0.2],
    [5.3, 0.22],
    [5.8, 0.03],
    [6.5, 0.0],
  ]),
  CR = track([
    [0, 0],
    [1.9, 0.1],
    [2.5, -0.12],
    [3.1, 0.09],
    [3.7, -0.05],
    [4.3, 0],
  ]),
  CB = track([
    [1.4, 0],
    [2.0, 0.14],
    [2.6, -0.16],
    [3.2, 0.12],
    [3.8, -0.06],
    [4.4, 0],
  ]), // (its back working from side to side as it hauls)
  CHP = track([
    [0, -0.1],
    [1.4, -0.3],
    [2.2, -0.35],
    [3.3, -0.1],
    [4.4, -0.05],
    [4.8, -0.02],
    [5.3, 0.0],
    [5.8, 0.02],
  ]),
  CHY = track([
    [0, 0],
    [1.8, -0.3],
    [2.6, 0.26],
    [3.4, -0.14],
    [4.2, 0.0],
    [6.0, 0.05],
  ]),
  CJ = track([
    [0, 0.1],
    [1.6, 0.35],
    [2.4, 0.15],
    [4.4, 0.1],
    [4.75, 0.8],
    [5.35, 0.75],
    [5.8, 0.12],
  ]);
// when each hand comes over the rim, and when it's put down where it stands: front left, front right, back left, back right
const C_LEGS = [
    { grip: 1.95, stand: 3.35 },
    { grip: 2.2, stand: 3.6 },
    { grip: 2.85, stand: 3.85 },
    { grip: 3.1, stand: 4.1 },
  ],
  C_ARMS = [{ slam: 1.0 }, { slam: 1.22 }];
export const CLIP_END = 6; // standing, roared, settled
export const HOLE_R = 34; // (about its middle's own units, like the rest)
// a climb out of a hole at (hx, hy), facing yaw: clip.pose(t) and clip.events(t0, t1, pose, fx)
export function clipAbom(hx, hy, yaw) {
  const k = abomK({ type: 'queen' }),
    Y = rot(yaw),
    ground = (u, w, z = 0) => add([hx, hy, z * k], add(mul(Y[0], u * k), mul(Y[1], w * k))),
    rootAt = t => [rot(yaw, CP(t), CR(t)), ground(CU(t), 0, CZ(t))],
    fired = new Set(),
    arc = (a, b, t, lift) => {
      const p = mix3(a, b, sm(t));
      p[2] += Math.sin(Math.PI * clamp(t, 0, 1)) * lift * k;
      return p;
    };
  const C = { hx, hy, yaw };
  C.pose = t => {
    const [R, P] = rootAt(t);
    const legs = REST.map((r0, i) => {
      const L = C_LEGS[i],
        sd = SIDE[i],
        hang = T => xf(...rootAt(T), mul([r0[0] * 0.8, r0[1] * 0.45, -24], k)),
        a0 = Math.atan2(r0[1] * 0.62, i < 2 ? 34 : -16), // (round the rim: the front pair ahead, the back pair to its sides)
        rim = ground(Math.cos(a0) * (HOLE_R + 12), Math.sin(a0) * (HOLE_R + 12), ANKLE),
        stance = ground(CU(6) + r0[0], r0[1], ANKLE);
      let p,
        a = yaw + a0,
        droop = 0;
      if (t < L.grip) {
        p = hang(t);
        droop = 0.6;
      } else if (t < L.grip + 0.45) {
        const u = (t - L.grip) / 0.45;
        p = arc(hang(L.grip), rim, u, 26);
        droop = 0.6 * (1 - sm(u));
      } else if (t < L.stand) p = rim;
      else {
        const u = (t - L.stand) / 0.45;
        p = arc(rim, stance, u, 13);
        a += angDiff(a, yaw + TOE[i] * sd) * sm(u);
        droop = 0.7 * Math.sin(Math.PI * clamp(u, 0, 1));
      }
      return { p, a, droop, up: 1 };
    });
    const arms = C_ARMS.map((Ar, i) => {
      const sd = i ? 1 : -1,
        under = T => xf(...rootAt(T), mul([44, sd * 17, 0], k)),
        stab = ground(HOLE_R + 26, sd * 27, 30), // (the wrist: the blade goes on down into the street)
        ready = ground(CU(t) + 45, sd * 24.5, 35),
        wide = ground(CU(t) + 31, sd * 46, 56),
        rdy = sm((t - 3.7) / 0.6),
        roar = sm((t - 4.5) / 0.3) * (1 - sm((t - 5.35) / 0.45)),
        down = nrm([0.22, 0, -0.97]);
      let p, d;
      if (t < Ar.slam - 0.5) {
        p = under(t);
        d = nrm(add(R[0], [0, 0, 0.6]));
      } else if (t < Ar.slam) {
        const u = (t - (Ar.slam - 0.5)) / 0.5;
        p = arc(under(Ar.slam - 0.5), stab, u, 34);
        d = nrm(mix3(turn(Y, [0.4, 0, 0.9]), turn(Y, down), sm(u * 1.15 - 0.1)));
      } else {
        p = mix3(mix3(stab, ready, rdy), wide, roar);
        d = nrm(mix3(mix3(turn(Y, down), turn(Y, [0.62, -0.33 * sd, -0.7]), rdy), turn(Y, [0.4, 0.7 * sd, 0.6]), roar));
      }
      return { p, d };
    });
    // the tail comes out last, along the way the body came up
    const tail = [xf(R, P, mul([-23, 0, 1], k))];
    {
      let T = t;
      for (let i = 1; i < 7; i++) {
        const last = tail[i - 1];
        let q = last;
        while (len(sub(q, last)) < 11.4 * k && T > 0) {
          T -= 0.04;
          q = xf(...rootAt(T), mul([-23, 0, 1], k));
        }
        if (len(sub(q, last)) < 11.4 * k) q = add(last, mul(nrm(add(mul(Y[0], -0.35), [0, 0, -1])), 11.4 * k));
        const u = i / 6,
          out = sm((t - 3.6 - i * 0.1) / 0.8), // (up over the rim behind it, to where it's carried)
          rest = ground(
            CU(t) - 23 - 11.4 * i,
            Math.sin(t * 1.9 - i * 0.7) * i * 1.1,
            lerp(CZ(t), 17, Math.min(1, u * 1.5)) + Math.sin(t * 2.1 - u * 4.4) * 2.6 * u + (1 - out) * 14 * u
          );
        tail.push(mix3(q, rest, out));
      }
    }
    return {
      R,
      P,
      k,
      pitch: CP(t),
      roll: CR(t),
      bp:
        -0.12 * sm((t - 1.6) / 0.5) * (1 - sm((t - 3.2) / 0.8)) +
        0.12 * sm((t - 4.5) / 0.3) * (1 - sm((t - 5.3) / 0.5)),
      bw: CB(t),
      hp: CHP(t) - CP(t) * 0.35,
      hr: 0.1 * Math.sin(t * 2.1) + (t > 4.7 && t < 5.4 ? 0.08 * Math.sin(t * 37) : 0),
      tw: CHY(t),
      jaw: CJ(t),
      swell: 1 + 0.015 * Math.sin(t * 2.2) + 0.05 * sm((t - 4.5) / 0.3) * (1 - sm((t - 5.3) / 0.5)),
      legs,
      arms,
      tail,
      hole: [hx, hy, HOLE_R * k * sm(t / 0.75), 70],
    };
  };
  // what happens along the way: the street splitting, the blades going in, each grip, it hauling out, the roar
  C.events = (t0, t1, pose, fx) => {
    const once = (key, at, fn) => {
      if (at > t0 && at <= t1 && !fired.has(key)) {
        fired.add(key);
        fn();
      }
    };
    for (let i = 0; i < 6; i++) once('crack' + i, 0.05 + i * 0.1, () => fx.crack(i / 5));
    once('burst', 0.65, () => fx.burst());
    C_ARMS.forEach((Ar, i) =>
      once('slam' + i, Ar.slam, () => fx.stab(add(pose.arms[i].p, mul(pose.arms[i].d, 30 * k))))
    );
    C_LEGS.forEach((L, i) => {
      once('grip' + i, L.grip + 0.45, () => fx.grip(pose.legs[i].p));
      once('step' + i, L.stand + 0.45, () => fx.step(pose.legs[i].p));
    });
    once('haul', 2.5, () => fx.haul());
    once('roar', 4.75, () => fx.roar());
  };
  return C;
}

// ---------- on to its bones ----------
// its pose this frame: the clip's (boss-flow.js sets it), or the fight's
export function abomPose(e) {
  if (e.p3F !== GS.time || !e.pose3) {
    e.p3F = GS.time;
    if (!e.clip3d) e.pose3 = poseLive(e);
  }
  return e.pose3;
}
// each bone's turn and joint, given to put(bone, R, J, swell) (R: three columns). rest, ends: the model's own joints.
// Gives back where what matters of it ended up, on the street: its hands, its blades' points, its tail, its mouth
export function abomBones(S, rest, ends, put) {
  const { k } = S,
    from = (R, J, a, b) => add(J, mul(turn(R, sub(rest[b], rest[a])), k)),
    // its back: two halves, bent about the middle
    Rh = within(S.R, rot(-S.bw, -S.bp * 0.5)),
    Rc = within(S.R, rot(S.bw, S.bp * 0.5)),
    J1 = add(S.P, mul(turn(S.R, sub(rest[1], MID)), k)),
    J0 = add(J1, mul(turn(Rh, sub(rest[0], rest[1])), k)),
    out = { hands: [], tips: [], tail: [], mid: S.P, joints: [] };
  put(0, Rh, J0, 1);
  put(1, Rc, J1, S.swell);
  // neck and head: it keeps its eyes on you, level, whatever its body does; brought up if its chin would be in the street
  const lev = S.pitch * 0.45 + S.bp * 0.25,
    J2 = from(Rc, J1, 1, 2);
  let hp = S.hp,
    Rn,
    Rd,
    J3,
    J4;
  for (let i = 0; i < 4; i++) {
    Rn = within(Rc, rot(S.tw * 0.45, hp * 0.45 - lev * 0.5));
    Rd = within(Rn, rot(S.tw * 0.55, hp * 0.55 - lev * 0.5, S.hr));
    J3 = from(Rn, J2, 2, 3);
    J4 = from(Rd, J3, 3, 4);
    out.mouth = add(J4, mul(Rd[0], 16 * k));
    const under = CHIN * k - out.mouth[2];
    if (S.hole || under <= 0) break;
    hp += (under / len(sub(out.mouth, J2))) * 1.3 + 0.01;
  }
  put(2, Rn, J2, 1);
  put(3, Rd, J3, 1);
  put(4, within(Rd, rot(0, 0.24 - S.jaw)), J4, 1); // (made hanging open: 0.24 of that is taken up to shut it)
  out.head = J3;
  // its limbs
  S.legs.forEach((L, i) => {
    const b = LEG_B[i],
      Rp = i < 2 ? Rc : Rh,
      A = from(Rp, i < 2 ? J1 : J0, i < 2 ? 1 : 0, b),
      u1 = sub(rest[b + 1], rest[b]),
      u2 = sub(rest[b + 2], rest[b + 1]),
      pole = nrm(add(mul(S.R[1], SIDE[i] * (0.55 + (1 - L.up))), add(mul(S.R[0], i < 2 ? 0.12 : -0.2), [0, 0, L.up]))),
      [M, E] = ik(A, L.p, len(u1) * k, len(u2) * k, pole),
      R1 = aim(Rp, turn(Rp, u1), sub(M, A)),
      R2 = aim(R1, turn(R1, u2), sub(E, M)),
      u3 = sub(ends[b + 2], rest[b + 2]),
      flat = Math.atan2(u3[1], u3[0]);
    put(b, R1, A, 1);
    put(b + 1, R2, M, 1);
    // its hand: flat on the street, its fingers the way they were put down; hanging from the wrist when it's lifted
    const Rw = rot(L.a),
      Rl = [turn(Rw, [1, 0, 0]), turn(Rw, [0, 1, 0]), [0, 0, 1]],
      Rt = rot(0, -L.droop),
      un = rot(-flat);
    // (turned to its own way, tipped about its wrist, set down along L.a)
    put(
      b + 2,
      [0, 1, 2].map(j => turn(Rl, turn(Rt, turn(un, [+(j === 0), +(j === 1), +(j === 2)])))),
      E,
      1
    );
    out.hands.push(E);
    out.joints.push(A, M);
  });
  S.arms.forEach((L, i) => {
    const b = ARM_B[i],
      sd = i ? 1 : -1,
      A = from(Rc, J1, 1, b),
      u1 = sub(rest[b + 1], rest[b]),
      u2 = sub(rest[b + 2], rest[b + 1]),
      u3 = nrm(sub(ends[b + 2], rest[b + 2])),
      pole = nrm(add(mul(S.R[1], sd * 0.7), add(mul(S.R[0], -0.25), [0, 0, 1]))),
      [M, E] = ik(A, L.p, len(u1) * k, len(u2) * k, pole),
      R1 = aim(Rc, turn(Rc, u1), sub(M, A)),
      R2 = aim(R1, turn(R1, u2), sub(E, M)),
      // the blade edge on: along its way, its flat to either side
      across = x => nrm(sub(S.R[1], mul(x, dot(S.R[1], x)))),
      fr = (x, y) => [x, y, cross(x, y)],
      ry = nrm(sub([0, 1, 0], mul(u3, u3[1]))),
      Fr = fr(u3, ry),
      Fw = fr(L.d, across(L.d));
    put(b, R1, A, 1);
    put(b + 1, R2, M, 1);
    put(
      b + 2,
      [0, 1, 2].map(j => turn(Fw, [Fr[0][j], Fr[1][j], Fr[2][j]])),
      E,
      1
    );
    out.tips.push(add(E, mul(L.d, len(sub(ends[b + 2], rest[b + 2])) * k)));
    out.joints.push(A, M);
  });
  // its tail: each bone after the last, aimed down the curve
  let Rt = Rh,
    J = from(Rh, J0, 0, TAIL_B);
  for (let i = 0; i < 6; i++) {
    const b = TAIL_B + i,
      u = sub(ends[b], rest[b]);
    Rt = aim(Rt, turn(Rt, u), sub(S.tail[i + 1], J));
    put(b, Rt, J, 1);
    out.tail.push(J);
    J = add(J, mul(turn(Rt, u), k));
  }
  out.tail.push(J);
  return out;
}
