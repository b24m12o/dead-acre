/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The quarry's last shot. They'd drilled and loaded the rock over both shoulders of the haul ramp, and run the wire up to
// the blasting box in the yard, when everyone left. The ramp is the way up out of the pit, so it's the dead that come up it:
//  - Stand at the box and the handle comes up; it goes down, a flash runs along the wire, and both shoulders of the ramp
//    come down on whoever's on it. You as well.
//  - The rock lies there. They climb over it slowly, and fall, till they've kicked it down: time to shoot, or to breathe.
//  - There are three of them. The sticks you can see in the rock are the ones that are left. A round into one does it too.
// Where the ramp, the box and the charges are, is the layout's (world/layouts.js SHOT).
import { GS } from '../core/gs.js';
import { clamp, rand } from '../core/util.js';
import { TILT } from '../core/scale.js';
import { SHOT } from '../world/layouts.js';
import { addLight, lineQ, quad } from '../render/sprites.js';
import { R } from '../render/atlas.js';
import { BLOOD } from '../render/draw-enemies.js';
import { drawStreet3D, figFlush } from '../render/fig3d.js';
import { glint } from '../render/glint.js';
import { bleed, distort, dust, flashLight, part, shake, sparks } from '../render/effects.js';
import { shockStreet } from '../world/shock.js';
import { sfx } from '../audio/sfx.js';
import { RADIO, radio } from '../audio/radio.js';
import { hurtEnemy, hurtPlayer, tripOver } from './combat.js';
import { makeNoise } from './noise.js';

export const FACE = {
  shots: 3,
  hold: 0.65, // at the box before the handle goes down, s: with them pulling at you, too
  near: 44,
  fuse: 0.2, // the flash along the wire
  rest: 16, // before the next, s
  dmg: [110, 30], // to the dead under it: and so much more a night
  you: 34,
  wide: 122, // how much of the ramp it covers, either way from its middle, px
  deep: [-62, 86], // and up and down it
  slow: 0.4, // the pace of the dead over the fresh rock; and yours
  yours: 0.6,
  lies: 15, // how long it's as it fell, and how long they take to kick it down
  worn: 12,
  left: 0.22, // what's left of it then
  loud: 1500,
};
GS.face = null;
const STONE = [0.8, 0.74, 0.63]; // the dust of it
const live = () => GS.nightLive && !GS.nightDone && GS.state === 'play' && !(GS.RUN && GS.RUN.tut);

// a new map (run.js). What's gone off earlier in the run stays gone (a Continue)
export function faceReset() {
  GS.face = SHOT.on
    ? { used: (GS.RUN && GS.RUN.shots) || 0, work: 0, st: 'up', t: 0, rest: 0, k: 0, lain: 0, heap: 0, wires: wires() }
    : null;
  if (GS.face && GS.face.used) GS.face.k = GS.face.heap = FACE.left;
}
// Horde Mode's nights go on: someone has been up there again
export function faceNight() {
  const F = GS.face;
  if (F && GS.RUN.endless && F.used > 0) GS.RUN.shots = --F.used;
}
const left = F => FACE.shots - F.used;
// along the ground from the box to the ramp, over its top, and out to each charge: slack, kicked about
function wires() {
  const [bx, by] = SHOT.box,
    way = (pts, seed) => {
      const out = [];
      for (let i = 1; i < pts.length; i++) {
        const [x0, y0] = pts[i - 1],
          [x1, y1] = pts[i],
          n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 11));
        for (let k = i > 1 ? 1 : 0; k <= n; k++) {
          const u = k / n,
            q = seed + i * 3 + u * n * 0.55,
            w = 4.2 * Math.sin(Math.PI * u);
          out.push([x0 + (x1 - x0) * u + w * Math.sin(q * 1.3), y0 + (y1 - y0) * u + w * Math.sin(q * 1.9 + 2)]);
        }
      }
      return out;
    };
  const at = [SHOT.caps[0][0] + 26, SHOT.y - 58];
  return {
    main: way([[bx + 8, by + 6], [bx + 26, by + 44], at], 1), // prettier-ignore
    over: way([at, [SHOT.x, SHOT.y - 66], [SHOT.caps[3][0] - 26, SHOT.y - 58]], 5),
    // (over the edge by the ramp's side, and up to it on its step)
    each: SHOT.caps.map(([x, y], i) => {
      const s = i < 3 ? -1 : 1,
        x0 = i < 3 ? at[0] : SHOT.caps[3][0] - 26;
      return way([[x0, SHOT.y - 58], [x0 - s * 4, y + 13], [x + s * -2, y + 9 + (i % 3) * 1.5]], 9 + i); // prettier-ignore
    }),
  };
}
const inIt = (o, m = 0) =>
  Math.abs(o.x - SHOT.x) < FACE.wide + m && o.y > SHOT.y + FACE.deep[0] - m && o.y < SHOT.y + FACE.deep[1] + m;
