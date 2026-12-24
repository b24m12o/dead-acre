/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The fire hose at the burnt-out station across from the Starlite. Engine 4's crew coupled it to the hydrant the first
// night and never came back to it. The main's still up: stand at the nozzle and you take it up, your gun on your back.
//  - Hold fire and it's a jet of water as thick as your arm. It kills nobody. It shoves the dead back down the street and
//    sweeps the legs from under them, so it holds a crowd off your people while they do the shooting; and it puts out
//    what's burning, wherever it lands: the Fire Chief's flares and his lines of fire, a car, one of yours alight.
//  - Kept on him it puts the Chief himself out. It drives him to his knees, and for a while he has no fire to throw.
//  - The pressure falls while it runs and comes back while it doesn't: a long blast, then short ones.
//  - It's a hose: it reaches so far and no further, you're slow with it, and it lies where you drop it. A roll, or
//    another gun, and it's out of your hands.
// Where the hydrant is, is the layout's (world/layouts.js HOSE).
import { GS } from '../core/gs.js';
import { TAU, clamp, d2, lerp, rand, randi } from '../core/util.js';
import { TILT } from '../core/scale.js';
import { HOSE } from '../world/layouts.js';
import { cars, fires } from '../world/map.js';
import { query, solidPt } from '../world/nav.js';
import { lineQ, quad, setH } from '../render/sprites.js';
import { R } from '../render/atlas.js';
import { drawStreet3D, figFlush } from '../render/fig3d.js';
import { decal, floatText, part, shake, sparks } from '../render/effects.js';
import { showStreak } from '../ui/callouts.js';
import { sfx } from '../audio/sfx.js';
import { RADIO, radio } from '../audio/radio.js';
import { tripOver } from './combat.js';
import { LOUD, makeNoise } from './noise.js';

export const JETW = {
  rate: 44, // how many slugs of water a second the jet's made of
  v: 560, // how fast they go, px/s, and how they fall
  g: 520,
  reach: [44, 350], // the nearest and the furthest it lands
  h: 23, // how high the nozzle's held
  push: 34, // what one slug does to an ordinary one of the dead, px/s
  heavy: 0.24, // to a big one, or a boss, so much of it
  sweep: 0.13, // this long in it, s, and an ordinary one's off its feet
  drain: 9, // a full head of pressure lasts, s, and takes so long to come back
  fill: 7,
  weak: 0.35, // what's left of the jet with none
  slow: [0.74, 0.5], // your pace with it in your hands, and with it running
  fire: 0.38, // how much sooner one slug has a patch of fire out, s
  grab: 24,
  // the Chief: this long in it, s, and he's out; for how long; on his knees for; what it takes off him; and after he's
  // alight again, how long before it can be done again. In it, so much of his pace
  soak: 1.9,
  out: 13,
  kneel: 2,
  hurt: 0.05,
  again: 9,
  wade: 0.6,
};
const SEG = 17, // the hose, joint to joint
  N = 38; // (and how many of them: 13 m of it... and as much again)
export const REACH = SEG * (N - 1);
GS.hose = null;
const live = () => GS.nightLive && !GS.nightDone && GS.state === 'play' && !(GS.RUN && GS.RUN.tut);

