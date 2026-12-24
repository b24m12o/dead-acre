/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// St. Mary's oxygen: steel bottles, as tall as your chest, where the clinic left them the first night: two trolleys of
// them in the car park, one by the triage point on the school's front walk, and two bottles by the beds in the ward.
// Shoot one and its valve goes: it drops, and shoots off away from the shot like a rocket, down whatever stands in its
// way, off walls and cars and back again, till it's empty. You can aim it, more or less. It clears a street, it's loud,
// and it doesn't care who you are. Through a fire it burns as it goes, and sets light to whatever it hits; and one that
// runs into the others sets them off too. What's been used stays used, all your nights there.
// Where they stand is the layout's (world/layouts.js OXY).
import { GS } from '../core/gs.js';
import { TAU, clamp, rand } from '../core/util.js';
import { TILT } from '../core/scale.js';
import { OXY, WARD } from '../world/layouts.js';
import { TILE } from '../world/map.js';
import { blockPt, query, solidPt } from '../world/nav.js';
import { flame, ignite } from '../world/fire.js';
import { addLight, quad, setH } from '../render/sprites.js';
import { R } from '../render/atlas.js';
import { BLOOD } from '../render/draw-enemies.js';
import { drawStreet3D, figFlush } from '../render/fig3d.js';
import { glint } from '../render/glint.js';
import { bleed, dust, part, shake, sparks } from '../render/effects.js';
import { sfx } from '../audio/sfx.js';
import { RADIO, radio } from '../audio/radio.js';
import { hurtEnemy, hurtPlayer, tripOver } from './combat.js';
import { LOUD, makeNoise } from './noise.js';
import { freshWave, outOfView } from './restock.js';

export const JET = {
  h: 27, // how tall one is
  r: 3.2,
  v: 480, // as fast as it gets, px/s, and how hard it's pushed
  push: 1500,
  burn: [2.2, 3], // how long there's anything in it, s
  aim: 0.75, // straight for so long, s: that much of it is yours to aim. Then it curls round, tighter and tighter
  drag: 1.5, // and how it slows once there isn't
  curl: [1.6, 6], // (radians a second, as it starts to and at the end)
  off: 0.74, // what's left of its pace off a wall
  dmg: [75, 20], // to the dead: and so much more a night
  you: 16,
  hurts: 140, // (slower than this it only rolls up against you)
};
GS.oxy = null;
const live = () => GS.nightLive && !GS.nightDone && GS.state === 'play' && !(GS.RUN && GS.RUN.tut);

// a new map (run.js). What's been used stays so over a Continue
export function oxyReset() {
  GS.oxy = null;
  if (!OXY.on) return;
  const gone = new Set((GS.RUN && GS.RUN.oxy) || []);
  GS.oxy = OXY.at.map((_, i) => bottle(i)).filter(o => !gone.has(o.i) && !blockPt(o.x, o.y));
}
const bottle = i => {
  const [x, y, z] = OXY.at[i];
  return { i, x, y, z, st: 'up', a: 0, v: 0, w: 0, t: 0, lit: 0, hit: new Map(), you: false };
};
// tonight (setpieces.js): in Horde Mode, where every night is the same place, they're brought in again now and then
export function oxyNight() {
  if (GS.oxy && freshWave()) GS.oxy.again = true;
}
// each where it stood, once neither that nor the empty one is in view (restock.js)
function restock() {
  const left = (GS.RUN.oxy || []).filter(i => {
    const [x, y] = OXY.at[i],
      k = GS.oxy.findIndex(o => o.i === i),
      o = GS.oxy[k];
    if (blockPt(x, y)) return false;
    if (!outOfView(x, y) || (o && (o.st === 'jet' || !outOfView(o.x, o.y)))) return true;
    if (o) GS.oxy.splice(k, 1);
    GS.oxy.push(bottle(i));
    return false;
  });
  GS.RUN.oxy = left;
  GS.oxy.again = left.length > 0;
}