// over the rock, how much of your pace you keep
export const rockSlow = o => (GS.face && GS.face.k > 0.05 && inIt(o) ? 1 - (1 - FACE.yours) * GS.face.k : 1);

export function pushHandle(shot = false) {
  const F = GS.face;
  if (!F || !left(F) || F.st !== 'up' || F.rest > 0) return false;
  F.st = 'lit';
  F.t = shot ? FACE.fuse * 0.7 : 0;
  F.byShot = shot;
  if (!shot) sfx.plunger(SHOT.box[0], SHOT.box[1]);
  return true;
}
function comeDown(F) {
  const caps = [SHOT.caps[F.used], SHOT.caps[F.used + 3]];
  F.used++;
  if (GS.RUN) GS.RUN.shots = F.used;
  F.st = left(F) ? 'up' : 'done';
  F.rest = left(F) ? FACE.rest : 0;
  F.lain = 0;
  F.fell = GS.time;
  sfx.rockfall(SHOT.x, SHOT.y);
  shake(0.75);
  distort(SHOT.x, SHOT.y, 0.02, 0.8, 0.4);
  makeNoise(SHOT.x, SHOT.y, FACE.loud, true, false);
  shockStreet(SHOT.x, SHOT.y, 110, false);
  for (const [i, [x, y]] of caps.entries()) {
    const s = i ? -1 : 1; // (which way is the ramp)
    flashLight(x, y, 420, [1.9, 1.25, 0.6], 0.16);
    sparks(x, y - 10, [1, 0.75, 0.4], 14, 420);
    for (let k = 0; k < 26; k++) {
      const big = k < 9,
        c = rand(0.72, 0.95);
      part({
        k: 4,
        x: x + rand(-26, 26),
        y: y + rand(-14, 10),
        z: rand(12, 30),
        vz: rand(90, big ? 300 : 420),
        vx: s * rand(30, big ? 250 : 330),
        vy: rand(-90, 120),
        life: rand(1.4, 2.4),
        max: 2.4,
        size: big ? rand(1.8, 3.1) : rand(0.6, 1.3),
        rot: rand(0, 6.28),
        vr: rand(-9, 9),
        drag: 1.1,
        c: [c, c * 0.95, c * 0.85],
        tc: [c, c * 0.95, c * 0.85],
        reg: R.rockchip,
        stay: !big,
      });
    }
    dust(x + s * 24, y, 16, 170, 3.2, 2.2, STONE);
  }
  // then it lands
  GS.later.push({ t: 0.24, fn: () => GS.face === F && land(F) });
}
function land(F) {
  let n = 0;
  F.k = 1;
  for (let i = 0; i < 44; i++)
    dust(
      SHOT.x + rand(-FACE.wide, FACE.wide),
      SHOT.y + rand(FACE.deep[0], FACE.deep[1]),
      1,
      90,
      rand(2.4, 4.6),
      rand(1.6, 3.8),
      STONE
    );
  shake(0.5);
  for (const e of GS.enemies) {
    if (e.dead || e.under || !(e.emerge >= 1) || !inIt(e, 6)) continue;
    const heavy = e.type === 'queen' || e.type === 'beetle' || e.big,
      s = e.x < SHOT.x ? 1 : -1;
    hurtEnemy(e, FACE.dmg[0] + FACE.dmg[1] * GS.wave, false, s * 0.4, 1, heavy ? 0.2 : 1, 'boom');
    if (e.dead) n++;
    else if (!heavy) tripOver(e);
    else e.stag = Math.max(e.stag || 0, 1);
  }
  F.got = n;
  if (inIt(GS.P)) {
    hurtPlayer(FACE.you, GS.P.x, SHOT.y + 40, 'the rock coming down');
    GS.P.vy -= 90;
  }
  for (const b of GS.buddies)
    if (inIt(b) && !(b.down > 0)) {
      b.hp -= FACE.you; // (backups.js sees to it if that puts them down)
      b.inv = 0.6;
      b.hurt = 0.15;
      bleed(b.x, b.y, 16, 0, 1, 6, BLOOD, 200);
    }
}
// a round into one of the charges, from the pit's side: it goes, and the other with it
export function faceShot(b) {
  const F = GS.face;
  if (!F || !b.pl || !left(F) || F.st !== 'up') return false;
  for (const i of [F.used, F.used + 3]) {
    const [x, y] = SHOT.caps[i];
    if (Math.abs(b.x - x) < 10 && b.y > y - 6 && b.y < y + 20 && b.vy < 0) {
      if (F.rest > 0) return false;
      sparks(x, y - 8, [1, 0.8, 0.45], 8, 260);
      return pushHandle(true);
    }
  }
  return false;
}
export function faceAims(look) {
  const F = GS.face;
  if (!F || !left(F) || F.st !== 'up' || F.rest > 0 || GS.P.y < SHOT.y) return;
  for (const i of [F.used, F.used + 3]) look(SHOT.caps[i][0], SHOT.caps[i][1], 10, 30);
}
export function tickFace(dt) {
  const F = GS.face,
    P = GS.P;
  if (!F || !P) return;
  if (F.rest > 0) F.rest = Math.max(0, F.rest - dt);
  const d = Math.hypot(P.x - SHOT.box[0], P.y - SHOT.box[1]);
  F.near = d < FACE.near;
  if (live()) F.on = (F.on || 0) + dt;
  if (live() && (d < 420 || F.on > 14)) {
    const T = (GS.RUN.told = GS.RUN.told || {});
    if (!T.shot && left(F)) {
      T.shot = 1;
      radio(RADIO.place.shot, 'Reyes', 2);
    }
  }
  if (F.st === 'lit') {
    F.t += dt;
    if (F.t >= FACE.fuse) comeDown(F);
  } else {
    const still =
      F.near && F.st === 'up' && live() && !(F.rest > 0) && Math.hypot(P.vx || 0, P.vy || 0) < 70 && !P.held;
    if (still && !(F.work > 0)) sfx.plungerUp(SHOT.box[0], SHOT.box[1]);
    F.work = clamp(F.work + (still ? dt / FACE.hold : -dt * 0.6), 0, 1);
    if (F.work >= 1) {
      F.work = 0;
      F.down = GS.time;
      pushHandle();
    }
  }
  // the rock: grown out of the dust as it lands, then kicked down
  if (F.k > 0) {
    F.lain += dt;
    if (F.lain > FACE.lies) F.k = Math.max(FACE.left, F.k - (dt * (1 - FACE.left)) / FACE.worn);
    F.heap += (F.k - F.heap) * Math.min(1, dt * (F.k > F.heap ? 9 : 2));
    const hard = F.k > FACE.left + 0.05;
    for (const e of GS.enemies) {
      if (e.dead || e.fly || !inIt(e)) continue;
      const heavy = e.type === 'queen' || e.big,
        k = (1 - FACE.slow) * F.k * (heavy ? 0.45 : 1);
      e.x -= (e.vx || 0) * dt * k;
      e.y -= (e.vy || 0) * dt * k;
      if (hard && !heavy && Math.random() < dt * (e.run ? 0.3 : 0.1) * F.k) tripOver(e);
    }
    for (const b of GS.buddies)
      if (inIt(b)) {
        b.x -= (b.vx || 0) * dt * (1 - rockSlow(b));
        b.y -= (b.vy || 0) * dt * (1 - rockSlow(b));
      }
  }
}
// beside the box: that something is happening, and when it can be done again; out of sight, the way there (ui/markers.js)
export function faceMark() {
  const F = GS.face;
  if (!F || !live() || !left(F) || F.st !== 'up') return null;
  if (!F.near)
    // told of it, and not been: which way it is
    return !F.used && GS.RUN.told && GS.RUN.told.shot
      ? { x: SHOT.box[0], y: SHOT.box[1], col: '#ffb35c', label: 'BLASTING BOX', far: true }
      : null;
  const m = { x: SHOT.box[0], y: SHOT.box[1] - 14, low: true };
  if (F.rest > 0) return { ...m, col: '#c8c2b4', label: `READY IN ${Math.ceil(F.rest)} S` };
  return { ...m, col: '#ffb35c', label: 'HOLD STILL', f: Math.max(0.01, F.work) };
}