// laid out from the hydrant to where they dropped the nozzle, back and forth across the apron in slack loops, its joints
// evenly along it
function lay(H) {
  const dx = H.nx - H.x,
    dy = H.ny - H.y,
    L = Math.hypot(dx, dy),
    way = [];
  let len = 0;
  for (let i = 0; i <= 200; i++) {
    const u = i / 200,
      w = Math.sin(u * Math.PI) ** 0.5 * Math.sin(u * TAU * 2.5) * 40,
      x = H.x + dx * u - (dy / L) * w,
      y = H.y + dy * u + (dx / L) * w,
      q = way[i - 1];
    if (q) len += Math.hypot(x - q.x, y - q.y);
    way.push({ x, y, len });
  }
  H.pts = Array.from({ length: N }, (_, i) => {
    const q = way.find(w => w.len >= (len * i) / (N - 1) - 0.01) || way[200];
    return { x: q.x, y: q.y };
  });
}
// a new map (run.js), and each night again (setpieces.js): where it was left the first night
export function hoseReset() {
  if (GS.P) GS.P.hose = null;
  GS.hose = null;
  if (!HOSE.on) return;
  GS.hose = {
    x: HOSE.tap[0],
    y: HOSE.tap[1],
    nx: HOSE.at[0],
    ny: HOSE.at[1],
    na: 0.5,
    on: false,
    k: 0,
    still: 0,
    off: 0,
    press: 1,
    run: 0,
    acc: 0,
    jet: [],
    hits: new Map(),
  };
  lay(GS.hose);
}
export const onHose = p => !!(GS.hose && GS.hose.on && p === GS.P);
export const hoseSlow = p => (onHose(p) ? JETW.slow[GS.hose.run > 0 ? 1 : 0] : 1);
const dry = H => !!(H.tap && H.tap.jet > 0); // (the hydrant itself shot open: it all goes there)

// ---- the hose ----
// each joint no further from the next than it can be; fixed at the hydrant, and at the nozzle
function pull(H) {
  const P = H.pts,
    n = P.length - 1;
  P[0].x = H.x;
  P[0].y = H.y;
  P[n].x = H.nx;
  P[n].y = H.ny;
  const fix = (a, b, ka, kb) => {
    const dx = b.x - a.x,
      dy = b.y - a.y,
      d = Math.hypot(dx, dy) || 0.01,
      to = d > SEG ? SEG : d < SEG * 0.35 ? SEG * 0.35 : d; // (it doesn't fold up on itself either)
    if (to === d) return;
    const q = (d - to) / d;
    a.x += dx * q * ka;
    a.y += dy * q * ka;
    b.x -= dx * q * kb;
    b.y -= dy * q * kb;
  };
  // (it won't turn a corner sharper than a hose does)
  for (let i = 1; i < n; i++) {
    const a = P[i - 1],
      b = P[i + 1],
      sharp = clamp(1 - Math.hypot(b.x - a.x, b.y - a.y) / (SEG * 1.5), 0, 1);
    if (!(sharp > 0)) continue;
    P[i].x += ((a.x + b.x) / 2 - P[i].x) * 0.5 * sharp;
    P[i].y += ((a.y + b.y) / 2 - P[i].y) * 0.5 * sharp;
  }
  for (let it = 0; it < 4; it++) {
    for (let i = n; i > 0; i--) fix(P[i - 1], P[i], i === 1 ? 0 : i === n ? 1 : 0.62, i === n ? 0 : i === 1 ? 1 : 0.38);
    for (let i = 1; i <= n; i++)
      fix(P[i - 1], P[i], i === 1 ? 0 : i === n ? 1 : 0.38, i === n ? 0 : i === 1 ? 1 : 0.62);
  }
}
function drag(H) {
  const was = H.pts.map(q => [q.x, q.y]);
  pull(H);
  // round the corners of things, not through them
  for (let i = 1; i < H.pts.length - 1; i++) {
    const q = H.pts[i];
    if (!solidPt(q.x, q.y) || solidPt(...was[i])) continue;
    if (!solidPt(q.x, was[i][1])) q.y = was[i][1];
    else if (!solidPt(was[i][0], q.y)) q.x = was[i][0];
    else [q.x, q.y] = was[i];
  }
}
function letGo(H, p) {
  H.on = false;
  H.off = 1;
  H.still = 0;
  H.run = 0;
  H.na = p.bodyA + 0.4;
  p.hose = null;
  sfx.oxyClang(H.nx, H.ny, 0.25);
}

