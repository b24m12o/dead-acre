/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Your people when it's quiet and you stand still a moment, each doing what they'd do: the medic kneels by whoever is
// hurt, the marksman goes down on a knee where the street is longest and watches it, the scavenger goes through a car or
// a bin, the ex-cop (and the Deputy) stands guard, back to you. And after a night that took one of you, before any of
// that, the rest go and stand by them a while, heads down. Each is a task (posts.js walks them there and has them at
// it); anything coming, you walking off, or a job to do, and it's dropped at once.
import { GK } from '../core/scale.js';
import { GS } from '../core/gs.js';
import { TAU, angDiff, d2, rand } from '../core/util.js';
import { S } from '../game/state.js';
import { firstSolid, los, query } from '../world/nav.js';
import { cars } from '../world/map.js';
import { sfx } from '../audio/sfx.js';

export const HABIT = {
  still: 2.2, // seconds you've stood, before they settle
  leash: 170 * GK, // you this far from where you stood: up and after you
  calm: 640 * GK, // the dead this near: no
  look: [6, 10], // seconds going through a car
  vigil: 7, // seconds stood by the dead
};
let calmT = 0,
  calm = false,
  at = null; // where you stood when they settled
const clearTo = (s, x, y, los1, room) => room(x, y) && los1(s, x, y);