// ---- set off ----
// a: the way it goes
export function oxyGo(o, a) {
  if (o.st !== 'up') return;
  o.st = 'jet';
  o.a = a;
  o.t = 0;
  o.len = rand(JET.burn[0], JET.burn[1]);
  o.v = 60;
  o.w = 0;
  o.turn = Math.random() < 0.5 ? -1 : 1;
  if (GS.RUN) (GS.RUN.oxy = GS.RUN.oxy || []).push(o.i);
  sfx.oxyJet(o.x, o.y, o.len);
  sparks(o.x, o.y - JET.h * TILT, [1, 0.85, 0.55], 9, 300);
  makeNoise(o.x, o.y, LOUD.shotgun);
}
// a round (actors/player-weapons.js): only one you aimed at, so a fight beside them doesn't set them off by itself
export function oxyShot(b) {
  if (!GS.oxy || b.small || b.ax === undefined) return false;
  for (const o of GS.oxy)
    if (
      o.st === 'up' &&
      Math.hypot(b.x - o.x, b.y - o.y) < 9 &&
      Math.hypot(b.ax - o.x, b.ay - o.y + 6) < 22 // (any of a trolley's: they're a hand apart)
    ) {
      oxyGo(o, Math.atan2(b.vy, b.vx) + rand(-0.09, 0.09));
      return true;
    }
  return false;
}
export function oxyAims(look) {
  if (GS.oxy) for (const o of GS.oxy) if (o.st === 'up') look(o.x, o.y, 8, 32);
}
// a blast near enough to knock the valves off (combat.js explode, projectiles.js)
export function oxyBlast(x, y, Rg) {
  if (!GS.oxy) return;
  for (const o of GS.oxy)
    if (o.st === 'up' && Math.hypot(o.x - x, o.y - y) < Rg * 0.8)
      GS.later.push({ t: rand(0.03, 0.2), fn: () => oxyGo(o, Math.atan2(o.y - y, o.x - x) + rand(-0.4, 0.4)) });
}

