/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The machine gun on the truck's roof (journey.js): it stands on a round steel floor that turns in a track up there, and
// you turn with it, a hand on each of its two grips, its shield ahead of you (the models: tools/mesh/truckgun.mjs, and
// the Guard's gun, tools/mesh/guardpost.mjs). With nobody on it, it points the way the truck does, its open side to the
// ladder. GS.truck.gun: { x, y: its pin; a: the way it points; k: how far he has hold of it; kick, hot }
import { GS } from '../core/gs.js';
import { angDiff, clamp, damp, rand } from '../core/util.js';
import { TILT } from '../core/scale.js';
import { R } from '../render/atlas.js';
import { lineQ, setH } from '../render/sprites.js';
import { drawOnTruck, drawPick3D, pickTurn } from '../render/fig3d.js';
import { part } from '../render/effects.js';
import { GUN_U, LADDER, PICK } from '../render/ladder.js';
import { HMG, drawHmg } from './guardpost.js';

const TURN = 10; // how fast it comes round at most, radians a second: half round in a third of a second
// where it is, this frame, on the truck; p: who's on it, or taking hold of it (k: how far)
export function setTruckGun(T, p, k, dt) {
  const K = T.gun || (T.gun = { x: 0, y: 0, a: T.a, off: 0, k: 0, kick: 0, hot: 0, load: 0, z: LADDER.roof });
  K.k = k;
  K.on = k > 0;
  K.kick = Math.max(0, K.kick - dt * 14);
  if (k >= 1) K.off = angDiff(T.a, p.aimA);
  else K.off *= 1 - damp(3, dt); // (left as it was, it swings back round to the front)
  K.a = T.a + K.off;
  K.x = T.x + Math.cos(T.a) * GUN_U + Math.cos(K.a) * HMG.back;
  K.y = T.y + Math.sin(T.a) * GUN_U + Math.sin(K.a) * HMG.back;
  K.hot = T.ride ? (T.ride.over > 0 ? 1 : clamp((T.ride.heat - 0.45) / 0.55, 0, 1)) : 0;
  if (p) p.hmg = k > 0 ? K : null; // (his hands: fig3d.js; its lamp: render.js)
  return K;
}
// taking hold of it, u from 0 to 1 (journey.js climbTick)
export const holdOf = u => clamp(u / PICK, 0, 1);
// round to where you aim, no quicker than it turns
export const gunTurn = (a, to, dt) => a + clamp(angDiff(a, to), -TURN * dt, TURN * dt);
export function truckGunShot(T, p) {
  const K = T.gun,
    c = Math.cos(K.a),
    s = Math.sin(K.a);
  K.kick = 1;
  // the empty case, out over the side
  part({
    k: 7,
    reg: R.brass,
    x: K.x - c * 4 + s * 3,
    y: K.y - s * 4 - c * 3,
    z: (LADDER.roof + 20) * TILT,
    vz: rand(5, 30),
    vx: p.vx * 0.6 + s * rand(30, 70) - c * rand(0, 20),
    vy: p.vy * 0.6 - c * rand(30, 70) - s * rand(0, 20),
    life: 1.7,
    max: 1.7,
    size: 0.3,
    rot: rand(0, 6.28),
    vr: rand(-20, 20),
    drag: 1.6,
    c: [1, 1, 1],
  });
}
const FLOOR = { id: 8990 },
  GUN = { id: 8991 };
function draw(T) {
  const K = T.gun,
    c = Math.cos(K.a),
    s = Math.sin(K.a);
  FLOOR.eye = GUN.eye = T.y; // (in one depth with the truck and whoever is on it)
  drawPick3D(FLOOR, 'st_tgmount', pickTurn(K.a), K.x - c * HMG.back, K.y - s * HMG.back, K.z, 1, 1, GS.gA ?? 1, 9999);
  drawHmg(K, GUN, K.z);
}
// with the truck, straight after it (draw-props.js)
export function drawTruckGun(T) {
  if (!T.gun) return;
  drawOnTruck(draw, T);
  const K = T.gun;
  if (GS.SHMODE || !(K.hot > 0)) return;
  // the barrel, glowing as it gets too hot to fire
  const c = Math.cos(K.a),
    s = Math.sin(K.a),
    z = (K.z + HMG.h) * TILT,
    h = K.hot * K.hot;
  setH(K.z + HMG.h);
  for (const [u0, u1, k] of [[13, 27, 0.5], [15, 23, 0.6]]) lineQ(K.x + c * u0, K.y + s * u0 - z, K.x + c * u1, K.y + s * u1 - z, 1.3, 0.8, 0.16, 0.04, 0.5 * h * k, 1.3 * h * k, 0.26 * h * k, 0.05 * h * k, 0, R.pixel); // prettier-ignore
}
