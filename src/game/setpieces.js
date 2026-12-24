/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What each place on the road does that no other does. The maps alone made every stop play the same; these are the
// moments that belong to one place:
//  - the quarry: the dead come up out of the pit by the haul ramp, and later over its edge (ways-up.js); and
//    the last shot its crew drilled, to bring down on them there (quarryshot.js)
//  - Mill River bridge: a horde comes along Route 9 from both ends, and the bridge is the only way over
//  - the Starlite Motel: the Fire Chief walks out of the burnt fire station across the road; the pool, and the neon sign
//    that comes down in it (pool.js)
//  - Main Street, St. Mary's and the gas station: the diner, the school bell, the canopy's lights (moments.js)
//  - County Hospital: on the last night the wards empty out, and Patient Zero comes out of the front door
import { GS } from '../core/gs.js';
import { GK } from '../core/scale.js';
import { d2, rand } from '../core/util.js';
import { LAYOUT, TILE, isWall } from '../world/map.js';
import { blockPt, reachPt } from '../world/nav.js';
import { viewH, viewW } from '../render/sprites.js';
import { cam } from './state.js';
import { showStreak } from '../ui/callouts.js';
import { makeEnemy } from '../actors/enemies.js';
import { bossNight, lastNight } from './waves.js';
import { momentsNight } from './moments.js';
import { parkNight } from './truckpark.js';
import { guardNight } from './guardpost.js';
import { oxyNight } from './oxygen.js';
import { hoseReset } from './hose.js';
import { faceNight } from './quarryshot.js';

const inView = (x, y, m = 60) => x > cam.x - m && x < cam.x + viewW + m && y > cam.y - m && y < cam.y + viewH + m;
// where a boss comes from at a place that has a door for it (tiles)
const STAGE = { motel: { chief: [36.5, 35.4] }, hospital: { pz: [29.5, 22.8] } };
export function placeStage(bt) {
  const s = STAGE[LAYOUT] && STAGE[LAYOUT][bt];
  if (!s || !GS.P) return null;
  const x = s[0] * TILE,
    y = s[1] * TILE,
    d = Math.sqrt(d2(x, y, GS.P.x, GS.P.y));
  return d > 300 * GK && d < 1300 && reachPt(x, y) ? [x, y] : null; // too close, or cut off: it comes the usual way
}
// the quarry at night: most of the dead come up out of the pit by the ramp. From its floor to the yard is over half a
// minute's walk, so only some set out from down there: the rest are already on the ramp or at its foot, as near as they
// can be without being seen to appear. How many come that way, and how many of those from the floor: with most of them
// on that one long walk the night came at you in ones and twos, and was the easiest of the second half
export const PIT_WAY = [0.55, 0.12];
export function pitSpot(minD) {
  if (LAYOUT !== 'quarry' || !GS.nightLive || GS.nightDone || Math.random() > PIT_WAY[0]) return null;
  const deep = Math.random() < PIT_WAY[1];
  let best = null,
    bd = 1e9;
  for (let k = 0, n = 0; k < 40 && n < (deep ? 1 : 5); k++) {
    const y = rand(deep ? 39.5 : 33, deep ? 55.5 : 43.5),
      x = deep ? rand(10.5, 50.5) : y < 38 ? rand(28.5, 32.5) : rand(24.5, 36.5),
      X = x * TILE,
      Y = y * TILE,
      d = d2(X, Y, GS.P.x, GS.P.y);
    if (d < minD * minD || blockPt(X, Y) || !reachPt(X, Y) || inView(X, Y)) continue;
    n++;
    if (d < bd) {
      bd = d;
      best = [X, Y];
    }
  }
  return best;
}
// at the start of a night: anything this place does tonight
export function placeNight() {
  if (!GS.RUN || GS.RUN.tut || GS.RUN.practice) return;
  const w = GS.wave;
  momentsNight();
  parkNight();
  guardNight();
  oxyNight();
  hoseReset();
  faceNight();
  if (LAYOUT === 'quarry' && !bossNight(w) && !(GS.RUN.hm && w > 1))
    GS.later.push({
      t: 3.2,
      fn: () => GS.state === 'play' && showStreak('They come out of the pit', 'Most of them come up the ramp', true),
    });
  if (LAYOUT === 'hospital' && lastNight(w)) wardsEmpty();
}
// the last night at County Hospital: what is still inside comes out of the doors, in ones and twos and then all at once
function wardsEmpty() {
  const wings = [
      [12, 8, 13, 14],
      [24, 12, 11, 10],
      [34, 8, 13, 14],
    ],
    floor = [];
  for (const [x0, y0, w, h] of wings)
    for (let y = y0 + 1; y < y0 + h - 1; y++)
      for (let x = x0 + 1; x < x0 + w - 1; x++) {
        const px = (x + 0.5) * TILE,
          py = (y + 0.5) * TILE;
        if (!isWall(x, y) && reachPt(px, py) && d2(px, py, GS.P.x, GS.P.y) > (300 * GK) ** 2) floor.push([px, py]);
      }
  if (floor.length < 6) return;
  let n = 0;
  for (let i = GS.queue.length - 1; i >= 0 && n < 14; i--)
    if (GS.queue[i] === 'skitter') {
      GS.queue.splice(i, 1);
      n++;
    } // they come out of the building instead of out of the dark: no more of them than the night had
  for (let i = 0; i < n * 2; i++)
    GS.later.push({
      t: 2 + i * (i < 6 ? 0.9 : 0.35),
      fn: () => {
        if (GS.state !== 'play' || GS.nightDone) return;
        const [x, y] = floor[(Math.random() * floor.length) | 0],
          z = makeEnemy('skitter', x + rand(-8, 8), y + rand(-8, 8));
        z.emerge = 1;
        z.aw = 6;
        if (Math.random() < 0.35) {
          z.run = true;
          z.sp *= 1.6;
        }
      },
    });
  GS.later.push({
    t: 3.6, // (once he's out: his scene starts at 2.2 and holds everything else still, this too)
    fn: () => GS.state === 'play' && showStreak('The hospital doors open', 'All the dead inside are coming out', true),
  });
}