// ---- the water ----
export function hoseFire(p, firing, cwx, cwy, dt) {
  const H = GS.hose;
  if (!firing || H.k < 0.8) {
    H.run = 0;
    return;
  }
  if (!(H.run > 0)) {
    sfx.hydrant(p.x, p.y);
    H.acc = 0;
  }
  H.run += dt;
  p.lastShotT = GS.time;
  if ((H.snd = (H.snd || 0) - dt) <= 0) {
    H.snd = 0.42;
    sfx.hoseJet(p.x, p.y, dry(H) ? 0.3 : 0.45 + 0.55 * H.press);
    makeNoise(p.x, p.y, LOUD.pistol * 0.6);
  }
  H.press = Math.max(0, H.press - dt / JETW.drain);
  const k = dry(H) ? 0.12 : lerp(JETW.weak, 1, Math.min(1, H.press * 3)), // (full till near the end of it)
    a = p.aimA,
    c = Math.cos(a),
    s = Math.sin(a),
    D = clamp(Math.hypot(cwx - p.x, cwy - p.y), JETW.reach[0], JETW.reach[1] * (0.3 + 0.7 * k)),
    x = p.x + c * 24,
    y = p.y + s * 24,
    v = JETW.v * (0.6 + 0.4 * k),
    T = Math.max(0.08, (D - 24) / v);
  p.recoil = Math.max(p.recoil, 2.2 * k);
  p.vx -= c * 60 * k * dt;
  p.vy -= s * 60 * k * dt;
  for (H.acc += dt * JETW.rate; H.acc >= 1; H.acc--) {
    const j = rand(-1, 1) * 0.007,
      back = (H.acc - 1) / JETW.rate; // (how long ago this one left)
    H.jet.push({
      x: x + c * v * back,
      y: y + s * v * back,
      z: JETW.h,
      vx: Math.cos(a + j) * v,
      vy: Math.sin(a + j) * v,
      vz: (4 - JETW.h) / T + (JETW.g * T) / 2 + rand(-2, 2),
      t: back,
      k,
      lum: rand(0.35, 1), // (how bright this length of it is, and where its threads lie: across it, along it)
      thr: [0, 1, 2].map(() => [rand(-1, 1), rand(-0.5, 0.5)]),
    });
  }
  shake(0.012 * k);
  for (const f of GS.firePools) if (d2(f.x, f.y, p.x, p.y) < (f.r + 22) ** 2) f.life -= 3 * k * dt; // (what's burning at your feet goes out under its spray)
}
function mist(x, y, z, n, k) {
  for (let i = 0; i < n; i++)
    part({
      k: 2,
      x: x + rand(-6, 6),
      y: y - z * TILT + rand(-4, 4),
      vx: rand(-50, 50),
      vy: rand(-40, 14),
      life: rand(0.25, 0.6),
      max: 0.6,
      size: rand(0.25, 0.5) * k,
      grow: 1.8,
      drag: 2.5,
      rot: rand(0, TAU),
      vr: rand(-1, 1),
      c: [0.4, 0.49, 0.62],
      wind: 0.6,
    });
}
function drops(w, n) {
  for (let i = 0; i < n; i++)
    part({
      k: 11,
      x: w.x,
      y: w.y,
      z: Math.max(1, w.z * TILT),
      vx: w.vx * rand(-0.12, 0.3) + rand(-70, 70),
      vy: w.vy * rand(-0.12, 0.3) + rand(-50, 50),
      vz: rand(20, 150),
      life: 0.7,
      max: 0.7,
      size: rand(0.07, 0.14),
      drag: 1.2,
    });
}
function steam(x, y, n) {
  if (Math.random() < 0.16) sfx.hiss(x, y);
  for (let i = 0; i < n; i++)
    part({
      k: 2,
      x: x + rand(-14, 14),
      y: y + rand(-8, 8),
      vx: rand(-14, 14),
      vy: rand(-70, -26),
      life: rand(0.8, 1.7),
      max: 1.7,
      size: rand(0.45, 0.95),
      grow: 1.7,
      drag: 1,
      rot: rand(0, TAU),
      vr: rand(-0.5, 0.5),
      c: [0.6, 0.63, 0.66],
      wind: 0.9,
    });
}
// on one of them: back the way it's going, and off its feet; and out, if it's burning
function soak(H, e, w) {
  const l = Math.hypot(w.vx, w.vy) || 1,
    boss = e.type === 'queen',
    heavy = boss || e.big || e.type === 'beetle',
    f = JETW.push * w.k * (heavy ? JETW.heavy : e.down > 0 ? 0.55 : 1);
  e.kx += (w.vx / l) * f;
  e.ky += (w.vy / l) * f;
  if (e.burn > 0) {
    e.burn = 0;
    steam(e.x, e.y - 14, 3);
  }
  e.hoseT = GS.time;
  if (boss) {
    if (e.btype === 'chief') douse(e, w);
    return;
  }
  const h = H.hits.get(e) || { n: 0, t: GS.time };
  h.n = Math.max(0, h.n - (GS.time - h.t) * 0.25) + w.k / JETW.rate;
  h.t = GS.time;
  H.hits.set(e, h);
  if (!heavy && h.n > JETW.sweep && !(e.down > 0)) {
    h.n = 0;
    tripOver(e, Math.atan2(w.vy, w.vx));
  }
}
export const chiefOut = e => e.outT > GS.time;
function douse(e, w) {
  if (chiefOut(e) || e.dying !== undefined || GS.time < (e.outT ?? -99) + JETW.again || e.st === 'rear' || e.emerge < 1)
    return;
  e.soak = Math.max(0, (e.soak || 0) - (GS.time - (e.soakT ?? GS.time)) * 0.12) + w.k / JETW.rate;
  e.soakT = GS.time;
  if (Math.random() < 0.3) steam(e.x + rand(-20, 20), e.y - 40, 1);
  if (e.soak < JETW.soak) return;
  e.soak = 0;
  e.outT = GS.time + JETW.out;
  e.hp = Math.max(1, e.hp - e.maxHp * JETW.hurt);
  e.stunT = Math.max(e.stunT || 0, JETW.kneel);
  e.st = 'move';
  e.busyT = 0;
  sfx.hiss(e.x, e.y);
  sfx.pass(e.x, e.y, 6);
  steam(e.x, e.y - 40, 26);
  shake(0.4);
  showStreak('His fire is out', `No fire from him for ${JETW.out} seconds · shoot him now`);
}
// where it comes down, and what it goes through on the way: fire goes out
function wet(w) {
  for (const f of GS.firePools)
    if (f.life > 0.1 && d2(f.x, f.y, w.x, w.y) < (f.r + 14) ** 2) {
      f.life -= JETW.fire * w.k;
      if (Math.random() < 0.2) steam(w.x, w.y, 1);
    }
}
function land(w) {
  wet(w);
  drops(w, 1);
  if (Math.random() < 0.3) mist(w.x, w.y, w.z, 1, 1);
  if (Math.random() < 0.06)
    decal(
      R['splat' + randi(0, 3)],
      w.x + rand(-16, 16),
      w.y + rand(-12, 12),
      rand(0.35, 0.6),
      [0.22, 0.24, 0.28, 0.5],
      [0, 0, 0],
      25
    ); // (the ground's wet where it lands)
  for (const c of cars)
    if (c.fire && !c.dead && d2(c.x, c.y, w.x, w.y) < 46 * 46) {
      steam(c.x + rand(-20, 20), c.y - 10, 1);
      if (c.engine) {
        if (!(GS.time - (GS.hose.hot ?? -9) < 4)) floatText(c.x, c.y - 50, 'Too hot to put out', '#ffb070', 15);
        GS.hose.hot = GS.time;
      } else if ((c.soak = (c.soak || 0) + w.k / JETW.rate) > 0.8) {
        c.fire = false;
        c.soak = 0;
        steam(c.x, c.y - 10, 12);
      }
    }
  for (const f of fires)
    if (d2(f.x, f.y, w.x, w.y) < 26 * 26) {
      if (!(f.out > 0)) steam(f.x, f.y - 14, 10);
      f.out = 25; // (it smoulders, and takes again)
    }
}
function fly(H, dt) {
  for (const w of H.jet) {
    const n = Math.max(1, Math.ceil((Math.hypot(w.vx, w.vy) * dt) / 9));
    w.t += dt;
    for (let i = 0; i < n && !w.gone; i++) {
      w.x += (w.vx * dt) / n;
      w.y += (w.vy * dt) / n;
      w.z += (w.vz * dt) / n;
      w.vz -= (JETW.g * dt) / n;
      if (w.z <= 0) {
        w.z = 0;
        w.gone = true;
        land(w);
      } else if (w.z < 30 && solidPt(w.x, w.y)) {
        w.gone = true;
        w.vx *= -0.4;
        w.vy *= -0.4;
        drops(w, 2);
        if (Math.random() < 0.3) mist(w.x, w.y, w.z, 1, 1);
        land(w);
      } else
        query(w.x, w.y, 40, e => {
          if (w.gone || e.dead || e.fly || e.under || !(e.emerge >= 1) || w.hit === e) return;
          const r = (e.r || 10) + 3;
          if (
            d2(e.x, e.y, w.x, w.y) > r * r ||
            w.z > (e.down > 0 || e.crawl ? 13 : e.big || e.type === 'queen' ? 90 : 40)
          )
            return;
          soak(H, e, w);
          w.hit = e;
          drops(w, 2);
          if (Math.random() < 0.4) mist(w.x, w.y, w.z, 1, 1.1);
          // (most of it stops there; some goes on to the next behind)
          if (Math.random() < (e.big || e.type === 'queen' ? 1 : 0.55)) w.gone = true;
        });
    }
    if (!w.gone && w.z < 26) wet(w);
  }
  H.jet = H.jet.filter(w => !w.gone && w.t < 1.4);
}

