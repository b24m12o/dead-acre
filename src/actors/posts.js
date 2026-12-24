/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What your people do while there's a job on, instead of standing in a huddle behind you. They see what needs doing
// and share it out: one pours the fuel while the others hold the garage door, a can lying near is fetched, they stand
// guard by the truck's cab and get in as you climb up the back, the medic goes to whoever is down, and when it's you
// helping someone up, the rest make a ring round you, facing out. A task is a spot, a way there, and what to do on it;
// with nothing to do, they follow you as ever (core/update.js)
import { GK } from '../core/scale.js';
import { GS } from '../core/gs.js';
import { TAU, angDiff, d2, damp, lerp } from '../core/util.js';
import { S } from '../game/state.js';
import { blockPt, collide, firstSolid, los, query } from '../world/nav.js';
import { budLook, buddyShoot } from './backups.js';
import { giveHabits } from './habits.js';
import { boardCab, canHolder, handOver, takeCan, truckWork } from '../game/journey.js';

export const HELP = 90 * GK; // how near you must be to someone down to help them up (backups.js buddyHurt)
const MEDIC = 420 * GK, // how far off the medic goes to someone down
  FETCH = { you: 300, them: 260 }, // a can this near you, and this near one of them, is fetched
  RING = [118 * GK, 92 * GK]; // the ring round you while you help someone up: 2.4 m, or closer where there's no room
let given = '';

const idOf = s => s.id || (s.id = GS.nid++);
const close = (s, r) => {
  let n = false;
  query(s.x, s.y, r, e => {
    if (!e.dead && !(e.emerge < 1) && e.dmg > 0 && d2(e.x, e.y, s.x, s.y) < r * r) n = true;
  });
  return n;
};
// a straight way there as wide as they are
const clear = (s, x, y) => {
  const dx = x - s.x,
    dy = y - s.y,
    l = Math.hypot(dx, dy) || 1,
    ox = (-dy / l) * s.r,
    oy = (dx / l) * s.r;
  return los(s.x, s.y, x, y) && los(s.x + ox, s.y + oy, x + ox, y + oy) && los(s.x - ox, s.y - oy, x - ox, y - oy);
};
const room = (x, y, r = 11 * GK) =>
  !blockPt(x, y) && !blockPt(x + r, y) && !blockPt(x - r, y) && !blockPt(x, y + r) && !blockPt(x, y - r);

// n spots in a ring round a point, spread out, each facing outward, the ones with the longest view first: that is
// where anything would come from
function ring(cx, cy, n) {
  const all = [];
  for (const R of RING)
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU,
        x = cx + Math.cos(a) * R,
        y = cy + Math.sin(a) * R;
      if (!room(x, y) || !los(cx, cy, x, y)) continue;
      const h = firstSolid(x, y, x + Math.cos(a) * 360, y + Math.sin(a) * 360, 12);
      all.push({ k: 'post', x, y, face: a, v: (h ? Math.hypot(h.x - x, h.y - y) : 360) + (R === RING[0] ? 60 : 0) });
    }
  all.sort((p, q) => q.v - p.v);
  const out = [];
  // (as far round from each other as there's room for: with a wall just where the second would stand, it stood beside
  // the first and nobody had your back)
  const g = TAU / Math.max(2, n) - 0.3;
  for (const gap of [g, g * 0.75, g * 0.5, 0.7])
    for (const c of all) if (out.length < n && out.every(o => Math.abs(angDiff(o.face, c.face)) > gap)) out.push(c);
  return out;
}

// where the medic kneels to someone down: at their side, by the hips (they fell back from where they stood), the nearer
// side first; with no room at either, by their feet, from wherever he comes
function bedside(d, med) {
  const f = d._legA ?? d.aim ?? 0,
    c = Math.cos(f),
    n = Math.sin(f),
    x = d.x - c * 20 * GK,
    y = d.y - n * 20 * GK,
    near = (med.x - x) * -n + (med.y - y) * c >= 0 ? 1 : -1;
  for (const k of [near, -near]) {
    const at = { x: x - n * k * 54 * GK, y: y + c * k * 54 * GK, face: f - (k * Math.PI) / 2 };
    if (room(at.x, at.y) && los(x, y, at.x, at.y) && clear(med, at.x, at.y)) return at;
  }
  const a = Math.atan2(med.y - d.y, med.x - d.x);
  return { x: d.x + Math.cos(a) * 46 * GK, y: d.y + Math.sin(a) * 46 * GK, face: a + Math.PI };
}

