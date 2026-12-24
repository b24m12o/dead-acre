/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The truck's cab, on the ride (journey.js): your people are in it, and the dead that get a hold of the truck know it.
// One at a time on each side works its way along the box, hand over hand, to the cab door, and wrenches at it. You're on
// the roof with the gun: shoot it off and the door is pulled shut again. Leave it and the door goes, and it has whoever
// is nearest before they kick it off: they're hurt, and fight the next night on half their health (backups.js budCap).
// Nobody is lost here. With nobody left in there to hurt it's the driver, and hurt he can't keep his foot down: the ride
// is slower, and longer. Not in the chase (chase.js): there it's the truck itself you have to keep alive.
import { GS } from '../core/gs.js';
import { clamp, rand } from '../core/util.js';
import { CLING } from './truck-dims.js';
import { sfx } from '../audio/sfx.js';
import { noise, tone } from '../audio/audio.js';
import { bark } from '../audio/barks.js';
import { showStreak } from '../ui/callouts.js';
import { bleed, shake } from '../render/effects.js';
import { hurtEnemy } from './combat.js';

export const CAB_RIDE = {
  settle: 0.7, // seconds hanging on before one sets off along the side
  crawl: 24, // how fast it goes along it
  door: 3.4, // seconds at the door before it gives
  shut: 1.6, // and to be pulled shut again from inside, once nothing has hold of it
  rest: 5, // after it has had someone they hold that door shut this long
  slow: [1, 0.8, 0.66], // the pace, by how often the driver has been got at
};
const sideOf = g => (g.w < 0 ? 0 : 1); // (0 the driver's side, 1 the other: T.door)

// as the ride sets off (journey.js startRide)
export function cabStart(T) {
  T.door = [0, 0];
  T.ride.cab = { on: [null, null], k: [0, 0], rest: [0, 0], bang: [0, 0], drv: 0, hurt: [] };
}
export const cabSpeedK = T => (T.ride && T.ride.cab ? CAB_RIDE.slow[T.ride.cab.drv] : 1);
// who's in there that one could still get at: your people not hurt yet, then the driver
const prey = (T, C) =>
  (T.bud || []).find(b => !b.wound && !(b.down > 0)) || (C.drv < CAB_RIDE.slow.length - 1 ? 'driver' : null);
export const cabHold = z => !!(z.cling && z.cling.cab); // at the door: the bends don't shake that one off

// one frame of the doors, before the dead on the sides (journey.js tickRide)
export function tickCab(T, dt) {
  const C = T.ride.cab;
  if (!C || GS.RUN.chase) return;
  const c = Math.cos(T.a),
    s = Math.sin(T.a);
  for (const b of T.bud || []) {
    b.x = T.x + c * CLING.door; // (where they're heard from, and their words show)
    b.y = T.y + s * CLING.door;
  }
  for (const i of [0, 1]) {
    const z = C.on[i];
    if (z && (z.dead || z.dying !== undefined || !z.cling)) C.on[i] = null;
    C.rest[i] = Math.max(0, C.rest[i] - dt);
    if (!C.on[i] || !C.on[i].cling.cab) C.k[i] = Math.max(0, C.k[i] - dt / CAB_RIDE.shut);
    // it gives an inch at a time, dragged back between heaves
    const heave = C.on[i] && C.on[i].cling.cab ? 0.07 * Math.sin(GS.time * 9 + i) : 0;
    T.door[i] = C.k[i] > 0 ? clamp(C.k[i] * 0.55 + heave * C.k[i], 0, 1) : 0;
  }
}
// one of them with a hold on the side, this frame: along to the door, and at it
export function atCab(T, z, dt) {
  const C = T.ride.cab,
    g = z.cling;
  if (!C || GS.RUN.chase) return;
  const i = sideOf(g);
  if (!C.on[i] && !C.rest[i] && g.t > CAB_RIDE.settle && prey(T, C)) C.on[i] = z;
  if (C.on[i] !== z) return;
  if (g.u < CLING.door) {
    g.u = Math.min(CLING.door, g.u + CAB_RIDE.crawl * dt);
    return;
  }
  if (!g.cab) {
    g.cab = true;
    C.bang[i] = 0;
    tone(196, 0.5, 'sawtooth', 0.04, 1, 0, 900); // the driver leans on the horn: they've got company
    tone(247, 0.5, 'sawtooth', 0.03, 1, 0, 900);
    const b = (T.bud || []).find(q => !q.wound);
    if (b) bark(b, 'panic');
    if (!GS.RUN.cabTold) {
      GS.RUN.cabTold = true;
      // (cut off by other news, it's only said again while one is at a door; if not, it's told the next time)
      showStreak(
        'It’s at the cab door',
        'Shoot it off before the door opens',
        true,
        () => (GS.RUN.cabTold = cabDoors().length > 0)
      );
    }
  }
  C.k[i] += dt / CAB_RIDE.door;
  if ((C.bang[i] -= dt) <= 0) {
    C.bang[i] = rand(0.45, 0.8);
    if (C.k[i] < 0.5) sfx.glassBang(z.x, z.y);
    else sfx.crate(z.x, z.y);
  }
  if (C.k[i] >= 1) got(T, C, z, i);
}
// the door's open: it has one of them, and they kick it off and get the door shut
function got(T, C, z, i) {
  const who = prey(T, C),
    sn = i ? 1 : -1,
    ox = -Math.sin(T.a) * sn,
    oy = Math.cos(T.a) * sn;
  C.on[i] = null;
  C.k[i] = 0.9;
  C.rest[i] = CAB_RIDE.rest;
  shake(0.35);
  sfx.wet(z.x, z.y);
  noise(0.2, 0.12, 500, 140, 'bandpass');
  bleed(z.x, z.y, 14, ox, oy, 8, [0.4, 0.03, 0.02], 200);
  if (who === 'driver') {
    C.drv++;
    showStreak(
      C.drv > 1 ? 'The driver is badly hurt' : 'The driver is hurt',
      'He can’t keep his foot down · the truck is slower',
      true
    );
  } else if (who) {
    who.wound = true;
    who.hp = Math.min(who.hp, who.max * 0.3);
    C.hurt.push(who);
    bark(who, 'hurt');
    showStreak(
      `${who.nm || 'One of yours'} is hurt`,
      'Only half health for the next night · keep the dead off the front of the truck',
      true
    );
  }
  z.cling = null;
  hurtEnemy(z, z.hp + 1, false, ox, oy, 3, 'truck');
}
// what to show by the cab: each door one has hold of, and how much longer it holds (ui/markers.js)
export function cabDoors() {
  const T = GS.truck,
    C = T && !T.gone && T.ride && !T.ride.out && T.ride.cab;
  if (!C || GS.RUN.chase) return [];
  const c = Math.cos(T.a),
    s = Math.sin(T.a);
  return [0, 1]
    .filter(i => C.on[i] && C.on[i].cling && C.on[i].cling.cab)
    .map(i => {
      const w = (i ? 1 : -1) * (CLING.w + 8);
      return {
        x: T.x + c * CLING.door - s * w,
        y: T.y + s * CLING.door + c * w,
        left: 1 - C.k[i],
        up: s * CLING.door + c * w < 0,
      };
    });
}