export function tickHose(dt) {
  const H = GS.hose,
    P = GS.P;
  if (!H || !P) return;
  for (const f of fires) if (f.out > 0) f.out -= dt;
  if (!H.tap) H.tap = GS.decor.find(d => d.kind === 'hydrant' && d2(d.x, d.y, H.x, H.y) < 400) || null;
  H.off -= dt;
  const near = Math.hypot(P.x - H.nx, P.y - H.ny),
    busy = P.dashT > 0 || P.ride || P.pour || P.busy || P.hp <= 0 || P.kickPend > 0 || P.throwT > 0 || P.held > 0;
  if (H.on) {
    if (busy || P.swap > 0 || P.gun !== H.gun) letGo(H, P);
  } else if (
    near < JETW.grab &&
    !busy &&
    H.off <= 0 &&
    !(P.swap > 0) &&
    Math.hypot(P.vx, P.vy) < 30 &&
    GS.time - (P.lastShotT ?? -9) > 0.8 // (in the middle of shooting, nobody bends down for a hose)
  ) {
    if ((H.still += dt) > 0.2) {
      H.on = true;
      H.gun = P.gun;
      P.hose = H;
      P.reload = 0;
      sfx.pump();
      const T = (GS.RUN.told = GS.RUN.told || {});
      if (!T.hoseIn) {
        T.hoseIn = 1;
        showStreak('Fire hose', 'Hold fire to spray · it puts out fire and pushes the dead back · roll to drop it');
      }
    }
  } else H.still = 0;
  H.k = clamp(H.k + (H.on ? dt : -dt) * 4, 0, 1);
  if (!H.on) H.run = 0;
  if (!(H.run > 0)) H.press = Math.min(1, H.press + dt / JETW.fill);
  if (H.on) {
    // no further than it goes
    const dx = P.x - H.x,
      dy = P.y - H.y,
      d = Math.hypot(dx, dy),
      max = REACH - 10;
    if (d > max) {
      P.x = H.x + (dx / d) * max;
      P.y = H.y + (dy / d) * max;
      const o = (P.vx * dx + P.vy * dy) / d;
      if (o > 0) {
        P.vx -= (dx / d) * o;
        P.vy -= (dy / d) * o;
      }
      if (!(GS.time - (H.told ?? -9) < 5)) floatText(P.x, P.y - 44, 'The hose is not long enough', '#cfe0ea', 15);
      H.told = GS.time;
    }
    H.nx = P.x - Math.cos(P.bodyA) * 6;
    H.ny = P.y - Math.sin(P.bodyA) * 6;
    drag(H);
  }
  if (H.jet.length) fly(H, dt);
  if (H.hits.size > 60) H.hits.clear();
  if (live() && Math.min(near, Math.hypot(P.x - H.x, P.y - H.y)) < 330) {
    const T = (GS.RUN.told = GS.RUN.told || {});
    if (!T.hose) {
      T.hose = 1;
      radio(RADIO.place.hose, 'Reyes', 2);
    }
  }
}
// a round at the nozzle where it lies (actors/player-weapons.js): it rings, and it's said how it's picked up
export function hoseShot(b) {
  const H = GS.hose;
  if (!H || H.on || b.small || b.ax === undefined || Math.hypot(b.x - H.nx, b.y - H.ny) > 12) return false;
  if (Math.hypot(b.ax - H.nx, b.ay - H.ny) > 20) return false;
  sparks(H.nx, H.ny, [1, 0.85, 0.5], 5, 200);
  sfx.ting();
  if (!(GS.time - (H.said ?? -9) < 5)) floatText(H.nx, H.ny - 30, 'Stand at it to pick it up', '#9fd0ff', 15);
  H.said = GS.time;
  return true;
}
export function hoseAims(look) {
  const H = GS.hose;
  if (H && !H.on) look(H.nx, H.ny, 8, 5);
}
// what to say over it (ui/markers.js)
export function hoseMarks() {
  const H = GS.hose,
    P = GS.P;
  if (!H || !live()) return [];
  if (H.on) {
    const at = { x: P.x, y: P.y + 26, low: true, col: '#9fd0ff' };
    if (dry(H)) return [{ ...at, col: '#ff9a4a', label: 'NO WATER · THE HYDRANT IS BROKEN' }];
    return H.press < 0.985
      ? [{ ...at, label: H.press < 0.12 ? 'LET GO OF FIRE · WATER COMING BACK' : 'WATER', f: Math.max(0.01, H.press) }]
      : [];
  }
  const d = Math.hypot(P.x - H.nx, P.y - H.ny),
    chief = GS.boss && !GS.boss.dead && GS.boss.btype === 'chief';
  return d < (chief ? 520 : 300)
    ? [{ x: H.nx, y: H.ny - 6, low: true, col: '#9fd0ff', label: 'FIRE HOSE · STAND AT IT' }]
    : [];
}

