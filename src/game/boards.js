/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Boards: planks nailed across a gap. The siege night's house has its windows and doors boarded (siege.js), and a
// house's own door (doors.js) holds the dead the same way. The dead that reach a board stop at it and pound on it
// until it gives, and you nail a battered one back by standing still beside it. A board is not a wall: the dead keep
// walking their shortest way to you and pile up against it, and you, your people and your rounds go through.
// A board: { x, y, side (0 N, 1 E, 2 S, 3 W: the way its outside faces), nx, ny, hp, max, broken, hitT, pts? }
// pts: the posts it blocks at, for a board across two tiles; one post at x, y otherwise.
import { BLOW, SWIPE } from '../actors/enemy-shape.js';
import { GS } from '../core/gs.js';
import { GK } from '../core/scale.js';
import { d2, rand } from '../core/util.js';
import { TILE } from '../world/map.js';
import { sfx } from '../audio/sfx.js';
import { chips, floatText, shake } from '../render/effects.js';

export const BAR_R = 21; // a board's reach round each post: it plugs a one-tile gap (the player's siege-night limit)
const PLANK = 12; // how far in front of the planks the dead are held, past their own size
export const postsOf = b => b.pts || [[b.x, b.y]];

// the dead at the boards: held back at each post, and the ones that may pound on it do (pound(e): may this one
// pound). heavy: a boss breaks a board it touches and a brute hits three times as hard; climbOver: a climber goes
// over it. onBreak(b): said when one gives. nail: you can nail them back
// one of the dead at a board or a door, striking at it over and over: true as each blow lands (they stood there with
// their arms hanging while it shook itself to bits). The others, that have no arms to swing, now and then
function poundOn(e) {
  const len = e.type === 'beetle' ? BLOW : SWIPE;
  if (e.type !== 'skitter' && e.type !== 'beetle') {
    if (GS.time < e.swipeT) return false;
    e.swipeT = GS.time + rand(0.3, 0.6);
    return true;
  }
  if (e.lunge > 0) {
    if (e.struck || e.lunge > len * 0.5) return false;
    return (e.struck = true);
  }
  if (GS.time < e.swipeT) return false;
  e.lunge = len;
  e.struck = false;
  e.swS = -(e.swS || 1); // (a brute's one arm, then its other)
  e.swipeT = GS.time + len + rand(0.1, 0.5);
  return false;
}
// how far a board or a door is knocked off its line: a jolt with each blow, dying away (and a rattle for a blast or a car)
export function boardShake(b, amp) {
  if (b.broken) return 0;
  const s = GS.time - (b.knT ?? -9);
  if (s >= 0 && s < 0.28) return Math.sin(s * 60) * amp * 1.6 * (1 - s / 0.28);
  return b.hitT > 0 && !(GS.time - (b.poundT ?? -9) < 0.3) ? Math.sin(GS.time * 60) * amp : 0;
}
export function tickBoards(
  list,
  dt,
  { pound = () => true, rate = 0.5, onBreak = null, heavy = false, climbOver = false, nail = false } = {}
) {
  for (const b of list) {
    b.hitT = Math.max(0, (b.hitT || 0) - dt);
    if (!b.broken) {
      const half = ((b.w || 1) * TILE) / 2, // along the board: the whole gap it spans
        ax = -b.ny,
        ay = b.nx;
      for (const e of GS.enemies) {
        if (e.dead || e.fly || !(e.emerge >= 1) || (climbOver && e.kind === 'climb')) continue;
        const dx = e.x - b.x,
          dy = e.y - b.y,
          u = dx * b.nx + dy * b.ny, // across it: + outside, - inside
          v = dx * ax + dy * ay, // along it
          th = PLANK + e.r;
        if (Math.abs(v) > half + e.r * 0.5 || Math.abs(u) >= th + 4) continue; // not at it
        if (Math.abs(u) < th) {
          const k = (u >= 0 ? th : -th) - u;
          e.x += b.nx * k;
          e.y += b.ny * k;
        } // a plank, not a post: held back on its own side all along the gap, never squeezed round an end
        if (e.dmg > 0 && pound(e)) {
          e.boardT = GS.time; // busy at the board: it stays and pounds, it doesn't look for a way round
          b.hp -= heavy && e.type === 'queen' ? b.hp + 1 : e.dmg * dt * rate * (heavy && e.type === 'beetle' ? 3 : 1);
          b.hitT = 0.25;
          b.poundT = GS.time;
          if (poundOn(e)) {
            b.knT = GS.time;
            chips(b.x + ax * v, b.y + ay * v, 3, [0.42, 0.3, 0.18], 3, 120);
            sfx.dig(b.x, b.y);
          }
        }
      }
    }
    if (!b.broken && b.hp <= 0) {
      b.broken = true;
      b.hp = 0;
      chips(b.x, b.y, 10, [0.42, 0.3, 0.18], 4, 220);
      sfx.dig(b.x, b.y);
      shake(0.05);
      if (onBreak) onBreak(b);
    }
  }
  if (nail) nailBack(list, dt); // (a house's own door, doors.js, isn't: broken, it is gone)
}
// the board you'd nail back from where you are: the nearest battered one in reach, and whether one of the dead is in the
// gap itself (one waiting its turn outside doesn't stop you; one half through does). Null: none in reach
export const NAIL = { reach: 90 * GK, still: 60 * GK, rate: 0.42 };
export function boardAt(list) {
  const P = GS.P;
  if (!P || !(P.hp > 0)) return null;
  let b = null,
    bd = NAIL.reach ** 2;
  for (const q of list) {
    const d = d2(P.x, P.y, q.x, q.y);
    if (d < bd && (q.broken || q.hp < q.max * (q.fix > 0 ? 1 : 0.9))) {
      bd = d;
      b = q;
    }
  }
  if (!b) return null;
  const half = ((b.w || 1) * TILE) / 2,
    jam =
      b.broken &&
      GS.enemies.some(e => {
        if (e.dead || e.fly) return false;
        const dx = e.x - b.x,
          dy = e.y - b.y,
          u = dx * b.nx + dy * b.ny;
        return u < e.r + 4 && u > -PLANK - e.r && Math.abs(dy * b.nx - dx * b.ny) < half + e.r * 0.5;
      });
  return { b, jam, still: Math.hypot(P.vx || 0, P.vy || 0) < NAIL.still };
}
// nailing it back: you, standing still beside it, with none of them in the gap
function nailBack(list, dt) {
  const N = boardAt(list),
    on = N && N.still && !N.jam ? N.b : null;
  for (const b of list) if (b !== on) b.fix = Math.max(0, (b.fix || 0) - dt);
  if (!on) return;
  on.hp = Math.min(on.max, on.hp + on.max * NAIL.rate * dt);
  on.fix = 0.25;
  if (Math.random() < dt * 5) sfx.dig(on.x, on.y);
  if (on.broken && on.hp >= on.max * 0.35) {
    on.broken = false;
    floatText(on.x, on.y - 30, 'Boarded', '#c8e6a0', 13);
  }
}
