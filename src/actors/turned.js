/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Save your people, or fight them later. One of them who bleeds out lies there a while, and then gets up as one of the
// dead: an ordinary walker, in their own clothes, with a line of their own left in it, and it comes for you. Before it
// does you can put a round in them where they lie. The rest of your people can't: they only shoot at one of their own
// that's right on top of them. By day the body lies still, and it's your choice: shoot, or leave them. Anyone never put
// down (left at a dawn, dragged off into the dark, left behind with the place) is out there still, and on the last night
// they're at the hospital, with Daniel: his sister couldn't do it either.
// GS.RUN.turned: who is still out there, { nm, tr, hv, vo, lk (what they wore), w (the night), at (the place) };
// GS.RUN.rest: the names of those who were put down. Both live in the save with the run.
import { GK } from '../core/scale.js';
import { GS } from '../core/gs.js';
import { d2, pick, rand } from '../core/util.js';
import { mouse } from '../core/input.js';
import { cam, dropAmmo } from '../game/state.js';
import { ZOOM } from '../render/sprites.js';
import { DOWN_T } from '../render/draw-bodies.js';
import { BLOOD } from '../render/draw-enemies.js';
import { bleed, dust, pool } from '../render/effects.js';
import { upFrom, wearOf } from '../render/fig3d.js';
import { showStreak } from '../ui/callouts.js';
import { sfx } from '../audio/sfx.js';
import { budSay, turnedSay } from '../audio/barks.js';
import { THREAD_LINES } from '../audio/bark-lines.js';
import { FINAL_NIGHT } from '../game/districts.js';
import { STOPS } from '../game/route.js';
import { saveRun } from '../game/save.js';
import { spawnNear } from '../game/waves.js';
import { ET, makeEnemy } from './enemies.js';
import { personOf } from './people.js';

export const TURN = {
  lie: 15, // seconds they lie there before they get up
  dusk: 5, // left lying at a dawn, and you still here at dark: seconds into the night
  hit: 17 * GK, // how near your round has to pass the body
  aim: 75 * GK, // and how near it you have to be aiming (a round over it at something else isn't meant for them)
  hp: 2.6, // against a walker's health: long enough to see who it is
  sp: 1.12,
  crew: 100 * GK, // your people shoot at one this near, and no further
  first: 16, // the last night: seconds before the first of those you left, and between one and the next
  gap: 14,
};
const out = () => (GS.RUN.turned = GS.RUN.turned || []);
export const lying = b => b.turnT !== undefined;
export const anyLying = () => (GS.fallen || []).some(lying);
const placeName = () => {
  const s = GS.RUN.journey && STOPS[GS.RUN.stop];
  return s ? s.name : '';
};

// one of them has bled out (backups.js). far: dragged off, out of your reach: no body to go to
export function markFallen(s, far) {
  if (!s.nm || GS.RUN.practice) return;
  out().push({ nm: s.nm, tr: s.tr, hv: s.hv || null, vo: s.vo, lk: wearOf(s), w: GS.wave, at: placeName() });
  if (!far) s.turnT = TURN.lie;
}
// what the callout says of it: the first time, what there is to do about it
export const fallenSub = far =>
  far ? 'They will get up out there as a zombie' : 'They will get up as a zombie · shoot the body first';