// ---- drawn ----
const ORANGE = [0.95, 0.4, 0.1],
  BURNT = [0.09, 0.08, 0.075];
function run(pts, c) {
  for (const [w, dy, a, k] of [
    [2.6, 1.1, 0.4, 0],
    [1.5, 0, 1, 1],
  ])
    for (let i = 1; i < pts.length; i++)
      lineQ(pts[i - 1][0], pts[i - 1][1] + dy, pts[i][0], pts[i][1] + dy, w, c[0] * k, c[1] * k, c[2] * k, a, 0, 0, 0, 0, R.pixel); // prettier-ignore
}
const along = (pts, u) => pts[Math.min(pts.length - 1, Math.floor(clamp(u, 0, 1) * (pts.length - 1)))];
// on the ground, under everything (render.js)
export function faceGround(vis) {
  const F = GS.face;
  if (!F || !vis(SHOT.x, SHOT.y, 420)) return;
  const W = F.wires,
    on = left(F) ? ORANGE : BURNT;
  run(W.main, on);
  run(W.over, on);
  for (let i = 0; i < 6; i++) run(W.each[i], i % 3 < F.used ? BURNT : ORANGE);
  if (F.st !== 'lit') return;
  const u = F.t / FACE.fuse,
    q = u < 0.6 ? along(W.main, u / 0.6) : along(W.over, (u - 0.6) / 0.4);
  for (const [s, m] of [
    [0.5, 0.8],
    [0.16, 3],
  ])
    quad(R.glow, q[0], q[1], 0, s, s, 0, 0, 0, 0, 1.6 * m, 1.1 * m, 0.5 * m, 0);
}
function drawBox(F) {
  const [x, y] = SHOT.box,
    since = GS.time - (F.down ?? -9),
    ready = F.st === 'up' && !(F.rest > 0),
    // up as you hold it; down with a bang; back up, slowly, when it can be used again
    up =
      F.st === 'done'
        ? -5
        : since < 0.5
          ? -5
          : F.rest > 0
            ? -5 + 5 * clamp((FACE.rest - F.rest) / FACE.rest, 0, 1)
            : 7 * F.work;
  drawStreet3D('bbox', x, y, 0.25, 1, 0, 0, 0, 0, 'bbox');
  drawStreet3D('bhandle', x, y, 0.25, 1, 0, 0, 0, 37 + up, 'bhandle');
  if (GS.SHMODE || !ready) return;
  figFlush();
  glint(x, y - 40 * TILT, 0.3, 420);
}
function drawCap(i) {
  const [x, y] = SHOT.caps[i],
    used = i % 3 < GS.face.used;
  // leaning out of the rock, so they're seen from above
  drawStreet3D(used ? 'charged' : 'charge', x, y + 3, 0, 1.45, 0.68, Math.PI / 2, 0, SHOT.z, 'cap' + i);
  if (used || GS.SHMODE || i % 3 !== GS.face.used || !(GS.P.y > SHOT.y)) return;
  figFlush();
  glint(x, y - (SHOT.z + 12) * TILT, i * 0.7);
}
// the rock on the ramp, in three rows of two, so that whoever's in it stands behind one and before the next
const ROWS = [-36, 8, 52],
  SIDE = [-9, 12, -3]; // (no two rows end alike)