function isCalm(p) {
  if (GS.time - calmT < 0.25 && GS.time >= calmT) return calm;
  calmT = GS.time;
  calm =
    GS.state === 'play' &&
    p.hp > 0 &&
    !p.ride &&
    !p.trouble &&
    !p.held &&
    !GS.evac &&
    !(GS.horde && !GS.horde.done && GS.nightLive) &&
    !GS.buddies.some(b => b.tgt || b.down > 0 || GS.time - (b.seenT ?? -99) < 3);
  if (calm)
    query(p.x, p.y, HABIT.calm, e => {
      if (!e.dead && !e.dormant && d2(e.x, e.y, p.x, p.y) < HABIT.calm ** 2) calm = false;
    });
  return calm;
}
// the open spots r off you, by how far you can see from them, outward
function views(p, r, room) {
  const L = [];
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * TAU,
      x = p.x + Math.cos(a) * r,
      y = p.y + Math.sin(a) * r;
    if (!room(x, y) || !los(p.x, p.y, x, y)) continue;
    const h = firstSolid(x, y, x + Math.cos(a) * 640, y + Math.sin(a) * 640, 14);
    L.push({ x, y, face: a, v: h ? Math.hypot(h.x - x, h.y - y) : 640 });
  }
  return L.sort((a, b) => b.v - a.v);
}
// something to go through near you: a car (at a door), a bin
function thing(s, p, room, way) {
  let best = null,
    bd = 1e9;
  const tryAt = (o, x, y, face, low) => {
    const d = d2(s.x, s.y, x, y);
    if (d < bd && d2(x, y, p.x, p.y) < (340 * GK) ** 2 && room(x, y) && way(s, x, y)) {
      bd = d;
      best = { o, x, y, face, low };
    }
  };
  for (const c of cars) {
    if (c.gone || c.dead || c.tanker || c.rig || c.looked || d2(c.x, c.y, p.x, p.y) > (420 * GK) ** 2) continue;
    for (const sd of [1, -1]) {
      const a = (c.a || 0) + (sd * Math.PI) / 2;
      for (const off of [27, 33]) tryAt(c, c.x + Math.cos(a) * off, c.y + Math.sin(a) * off, a + Math.PI, 0.6);
    }
  }
  for (const d of GS.decor)
    if (d.kind === 'dumpster' && !d.looked && d2(d.x, d.y, p.x, p.y) < (420 * GK) ** 2)
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2;
        tryAt(d, d.x + Math.cos(a) * 32, d.y + Math.sin(a) * 32, a + Math.PI, 0.75);
      }
  return best;
}
// once a frame, after the jobs are given out (posts.js giveTasks): who, with none, does what they'd do
export function giveHabits(p, room, way) {
  const V = GS.vigil,
    ok = isCalm(p);
  if (V && GS.time > V.end) GS.vigil = null;
  if (at && Math.hypot(p.x - at.x, p.y - at.y) > HABIT.leash) at = null;
  if (!at && ok && (p.stillT || 0) > HABIT.still) at = { x: p.x, y: p.y };
  if (!ok) at = null;
  for (const s of GS.buddies) {
    const T = s.task;
    if (T && T.hab) {
      const who = T.on;
      if (
        !ok ||
        s.tgt ||
        (T.k === 'vigil' ? !GS.vigil : !at || GS.vigil) ||
        (T.end && GS.time > T.end) ||
        (who &&
          (who.down > 0 ||
            who.hp >= (who === p ? S.maxHp : who.max) * 0.97 ||
            d2(who.x, who.y, T.ox, T.oy) > (26 * GK) ** 2))
      ) {
        if (T.o && T.there) T.o.looked = true;
        s.task = null;
        s.slot = null;
        s.habT = GS.time + (T.k === 'vigil' ? 1 : rand(3, 6)); // (and a breather before the next thing)
      } else if (T.k === 'rummage' && T.there) {
        if (!T.end) T.end = GS.time + rand(...HABIT.look);
        if ((T.snd = (T.snd ?? 0.3) - 1 / 60) <= 0) {
          T.snd = rand(0.9, 2.1);
          if (sfx.rummage) sfx.rummage(s.x, s.y);
        }
      }
      continue;
    }
    if (T || !ok || s.down > 0 || s.rush) continue;
    if (GS.vigil) {
      const i = GS.buddies.indexOf(s),
        n = GS.buddies.length;
      const tries = [];
      for (const R of [64, 80, 98])
        for (let k = 0; k < 9; k++) {
          const a = (i / Math.max(2, n)) * TAU + 0.6 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.45;
          tries.push([V.x + Math.cos(a) * R * GK, V.y + Math.sin(a) * R * 0.88 * GK]);
        }
      const q =
        d2(s.x, s.y, V.x, V.y) < (900 * GK) ** 2 &&
        tries.find(
          ([x, y]) =>
            clearTo(s, x, y, way, room) &&
            !GS.buddies.some(
              o => o !== s && o.task && o.task.k === 'vigil' && Math.hypot(o.task.x - x, o.task.y - y) < 34 * GK
            )
        );
      // (no way there: where they stand, turned to them)
      const [x, y] = q || [s.x, s.y];
      s.task = task('vigil', x, y, Math.atan2(V.y - y, V.x - x));
      continue;
    }
    if (!at || GS.time < (s.habT || 0)) continue;
    s.habT = GS.time + rand(1, 2); // (nothing found: they look about again in a moment)
    const free = L =>
      L.find(
        q =>
          way(s, q.x, q.y) &&
          !GS.buddies.some(b => b !== s && b.task && Math.hypot(b.task.x - q.x, b.task.y - q.y) < 50 * GK)
      );
    if (s.tr === 'medic') {
      const hurt = GS.buddies
        .filter(b => b !== s && !(b.down > 0) && b.hp < b.max * 0.85)
        .concat(p.hp < S.maxHp * 0.85 ? [p] : [])
        .sort((a, b) => d2(a.x, a.y, s.x, s.y) - d2(b.x, b.y, s.x, s.y));
      for (const w of hurt) {
        if (Math.hypot(w.vx || 0, w.vy || 0) > 20 || (w.task && !w.task.there)) continue;
        const a0 = Math.atan2(s.y - w.y, s.x - w.x);
        for (let k = 0; k < 7 && !s.task; k++) {
          const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.6,
            x = w.x + Math.cos(a) * 40 * GK,
            y = w.y + Math.sin(a) * 40 * GK;
          if (w === p && Math.abs(angDiff(p.aimA, a)) < 0.6) continue; // (never down in front of your gun)
          if (clearTo(s, x, y, way, room))
            s.task = Object.assign(task('tend', x, y, a + Math.PI), { on: w, ox: w.x, oy: w.y });
        }
        if (s.task) break;
      }
    } else if (s.tr === 'marksman') {
      const v = free(views(p, 128 * GK, room));
      if (v) s.task = task('watch', v.x, v.y, v.face);
    } else if (s.tr === 'scav') {
      const o = thing(s, p, room, way);
      if (o) s.task = Object.assign(task('rummage', o.x, o.y, o.face), { o: o.o, low: o.low });
    } else if (s.tr === 'cop' || s.tr === 'deputy') {
      const v = free(views(p, 96 * GK, room));
      if (v) s.task = task('guard', v.x, v.y, v.face);
    }
  }
}
const task = (k, x, y, face) => ({ k, hab: true, x, y, face, way: [[x, y]], i: 0, there: false, t: 0, best: 1e9 });
// the night took one of you, and they lie here: the others go to them (game/night-flow.js nightCleared)
export function beginVigil() {
  const b =
    (GS.fallen || []).filter(q => q.fellW === GS.wave).pop() ||
    (GS.restAt && GS.restAt.w === GS.wave ? GS.restAt : null); // (where they were put down: turned.js)
  if (!b || !GS.buddies.some(s => !(s.down > 0))) return;
  GS.vigil = { x: b.x, y: b.y, end: GS.time + HABIT.vigil + 4 };
}