// ---- drawn ----
// a tube along pts ([x, y] on the screen), lit from above: its shadow, its side, its top
function tube(pts, w, h) {
  for (const [dw, dy, r, g, b, a] of [
    [1.6, 1.1, 0.02, 0.02, 0.02, 0.5],
    [0, 0, 0.3, 0.24, 0.13, 1],
    [-0.9, -0.35, 0.52, 0.43, 0.25, 1],
    [-2.3, -0.75, 0.68, 0.58, 0.37, 1],
  ])
    if (!h || dw <= 0)
      for (let i = 1; i < pts.length; i++)
        lineQ(pts[i - 1][0], pts[i - 1][1] + dy, pts[i][0], pts[i][1] + dy, w + dw, r, g, b, a, 0, 0, 0, 0, R.pixel);
}
const bend = (P, i, u) => {
  // (a smooth way through the joints)
  const a = P[Math.max(0, i - 1)],
    b = P[i],
    c = P[Math.min(P.length - 1, i + 1)],
    d = P[Math.min(P.length - 1, i + 2)],
    q = (p0, p1, p2, p3) =>
      0.5 *
      (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u * u * u);
  return [q(a.x, b.x, c.x, d.x), q(a.y, b.y, c.y, d.y)];
};
function drawHose(H) {
  if (GS.SHMODE) return;
  const P = H.pts,
    pts = [];
  const n = P.length - 1 - (H.k > 0.5 ? 2 : 0);
  for (let i = 0; i < n; i++) for (const u of [0, 0.34, 0.67]) pts.push(bend(P, i, u));
  pts.push([P[n].x, P[n].y]);
  // up to the hydrant's outlet
  pts[0][1] -= 9 * TILT;
  figFlush();
  setH(1);
  tube(pts, 3.5);
}
// from the ground up to his hands
function drawLift(H) {
  if (GS.SHMODE || !(H.k > 0.5) || !GS.P._noz) return;
  const P = H.pts,
    q = P[P.length - 3],
    [x, y, z] = GS.P._noz,
    pts = [];
  for (let i = 0; i <= 8; i++) {
    const u = i / 8;
    pts.push([lerp(q.x, x, u), lerp(q.y, y, u) - z * u * u * TILT]);
  }
  figFlush();
  setH(10);
  tube(pts, 3.5, true);
}
function drawNozzle(H) {
  drawStreet3D('nozzle', H.nx, H.ny, H.na, 1, 0, 0, 0, 1.4, 'nozzle');
}
function drawJet(H) {
  if (GS.SHMODE) return;
  figFlush();
  setH(24);
  const J = H.jet,
    m = GS.P._nozT,
    at = w => [w.x, w.y - w.z * TILT];
  for (let i = 0; i < J.length; i++) {
    const w = J[i],
      q = J[i + 1],
      far = clamp(w.t / 0.6, 0, 1);
    let to = null;
    if (q && w.t - q.t < 0.06) to = at(q);
    else if (!q && H.run > 0 && m) to = [m[0], m[1] - m[2] * TILT];
    if (!to) continue;
    const [x, y] = at(w),
      wd = 4 + 9 * far,
      a = Math.atan2(to[1] - y, to[0] - x),
      L = Math.hypot(to[0] - x, to[1] - y);
    // water, not a ribbon: soft lengths of it lapped over each other, no two as bright, breaking up into threads and
    // spray the further it's gone
    const mx = (x + to[0]) / 2,
      my = (y + to[1]) / 2,
      c = Math.cos(a),
      s = Math.sin(a),
      G = R.dust, // (a glow's only light: the water has to be seen by yours)
      soft = (dx, dy, l, wide, r, g, b, al, e) =>
        quad(G, mx + dx, my + dy, a, l / G.w, wide / G.h, r, g, b, al * w.k, e, e * 1.2, e * 1.4, 0);
    soft(0, 0, L * 1.8 + wd * 2, wd * 4.6, 0.4, 0.48, 0.6, 0.18 + 0.2 * far, 0);
    soft(0, 0, L * 2.3 + wd, wd * 1.9, 0.4, 0.53, 0.68, (0.85 - 0.5 * far) * (0.7 + 0.3 * w.lum), 0.03);
    soft(0, -0.6, L * 1.7 + wd * 0.5, wd * 0.85, 0.66, 0.8, 1.02, (0.9 - 0.6 * far) * w.lum, 0.035);
    for (const [o, u] of w.thr) {
      const d = o * wd * (0.35 + 1.1 * far);
      soft(-s * d + c * u * L, c * d + s * u * L, L * 1.5, 1.5 + far, 0.62, 0.76, 0.96, 0.3 + 0.5 * far, 0.03);
    }
  }
}
// with the street's things, back to front (draw-props.js)
export function hoseProps(push, vis) {
  const H = GS.hose;
  if (!H) return;
  let top = 1e9,
    seen = false;
  for (const q of H.pts) {
    top = Math.min(top, q.y);
    seen = seen || vis(q.x, q.y, 60);
  }
  if (seen) push(top - 40, drawHose, H); // (flat on the ground: under everything)
  if (H.on || H.k > 0.5) push(GS.P.y + (Math.sin(GS.P.bodyA) > 0 ? -2 : 2), drawLift, H);
  else if (vis(H.nx, H.ny, 40)) push(H.ny - 6, drawNozzle, H);
  if (H.jet.length) push(GS.P.y + (Math.sin(GS.P.aimA) > -0.2 ? 60 : -30), drawJet, H);
}
