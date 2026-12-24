/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Hollow Hill, the night its graves open (ways-up.js). What digs its way out of a grave digs the ground out from under
// its headstone too: once one has shaken, it only just stands. A few rounds, a good shove or a blast and it goes over,
// onto the grave it stood on. Whoever was half out of that one is under it, and nobody comes out of it again: they have
// to come out of the dark like the rest. So you can go after the hole or after what comes out of it, and ground you've
// cleared stays clear.
// A stone that hasn't shaken stands as firm as ever. Which is which is there to see: it rocked, the earth in front of it
// is broken open, and each round leans it further
import { GS } from '../core/gs.js';
import { GK, TILT } from '../core/scale.js';
import { clamp } from '../core/util.js';
import { TILE, grid, ttype } from '../world/map.js';
import { query } from '../world/nav.js';
import { radarTile } from '../ui/radar.js';
import { sfx } from '../audio/sfx.js';
import { stoneAt } from '../render/decor.js';
import { bleed, chips, dust, shake, sparks } from '../render/effects.js';
import { BLOOD } from '../render/draw-enemies.js';
import { hurtEnemy } from './combat.js';

// hits: how many rounds it takes, a pistol's, and the fewest of anything's (per: what a pistol's does); fall: how long it
// takes to go over (s); slack: how far over it stands once it's loose, and lean: how far the rounds alone get it (0 up,
// 1 lying); reach: a shove's (px, life size); dmg: to who's under it, and so much more a night; wide: how far to each
// side of it, and long: how far out from its foot, it comes down on
export const STONE = {
  hits: [3, 2],
  per: 24,
  fall: 0.5,
  slack: 0.05,
  lean: 0.17,
  reach: 96,
  dmg: [140, 30],
  wide: 17,
  long: 46,
};
const EARTH = [0.22, 0.165, 0.11];
const LIES = 0.94; // (not quite flat: it lies on the earth thrown up)
const live = () => GS.nightLive && !GS.nightDone && GS.state === 'play';
const loose = i => !!(GS.shook && GS.shook.has(i) && ttype[i] === 8);
const at = i => (GS.tombs = GS.tombs || new Map()).get(i);
// whether that one's shut for good (core/update.js: whoever was still to come up out of it)
export const graveShut = i => !!(at(i) && at(i).down);

function start(i) {
  let s = at(i);
  if (!s) GS.tombs.set(i, (s = { i, g: stoneAt(i), k: 0, t: 0, going: false, down: false }));
  return s;
}
function topple(i) {
  const s = start(i);
  if (s.going) return;
  s.going = true;
  s.t = 0;
  sfx.scrape(s.g.x, s.g.y);
  dust(s.g.x, s.g.y + 4, 4, 40, 0.9, 0.7, EARTH);
  chips(s.g.x, s.g.y, 5, [0.36, 0.28, 0.2], 3, 130);
}
// how far over it is, on its way onto its grave: 0 up, 1 lying (render/decor.js drawGrave)
export function stoneOver(i) {
  if (!GS.shook || !GS.shook.has(i)) return 0;
  const s = GS.tombs && GS.tombs.get(i),
    slack = STONE.slack * clamp((GS.time - GS.shook.get(i) - 1) * 2, 0, 1), // (it never quite stood up again)
    lean = slack + (STONE.lean - slack) * (s ? s.k : 0);
  if (!s) return lean;
  return s.going ? lean + (LIES - lean) * clamp(s.t / STONE.fall, 0, 1) ** 2.2 : lean;
}

// ---- what sends it over ----
export function stoneAims(look) {
  if (GS.shook && live())
    for (const i of GS.shook.keys())
      if (loose(i) && !(at(i) && at(i).going)) {
        const g = stoneAt(i);
        look(g.x, g.y, 11, 38);
      }
}
// a round (actors/player-weapons.js): only one that was aimed at it
export function stoneShot(b) {
  if (!GS.shook || b.small || b.ax === undefined || !live()) return false;
  const tx = Math.floor(b.ax / TILE);
  for (const i of GS.shook.keys()) {
    if (!loose(i)) continue;
    const g = stoneAt(i);
    if (Math.abs(b.ax - g.x) > 14 || b.ay > g.y + 8 || b.ay < g.y - 38 * TILT - 6) continue;
    if (Math.hypot(b.x - g.x, b.y - g.y) > 20 || tx < 0) continue;
    const s = start(i);
    if (s.going) return false;
    s.k += clamp((b.dmg || 0) / STONE.per, 1, STONE.hits[0] / STONE.hits[1]) * (b.pellet ? 0.3 : 1) / STONE.hits[0]; // prettier-ignore
    sparks(b.x, b.y - 14 * TILT, [1, 0.9, 0.7], 3, 200, Math.atan2(-b.vy, -b.vx), 1);
    chips(b.x, b.y - 14 * TILT, 3, [0.62, 0.6, 0.56], 3, 190);
    sfx.crunch(g.x, g.y);
    if (s.k >= 0.99) topple(i);
    return true;
  }
  return false;
}
// your shove, facing it (abilities.js landShove): over it goes, whichever side of it you're on
export function stoneShove(x, y, a) {
  if (!GS.shook || !live()) return 0;
  let n = 0;
  for (const i of GS.shook.keys()) {
    if (!loose(i) || (at(i) && at(i).going)) continue;
    const g = stoneAt(i),
      dx = g.x - x,
      dy = g.y - y,
      d = Math.hypot(dx, dy);
    if (d > STONE.reach * GK || (dx * Math.cos(a) + dy * Math.sin(a)) / (d || 1) < 0.5) continue;
    topple(i);
    n++;
  }
  return n;
}
export function stoneBlast(x, y, Rg) {
  if (!GS.shook) return;
  for (const i of GS.shook.keys()) {
    if (!loose(i)) continue;
    const g = stoneAt(i);
    if (Math.hypot(g.x - x, g.y - y) < Rg) GS.later.push({ t: 0.05, fn: () => loose(i) && topple(i) });
  }
}

// ---- down ----
function land(s) {
  const { x, y } = s.g;
  s.down = true;
  grid[s.i] = 0;
  ttype[s.i] = 0;
  GS.flowTile = -1;
  radarTile(s.i);
  (GS.lying = GS.lying || []).push({ stone: true, m: 'grave' + s.g.k, x, y, a: s.g.a, fa: Math.PI / 2, s: s.g.s, id: s.g.id, kerb: s.g.kerb }); // prettier-ignore
  sfx.logDown(x, y + 24, 1);
  sfx.crunch(x, y + 24);
  shake(0.18);
  for (let k = -1; k <= 1; k++) dust(x + k * 13, y + 26, 3, 70, 1.1, 0.8, EARTH);
  chips(x, y + 24, 8, [0.42, 0.34, 0.24], 4, 230);
  query(x, y + 24, 80, e => {
    if (e.dead || e.z > 20 || Math.abs(e.x - x) > STONE.wide || e.y < y - 4 || e.y > y + STONE.long) return;
    bleed(e.x, e.y, 14, 0, 1, 8, BLOOD, 220);
    hurtEnemy(e, STONE.dmg[0] + STONE.dmg[1] * GS.wave, false, 0, 1);
  });
}
export function tickStones(dt) {
  if (!GS.tombs) return;
  for (const s of GS.tombs.values()) {
    if (!s.going || s.down) continue;
    if (ttype[s.i] !== 8)
      s.down = true; // (pulled up from under it: the Gravekeeper, a blast)
    else if ((s.t += dt) >= STONE.fall) land(s);
  }
}