// put down, one way or the other
function atRest(nm, x, y) {
  GS.RUN.turned = out().filter(q => q.nm !== nm);
  (GS.RUN.rest = GS.RUN.rest || []).push(nm);
  GS.restAt = { x, y, w: GS.wave };
  showStreak(`${nm} is at rest`, personOf({ nm })?.was || 'They will not get up again');
  const s = GS.buddies.find(b => !(b.down > 0));
  if (s && !GS.nightDone && GS.RUN.mournW !== GS.wave) {
    GS.RUN.mournW = GS.wave;
    GS.later.push({ t: 1.4, fn: () => GS.buddies.includes(s) && !(s.down > 0) && budSay(s, pick(THREAD_LINES.mourn)) });
  }
  if (GS.nightDone) saveRun(); // (done at a dawn: the dawn's save knows it)
}
// is one of your own rounds, this step, going into the body, and meant to
function shotAt(b, dt) {
  if (d2(cam.x + mouse.x / ZOOM, cam.y + mouse.y / ZOOM, b.x, b.y) > TURN.aim ** 2) return null;
  for (const q of GS.pbullets) {
    if (q.small || !(q.life > 0)) continue;
    const L = Math.hypot(q.vx, q.vy) || 1,
      ux = q.vx / L,
      uy = q.vy / L,
      along = (b.x - q.x) * ux + (b.y - q.y) * uy;
    if (along < -L * dt * 1.5 - TURN.hit || along > L * dt * 1.5 + TURN.hit) continue;
    if (Math.abs((b.x - q.x) * uy - (b.y - q.y) * ux) < TURN.hit) return q;
  }
  return null;
}
// one of the dead, made of them
function rise(who, x, y) {
  const e = makeEnemy('skitter', x, y),
    hp = e.maxHp / (e.v === 6 ? 1.3 : e.v === 8 ? 1.15 : 1) / (e.run ? 0.85 : 1); // (a plain walker's tonight)
  e.was = who;
  e.v = e.hv = 0; // (nobody's uniform: what they wear is their own)
  e.tc = e.kind = e.trait = undefined;
  e.run = e.fireproof = undefined;
  e.hunch = 0;
  e.bs = e.bw = 1;
  e.hp = e.maxHp = hp * TURN.hp;
  e.sp = Math.min(e.sp, ET.skitter.sp * GK * 1.2) * TURN.sp;
  e.hunt = true;
  e.aw = 9;
  return e;
}
function getUp(b) {
  const who = out().find(q => q.nm === b.nm);
  GS.fallen = GS.fallen.filter(q => q !== b);
  if (!who) return;
  const L = b._lay, // (how they lie: they get up from exactly that, if they've been seen lying)
    [x, y] = L ? upFrom(L) : [b.x, b.y],
    e = rise(who, x, y),
    a = L ? L.yaw : b.bodyA;
  e.lay = L;
  if (L) (GS.leftGuns = GS.leftGuns || []).push(b);
  e.emerge = e.sv = 1;
  // from where they lie, on their back, as they fell
  e.a = e.hl = a;
  e.fallA = a + Math.PI;
  e.sup = true;
  e.lyG = 1;
  e.dT = DOWN_T * 1.35;
  e.down = e.dT * (1 - 0.5 / DOWN_T); // (still a moment longer, and then up)
  pool(b.x, b.y, 0.9, BLOOD);
  sfx.groan(b.x, b.y);
  showStreak(`${who.nm} has turned`, 'Put them down', true);
  GS.later.push({ t: 2.2, fn: () => !e.dead && turnedSay(e) });
}
export function tickTurned(dt) {
  if (GS.RUN.practice || GS.state !== 'play') return;
  const night = GS.nightLive && !GS.nightDone;
  for (const b of (GS.fallen || []).slice()) {
    if (!lying(b)) continue;
    const q = shotAt(b, dt);
    if (q) {
      b.turnT = undefined;
      q.life = 0;
      const L = Math.hypot(q.vx, q.vy) || 1;
      bleed(b.x, b.y, 8, q.vx / L, q.vy / L, 12, BLOOD, 200, 1);
      pool(b.x, b.y, 1.2, BLOOD);
      dust(b.x, b.y, 3, 24, 0.5, 0.5);
      sfx.thump(b.x, b.y);
      atRest(b.nm, b.x, b.y);
    } else if (night) {
      if (b.fellW < GS.wave && !b.dusk) {
        b.dusk = true;
        b.turnT = Math.min(b.turnT, TURN.dusk);
      }
      if ((b.turnT -= dt) <= 0) getUp(b);
    }
  }
  // the words left in one of them, now and then, as it comes
  for (const e of GS.enemies) {
    if (e.lay && !(e.down > 0)) e.lay = undefined;
    if (e.was && !e.dead && !(e.down > 0) && (e.sayT = (e.sayT ?? 9) - dt) <= 0) {
      e.sayT = rand(9, 14);
      turnedSay(e);
    }
  }
}
// killed (combat.js): what they had on them is yours
export function turnedDown(e) {
  atRest(e.was.nm, e.x, e.y);
  if (e.was.tr === 'medic')
    GS.pickups.push({ k: 'hp', v: 40, x: e.x, y: e.y, vx: rand(-40, 40) * GK, vy: rand(-40, 40) * GK, t: 0 });
  else dropAmmo(e.x, e.y, 1.5, 60);
}
// the last night: everyone you never put down, one after another, out of the dark round the hospital
export function turnedNight() {
  if (!GS.RUN.journey || GS.RUN.hm || GS.RUN.practice || GS.wave !== FINAL_NIGHT) return;
  out().forEach((who, i) => {
    const come = () => {
      if (GS.state === 'over' || GS.state === 'won' || GS.wave !== FINAL_NIGHT || GS.nightDone) return;
      if (GS.enemies.some(e => e.was === who) || !out().includes(who)) return;
      if (GS.state !== 'play' || GS.streakCur) return void GS.later.push({ t: 1, fn: come }); // (not in the middle of his entrance, or over another callout)
      const e = rise(who, ...spawnNear(420, 560));
      e.a = Math.atan2(GS.P.y - e.y, GS.P.x - e.x);
      showStreak(`${who.nm} is here`, who.at ? `You left them at ${who.at}` : 'You left them out there', true);
      GS.later.push({ t: 3.5, fn: () => !e.dead && turnedSay(e) });
    };
    GS.later.push({ t: TURN.first + i * TURN.gap, fn: come });
  });
}