// ---- on its way ----
const inFire = (x, y) => GS.firePools.some(f => f.life > 0 && Math.hypot(f.x - x, f.y - y) < f.r);
function bounce(o, nx, ny) {
  // which way it can still go: back along x, back along y, or both
  const c = Math.cos(o.a),
    s = Math.sin(o.a),
    bx = solidPt(nx, o.y),
    by = solidPt(o.x, ny),
    k = bx === by ? -1 : 0;
  o.a = Math.atan2(k || by ? -s : s, k || bx ? -c : c) + rand(-0.22, 0.22);
  if (o.v > 90) {
    sparks(o.x + c * 10, o.y + s * 10 - 4, [1, 0.8, 0.45], clamp(o.v / 40, 3, 12), 260);
    sfx.oxyClang(o.x, o.y, clamp(o.v / JET.v, 0.25, 1));
    makeNoise(o.x, o.y, LOUD.pistol);
    dust(o.x, o.y, 2, 60, 0.7, 0.4);
  }
  o.v *= JET.off;
  o.w = 0;
}
function strike(o) {
  if (o.v < 60) return;
  const c = Math.cos(o.a),
    s = Math.sin(o.a);
  query(o.x, o.y, 34, e => {
    if (e.dead || e.fly || e.under || !(e.emerge >= 1) || (e.z || 0) > 22) return;
    const u = clamp((e.x - o.x) * c + (e.y - o.y) * s, -JET.h / 2, JET.h / 2),
      d = Math.hypot(e.x - o.x - c * u, e.y - o.y - s * u);
    if (d > (e.r || 10) + JET.r + 8 || GS.time - (o.hit.get(e) ?? -9) < 0.4) return;
    o.hit.set(e, GS.time);
    const heavy = e.type === 'queen' || e.type === 'beetle' || e.big,
      k = clamp(o.v / (JET.v * 0.6), 0.35, 1.2);
    hurtEnemy(e, (JET.dmg[0] + JET.dmg[1] * GS.wave) * k, false, c, s, heavy ? 0.6 : 2, 'boom');
    if (o.lit) ignite(e, 3.5);
    if (!e.dead && !heavy) tripOver(e, o.a);
    sfx.thump(e.x, e.y);
    if (heavy) {
      o.a = Math.atan2(o.y - e.y, o.x - e.x) + rand(-0.6, 0.6); // (off the big ones it glances)
      o.v *= 0.6;
      sfx.oxyClang(o.x, o.y, 0.6);
    } else {
      o.v *= 0.96;
    }
  });
  if (o.v < JET.hurts || o.t < 0.3) return;
  const P = GS.P,
    at = q => Math.hypot(q.x - o.x, q.y - o.y) < 13 + JET.r;
  if (!o.you && at(P) && !P.ride && !(P.dashT > 0)) {
    o.you = true; // (once a bottle)
    if (hurtPlayer(JET.you, o.x, o.y, 'an oxygen bottle')) shake(0.35);
    o.v *= 0.6;
  }
  for (const b of GS.buddies)
    if (at(b) && !(b.down > 0) && !o.hit.has(b)) {
      o.hit.set(b, GS.time);
      b.hp -= JET.you; // (backups.js sees to it if that puts them down)
      b.inv = 0.6;
      b.hurt = 0.15;
      bleed(b.x, b.y, 8, c, s, 6, BLOOD, 160);
      o.v *= 0.6;
    }
}
function fly(o, dt) {
  o.t += dt;
  const gas = o.t < o.len;
  if (gas) {
    o.v = Math.min(JET.v, o.v + JET.push * dt);
    const k = clamp((o.t - JET.aim) / (o.len - JET.aim), 0, 1);
    o.w += rand(-1, 1) * 9 * Math.sqrt(dt) - o.w * 2 * dt; // (the wobble)
    if (Math.random() < dt * 0.7 * k) o.turn *= -1;
    o.a += (o.w + (k > 0 ? o.turn * (JET.curl[0] + (JET.curl[1] - JET.curl[0]) * k) : 0)) * dt;
  } else o.v *= Math.exp(-JET.drag * dt) * (o.v < 60 ? Math.exp(-3 * dt) : 1);
  const n = Math.ceil((o.v * dt) / 6);
  for (let k = 0; k < n; k++) {
    const c = Math.cos(o.a),
      s = Math.sin(o.a),
      nx = o.x + (c * o.v * dt) / n,
      ny = o.y + (s * o.v * dt) / n;
    if (solidPt(nx + c * 9, ny + s * 9)) {
      if (solidPt(o.x, o.y)) o.v = 0; // (nowhere to go)
      bounce(o, nx + c * 9, ny + s * 9);
      break;
    }
    o.x = nx;
    o.y = ny;
  }
  strike(o);
  for (const q of GS.oxy)
    if (q.st === 'up' && o.v > 160 && Math.hypot(q.x - o.x, q.y - o.y) < 15 && o.t > 0.12) {
      oxyGo(q, Math.atan2(q.y - o.y, q.x - o.x) + rand(-0.5, 0.5));
      o.v *= 0.7;
    }
  if (!o.lit && gas && inFire(o.x, o.y)) {
    o.lit = 1;
    sfx.molotov(o.x, o.y);
  }
  // what's coming out of it
  const c = Math.cos(o.a),
    s = Math.sin(o.a),
    tx = o.x - c * JET.h * 0.5,
    ty = o.y - s * JET.h * 0.5;
  if (gas) {
    if (o.lit) flame(tx, ty, 2, 4, 0.8);
    // (one every few px it's gone, so the trail holds together however fast it goes)
    o.puff = (o.puff || 0) + (o.v * dt) / 9 + dt * 12;
    for (; o.puff >= 1; o.puff--) {
      const back = o.puff * 9;
      part({
        k: 2,
        x: tx - c * back + rand(-3, 3),
        y: ty - s * back + rand(-3, 3),
        vx: -c * rand(20, 120) + rand(-26, 26),
        vy: -s * rand(20, 120) + rand(-26, 26),
        life: rand(0.7, 1.5),
        max: 1.5,
        size: rand(0.42, 0.8),
        grow: 1.4,
        drag: 3.2,
        rot: rand(0, TAU),
        vr: rand(-1, 1),
        c: o.lit ? [0.3, 0.24, 0.2] : [0.42, 0.46, 0.5],
        wind: 0.5,
      });
    }
    if (Math.random() < dt * 24) sparks(o.x, o.y, [1, 0.8, 0.45], 2, 140); // (steel along the road)
  } else if (o.v < 6) o.st = 'spent';
}
// something you walk round, and so do they
function round(x, y, r) {
  const P = GS.P,
    out = (q, l0) => {
      const dx = q.x - x,
        dy = q.y - y,
        l = Math.hypot(dx, dy) || 1;
      if (l < l0) {
        q.x = x + (dx / l) * l0;
        q.y = y + (dy / l) * l0;
      }
    };
  if (!P.ride) out(P, r + 8);
  for (const b of GS.buddies) if (!(b.down > 0)) out(b, r + 7);
  query(x, y, r + 14, e => {
    if (!e.dead && !e.fly && !e.big && !e.under && !((e.z || 0) > 8)) out(e, r + 6);
  });
}
export function tickOxygen(dt) {
  if (!GS.oxy) return;
  if (GS.oxy.again) restock();
  const P = GS.P;
  let near = 1e9;
  for (const o of GS.oxy) {
    if (o.st === 'jet') {
      fly(o, dt);
      continue;
    }
    if (o.st !== 'up') continue;
    near = Math.min(near, Math.hypot(P.x - o.x, P.y - o.y));
    if (!o.z) round(o.x, o.y, JET.r); // (on a trolley, the trolley's in the way)
  }
  for (const [x, y] of OXY.carts) round(x, y, 13);
  if (near < 260 && live()) {
    const T = (GS.RUN.told = GS.RUN.told || {});
    if (!T.oxy) {
      T.oxy = 1;
      radio(RADIO.place.oxy, 'Reyes', 2);
    }
  }
}