// what needs doing now: a key for it (the tasks are shared out afresh when it changes) and the spots to fill, the
// most needed first
function work(p, up) {
  if (GS.evac || !up.length || !(p.hp > 0)) return null;
  const down = GS.buddies.filter(b => b.down > 0),
    mine = down.find(b => d2(b.x, b.y, p.x, p.y) < HELP * HELP);
  if (mine) return { key: `ring${idOf(mine)}`, spots: () => ring(mine.x, mine.y, up.length) };
  const med = down.length && up.find(b => b.tr === 'medic');
  if (med) {
    const d = down
      .filter(b => d2(b.x, b.y, med.x, med.y) < MEDIC * MEDIC)
      .sort((a, b) => d2(a.x, a.y, med.x, med.y) - d2(b.x, b.y, med.x, med.y))[0];
    if (d && (med.task || clear(med, d.x, d.y)))
      return {
        key: `medic${idOf(d)}`,
        spots: () => [{ k: 'help', ...bedside(d, med), who: med }],
      };
  }
  const W = truckWork();
  if (!W) return null;
  if (W.k !== 'cans') return W;
  for (const c of W.cans) {
    if (d2(c.x, c.y, p.x, p.y) > FETCH.you ** 2 || d2(c.x, c.y, p.x, p.y) < 60 ** 2) continue; // (at your feet: yours)
    const s = up
      .filter(b => !b.tgt && d2(c.x, c.y, b.x, b.y) < FETCH.them ** 2)
      .sort((a, b) => d2(c.x, c.y, a.x, a.y) - d2(c.x, c.y, b.x, b.y))
      .find(b => (b.task && b.task.can === c) || clear(b, c.x, c.y));
    if (s)
      return {
        key: `can${W.cans.length}${Math.round(c.x)}`,
        spots: () => [{ k: 'can', x: c.x, y: c.y, can: c, who: s }],
      };
  }
  return null;
}
const drop = s => {
  s.task = s.pour = null; // (getting up off their knees: ease, below)
  s.slot = null;
};
// once a frame, before they move: who does what
export function giveTasks(p) {
  const off = GS.truck && GS.truck.climb && !GS.truck.ride, // (you're climbing aboard: everyone to the cab, whatever held them up before)
    up = GS.buddies.filter(b => !(b.down > 0) && (off || !(b.noTask > GS.time))),
    W = work(p, up),
    key = W ? `${W.key}|${up.map(idOf).join()}` : '';
  if (W && key === given && up.some(b => b.task)) return;
  given = key;
  for (const b of GS.buddies) if (b.task && (W || !b.task.hab)) drop(b);
  if (!W) return giveHabits(p, room, clear); // no job: what each does when it's quiet
  const free = up.slice();
  for (const t of W.spots()) {
    if (!free.length) break;
    if (t.k === 'post' && !room(t.x, t.y)) continue;
    const s = t.who || free.reduce((a, b) => (d2(b.x, b.y, t.x, t.y) < d2(a.x, a.y, t.x, t.y) ? b : a)); // (whoever is nearest)
    if (!free.includes(s)) continue;
    free.splice(free.indexOf(s), 1);
    const way = t.way ? t.way(s) : []; // (it may move the spot to their side)
    s.task = { ...t, way: way.concat([[t.x, t.y]]), i: 0, there: false, t: 0, best: 1e9 };
  }
}
// down on their knees at it, or on one to watch, or bent in over something (or someone), or with their head down; and up again
function ease(s, T, dt) {
  const on = k => T && T.there && T.k === k && !close(s, 130 * GK),
    to = (v, w, r) => {
      const q = lerp(s[v] || 0, w, damp(r, dt));
      s[v] = w === 0 && q < 0.004 ? 0 : q;
    };
  if (!T && !s.kneel && !s.low && !s.lean && !s.bow) return;
  to('kneel', on('help') ? 1 : 0, 7);
  to('low', on('watch') ? 1 : 0, T ? 5 : 11);
  to('lean', on('rummage') ? T.low : on('tend') ? 0.4 : 0, 6); // (seeing to someone on their feet: on their own)
  to('bow', on('vigil') ? 1 : 0, 3.5);
}
// one of them at a task this frame. True: that was their frame; false: they follow you as usual
export function doTask(s, p, dt) {
  const T = s.task;
  ease(s, T, dt);
  if (!T) return false;
  // (off to pour the fuel: by way of whoever has the cans, to take them)
  const H = T.k === 'pour' && !T.there ? canHolder(s) : null,
    ha = H ? Math.atan2(s.y - H.y, s.x - H.x) : 0,
    last = !H && T.i >= T.way.length - 1,
    [gx, gy] = H ? [H.x + Math.cos(ha) * 30, H.y + Math.sin(ha) * 30] : T.way[T.i],
    dx = gx - s.x,
    dy = gy - s.y,
    dd = Math.hypot(dx, dy),
    hands = T.k === 'pour' || T.k === 'help' || T.k === 'tend' || T.k === 'rummage' || T.k === 'vigil', // (both hands on it: the gun waits)
    pressed = hands && close(s, 130 * GK); // one of the dead right there: the gun comes first
  T.there = last && (dd < (T.k === 'board' ? 12 : 5) || (T.there && dd < (T.k === 'pour' ? 28 : 14))); // (at the cab's door: whoever is nearest is in. Pouring, they step along to the cans: journey.js)
  if (H) {
    if (dd < 12) {
      handOver(H, s, dt);
      T.best = 1e9;
      T.t = 0;
    }
  } else if (!last && dd < 14) {
    T.i++;
    T.best = 1e9;
    T.t = 0;
  }
  // no nearer for a while: something is in the way, so they come back to you and try again later
  if (T.there || dd < T.best - 3) {
    T.best = dd;
    T.t = 0;
  } else if ((T.t += dt) > 1.6 && H) {
    // (can't get to them: off to the truck without, and whoever has the cans brings them up as they're poured)
    s.noCans = GS.time + 20;
    T.best = 1e9;
    T.t = 0;
  } else if (T.t > 1.6) {
    drop(s);
    s.noTask = GS.time + 5;
    return false;
  }
  const v = T.there || pressed ? 0 : Math.min(S.speed * (T.hab ? 0.62 : 1.15), last ? dd * 6 + 12 : H ? dd * 6 : 1e9), // (in no hurry, when it's quiet)
    acc = damp(9, dt),
    ox = s.x,
    oy = s.y;
  s.cvx = lerp(s.cvx || 0, dd > 0.01 ? (dx / dd) * v : 0, acc);
  s.cvy = lerp(s.cvy || 0, dd > 0.01 ? (dy / dd) * v : 0, acc);
  s.x += s.cvx * dt;
  s.y += s.cvy * dt;
  for (const o of [p, ...GS.buddies]) {
    if (o === s || o.down > 0 || o._climbZ > 0) continue; // (up the ladder, you're not in the way)
    const ex = s.x - o.x,
      ey = s.y - o.y,
      el = Math.hypot(ex, ey) || 1,
      m = 32 * GK;
    if (el < m) {
      s.x += (ex / el) * (m - el) * 0.4;
      s.y += (ey / el) * (m - el) * 0.4;
    }
  } // (round each other, and round you)
  collide(s);
  const spd = Math.hypot(s.x - ox, s.y - oy) / Math.max(dt, 1e-4);
  if (spd > 20 * GK) s.moveA += angDiff(s.moveA, Math.atan2(s.y - oy, s.x - ox)) * damp(10, dt);
  s.strideAmp = lerp(s.strideAmp, Math.min(1, spd / (250 * GK)), damp(10, dt));
  s.stride += (spd * dt) / (76 * GK);
  s.recoil = Math.max(0, (s.recoil || 0) - dt * 40 * GK);
  s.stuckT = s.lostT = 0;
  if (T.there && T.k === 'can') {
    takeCan(T.can, s);
    drop(s);
    return true;
  }
  if (T.there && T.k === 'board') {
    boardCab(s);
    return true;
  }
  if (hands && !pressed) {
    // both hands on the job: the cans on their back on the way, tipped up one by one at the filler (journey.js fuelRun)
    const a = H && dd < 40 ? ha + Math.PI : T.there || (last && dd < 16) ? T.face : s.moveA;
    if (T.k === 'pour' && !T.there) s.pour = null;
    s.tgt = null;
    s.aim += angDiff(s.aim, a) * damp(9, dt);
    s.aimA = s.aim;
    s.bodyA += angDiff(s.bodyA, s.aim) * damp(8, dt);
    return true;
  }
  s.pour = null;
  buddyShoot(s, dt, 1);
  budLook(s, p, dt, spd);
  s.aimA = s.aim;
  s.bodyA += angDiff(s.bodyA, s.aim) * damp(8, dt);
  return true;
}
// one of them is at the filler with a can up, hands free of anything else
export const pourer = () =>
  GS.buddies.find(b => b.task && b.task.k === 'pour' && b.task.there && !(b.down > 0) && !close(b, 130 * GK));
// the medic is down beside this one, working on them
export const tending = d =>
  GS.buddies.find(
    b => b.task && b.task.k === 'help' && b.task.there && b.kneel > 0.5 && d2(b.x, b.y, d.x, d.y) < (70 * GK) ** 2
  );
