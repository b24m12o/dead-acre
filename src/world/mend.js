/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// A body whose position is no longer a number. One such enemy stopped the whole game: the table the dead are looked up
// in by place (nav.js rebuildHash) has no square for it. So each body's last good place is kept, and one that has gone
// bad is put back there, standing still; the first of each kind says so in the console, with what it was doing
import { GS } from '../core/gs.js';
import { cam } from '../game/state.js';

const MOVES = ['vx', 'vy', 'kx', 'ky', 'tvx', 'tvy'],
  TURNS = ['a', 'aimA', 'bodyA', 'moveA', 'face'],
  bad = v => v !== undefined && v !== null && !Number.isFinite(v),
  told = new Set();
function mend(o, what) {
  if (Number.isFinite(o.x + o.y + (o.vx || 0) + (o.vy || 0) + (o.kx || 0) + (o.ky || 0))) {
    o.okX = o.x;
    o.okY = o.y;
    return true;
  }
  if (!told.has(what)) {
    told.add(what);
    console.warn('A position went bad:', what, o.st, { x: o.x, y: o.y, vx: o.vx, vy: o.vy, kx: o.kx, ky: o.ky });
  }
  for (const k of MOVES) if (bad(o[k])) o[k] = 0;
  for (const k of TURNS) if (bad(o[k])) o[k] = 0;
  if (Number.isFinite(o.x + o.y)) return true;
  if (!Number.isFinite(o.okX)) return false; // (never had a place)
  o.x = o.okX;
  o.y = o.okY;
  return true;
}
// you, the view, and the dead; before the dead are looked up by place
export function mendAll() {
  const P = GS.P;
  mend(P, 'player');
  for (const k in cam)
    if (typeof cam[k] === 'number' && !Number.isFinite(cam[k])) cam[k] = k === 'x' ? P.x : k === 'y' ? P.y : 0;
  for (const e of GS.enemies) if (!e.dead && !mend(e, e.type)) e.dead = true;
}
