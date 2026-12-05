/* Dead Acre · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// A building's dawn: the last dawn at some places you leave on foot, before the road out is marked (route.js: a
// stop's inside; the building is world/buildings.js). Its street door has been locked since the first night, so the
// dead shut in with it are still in there, one room's worth behind each door, standing about in the dark or lying
// among the bodies. You clear it room by room: a room is clear once you have been in it and nothing of theirs is
// left standing in it. They keep to their rooms till they see or hear you (a shut door between: they don't see
// you; a gunshot: the whole building does). When every room is clear, the road out is marked.
import { GS } from '../core/gs.js';
import { GK } from '../core/scale.js';
import { pick, rand } from '../core/util.js';
import { TILE } from '../world/map.js';
import { INSIDE } from '../world/buildings.js';
import { makeEnemy } from '../actors/enemies.js';
import { makeLurker } from './combat.js';
import { dropAmmo } from './state.js';
import { RADIO, radio } from '../audio/radio.js';
import { sfx } from '../audio/sfx.js';
import { floatText } from '../render/effects.js';
import { showStreak } from '../ui/callouts.js';
import { STOPS, stopAt } from './route.js';

// each building's rooms: what's in them (kinds of the dead and how many, lying: of them, playing dead), what's left
// on the shelves, and what it's called on the way past
export const INSIDES = {
  pharmacy: {
    name: 'The pharmacy',
    rooms: {
      shop: { name: 'Shop floor', dead: [4, 5], lying: 1 },
      stock: { name: 'Stockroom', dead: [2, 3], lying: 0, meds: 2, ammo: 1 },
      office: { name: 'Office', dead: [1, 1], lying: 0, meds: 1 },
      back: { name: 'Back room', dead: [2, 2], lying: 1, ammo: 1 },
    },
    start: 'inPharm',
    done: 'inPharmDone',
  },
};

// this dawn is a building's: the last at a stop that has one, and it isn't done yet
export function insideDue() {
  const S = STOPS[stopAt(GS.wave)];
  return !!(
    S &&
    S.inside &&
    INSIDE &&
    INSIDE.id === S.inside &&
    !(GS.inside && GS.inside.id === S.inside && GS.inside.done)
  );
}
const inRect = (r, x, y, m = 0) =>
  x > r.x * TILE + m && x < (r.x + r.w) * TILE - m && y > r.y * TILE + m && y < (r.y + r.h) * TILE - m;
// a spot on a room's floor, clear of its walls
function floorSpot(r) {
  return [(r.x + 1 + Math.random() * (r.w - 2)) * TILE, (r.y + 1 + Math.random() * (r.h - 2)) * TILE];
}

export function startInside(onDone) {
  const I = INSIDE,
    B = INSIDES[I.id];
  GS.inside = { id: I.id, done: false, onDone, rooms: I.rooms.map(r => ({ id: r.id, seen: false, clear: false })) };
  for (const b of GS.doors) if (b.inside) b.locked = false; // the street door: the convoy's crowbar, before you get there
  for (const r of I.rooms) {
    const R = B.rooms[r.id];
    if (!R) continue;
    const n = R.dead[0] + Math.floor(Math.random() * (R.dead[1] - R.dead[0] + 1));
    for (let i = 0; i < n; i++) {
      const [x, y] = floorSpot(r),
        e = i < R.lying ? makeLurker(x, y) : makeEnemy(pick(['skitter', 'skitter', 'skitter', 'mini']), x, y);
      e.emerge = 1;
      e.room = r.id;
      e.run = false;
      e.aw = 0;
      if (!e.lurk) e.a = rand(0, Math.PI * 2);
    }
  }
  radio(RADIO[B.start], null, 2);
  showStreak(B.name, 'Clear it room by room', true);
}

// what's left on a room's shelves, put out when you first step in (it would show through the roof before)
function shelves(r, R) {
  if (!R) return;
  for (let i = 0; i < (R.meds || 0); i++) {
    const [x, y] = floorSpot(r);
    GS.pickups.push({ k: 'hp', v: 25, x, y, vx: 0, vy: 0, t: 0 });
  }
  for (let i = 0; i < (R.ammo || 0); i++) dropAmmo(...floorSpot(r), 1, 0);
}
export const insideLive = () => !!(GS.inside && !GS.inside.done);

// the room you're to clear next: the nearest one not yet clear, rooms you haven't been in first
export function insideGoal() {
  if (!insideLive() || !INSIDE) return null;
  const P = GS.P;
  let best = null,
    bd = 1e18;
  for (const s of GS.inside.rooms) {
    if (s.clear) continue;
    const r = INSIDE.rooms.find(o => o.id === s.id),
      x = (r.x + r.w / 2) * TILE,
      y = (r.y + r.h / 2) * TILE,
      d = (x - P.x) ** 2 + (y - P.y) ** 2 + (s.seen ? 1e7 : 0);
    if (d < bd) {
      bd = d;
      best = { x, y, room: s.id };
    }
  }
  return best;
}

export function tickInside() {
  if (!insideLive() || !INSIDE || !GS.P) return;
  const P = GS.P,
    B = INSIDES[INSIDE.id];
  let left = 0;
  for (const s of GS.inside.rooms) {
    const r = INSIDE.rooms.find(o => o.id === s.id);
    if (!s.seen && inRect(r, P.x, P.y, 12)) {
      s.seen = true;
      shelves(r, B.rooms[s.id]);
    }
    let n = 0;
    for (const e of GS.enemies) if (!e.dead && e.room && inRect(r, e.x, e.y)) n++;
    if (!s.clear && s.seen && !n) {
      s.clear = true;
      const name = B.rooms[s.id] ? B.rooms[s.id].name : s.id;
      floatText((r.x + r.w / 2) * TILE, (r.y + r.h / 2) * TILE - 20 * GK, name + ' clear', '#cfe7c4', 16);
      sfx.ting();
    } else if (s.clear && n) s.clear = false; // one of them wandered back in
    if (!s.clear) left++;
  }
  if (!left) {
    GS.inside.done = true;
    radio(RADIO[B.done], null, 2);
    showStreak(B.name + ' cleared', '', true);
    const f = GS.inside.onDone;
    GS.later.push({ t: 2.5, fn: () => f && f() });
  }
}
