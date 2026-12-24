/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The run for the bridge: the place you leave by truck where a boss is still out on the road (the quarry, and
// Roadkill: route.js, STOPS[].chase). You don't sit out its night there: the truck goes at the dawn before, and the
// night is the ride. It heard the engine: it comes after the truck, throws its sign and bowls tyres at it, and when
// the truck slows (the corners, a roadblock) it catches up and brings the sign down on it. You have the gun on the
// roof. Shoot the fuel drum by a roadblock and it's blown clear; leave it and the driver has to ram through while the
// thing behind closes in. The truck takes the hits: it smokes, it slows, and if it dies it stalls and the fight is
// on a dead truck (now it can reach you). At the end of the road, if it's still up, it comes round in front: the
// truck won't get past it. Kill it and the truck goes on to the next place, where it's dawn.
import { GS } from '../core/gs.js';
import { clamp, d2, rand } from '../core/util.js';
import { sfx } from '../audio/sfx.js';
import { showStreak } from '../ui/callouts.js';
import { chips, flashLight, floatText, shake, sparks } from '../render/effects.js';
import { smoke } from '../world/fire.js';
import { freeAround, chaseEntrance } from './boss-flow.js';
import { STOPS } from './route.js';
import { along, jumpDown, stopNow } from './journey.js';
import { banner } from './waves.js';
import { MUS, noise } from '../audio/audio.js';

export const CHASE = {
  hp: 100, // the truck's
  sign: 13, // what a thrown sign does to it
  tyre: 8, // a tyre that runs into it
  slam: 18, // the sign brought down on it
  gap: [270, 240, 210], // how far behind it it runs, by its phase (far enough that what it throws is in the air a while)
  hold: 330, // from the end of the road: the truck stops here while it's still up (it comes round in front)
  signReach: 240, // a sign it threw, or one on the verge, this near: it goes and pulls it out (bosses.js)
  signEdge: 4, // with none near for this long past due, it tears one out of the road's edge where it is
  pull: 0.8, // seconds heaving it out (on foot, with you not running off, it takes its time: 1.5)
  afterBlock: 450, // open road at least, from the roadblock to there (about 12 s at its pace): journey.js blockOn
  slamFront: 12, // in front of the stopped truck it works the cab over less hard, and less often (every s), than
  frontEvery: 3, // the sign brought down on the box from behind: the stand is a race a gunner who stayed on it wins
};
const TLH = 63, // the box truck's half length and half width (its model, vehicles.mjs)
  TWH = 24;

// this place is left by a chase: the truck goes at the dawn before its last night, and that night is the ride
export const chaseStop = () => {
  if (!GS.RUN || !GS.RUN.journey || GS.RUN.practice || GS.RUN.hm) return null;
  const s = STOPS[stopNow()];
  return s && s.chase ? s : null;
};
export const chaseOn = () => !!(GS.RUN && GS.RUN.chase && GS.truck && GS.truck.ride && !GS.truck.gone);

// boarding: the night begins on the road
export function startChase(T) {
  const s = chaseStop();
  if (!s) return false;
  GS.wave++;
  GS.nightLive = true;
  GS.nightDone = false;
  GS.nightT0 = GS.time;
  GS.queue = [];
  GS.bossDue = true; // (the night isn't over while it's up, and the band plays it)
  T.hp = T.max = CHASE.hp;
  GS.RUN.chase = { boss: s.chase, t: 0, comeT: 3.2, atkT: 3.5, hold: false, smokeT: 0, warned: 0 };
  banner(`Night ${GS.wave}`, 'The run for the bridge · something on the road heard the engine', true, 3);
  return true;
}
// what the truck can do: slower as it's hurt; stopped dead if it's wrecked, or held at the end of the road
export function chaseSpeedK(T) {
  const C = GS.RUN.chase;
  if (!C) return 1;
  if (T.stall || C.hold) return 0;
  return 0.82 * (0.62 + 0.38 * clamp(T.hp / T.max, 0, 1)); // (loaded, and on a road it doesn't know: not flat out)
}
// one frame of the chase, from the ride (journey.js)
export function tickChase(dt, T, r) {
  const C = GS.RUN.chase;
  if (!C) return;
  C.t += dt;
  // it comes: out of the dark behind, running
  if (!C.came && C.t > C.comeT) {
    C.came = true;
    C.pend = true; // (its scene: it isn't on the road till the scene puts it there)
    const ok = chaseEntrance(T, b => {
      C.pend = false;
      C.bid = b.id;
      b.chase = true;
    });
    if (!ok) C.came = C.pend = false;
    return; // (the ride holds still while it comes on)
  }
  const e = C.came ? GS.enemies.find(z => z.id === C.bid && !z.dead) || null : null; // (by its id: GS.boss is only set once it's on)
  if (C.came && !e && !C.done && !C.pend) {
    C.done = true; // it's dead: the road is open
    C.hold = false;
    GS.bossDue = false;
    if (T.stall) {
      T.stall = false;
      T.hp = Math.max(T.hp, T.max * 0.25);
      GS.later.push({ t: 2.2, fn: () => showStreak('He gets it going again', 'Climb back on at the back') });
    } // (it coughs back into life: there's no one left to stop it; it waits for you: journey.js)
  }
  // the first thing it throws: you can shoot it down (said once, as it comes)
  if (
    e &&
    GS.P.ride &&
    !C.toldShoot &&
    GS.ebullets.some(q => q.owner === e && (q.k === 'sign' || q.k === 'tire') && !q.shot)
  ) {
    C.toldShoot = true;
    showStreak('Shoot it down', 'What it throws can be hit before it reaches the truck', true);
  }
  // at the end of the road it gets round in front of you: the truck can't get past it
  if (e && !C.hold && r.s > r.path.len - CHASE.hold) {
    C.hold = true;
    showStreak('It’s in front of us', 'He can’t get past it · kill it', true);
  }
  // the roadblock's fuel drum: shot, it blows the wrecks clear
  const B = r.block;
  if (B && B.hp > 0 && B.drum && !B.drum.dead && !C.toldDrum && B.s - r.s < 520 && GS.P.ride) {
    C.toldDrum = true;
    showStreak('Fuel drum in the gap', 'Shoot it and the wrecks blow clear', true);
  } // (as the wrecks come into view: the camera looks ahead at them from here, camera.js. Nothing said it before)
  if (B && B.drum && B.drum.dead && B.hp > 0) {
    B.hp = 0;
    B.pv = 300;
    B.fwd += 6;
    floatText(B.cx, B.cy - 50, 'Blown clear', '#ffd08a', 18);
    showStreak('Blown clear', 'The road is open');
  }
  // hurt, it shows: smoke off the engine, then fire
  const k = T.hp / T.max;
  if (k < 0.6 && (C.smokeT -= dt) <= 0) {
    C.smokeT = k < 0.3 ? 0.08 : 0.2;
    const hx = T.x + Math.cos(T.a) * (TLH - 14),
      hy = T.y + Math.sin(T.a) * (TLH - 14);
    smoke(hx + rand(-6, 6), hy + rand(-6, 6), 1, k < 0.3 ? 40 : 26);
    if (k < 0.3 && Math.random() < 0.3) flashLight(hx, hy, 70, [1.3, 0.6, 0.2], 0.08);
  }
}
// what it throws can be shot down on the way: the rounds you put into a tyre or the sign aren't going into it, so
// each second on the gun is a call between the truck and the thing after it. A tyre takes a couple of rounds, the
// sign (big, spinning, its line shown before it goes) a few more
export const SHOOT_HP = { tire: 100, sign: 260 };
export function chaseShootDown(b, dt) {
  if (!chaseOn() || !GS.boss) return false;
  const x0 = b.x - b.vx * dt,
    y0 = b.y - b.vy * dt,
    dx = b.x - x0,
    dy = b.y - y0,
    L2 = dx * dx + dy * dy || 1;
  for (const q of GS.ebullets) {
    if (q.owner !== GS.boss || q.shot || q.life <= 0 || q.flat > 0 || (q.k !== 'tire' && q.k !== 'sign')) continue;
    const t = clamp(((q.x - x0) * dx + (q.y - y0) * dy) / L2, 0, 1),
      hx = x0 + dx * t,
      hy = y0 + dy * t,
      rr = q.r + 10; // (a little over its size: a round grazing it counts)
    if (d2(hx, hy, q.x, q.y) > rr * rr) continue; // (along the round's path this frame: it's fast)
    q.hp = (q.hp ?? SHOOT_HP[q.k]) - b.dmg;
    b.life = 0;
    sparks(hx, hy, [1, 0.8, 0.45], 3, 220);
    if (q.hp > 0) {
      if (q.k === 'sign') sfx.tink(hx, hy);
      else chips(hx, hy, 3, [0.12, 0.12, 0.12], 3, 160);
      return true;
    }
    q.shot = true; // (bossProj lets it go: nothing reaches the truck, nothing sticks in the road)
    q.life = 0;
    const C = GS.RUN.chase;
    if (C) C.downed = (C.downed || 0) + 1;
    if (q.k === 'sign') {
      chips(q.x, q.y, 16, [0.75, 0.2, 0.18], 4, 320);
      chips(q.x, q.y, 10, [0.8, 0.8, 0.8], 4, 280);
      sfx.signClang(q.x, q.y);
      sfx.crunch(q.x, q.y);
      shake(0.12);
      floatText(q.x, q.y - 26, 'Shot down', '#ffd08a', 15);
    } else {
      chips(q.x, q.y, 12, [0.1, 0.1, 0.1], 4, 260);
      smoke(q.x, q.y, 1, 18);
      sfx.pop(q.x, q.y);
      floatText(q.x, q.y - 20, 'Shot down', '#ffd08a', 13);
    }
    return true;
  }
  return false;
}
// a thrown sign or a tyre that reaches the truck: it hits the truck, not you
export function chaseProj(b) {
  if (!chaseOn() || !b.owner || b.owner !== GS.boss) return false;
  const T = GS.truck,
    c = Math.cos(T.a),
    s = Math.sin(T.a),
    dx = b.x - T.x,
    dy = b.y - T.y,
    u = dx * c + dy * s,
    w = -dx * s + dy * c,
    rr = b.r || 10;
  if (Math.abs(u) > TLH + rr || Math.abs(w) > TWH + rr) return false;
  truckHit(b.k === 'sign' ? CHASE.sign : CHASE.tyre, b.x, b.y);
  if (b.k === 'sign') sfx.signClang(b.x, b.y);
  else sfx.thump(b.x, b.y);
  b.life = 0;
  b.flat = undefined;
  if (b.k === 'sign' && b.owner) b.owner.signAt = null; // (it's gone under the wheels: it'll have another off the verge)
  return true;
}
// the truck takes a hit where (x, y)
export function truckHit(dmg, x, y) {
  const T = GS.truck;
  if (!T || T.stall) {
    if (T && T.stall) {
      shake(0.3);
      chips(x, y, 8, null, 4, 200);
    }
    return;
  }
  T.hp = Math.max(0, T.hp - dmg);
  T.flash = 0.18;
  shake(0.32);
  sparks(x, y, [1, 0.75, 0.4], 10, 280);
  chips(x, y, 10, null, 4, 240);
  sfx.crunch(x, y);
  floatText(x, y - 30, `-${Math.round(dmg)}`, '#ff8a5a', 14);
  const C = GS.RUN.chase;
  if (C && T.hp < T.max * 0.5 && !(C.warned & 1)) {
    C.warned |= 1;
    showStreak('The truck can’t take much more', 'Keep it off us', true);
  }
  if (T.hp <= 0) {
    T.stall = true;
    noise(0.7, 0.1, 300, 80, 'lowpass');
    shake(0.6);
    showStreak('The engine’s dead', 'Off the truck · fight it on foot', true);
    jumpDown(T);
  }
}
// the ride is over: the night is too (journey.js, before it takes you on)
export function endChase() {
  const C = GS.RUN.chase;
  if (!C) return;
  GS.RUN.chase = null;
  GS.nightLive = false;
  GS.nightDone = true;
  GS.bossDue = false;
  MUS.clear = true;
}
// what it's after, for its moves (bosses.js): where the truck is, how fast, and where to be
export function chaseTarget(e) {
  const T = GS.truck,
    r = T && T.ride,
    C = GS.RUN.chase;
  if (!r || !C) return null;
  const ph = e.ph || 0,
    gap = C.hold ? 0 : r.v < 70 || T.stall ? 30 : CHASE.gap[Math.min(2, ph)];
  let tx, ty;
  if (C.hold) {
    const c = Math.cos(T.a),
      s = Math.sin(T.a),
      u = (e.x - T.x) * c + (e.y - T.y) * s,
      w = -(e.x - T.x) * s + (e.y - T.y) * c;
    if (u < TLH + 20) {
      const side = w < 0 ? -1 : 1,
        u2 = Math.min(u + 120, TLH + 70),
        w2 = side * (TWH + 80);
      tx = T.x + c * u2 - s * w2;
      ty = T.y + s * u2 + c * w2;
    } // round the side of it, not through it
    else [tx, ty] = along(r.path, Math.min(r.path.len, r.s + TLH + 40)); // up to the bumper: near enough to bring the
    // sign down on the cab (bosses.js), not stood off it out of reach of everything it has
  } else if (r.s - TLH - gap > 0) [tx, ty] = along(r.path, r.s - TLH - gap);
  else {
    tx = T.x - Math.cos(T.a) * (TLH + gap);
    ty = T.y - Math.sin(T.a) * (TLH + gap);
  }
  if (e.weaveT > GS.time && !C.hold && !T.stall) {
    const w = Math.sin(GS.time * 2.6 + e.id) * 58;
    tx += -Math.sin(T.a) * w;
    ty += Math.cos(T.a) * w;
  } // weaving under the gun (bosses.js): side to side across the road
  return {
    T,
    r,
    tx,
    ty,
    v: T.stall || C.hold ? 0 : r.v,
    near: d2(e.x, e.y, T.x, T.y) < (TLH + 55) ** 2,
    D: Math.hypot(T.x - e.x, T.y - e.y),
    front: C.hold,
  };
}
// the angle to throw at from (x, y), at speed v, to meet the truck: where it'll be on the road by then, bends and all
export function chaseLead(x, y, v) {
  const T = GS.truck,
    r = T && T.ride;
  if (!r) return 0;
  const sp = T.stall || (GS.RUN.chase && GS.RUN.chase.hold) ? 0 : r.v;
  let px = T.x,
    py = T.y;
  for (let i = 0; i < 3; i++) {
    const t = Math.hypot(px - x, py - y) / v,
      s = r.s + sp * t;
    if (s >= r.path.len) break;
    [px, py] = s > 0 ? along(r.path, s) : [T.x, T.y];
  }
  return Math.atan2(py - y, px - x);
}
// fallen far behind and out of sight (caught on a wreck): it's brought on, still out of sight, as if it ran
export function chaseCatchUp(e, X) {
  if (X.D < 760) return false;
  const s = Math.max(0, X.r.s - 520),
    [x, y] = along(X.r.path, s);
  if (!freeAround(x, y, 30) || d2(x, y, X.T.x, X.T.y) < 300 ** 2) return false;
  e.x = x;
  e.y = y;
  e.vx = e.vy = 0;
  return true;
}