// ---- drawn ----
function drawOxy(o) {
  if (o.st === 'up') {
    drawStreet3D('oxy', o.x, o.y, (o.i * 2.1) % TAU, 1, 0, 0, 0, o.z, 'oxy' + o.i);
    if (GS.SHMODE) return;
    figFlush();
    glint(o.x, o.y - (o.z + JET.h) * TILT, o.i, 240); // (its valve)
    return;
  }
  // down on its side, its base first: over it goes in the first moment
  const k = o.st === 'jet' ? clamp(o.t / 0.14, 0, 1) : 1,
    c = Math.cos(o.a),
    s = Math.sin(o.a),
    half = (JET.h / 2) * k;
  drawStreet3D('oxy', o.x + c * half, o.y + s * half, 0, 1, k, o.a + Math.PI, 0, JET.r * k, 'oxy' + o.i);
  if (GS.SHMODE || o.st !== 'jet' || o.t > o.len) return;
  figFlush();
  setH(4);
  const g = o.lit ? [1.5, 0.7, 0.2] : [0.35, 0.42, 0.5];
  quad(R.glow, o.x - c * JET.h * 0.55, o.y - s * JET.h * 0.55, 0, 0.22, 0.22, 0, 0, 0, 0, ...g, 0);
}
// a lantern's flame, through its glass
function drawFlame([x, y, , z]) {
  if (GS.SHMODE) return;
  const f = 0.9 + 0.1 * Math.sin(GS.time * 11) * Math.sin(GS.time * 4.3);
  figFlush(); // (over its own lantern)
  setH(z);
  quad(R.glow, x, y - z * TILT, 0, 0.07, 0.1, 0, 0, 0, 0, 1.3 * f, 0.85 * f, 0.34 * f, 0);
  quad(R.glow, x, y - z * TILT, 0, 0.34, 0.34, 0, 0, 0, 0, 0.3 * f, 0.18 * f, 0.07 * f, 0);
}
// with the street's things, back to front (draw-props.js)
export function oxyProps(push, vis) {
  if (GS.oxy) for (const l of WARD.lamps) if (vis(l[0], l[1], 40)) push(l[1] + (l[3] > 20 ? 12 : -29), drawFlame, l);
  if (GS.oxy) for (const o of GS.oxy) if (vis(o.x, o.y, 40)) push(o.y - (o.st === 'up' ? 0 : 4), drawOxy, o);
}
export function oxyLights() {
  if (!GS.oxy) return;
  const f = 0.93 + 0.07 * Math.sin(GS.time * 8.3) * Math.sin(GS.time * 3.1);
  for (const [x, y, r] of WARD.lamps) addLight(x, y, r, 0.72 * f, 0.47 * f, 0.22 * f); // the lanterns inside
  for (const o of GS.oxy) if (o.st === 'jet' && o.lit && o.t < o.len) addLight(o.x, o.y, 210, 1.1, 0.55, 0.18);
}
// the spots a night's job here is done at (objectives.js): the generator in the car park, between the bays; and whoever
// you go out for, in the ward, under the HELP on its roof
export const oxySpot = job => (GS.oxy && OXY.jobs[job] ? OXY.jobs[job].map(v => v * TILE) : null);