function drawRow(r) {
  const F = GS.face,
    h = F.heap;
  for (const s of [-1, 1])
    drawStreet3D(
      'rocks' + ((r + (s > 0 ? 1 : 0)) % 2),
      SHOT.x + s * 47 + SIDE[r],
      SHOT.y + ROWS[r],
      s > 0 === r % 2 > 0 ? 0 : Math.PI,
      0.55 + 0.45 * h,
      0,
      0,
      0,
      -13 * (1 - h),
      'rk' + r + s
    );
}
export function faceProps(push, vis) {
  const F = GS.face;
  if (!F) return;
  if (vis(SHOT.box[0], SHOT.box[1], 60)) push(SHOT.box[1] + 5, drawBox, F);
  if (!vis(SHOT.x, SHOT.y, 260)) return;
  for (let i = 0; i < 6; i++) push(SHOT.y + 19 + i * 0.01, drawCap, i);
  if (F.heap > 0.02) for (let r = 0; r < 3; r++) push(SHOT.y + ROWS[r] - 14, drawRow, r);
}
export function faceLights() {
  const F = GS.face;
  if (!F) return;
  const [x, y] = SHOT.box;
  addLight(x - 14, y + 16, 130, 0.62, 0.4, 0.16); // the lantern they worked by
  if (F.st === 'lit') addLight(SHOT.caps[0][0], SHOT.y - 40, 200, 1, 0.6, 0.25);
}
