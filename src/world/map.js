/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { buildMasonry, isRuin } from '../render/masonry.js';
import { kindOf } from '../render/houses.js';
import { buildEdge } from './edge.js';
import { GROUND, groundMap } from '../render/ground.js';
import { GS } from '../core/gs.js';
import { paintMarks, paintSchool } from './marks.js';
import { TAU, clamp, pick, rand, randi } from '../core/util.js';
import { DLOOK } from '../core/profile.js';
import { gl } from '../render/gl.js';
import { MAXTEX, boxBlur, circ, ell, grad, heightToNormals, rgrad, rr } from '../render/atlas.js';
import { texFromCanvas } from './nav.js';
import { resetWear, setupAtmos } from './wear.js';
import { resetLife } from './life.js';
import { placeVictims } from '../actors/feeding.js';
import { bakeRadar } from '../ui/radar.js';
import { hsh, prepBlocks } from '../render/blocks.js';
import { carHits } from '../render/cars.js';
import { genDecor } from '../render/decor.js';
import { buildCarMap } from './fire.js';
import { BELL_AT, LAYOUTS, PIT, POOL, SPAN, paintLayout } from './layouts.js';
import { placeHatches } from './sewers.js';
import { STOPS } from '../game/route.js';
/* =====================================================================
   Town map
   ===================================================================== */
export const TILE = 40,
  MW = 60,
  MH = 60,
  WW = MW * TILE,
  WH = MH * TILE;
export const grid = new Uint8Array(MW * MH),
  ttype = new Uint8Array(MW * MH);
export const mapA = document.createElement('canvas'),
  mapE = document.createElement('canvas');
let MAPS; // a 3600 px ground map only where the GPU can hold it
export let NM, mapH;
let mapN;
export let MAPREG;
export let texMapA, texMapE, texMapN, trees, barrelSpots, crystals, grassCells;
export let TRAD;
export let isWall;
let SUN;

export let lamps, cars, houses, fires, roofs;
export let ROAD;
export let RX, RY;
export let LAYOUT = '';
export let MARKS_AT = [], // where each place's messages were sprayed, and what was dropped at the school (marks.js)
  SCHOOL_AT = []; // which place's layout this map is, in the campaign (layouts.js); '' for a district's own
export let HELIPAD = null; // the helipad, where a layout has one: the evac lands there
// at a place you leave by truck, the garage it waits in: shut, its roller door on the street side, until the dawn
// you have the fuel for it. { x, y, w, h } in tiles, door: the door's tile indices, tx/ty: where the truck stands
export let GARAGE = null;
let CAR_COLS;
// the garage the truck waits in: 5 × 6 tiles of concrete, on the west side of the place (the drive out is east, across
// all of it), its roller door facing a street, nothing in front of the door. Shut: you can't get in until the dawn
// you leave. Off any street (a map with none near the west), any open ground in front of the door will do
function placeGarage(set, seen, RES, clearOK) {
  const w = 5,
    h = 6,
    soft = i =>
      ttype[i] === 2 || ttype[i] === 3 || ttype[i] === 4 || ttype[i] === 7 || ttype[i] === 8 || ttype[i] === 9; // rubble, trees, crates, burn barrels, headstones, fences: cleared for it
  const cand = [];
  for (let y = 3; y <= MH - h - 7; y++)
    for (let x = 3; x <= MW - w - 4; x++) {
      if (x < 17 && y + h + 4 > 25 && y - 1 < 36) continue; // never on the way in: you arrive at the west edge, mid-height
      let ok = clearOK(x + w / 2, y + h / 2, 9);
      for (let j = -1; j <= h && ok; j++)
        for (let k = -1; k <= w && ok; k++) {
          const i = (y + j) * MW + x + k;
          if ((grid[i] && !soft(i)) || RES[i]) ok = false;
          else if (j >= 0 && j < h && k >= 0 && k < w && (ROAD[i] === 1 || ROAD[i] === 2)) ok = false;
        }
      if (!ok) continue;
      if (houses.some(o => x < o.x + o.w + 1 && x + w + 1 > o.x && y < o.y + o.h + 1 && y + h + 1 > o.y)) continue;
      if (
        lamps.some(
          L =>
            L.bx > (x - 0.5) * TILE &&
            L.bx < (x + w + 0.5) * TILE &&
            L.by > (y - 0.5) * TILE &&
            L.by < (y + h + 0.5) * TILE
        )
      )
        continue;
      let road = 0,
        reach = 0;
      for (let j = h; j < h + 4 && ok; j++)
        for (let k = 1; k <= 3; k++) {
          const i = (y + j) * MW + x + k;
          if (grid[i] && !soft(i)) ok = false;
          else {
            if (seen[i] && !grid[i]) reach++;
            if (ROAD[i] === 1) road++;
          }
        } // the apron in front of the door: open (or only clutter), reachable, a street if there is one
      if (!ok || reach < 3) continue;
      cand.push([x * 1.4 + (road >= 3 ? 0 : 14) + Math.random() * 6, x, y]);
    }
  cand.sort((p, q) => p[0] - q[0]);
  // its walls mustn't cut the apron off: from the middle of the map, with the garage standing and its plot's
  // clutter gone, the tile in front of the door has to be reachable
  const ok2 = (x, y) => {
    const blocked = i => {
        const tx = i % MW,
          ty = (i / MW) | 0;
        if (tx >= x && tx < x + w && ty >= y && ty < y + h) return true;
        if (tx >= x - 1 && tx <= x + w && ty >= y - 1 && ty <= y + h + 3) return !!grid[i] && !soft(i);
        return !!grid[i];
      },
      goal = (y + h) * MW + x + 2,
      vis = new Uint8Array(MW * MH),
      q = [(MH >> 1) * MW + (MW >> 1)];
    vis[q[0]] = 1;
    while (q.length) {
      const c = q.pop();
      if (c === goal) return true;
      for (const n of [c + 1, c - 1, c + MW, c - MW])
        if (n >= 0 && n < MW * MH && !vis[n] && !blocked(n)) {
          vis[n] = 1;
          q.push(n);
        }
    }
    return false;
  };
  const best = cand.slice(0, 40).find(c => ok2(c[1], c[2]));
  if (!best) return;
  const [, x, y] = best,
    door = [];
  for (let j = -1; j <= h + 3; j++)
    for (let k = -1; k <= w; k++) {
      const i = (y + j) * MW + x + k;
      if (grid[i] && soft(i)) {
        const tx = x + k,
          ty = y + j,
          here = o => o.tx !== tx || o.ty !== ty;
        if (ttype[i] === 3) trees = trees.filter(here);
        if (ttype[i] === 4) crystals = crystals.filter(here);
        if (ttype[i] === 7) fires = fires.filter(here);
        grid[i] = 0;
        ttype[i] = 0;
      }
    } // the clutter on its plot and in front of the door goes
  for (let j = 0; j < h; j++)
    for (let k = 0; k < w; k++) {
      RES[(y + j) * MW + x + k] = 1;
      if (j === 0 || k === 0 || k === w - 1 || j === h - 1) {
        set(x + k, y + j, 5);
        if (j === h - 1 && k >= 1 && k <= 3) door.push((y + j) * MW + x + k);
      }
    }
  for (let j = h; j < h + 4; j++) for (let k = 1; k <= 3; k++) RES[(y + j) * MW + x + k] = 1; // nothing set down on the apron (four deep: the truck stands on it)
  houses.push({ x, y, w, h, style: 'store', garage: true });
  GARAGE = { x, y, w, h, door, tx: (x + w / 2) * TILE, ty: (y + 1) * TILE + 160 - 64, open: false };
}
export function generateMap() {
  grid.fill(0);
  ttype.fill(0);
  ROAD.fill(0);
  trees = [];
  barrelSpots = [];
  crystals = [];
  lamps = [];
  cars = [];
  houses = [];
  fires = [];
  roofs = [];
  const D = (GS.RUN && GS.RUN.district) || 'town';
  BELL_AT.on = false;
  SPAN.on = false;
  POOL.on = false;
  LAYOUT = (GS.RUN && (GS.RUN.journey || GS.RUN.hm) && GS.RUN.layout) || ''; // a campaign stop, or the place Horde Mode is fought on
  if (LAYOUT === 'main' && D !== 'town') LAYOUT = ''; // (Main Street is the town's: anywhere else it's that district's own map)
  HELIPAD = null;
  GARAGE = null;
  GS.pits = []; // (the Gravekeeper's open graves: actors/grave-pits.js)
  GS.doors = []; // (a new map: the last one's doors are gone with it. Left, buildDoors would open their sealed doorways' tiles here, wherever they fall: a hole in a wall)
  RX = D === 'town' ? [12, 30, 47] : [];
  RY = D === 'town' ? [13, 30, 46] : D === 'highway' ? [30] : [];
  const underRoof = (x, y) =>
    houses.some(o => !o.open && x >= o.x - 1 && x <= o.x + o.w && y >= o.y - 1 && y <= o.y + o.h); // in a house, or at its door
  const set = (x, y, t) => {
    if (x < 0 || y < 0 || x >= MW || y >= MH) return;
    grid[y * MW + x] = 1;
    ttype[y * MW + x] = t;
  };
  for (let y = 0; y < MH; y++)
    for (let x = 0; x < MW; x++) if (x < 2 || y < 2 || x >= MW - 2 || y >= MH - 2) set(x, y, 1);
  const RES = new Uint8Array(MW * MH); // the big ruin's floor and windows: nothing else is placed on them
  const c0 = MW / 2,
    clearOK = (x, y, r = 7) => Math.hypot(x - c0, y - c0) > r && !RES[Math.floor(y) * MW + Math.floor(x)];
  const free = (x, y) => x > 2 && y > 2 && x < MW - 3 && y < MH - 3 && !grid[y * MW + x] && !RES[y * MW + x];
  // one big open ruin on every map, the house a Siege night is fought in: 11 × 8 (room inside for you, three of your
  // people and the survivors), no roof, solid corners and six windows mid-wall (two on each long side, one on each
  // short), each with clear floor right behind it, so every board can be reached and nailed back from inside
  const bigRuin = () => {
    for (const [w, h] of [
      [11, 8],
      [10, 7],
      [9, 7],
    ]) {
      const fits = [];
      for (let y = 3; y <= MH - 4 - h; y++)
        for (let x = 3; x <= MW - 4 - w; x++) {
          let ok = clearOK(x + w / 2, y + h / 2, 10);
          for (let j = -1; j <= h && ok; j++)
            for (let k = -1; k <= w; k++)
              if (ROAD[(y + j) * MW + x + k] || grid[(y + j) * MW + x + k] || RES[(y + j) * MW + x + k]) {
                ok = false;
                break;
              }
          if (ok && !houses.some(o => x < o.x + o.w + 2 && x + w + 2 > o.x && y < o.y + o.h + 2 && y + h + 2 > o.y))
            fits.push([x, y]);
        } // every place it fits, then one of them at random
      if (!fits.length) continue;
      const [x, y] = pick(fits);
      houses.push({ x, y, w, h, open: true, big: true });
      const gap = (k, j) =>
        j === 0 || j === h - 1 ? k === 3 || k === w - 4 : (k === 0 || k === w - 1) && j === Math.floor(h / 2);
      for (let j = 0; j < h; j++)
        for (let k = 0; k < w; k++) {
          RES[(y + j) * MW + x + k] = 1;
          const edge = j === 0 || j === h - 1 || k === 0 || k === w - 1;
          if (edge && !gap(k, j)) set(x + k, y + j, 5);
          else if (edge) {
            const ox = k === 0 ? -1 : k === w - 1 ? 1 : 0,
              oy = j === 0 ? -1 : j === h - 1 ? 1 : 0;
            RES[(y + j + oy) * MW + x + k + ox] = 1;
          } // a clear step outside each window too
        }
      return;
    }
  };

  const lampAt = (bx, by, hx, hy, lantern) =>
    lamps.push({
      bx,
      by,
      hx,
      hy,
      a: Math.atan2(hy - by, hx - bx),
      broken: Math.random() < 0.22,
      ph: rand(0, 50),
      lantern,
    });
  if (LAYOUTS[LAYOUT])
    LAYOUTS[LAYOUT]({
      D,
      set,
      clear: (x, y) => {
        grid[y * MW + x] = 0;
        ttype[y * MW + x] = 0;
      },
      free,
      clearOK,
      bigRuin,
      lampAt,
      c0,
      CAR_COLS,
      houses,
      cars,
      trees,
      fires,
      crystals,
      roads: (rx, ry) => {
        RX = rx;
        RY = ry;
      },
      helipad: p => (HELIPAD = p),
    });
  // a campaign stop with a layout of its own: the rest of the map (and how it's painted) is the district's
  else if (D === 'town') {
    // street grid: 3-tile asphalt + 1-tile sidewalks
    for (const rx of RX)
      for (let y = 2; y < MH - 2; y++)
        for (let d = -2; d <= 2; d++) {
          const i = y * MW + rx + d;
          ROAD[i] = Math.abs(d) <= 1 ? 1 : Math.max(ROAD[i] === 1 ? 1 : 0, 2);
        }
    for (const ry of RY)
      for (let x = 2; x < MW - 2; x++)
        for (let d = -2; d <= 2; d++) {
          const i = (ry + d) * MW + x;
          ROAD[i] = Math.abs(d) <= 1 ? 1 : ROAD[i] === 1 ? 1 : 2;
        }
    bigRuin();
    // wrecked cars
    for (let i = 0, tries = 0; i < 15 && tries < 400; tries++) {
      const vert = Math.random() < 0.5,
        rc = pick(vert ? RX : RY),
        lane = pick([-1, 1, 0]),
        along = randi(4, MH - 6);
      const x1 = vert ? rc + lane : along,
        y1 = vert ? along : rc + lane,
        x2 = vert ? x1 : x1 + 1,
        y2 = vert ? y1 + 1 : y1;
      if (!free(x1, y1) || !free(x2, y2) || !clearOK(x1, y1, 6) || !clearOK(x2, y2, 6)) continue;
      if (cars.some(c => Math.hypot(c.tx - x1, c.ty - y1) < 5)) continue;
      set(x1, y1, 6);
      set(x2, y2, 6);
      cars.push({
        tx: x1,
        ty: y1,
        x: (x1 + 0.5 + (vert ? 0 : 0.5)) * TILE,
        y: (y1 + 0.5 + (vert ? 0.5 : 0)) * TILE,
        a: (vert ? Math.PI / 2 : 0) + (Math.random() < 0.5 ? Math.PI : 0) + rand(-0.22, 0.22),
        col: pick(CAR_COLS),
        burnt: Math.random() < 0.3,
      });
      i++;
    }
    // ruined houses: brick walls with gaps around a concrete floor
    for (let i = 0, tries = 0; i < 14 && tries < 500; tries++) {
      const w = randi(4, 6),
        h = randi(4, 6),
        x = randi(3, MW - 4 - w),
        y = randi(3, MH - 4 - h);
      let ok = clearOK(x + w / 2, y + h / 2, 10);
      for (let j = -1; j <= h && ok; j++)
        for (let k = -1; k <= w; k++)
          if (ROAD[(y + j) * MW + x + k] || grid[(y + j) * MW + x + k]) {
            ok = false;
            break;
          }
      if (!ok || houses.some(o => x < o.x + o.w + 2 && x + w + 2 > o.x && y < o.y + o.h + 2 && y + h + 2 > o.y))
        continue;
      houses.push({ x, y, w, h });
      const door = randi(0, 3);
      for (let k = 0; k < w; k++)
        for (const [yy, sd] of [
          [y, 0],
          [y + h - 1, 2],
        ]) {
          const gap = sd === door && k === Math.floor(w / 2);
          if (!gap && Math.random() < 0.8) set(x + k, yy, 5);
        }
      for (let j = 1; j < h - 1; j++)
        for (const [xx, sd] of [
          [x, 3],
          [x + w - 1, 1],
        ]) {
          const gap = sd === door && j === Math.floor(h / 2);
          if (!gap && Math.random() < 0.8) set(xx, y + j, 5);
        }
      i++;
    }
    // rubble heaps
    for (let i = 0; i < 16; i++) {
      let x = randi(4, MW - 5),
        y = randi(4, MH - 5);
      if (!clearOK(x, y, 8) || ROAD[y * MW + x] === 1) continue;
      const n = randi(1, 3);
      for (let k = 0; k < n; k++) {
        if (free(x, y) && ROAD[y * MW + x] !== 1) set(x, y, 2);
        x = clamp(x + randi(-1, 1), 3, MW - 4);
        y = clamp(y + randi(-1, 1), 3, MH - 4);
      }
    }
    // chain-link yard fences: the dead lean on them until they give
    for (let i = 0, tries = 0; i < 7 && tries < 400; tries++) {
      const hz = Math.random() < 0.5,
        n = randi(3, 5),
        x = randi(4, MW - 9),
        y = randi(4, MH - 9);
      let ok = clearOK(x, y, 8);
      for (let k = -1; k <= n && ok; k++)
        for (let d = -1; d <= 1; d++) {
          const tx = hz ? x + k : x + d,
            ty = hz ? y + d : y + k;
          if (!free(tx, ty) || ROAD[ty * MW + tx]) {
            ok = false;
            break;
          }
        }
      if (!ok) continue;
      for (let k = 0; k < n; k++) set(hz ? x + k : x, hz ? y : y + k, 9);
      i++;
    }
    // electrical boxes on sidewalks (shootable)
    for (let i = 0, tries = 0; i < 10 && tries < 400; tries++) {
      const x = randi(4, MW - 5),
        y = randi(4, MH - 5);
      if (ROAD[y * MW + x] !== 2 || !free(x, y) || !clearOK(x, y, 6)) continue;
      if (crystals.some(c => Math.hypot(c.tx - x, c.ty - y) < 6)) continue;
      set(x, y, 4);
      crystals.push({
        x: (x + 0.5) * TILE,
        y: (y + 0.5) * TILE,
        tx: x,
        ty: y,
        hue: Math.random() < 0.5 ? 0 : 1,
        alive: true,
        hp: 45,
        flash: 0,
        grow: 1,
        rot: rand(-0.1, 0.1),
        s: rand(0.9, 1.05),
      });
      i++;
    }
    // dead trees in the lots
    for (let i = 0, tries = 0; i < 16 && tries < 300; tries++) {
      const x = randi(4, MW - 5),
        y = randi(4, MH - 5);
      if (!clearOK(x, y, 6) || grid[y * MW + x] || ROAD[y * MW + x] || underRoof(x, y)) continue;
      if (trees.some(t => Math.hypot(t.tx - x, t.ty - y) < 5)) continue;
      set(x, y, 3);
      trees.push({
        tx: x,
        ty: y,
        x: (x + 0.5) * TILE,
        y: (y + 0.5) * TILE,
        v: randi(0, 2),
        rot: rand(0, TAU),
        s: rand(0.85, 1.15),
        fade: 1,
        sway: rand(0, TAU),
      });
      i++;
    }
    // burning barrels (light sources)
    for (let i = 0, tries = 0; i < 7 && tries < 300; tries++) {
      const x = randi(4, MW - 5),
        y = randi(4, MH - 5);
      if (!clearOK(x, y, 5) || !free(x, y) || ROAD[y * MW + x] === 1 || underRoof(x, y)) continue;
      if (fires.some(f => Math.hypot(f.tx - x, f.ty - y) < 9)) continue;
      set(x, y, 7);
      fires.push({ tx: x, ty: y, x: (x + 0.5) * TILE, y: (y + 0.5) * TILE, ph: rand(0, 10) });
      i++;
    }
    // street lamps along every road, alternating sides; some are broken and flicker
    for (const rx of RX)
      for (let y = 5, s = 1; y < MH - 4; y += 7, s = -s) {
        if (RY.some(r => Math.abs(r - y) < 3)) continue;
        const bx = (rx + s * 2 + 0.5) * TILE + s * 12,
          by = (y + 0.5) * TILE;
        lampAt(bx, by, bx - s * 54, by);
      }
    for (const ry of RY)
      for (let x = 5, s = 1; x < MW - 4; x += 7, s = -s) {
        if (RX.some(r => Math.abs(r - x) < 3)) continue;
        const by = (ry + s * 2 + 0.5) * TILE + s * 12,
          bx = (x + 0.5) * TILE;
        lampAt(bx, by, bx, by - s * 54);
      }
  } else if (D === 'highway') {
    // Route 9: a wide highway across the middle, a gas station to the north, farm ruins to the south
    for (let x = 2; x < MW - 2; x++) for (let d = -4; d <= 4; d++) ROAD[(30 + d) * MW + x] = Math.abs(d) <= 3 ? 1 : 2;
    for (let y = 15; y <= 25; y++) for (let x = 10; x <= 36; x++) if (!ROAD[y * MW + x]) ROAD[y * MW + x] = 3;
    const st = { x: 27, y: 16, w: 8, h: 6, style: 'store' };
    houses.push(st);
    for (let y = st.y; y < st.y + st.h; y++) for (let x = st.x; x < st.x + st.w; x++) ROAD[y * MW + x] = 0; // (a shop's floor, not the forecourt's asphalt)
    bigRuin();
    for (let k = 0; k < st.w; k++) {
      set(st.x + k, st.y, 5);
      if (k < 3 || k > 4) set(st.x + k, st.y + st.h - 1, 5);
    }
    for (let j = 1; j < st.h - 1; j++) {
      set(st.x, st.y + j, 5);
      set(st.x + st.w - 1, st.y + j, 5);
    }
    for (const px of [14, 18, 22]) {
      set(px, 20, 4);
      crystals.push({
        x: (px + 0.5) * TILE,
        y: 20.5 * TILE,
        tx: px,
        ty: 20,
        hue: 2,
        alive: true,
        hp: 60,
        flash: 0,
        grow: 1,
        rot: 0,
        s: 1,
      });
    }
    set(26, 19, 4); // the forecourt's breaker box, by the shop's side wall (moments.js: it cuts the canopy's lights)
    crystals.push({
      x: 26.5 * TILE,
      y: 19.5 * TILE,
      tx: 26,
      ty: 19,
      hue: 1,
      alive: true,
      hp: 45,
      flash: 0,
      grow: 1,
      rot: 0,
      s: 1,
    });
    roofs.push({ x: 18.5 * TILE, y: 20.5 * TILE, s: 1, fade: 1, reg: 'gs_roof' });
    for (let x = 12; x <= 25; x += 2)
      if (Math.random() < 0.55) {
        set(x, 17, 6);
        set(x, 18, 6);
        cars.push({
          tx: x,
          ty: 17,
          x: (x + 0.5) * TILE,
          y: 18 * TILE,
          a: Math.PI / 2 + (Math.random() < 0.5 ? Math.PI : 0) + rand(-0.08, 0.08),
          col: pick(CAR_COLS),
          burnt: Math.random() < 0.2,
        });
      }
    for (let i = 0, tries = 0; i < 26 && tries < 600; tries++) {
      const lane = pick([-3, -2, -1, 1, 2, 3]),
        x = randi(3, MW - 6),
        y = 30 + lane,
        truck = Math.random() < 0.12,
        n = truck ? 3 : 2;
      let ok = true;
      for (let k = 0; k < n; k++) if (!free(x + k, y) || (Math.abs(x + k - c0) < 5 && Math.abs(lane) < 3)) ok = false;
      if (!ok || cars.some(c => Math.abs(c.ty - y) < 1 && Math.abs(c.tx - x) < 5)) continue;
      const jack = Math.random() < 0.15 ? rand(0.25, 0.5) * (Math.random() < 0.5 ? -1 : 1) : rand(-0.12, 0.12);
      if (carHits((x + n / 2) * TILE, (y + 0.5) * TILE, (lane < 0 ? Math.PI : 0) + jack, truck)) continue; // a jack-knifed car can't sit across its neighbour in the next lane
      for (let k = 0; k < n; k++) set(x + k, y, 6);
      cars.push({
        tx: x,
        ty: y,
        x: (x + n / 2) * TILE,
        y: (y + 0.5) * TILE,
        a: (lane < 0 ? Math.PI : 0) + jack,
        col: truck ? '#c8c8c0' : pick(CAR_COLS),
        burnt: Math.random() < 0.3,
        truck,
      });
      i++;
    }
    for (let i = 0; i < 6; i++) {
      const x = randi(4, MW - 8),
        y = 30 + pick([-2, 2]);
      let ok = Math.abs(x - c0) > 6;
      for (let k = 0; k < 3; k++) if (!free(x + k, y)) ok = false;
      if (ok) for (let k = 0; k < 3; k++) set(x + k, y, 5);
    }
    for (let i = 0, tries = 0; i < 4 && tries < 300; tries++) {
      const w = randi(4, 6),
        h = randi(4, 5),
        x = randi(4, MW - 5 - w),
        y = randi(38, MH - 5 - h);
      let ok = true;
      for (let j = -1; j <= h && ok; j++)
        for (let k = -1; k <= w; k++)
          if (ROAD[(y + j) * MW + x + k] || grid[(y + j) * MW + x + k]) {
            ok = false;
            break;
          }
      if (!ok || houses.some(o => x < o.x + o.w + 2 && x + w + 2 > o.x && y < o.y + o.h + 2 && y + h + 2 > o.y))
        continue;
      houses.push({ x, y, w, h });
      const door = randi(0, 3);
      for (let k = 0; k < w; k++)
        for (const [yy, sd] of [
          [y, 0],
          [y + h - 1, 2],
        ]) {
          const gap = sd === door && k === Math.floor(w / 2);
          if (!gap && Math.random() < 0.75) set(x + k, yy, 5);
        }
      for (let j = 1; j < h - 1; j++)
        for (const [xx, sd] of [
          [x, 3],
          [x + w - 1, 1],
        ]) {
          const gap = sd === door && j === Math.floor(h / 2);
          if (!gap && Math.random() < 0.75) set(xx, y + j, 5);
        }
      i++;
    }
    for (let i = 0; i < 12; i++) {
      const x = randi(4, MW - 5),
        y = randi(4, MH - 5);
      if (free(x, y) && !ROAD[y * MW + x] && clearOK(x, y, 7)) set(x, y, 2);
    }
    for (let i = 0, tries = 0; i < 6 && tries < 200; tries++) {
      const x = randi(4, MW - 5),
        y = pick([26, 34]);
      if (!free(x, y) || Math.abs(x - c0) < 4 || crystals.some(c => Math.hypot(c.tx - x, c.ty - y) < 7)) continue;
      set(x, y, 4);
      crystals.push({
        x: (x + 0.5) * TILE,
        y: (y + 0.5) * TILE,
        tx: x,
        ty: y,
        hue: 0,
        alive: true,
        hp: 45,
        flash: 0,
        grow: 1,
        rot: 0,
        s: 1,
      });
      i++;
    }
    for (let i = 0, tries = 0; i < 14 && tries < 300; tries++) {
      const x = randi(4, MW - 5),
        y = randi(4, MH - 5);
      if (!free(x, y) || ROAD[y * MW + x] || trees.some(t => Math.hypot(t.tx - x, t.ty - y) < 5)) continue;
      set(x, y, 3);
      trees.push({
        tx: x,
        ty: y,
        x: (x + 0.5) * TILE,
        y: (y + 0.5) * TILE,
        v: randi(0, 2),
        rot: rand(0, TAU),
        s: rand(0.85, 1.15),
        fade: 1,
        sway: rand(0, TAU),
      });
      i++;
    }
    for (let i = 0, tries = 0; i < 5 && tries < 300; tries++) {
      const x = randi(4, MW - 5),
        y = randi(4, MH - 5);
      if (
        !free(x, y) ||
        ROAD[y * MW + x] === 1 ||
        !clearOK(x, y, 6) ||
        fires.some(f => Math.hypot(f.tx - x, f.ty - y) < 10)
      )
        continue;
      set(x, y, 7);
      fires.push({ tx: x, ty: y, x: (x + 0.5) * TILE, y: (y + 0.5) * TILE, ph: rand(0, 10) });
      i++;
    }
    for (let x = 5, k = 0; x < MW - 4; x += 8, k++) {
      const top = k % 2 === 0,
        by = top ? 26.5 * TILE - 14 : 34.5 * TILE + 14;
      lampAt((x + 0.5) * TILE, by, (x + 0.5) * TILE, by + (top ? 60 : -60));
    }
    lampAt(12 * TILE, 15.5 * TILE, 12 * TILE, 15.5 * TILE + 40);
    lampAt(25 * TILE, 15.5 * TILE, 25 * TILE, 15.5 * TILE + 40);
  } else {
    // Hollow Cemetery: gravel paths, rows of graves, crypts, iron fences, a ruined chapel
    for (let x = 2; x < MW - 2; x++)
      for (let d = -1; d <= 1; d++) {
        ROAD[(30 + d) * MW + x] = 4;
        ROAD[x * MW + 30 + d] = 4;
      }
    for (let x = 4; x < MW - 4; x++)
      for (const r of [14, 46]) {
        ROAD[r * MW + x] = 4;
        ROAD[x * MW + r] = 4;
      }
    const ch = { x: 38, y: 36, w: 8, h: 7, style: 'chapel' };
    houses.push(ch);
    bigRuin();
    for (let k = 0; k < ch.w; k++) {
      if (Math.random() < 0.85) set(ch.x + k, ch.y, 5);
      if (k < 3 || k > 4) set(ch.x + k, ch.y + ch.h - 1, 5);
    }
    for (let j = 1; j < ch.h - 1; j++) {
      if (Math.random() < 0.85) set(ch.x, ch.y + j, 5);
      if (Math.random() < 0.85) set(ch.x + ch.w - 1, ch.y + j, 5);
    }
    for (let i = 0, tries = 0; i < 7 && tries < 400; tries++) {
      const w = randi(3, 4),
        h = 3,
        x = randi(4, MW - 5 - w),
        y = randi(4, MH - 5 - h);
      let ok = clearOK(x + w / 2, y + 1, 9);
      for (let j = -1; j <= h && ok; j++)
        for (let k = -1; k <= w; k++)
          if (ROAD[(y + j) * MW + x + k] || grid[(y + j) * MW + x + k]) {
            ok = false;
            break;
          }
      if (!ok || houses.some(o => x < o.x + o.w + 2 && x + w + 2 > o.x && y < o.y + o.h + 2 && y + h + 2 > o.y))
        continue;
      houses.push({ x, y, w, h, style: 'crypt' });
      for (let k = 0; k < w; k++) {
        set(x + k, y, 5);
        if (k !== w >> 1) set(x + k, y + h - 1, 5);
      }
      set(x, y + 1, 5);
      set(x + w - 1, y + 1, 5);
      i++;
    }
    for (const r of [27, 33])
      for (let x = 4; x < MW - 4; x++) {
        if (x % 8 === 2 || x % 8 === 3 || Math.abs(x - 30) < 4) continue;
        if (free(x, r) && !ROAD[r * MW + x]) set(x, r, 9);
        if (free(r, x) && !ROAD[x * MW + r]) set(r, x, 9);
      }
    for (let y = 4; y < MH - 4; y += 3)
      for (let x = 4; x < MW - 4; x += 2) {
        if (!free(x, y) || !clearOK(x, y, 6) || Math.random() > 0.6) continue;
        let near = false;
        for (let j = -1; j <= 1; j++)
          for (let k = -1; k <= 1; k++)
            if (ROAD[(y + j) * MW + x + k] || ttype[(y + j) * MW + x + k] === 5 || ttype[(y + j) * MW + x + k] === 9)
              near = true;
        if (!near) set(x, y, 8);
      }
    for (let i = 0, tries = 0; i < 22 && tries < 400; tries++) {
      const x = randi(4, MW - 5),
        y = randi(4, MH - 5);
      if (!free(x, y) || ROAD[y * MW + x] || !clearOK(x, y, 6) || trees.some(t => Math.hypot(t.tx - x, t.ty - y) < 4))
        continue;
      set(x, y, 3);
      trees.push({
        tx: x,
        ty: y,
        x: (x + 0.5) * TILE,
        y: (y + 0.5) * TILE,
        v: randi(0, 2),
        rot: rand(0, TAU),
        s: rand(0.9, 1.25),
        fade: 1,
        sway: rand(0, TAU),
      });
      i++;
    }
    for (let i = 0, tries = 0; i < 5 && tries < 300; tries++) {
      const x = randi(4, MW - 5),
        y = randi(4, MH - 5);
      if (!free(x, y) || ROAD[y * MW + x] || !clearOK(x, y, 5) || fires.some(f => Math.hypot(f.tx - x, f.ty - y) < 10))
        continue;
      set(x, y, 7);
      fires.push({ tx: x, ty: y, x: (x + 0.5) * TILE, y: (y + 0.5) * TILE, ph: rand(0, 10) });
      i++;
    }
    for (let i = 0, tries = 0; i < 7 && tries < 400; tries++) {
      const x = randi(4, MW - 5),
        y = randi(4, MH - 5);
      let adj = false;
      for (const [ox, oy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
        if (ROAD[(y + oy) * MW + x + ox] === 4) adj = true;
      if (
        !adj ||
        !free(x, y) ||
        ROAD[y * MW + x] ||
        !clearOK(x, y, 6) ||
        crystals.some(c => Math.hypot(c.tx - x, c.ty - y) < 8)
      )
        continue;
      set(x, y, 4);
      crystals.push({
        x: (x + 0.5) * TILE,
        y: (y + 0.5) * TILE,
        tx: x,
        ty: y,
        hue: 0,
        alive: true,
        hp: 45,
        flash: 0,
        grow: 1,
        rot: 0,
        s: 1,
      });
      i++;
    }
    for (let k = 5; k < MW - 4; k += 6) {
      if (Math.abs(k - 30) < 3) continue;
      for (const [bx, by] of [
        [(k + 0.5) * TILE, 28.4 * TILE],
        [(k + 0.5) * TILE, 31.6 * TILE],
        [28.4 * TILE, (k + 0.5) * TILE],
        [31.6 * TILE, (k + 0.5) * TILE],
      ])
        if (Math.random() < 0.7) lampAt(bx, by, bx + 1, by - 16, true);
    }
  }
  const seen = new Uint8Array(MW * MH),
    q = [c0 * MW + c0];
  seen[q[0]] = 1;
  while (q.length) {
    const c = q.pop(),
      x = c % MW,
      y = (c / MW) | 0;
    for (const [ox, oy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = x + ox,
        ny = y + oy;
      if (isWall(nx, ny)) continue;
      const ni = ny * MW + nx;
      if (!seen[ni]) {
        seen[ni] = 1;
        q.push(ni);
      }
    }
  }
  for (let i = 0; i < MW * MH; i++)
    if (!grid[i] && !seen[i]) {
      grid[i] = 1;
      ttype[i] = 2;
    }
  if (
    GS.RUN &&
    GS.RUN.journey &&
    Number.isInteger(GS.RUN.stop) &&
    STOPS[GS.RUN.stop] &&
    STOPS[GS.RUN.stop].leave === 'truck'
  )
    placeGarage(set, seen, RES, clearOK);
  for (let i = 0, tries = 0; i < 9 && tries < 300; tries++) {
    const x = randi(4, MW - 5),
      y = randi(4, MH - 5);
    if (!clearOK(x, y, 4)) continue;
    let ok = true;
    for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) if (isWall(x + k, y + j)) ok = false;
    if (!ok || barrelSpots.some(b => Math.hypot(b.x / TILE - x, b.y / TILE - y) < 5)) continue;
    barrelSpots.push({ x: (x + 0.5) * TILE, y: (y + 0.5) * TILE });
    i++;
  }
  // a car blocks where it is drawn: a jack-knifed one's ends stick out past the row of tiles it was set down on, so
  // every tile whose middle is under the car blocks too. The dead path round it, and the way you're blocked (nav.js)
  // agrees with the way that's walked: no gap that looks open to the pathing but not to you
  for (const c of cars) {
    const hl = (c.truck ? 118 : 78) / 2,
      hw = (c.truck ? 44 : 38) / 2,
      ca = Math.cos(c.a),
      sa = Math.sin(c.a);
    for (let ty = Math.floor((c.y - hl) / TILE) - 1; ty <= Math.floor((c.y + hl) / TILE) + 1; ty++)
      for (let tx = Math.floor((c.x - hl) / TILE) - 1; tx <= Math.floor((c.x + hl) / TILE) + 1; tx++) {
        if (tx < 2 || ty < 2 || tx >= MW - 2 || ty >= MH - 2 || grid[ty * MW + tx]) continue;
        const dx = (tx + 0.5) * TILE - c.x,
          dy = (ty + 0.5) * TILE - c.y;
        if (Math.abs(dx * ca + dy * sa) < hl + 4 && Math.abs(-dx * sa + dy * ca) < hw + 4) set(tx, ty, 6);
      }
  }
  genDecor();
  buildEdge();
  buildCarMap();
  prepBlocks();
  buildMasonry(); // the ruined houses, built (render/masonry.js)
  resetWear();
  resetLife();
  placeVictims(cars.length * 13.7 + (cars[0] ? cars[0].x * 0.013 + cars[0].y * 0.007 : 1)); // (from the place itself: the same place, the same dead)
  setupAtmos();
  bakeMap();
}
let asphaltTileCache;
export function asphaltTile() {
  if (asphaltTileCache) return asphaltTileCache;
  const n = 192,
    cv = document.createElement('canvas');
  cv.width = cv.height = n;
  const cx = cv.getContext('2d', { willReadFrequently: true }),
    img = cx.createImageData(n, n);
  const grids = [
    new Float32Array(4 * 4),
    new Float32Array(12 * 12),
    new Float32Array(32 * 32),
    new Float32Array(96 * 96),
  ];
  for (const g of grids) for (let i = 0; i < g.length; i++) g[i] = Math.random() * 2 - 1;
  const noise = (g, res, x, y) => {
    const fx = (x / n) * res,
      fy = (y / n) * res,
      ix = Math.floor(fx),
      iy = Math.floor(fy),
      tx = fx - ix,
      ty = fy - iy;
    const sm = t => t * t * (3 - 2 * t),
      sx = sm(tx),
      sy = sm(ty),
      at = (xx, yy) => g[(((yy % res) + res) % res) * res + (((xx % res) + res) % res)];
    const a = at(ix, iy) * (1 - sx) + at(ix + 1, iy) * sx,
      b = at(ix, iy + 1) * (1 - sx) + at(ix + 1, iy + 1) * sx;
    return a * (1 - sy) + b * sy;
  };
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4,
        broad = noise(grids[0], 4, x, y),
        mid = noise(grids[1], 12, x, y),
        fine = noise(grids[2], 32, x, y),
        grain = noise(grids[3], 96, x, y),
        speck = (Math.random() - 0.5) * 19;
      const v = clamp(174 + broad * 12 + mid * 12 + fine * 13 + grain * 10 + speck, 118, 235);
      img.data[i] = v * 0.99;
      img.data[i + 1] = v * 1.005;
      img.data[i + 2] = v * 1.035;
      img.data[i + 3] = 255;
    }
  cx.putImageData(img, 0, 0);
  // Aggregates, pale mineral flecks and embedded grit add scale without looking like a repeating dot grid.
  for (let i = 0; i < 1700; i++) {
    const x = rand(0, n),
      y = rand(0, n),
      r = rand(0.18, 0.85),
      v = pick(['rgba(13,15,18,0.50)', 'rgba(166,169,163,0.19)', 'rgba(102,94,82,0.25)', 'rgba(205,204,190,0.11)']);
    cx.fillStyle = v;
    cx.beginPath();
    cx.ellipse(x, y, r * 1.5, r, rand(0, Math.PI), 0, TAU);
    cx.fill();
  }
  // Tile-safe hairline fractures stop short of the boundary to avoid obvious seams.
  for (let i = 0; i < 8; i++) {
    let x = rand(14, n - 14),
      y = rand(14, n - 14),
      ang = rand(0, TAU);
    cx.strokeStyle = 'rgba(18,19,21,0.30)';
    cx.lineWidth = rand(0.3, 0.65);
    cx.beginPath();
    cx.moveTo(x, y);
    for (let j = 0; j < randi(3, 7); j++) {
      ang += rand(-0.65, 0.65);
      x = clamp(x + Math.cos(ang) * rand(2, 6), 5, n - 5);
      y = clamp(y + Math.sin(ang) * rand(2, 6), 5, n - 5);
      cx.lineTo(x, y);
    }
    cx.stroke();
  }
  // Soft oily discoloration beneath the fine grain.
  for (let i = 0; i < 12; i++) {
    const x = rand(0, n),
      y = rand(0, n),
      rx = rand(8, 24),
      ry = rand(3, 12),
      g = cx.createRadialGradient(x, y, 1, x, y, rx);
    g.addColorStop(0, 'rgba(9,12,16,0.18)');
    g.addColorStop(0.7, 'rgba(16,19,22,0.08)');
    g.addColorStop(1, 'rgba(16,19,22,0)');
    cx.fillStyle = g;
    cx.beginPath();
    cx.ellipse(x, y, rx, ry, rand(-0.4, 0.4), 0, Math.PI * 2);
    cx.fill();
  }
  asphaltTileCache = cv;
  return cv;
}

// a ruined house's floor: bare boards, the runs of them butted end to end, some gone to the dark under them; a room or
// two of lino or a carpet rotting on them; soot where it burned, and the wet that came in once the roof was off
// a shop's, a ward's or a classroom's: vinyl tiles in two colours, worn through where people walked, water got in and the
// ceiling came down; a garage's or a shed's, bare concrete with oil on it
function storeFloor(a, o, x, y, w, h) {
  const k = kindOf(o),
    bare = k === 'garage' || k === 'shed',
    [c0, c1] = {
      clinic: [[126, 134, 124], [104, 120, 112]],
      hospital: [[124, 128, 126], [102, 114, 120]],
      school: [[132, 122, 100], [100, 84, 66]],
      gym: [[128, 98, 64], [120, 90, 58]],
      quarry: [[110, 104, 92], [98, 92, 80]],
      office: [[118, 104, 92], [96, 70, 64]],
      bait: [[112, 104, 86], [84, 88, 76]],
    }[k] || [[126, 122, 112], [104, 100, 92]]; // prettier-ignore
  a.save();
  a.beginPath();
  a.rect(x, y, w, h);
  a.clip();
  a.fillStyle = bare ? '#6e6b64' : '#4a4640';
  a.fillRect(x, y, w, h);
  if (bare)
    for (let i = 0; i < 260; i++) {
      a.fillStyle = Math.random() < 0.5 ? 'rgba(150,146,136,0.10)' : 'rgba(30,28,26,0.12)';
      a.fillRect(x + rand(0, w), y + rand(0, h), rand(1, 14), rand(1, 8));
    }
  else if (k === 'gym')
    for (let j = 0; j * 5 < h; j++)
      for (let p = x - rand(0, 60); p < x + w; ) {
        // boards, varnished, the court's lines on them
        const l = rand(40, 90),
          v = rand(-10, 10);
        a.fillStyle = `rgb(${c0[0] + v},${c0[1] + v},${c0[2] + v * 0.8})`;
        a.fillRect(p, y + j * 5, l - 0.6, 4.5);
        p += l;
      }
  else {
    const S = 13;
    for (let j = 0; j * S < h; j++)
      for (let i = 0; i * S < w; i++) {
        if (Math.random() < 0.03) continue; // (come up: the glue under it)
        const c = (i + j) & 1 ? c1 : c0,
          v = rand(-7, 7);
        a.fillStyle = `rgb(${c[0] + v},${c[1] + v},${c[2] + v})`;
        a.fillRect(x + i * S, y + j * S, S - 0.6, S - 0.6);
      }
  }
  if (k === 'gym') {
    a.strokeStyle = 'rgba(196,190,170,0.5)';
    a.lineWidth = 2.4;
    a.strokeRect(x + 34, y + 34, w - 68, h - 68);
    a.beginPath();
    a.moveTo(x + w / 2, y + 34);
    a.lineTo(x + w / 2, y + h - 34);
    a.stroke();
    circ(a, x + w / 2, y + h / 2, 44);
    a.stroke();
    for (const s of [-1, 1]) {
      a.beginPath();
      a.arc(
        x + w / 2 + s * (w / 2 - 34),
        y + h / 2,
        74,
        s > 0 ? Math.PI / 2 : -Math.PI / 2,
        s > 0 ? Math.PI * 1.5 : Math.PI / 2
      );
      a.stroke();
    }
  }
  for (let i = Math.round((w * h) / 9000); i--; ) {
    const px = x + rand(0, w),
      py = y + rand(0, h),
      r = rand(22, 80),
      d = bare && Math.random() < 0.5 ? '10,9,9' : Math.random() < 0.6 ? '24,20,16' : '52,44,32';
    a.fillStyle = rgrad(a, px, py, r, [
      [0, `rgba(${d},${rand(0.25, 0.6).toFixed(2)})`],
      [0.7, `rgba(${d},0.16)`],
      [1, `rgba(${d},0)`],
    ]);
    a.fillRect(px - r, py - r, r * 2, r * 2);
  }
  // papers, broken ceiling tile, splinters
  for (let i = Math.round((w * h) / 2600); i--; ) {
    a.save();
    a.translate(x + rand(8, w - 8), y + rand(8, h - 8));
    a.rotate(rand(0, 3));
    a.globalAlpha = rand(0.4, 0.85);
    a.fillStyle = pick(
      bare ? ['#4c463e', '#3a3630', '#6e5a40'] : ['#a8a498', '#8e8a7e', '#5e564a', '#b2aea2', '#6a5a44']
    );
    a.fillRect(-rand(2, 5), -rand(1, 4), rand(3, 9), rand(2, 7));
    a.restore();
  }
  // darker along the foot of the walls (but the near one: you look over it, and in through its doors)
  for (const [ax, ay, bx, by, rx, ry, rw, rh] of [
    [x + 15, 0, x + 42, 0, x, y, 42, h],
    [x + w - 15, 0, x + w - 42, 0, x + w - 42, y, 42, h],
    [0, y + 15, 0, y + 46, x, y, w, 46],
  ]) {
    const g = a.createLinearGradient(ax, ay, bx, by);
    g.addColorStop(0, 'rgba(12,11,10,0.5)');
    g.addColorStop(1, 'rgba(12,11,10,0)');
    a.fillStyle = g;
    a.fillRect(rx, ry, rw, rh);
  }
  a.restore();
}
function ruinFloor(a, o, x, y, w, h) {
  a.save();
  a.beginPath();
  a.rect(x, y, w, h);
  a.clip();
  const B = 6.4;
  for (let j = 0; j * B < h; j++) {
    let p = x - rand(0, 60);
    while (p < x + w) {
      const l = rand(46, 110),
        v = rand(-13, 13),
        gone = Math.random() < 0.035;
      a.fillStyle = gone ? '#15120f' : `rgb(${96 + v},${80 + v * 0.92},${62 + v * 0.8})`;
      a.fillRect(p, y + j * B, l - 0.8, B - 0.7);
      if (!gone) {
        a.fillStyle = 'rgba(30,24,18,0.22)';
        for (let k = 0; k < 3; k++)
          a.fillRect(p + rand(0, l * 0.6), y + j * B + rand(0.6, B - 1.6), rand(8, l * 0.4), 0.7);
        a.fillStyle = 'rgba(20,16,12,0.7)';
        for (const q of [2, l - 3]) a.fillRect(p + q, y + j * B + 1.4, 0.9, 0.9);
      }
      p += l;
    }
  }
  // lino: a room of it, checked, curling at the edges
  const room = (rx, ry, rw, rh) => {
    if (Math.random() < 0.5) {
      const c = pick([
        ['#8d8a7c', '#5f6660'],
        ['#93866f', '#6e4c3e'],
        ['#7f8a88', '#4f5a5c'],
      ]);
      for (let j = 0; j * 13 < rh; j++)
        for (let i = 0; i * 13 < rw; i++) {
          if (Math.random() < 0.09) continue;
          a.fillStyle = c[(i + j) & 1];
          a.globalAlpha = rand(0.72, 0.92);
          a.fillRect(rx + i * 13, ry + j * 13, 12.6, 12.6);
        }
    } else {
      a.fillStyle = pick(['#5a3a34', '#3f4a42', '#54483a']);
      a.globalAlpha = 0.85;
      a.fillRect(rx, ry, rw, rh);
      a.globalAlpha = 0.5;
      a.strokeStyle = '#8c7a58';
      a.lineWidth = 2;
      a.strokeRect(rx + 5, ry + 5, rw - 10, rh - 10);
      a.strokeRect(rx + 10, ry + 10, rw - 20, rh - 20);
    }
    a.globalAlpha = 1;
  };
  if (w > 150 && h > 150) {
    const rw = 13 * randi(5, 7),
      rh = 13 * randi(4, 6);
    room(x + rand(42, w - rw - 42), y + rand(42, h - rh - 42), rw, rh);
  }
  for (let k = 0; k < 6; k++) {
    const px = x + rand(0, w),
      py = y + rand(0, h),
      r = rand(26, 78),
      d = Math.random() < 0.6 ? '16,12,10' : '40,44,34';
    a.fillStyle = rgrad(a, px, py, r, [
      [0, `rgba(${d},0.62)`],
      [0.6, `rgba(${d},0.3)`],
      [1, `rgba(${d},0)`],
    ]);
    a.fillRect(px - r, py - r, r * 2, r * 2);
  }
  for (let k = 0; k < (w * h) / 900; k++) {
    a.save();
    a.translate(x + rand(4, w - 4), y + rand(4, h - 4));
    a.rotate(rand(0, 6.3));
    a.fillStyle = pick(['#8d8474', '#a79c88', '#6c4334', '#4d423a', '#b8ae9a']);
    a.fillRect(0, 0, rand(1.4, 6), rand(1, 3.4));
    a.restore();
  }
  a.restore();
}
function bakeMap() {
  const a = mapA.getContext('2d', { willReadFrequently: true }),
    e = mapE.getContext('2d'),
    h = mapH.getContext('2d', { willReadFrequently: true });
  a.setTransform(MAPS, 0, 0, MAPS, 0, 0);
  e.setTransform(1, 0, 0, 1, 0, 0);
  e.clearRect(0, 0, WW, WH);
  h.setTransform(1, 0, 0, 1, 0, 0);
  h.fillStyle = '#000';
  h.fillRect(0, 0, NM, NM);
  h.setTransform(NM / WW, 0, 0, NM / WW, 0, 0);
  const D = (GS.RUN && GS.RUN.district) || 'town',
    DT = DLOOK[D];
  a.fillStyle = DT.ground;
  a.fillRect(0, 0, WW, WH);
  const tones = DT.tones;
  for (let i = 0; i < 200; i++) {
    const x = rand(0, WW),
      y = rand(0, WH),
      r = rand(70, 220);
    a.fillStyle = rgrad(a, x, y, r, [
      [0, pick(tones)],
      [1, 'rgba(0,0,0,0)'],
    ]);
    a.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < (GROUND.on ? 0 : 2200); i++) {
    const x = rand(0, WW),
      y = rand(0, WH),
      l = rand(4, 9),
      g = rand(-0.6, 0.6) - Math.PI / 2;
    a.strokeStyle = Math.random() < 0.5 ? DT.weeds[0] : DT.weeds[1];
    a.lineWidth = 1.4;
    a.beginPath();
    a.moveTo(x, y);
    a.lineTo(x + Math.cos(g) * l, y + Math.sin(g) * l);
    a.stroke();
  }
  // house floors
  for (const o of houses) {
    const x = o.x * TILE,
      y = o.y * TILE,
      w = o.w * TILE,
      hh = o.h * TILE;
    a.fillStyle =
      o.style === 'crypt' ? '#5a5652' : o.style === 'chapel' ? '#7a746a' : o.style === 'store' ? '#b8b4aa' : '#8e897c';
    a.fillRect(x, y, w, hh);
    if (!o.style && GROUND.on) {
      ruinFloor(a, o, x, y, w, hh);
      continue;
    }
    if (o.style === 'store' && GROUND.on) {
      storeFloor(a, o, x, y, w, hh);
      continue;
    }
    a.strokeStyle = 'rgba(60,56,50,0.45)';
    a.lineWidth = 1.2;
    for (let k = x; k <= x + w; k += 20) {
      a.beginPath();
      a.moveTo(k, y);
      a.lineTo(k, y + hh);
      a.stroke();
    }
    for (let k = y; k <= y + hh; k += 20) {
      a.beginPath();
      a.moveTo(x, k);
      a.lineTo(x + w, k);
      a.stroke();
    }
    for (let k = 0; k < 4; k++) {
      const px = x + rand(0, w),
        py = y + rand(0, hh),
        r = rand(30, 70);
      a.fillStyle = rgrad(a, px, py, r, [
        [0, 'rgba(30,26,22,0.7)'],
        [1, 'rgba(30,26,22,0)'],
      ]);
      a.fillRect(px - r, py - r, r * 2, r * 2);
    }
    for (let k = 0; k < 40; k++) {
      a.fillStyle = pick(['#6a645a', '#a49e90', '#5a4030', '#3a3430']);
      a.save();
      a.translate(x + rand(8, w - 8), y + rand(8, hh - 8));
      a.rotate(rand(0, 3));
      a.fillRect(-rand(2, 7), -rand(1, 3), rand(4, 14), rand(2, 5));
      a.restore();
    }
  }
  // sidewalks and asphalt
  for (let ty = 0; ty < MH; ty++)
    for (let tx = 0; tx < MW; tx++) {
      const r = ROAD[ty * MW + tx],
        x = tx * TILE,
        y = ty * TILE;
      if (!r) continue;
      if (r === 2) {
        // old concrete slabs: each pour a slightly different grey, weathered, stained, a few cracked, the joints worn dark
        for (let sy = 0; sy < 2; sy++)
          for (let sx = 0; sx < 2; sx++) {
            const px = x + (sx * TILE) / 2,
              py = y + (sy * TILE) / 2,
              S = TILE / 2,
              v = rand(-9, 9),
              b = 128 + v;
            a.fillStyle = `rgb(${b},${b - 4},${b - 11})`;
            a.fillRect(px, py, S, S);
            for (let k = 0; k < (GROUND.on ? 0 : 7); k++) {
              // (blots, for want of a surface: the concrete has its own now, render/ground.js)
              a.fillStyle = `rgba(${Math.random() < 0.6 ? '40,36,30' : '170,164,150'},${rand(0.05, 0.14)})`;
              ell(a, px + rand(2, S - 2), py + rand(2, S - 2), rand(1.5, 6), rand(1, 4), rand(0, 3));
              a.fill();
            }
            if (Math.random() < (GROUND.on ? 0.05 : 0.18)) {
              a.fillStyle = `rgba(30,26,20,${rand(0.12, 0.28)})`;
              ell(a, px + rand(5, S - 5), py + rand(5, S - 5), rand(3, 7), rand(2, 5), rand(0, 3));
              a.fill();
            } // an old stain
            if (Math.random() < 0.12) {
              a.strokeStyle = 'rgba(40,36,30,0.55)';
              a.lineWidth = 0.7;
              a.beginPath();
              let cx = px + rand(0, S),
                cy = py;
              a.moveTo(cx, cy);
              for (let k = 0; k < 4; k++) {
                cx += rand(-4, 4);
                cy += S / 4;
                a.lineTo(cx, cy);
              }
              a.stroke();
            } // a crack
            for (let k = 0; k < (GROUND.on ? 0 : 30); k++) {
              a.fillStyle = Math.random() < 0.5 ? 'rgba(60,56,50,0.25)' : 'rgba(190,184,170,0.2)';
              a.fillRect(px + rand(0, S), py + rand(0, S), 0.8, 0.8);
            }
          }
        a.strokeStyle = 'rgba(52,48,42,0.5)';
        a.lineWidth = 1.1;
        a.strokeRect(x + 0.5, y + 0.5, TILE / 2, TILE / 2);
        a.strokeRect(x + TILE / 2, y + TILE / 2, TILE / 2, TILE / 2);
        h.fillStyle = 'rgb(40,25,0)';
        h.fillRect(x, y, TILE, TILE);
      } else if (r === 3) {
        a.fillStyle = '#4c4d50';
        a.fillRect(x, y, TILE, TILE);
        a.fillStyle = 'rgba(220,216,200,0.55)';
        if (ty >= 17 && ty <= 19) a.fillRect(x, y, 2, TILE);
      } else if (r === 4) {
        a.fillStyle = '#7a7364';
        a.fillRect(x, y, TILE, TILE);
        for (let k = 0; k < (GROUND.on ? 0 : 150); k++) {
          const v = randi(70, 150);
          a.fillStyle = `rgba(${v},${v - 6},${v - 16},${rand(0.4, 0.8)})`;
          ell(a, x + rand(0, TILE), y + rand(0, TILE), rand(0.5, 1.4), rand(0.4, 1.1), rand(0, 3));
          a.fill();
        }
        for (let k = 0; k < 3; k++) {
          a.fillStyle = 'rgba(40,36,28,0.18)';
          ell(a, x + rand(0, TILE), y + rand(0, TILE), rand(4, 10), rand(3, 7), rand(0, 3));
          a.fill();
        }
      } // packed gravel: many small stones of mixed grey and tan, trodden darker in patches
      else {
        a.fillStyle = '#56575a';
        a.fillRect(x, y, TILE, TILE);
      }
    }
  for (let i = 0; i < (GROUND.on ? 0 : 9000); i++) {
    const tx = randi(0, MW - 1),
      ty = randi(0, MH - 1);
    if (ROAD[ty * MW + tx] !== 1) continue;
    a.fillStyle = Math.random() < 0.5 ? 'rgba(30,30,32,0.5)' : 'rgba(120,120,118,0.4)';
    a.fillRect(tx * TILE + rand(0, TILE), ty * TILE + rand(0, TILE), rand(1, 2.4), rand(1, 2.4));
  }
  // High-frequency asphalt aggregate is clipped only to roadway tiles. Curbs, lane paint, tire skids, puddles and decals remain on top.
  if (!GROUND.on) {
    const pat = a.createPattern(asphaltTile(), 'repeat');
    if (pat) {
      a.save();
      a.beginPath();
      for (let ty = 0; ty < MH; ty++)
        for (let tx = 0; tx < MW; tx++) {
          const rr0 = ROAD[ty * MW + tx];
          if (rr0 === 1 || rr0 === 3) a.rect(tx * TILE, ty * TILE, TILE, TILE);
        }
      a.clip();
      a.globalAlpha = 0.58;
      a.globalCompositeOperation = 'multiply';
      a.fillStyle = pat;
      a.fillRect(0, 0, WW, WH);
      a.globalCompositeOperation = 'source-over';
      a.globalAlpha = 1;
      a.restore();
    }
  }
  // curbs
  a.strokeStyle = '#c8c4b8';
  a.lineWidth = 2.4;
  for (let ty = 0; ty < MH; ty++)
    for (let tx = 0; tx < MW; tx++) {
      if (ROAD[ty * MW + tx] !== 2) continue;
      const x = tx * TILE,
        y = ty * TILE;
      for (const [ox, oy, x0, y0, x1, y1] of [
        [1, 0, TILE, 0, TILE, TILE],
        [-1, 0, 0, 0, 0, TILE],
        [0, 1, 0, TILE, TILE, TILE],
        [0, -1, 0, 0, TILE, 0],
      ])
        if (ROAD[(ty + oy) * MW + tx + ox] === 1) {
          a.beginPath();
          a.moveTo(x + x0, y + y0);
          a.lineTo(x + x1, y + y1);
          a.stroke();
        }
    }
  // lane markings (they run on off the edge, as the road does: edge.js)
  const inter = (v, list) => list.some(r => Math.abs(r - v) <= 2),
    painted = LAYOUT !== 'quarry'; // the quarry's haul road is gravel: no paint on it
  if (!painted) a.globalAlpha = 0;
  a.lineWidth = 3;
  a.setLineDash([26, 22]);
  a.strokeStyle = 'rgba(214,176,70,0.75)';
  for (const rx of RX) {
    let y0 = null;
    for (let y = 0; y <= MH; y++) {
      const blocked = y === MH || inter(y, RY);
      if (!blocked && y0 === null) y0 = y;
      if (blocked && y0 !== null) {
        a.beginPath();
        a.moveTo((rx + 0.5) * TILE, y0 * TILE);
        a.lineTo((rx + 0.5) * TILE, y * TILE);
        a.stroke();
        y0 = null;
      }
    }
  }
  for (const ry of RY) {
    let x0 = null;
    for (let x = 0; x <= MW; x++) {
      const blocked = x === MW || inter(x, RX);
      if (!blocked && x0 === null) x0 = x;
      if (blocked && x0 !== null) {
        a.beginPath();
        a.moveTo(x0 * TILE, (ry + 0.5) * TILE);
        a.lineTo(x * TILE, (ry + 0.5) * TILE);
        a.stroke();
        x0 = null;
      }
    }
  }
  a.setLineDash([]);
  a.globalAlpha = 1;
  if (D === 'highway' && painted) {
    a.lineWidth = 3;
    a.strokeStyle = 'rgba(230,226,214,0.7)';
    a.setLineDash([30, 26]);
    for (const off of [-1.5, 1.5, -2.5, 2.5]) {
      if (Math.abs(off) > 2) continue;
      a.beginPath();
      a.moveTo(0, (30.5 + off) * TILE);
      a.lineTo(WW, (30.5 + off) * TILE);
      a.stroke();
    }
    a.setLineDash([]);
    a.strokeStyle = 'rgba(230,226,214,0.75)';
    a.lineWidth = 2.5;
    for (const yy of [26.98, 34.02]) {
      a.beginPath();
      a.moveTo(0, yy * TILE);
      a.lineTo(WW, yy * TILE);
      a.stroke();
    }
    a.strokeStyle = 'rgba(214,176,70,0.85)';
    a.lineWidth = 2.5;
    for (const yy of [30.4, 30.6]) {
      a.beginPath();
      a.moveTo(0, yy * TILE);
      a.lineTo(WW, yy * TILE);
      a.stroke();
    }
    for (let i = 0; i < 40; i++) {
      const x = rand(3 * TILE, WW - 3 * TILE),
        y = rand(27 * TILE, 34 * TILE);
      a.strokeStyle = 'rgba(20,20,22,0.45)';
      a.lineWidth = rand(6, 9);
      a.beginPath();
      a.moveTo(x, y);
      a.lineTo(x + rand(60, 160), y + rand(-10, 10));
      a.stroke();
    }
    // every wreck on the road tells how it got there: tyre streaks back along its lane (swerving on the ones that
    // jack-knifed), fuel and oil soaked into the asphalt under it, a spray of glass off the front, bits of trim, and a
    // black blister of scorch round the ones that burned
    for (const c of cars) {
      if (c.y < 26 * TILE || c.y > 35 * TILE) continue;
      const ca = Math.cos(c.a),
        sa = Math.sin(c.a),
        L = c.truck ? 76 : 50,
        lane = Math.abs(Math.sin(c.a)) < 0.6 ? (Math.cos(c.a) > 0 ? 0 : Math.PI) : c.a,
        jack = Math.abs(Math.sin(c.a - lane)),
        len = rand(140, 340) * (c.truck ? 1.3 : 1),
        bx = c.x - ca * L * 0.45,
        by = c.y - sa * L * 0.45,
        lx = Math.cos(lane),
        ly = Math.sin(lane),
        sw = (jack > 0.15 ? 1 : rand(-0.3, 0.3)) * rand(18, 40) * (Math.sin(c.a - lane) < 0 ? -1 : 1);
      if (Math.random() < 0.8)
        for (const off of [-11, 11]) {
          const ox = -sa * off,
            oy = ca * off;
          a.strokeStyle = `rgba(14,14,15,${rand(0.28, 0.42)})`;
          a.lineWidth = rand(4.5, 6);
          a.lineCap = 'round';
          a.beginPath();
          a.moveTo(bx + ox, by + oy);
          a.quadraticCurveTo(
            bx + ox - lx * len * 0.5 - ly * sw,
            by + oy - ly * len * 0.5 + lx * sw,
            bx - ox * 0.4 - lx * len,
            by - oy * 0.4 - ly * len
          );
          a.stroke();
        }
      {
        const g = a.createRadialGradient(c.x, c.y, 2, c.x, c.y, L * 0.8);
        g.addColorStop(0, 'rgba(8,8,10,0.5)');
        g.addColorStop(0.6, 'rgba(14,12,14,0.28)');
        g.addColorStop(1, 'rgba(14,12,14,0)');
        a.fillStyle = g;
        a.beginPath();
        a.ellipse(c.x + rand(-8, 8), c.y + rand(-6, 6), L * 0.8, L * 0.55, c.a, 0, TAU);
        a.fill();
      }
      if (c.burnt) {
        const g = a.createRadialGradient(c.x, c.y, L * 0.3, c.x, c.y, L * 1.25);
        g.addColorStop(0, 'rgba(6,5,5,0.6)');
        g.addColorStop(0.7, 'rgba(14,10,8,0.25)');
        g.addColorStop(1, 'rgba(14,10,8,0)');
        a.fillStyle = g;
        a.beginPath();
        a.arc(c.x, c.y, L * 1.25, 0, TAU);
        a.fill();
      }
      const fx = c.x + ca * L * 0.55,
        fy = c.y + sa * L * 0.55;
      for (let i = 0; i < 46; i++) {
        const d = Math.pow(Math.random(), 0.7) * 70,
          t = c.a + rand(-1.1, 1.1);
        a.fillStyle = Math.random() < 0.6 ? 'rgba(200,215,220,0.5)' : 'rgba(120,140,150,0.45)';
        a.fillRect(fx + Math.cos(t) * d, fy + Math.sin(t) * d, rand(1, 2.4), rand(1, 2.2));
      } // safety glass, crumbled to little cubes
      for (let i = 0; i < randi(1, 3); i++) {
        const t = c.a + rand(-1.4, 1.4),
          d = rand(40, 110);
        a.save();
        a.translate(fx + Math.cos(t) * d, fy + Math.sin(t) * d);
        a.rotate(rand(0, TAU));
        a.fillStyle = Math.random() < 0.5 ? 'rgba(30,30,32,0.85)' : 'rgba(110,108,104,0.8)';
        rr(a, -rand(6, 12), -2, rand(12, 24), rand(3, 5), 1.5);
        a.fill();
        a.restore();
      } // a bumper end, a strip of trim
    }
    a.lineCap = 'butt';
    a.save();
    if (LAYOUT && LAYOUT !== 'gas') a.globalAlpha = 0; // the gas station's own forecourt
    a.translate(18.5 * TILE, 24.3 * TILE);
    a.font = '900 30px Kanit, sans-serif';
    a.textAlign = 'center';
    a.fillStyle = 'rgba(232,228,214,0.5)';
    a.fillText('NO FUEL', 0, 0);
    a.restore();
  }
  if (D === 'cemetery') {
    for (let i = 0; i < MW * MH; i++) {
      if (ttype[i] !== 8 || LAYOUT === 'hospital') continue;
      const tx = i % MW,
        ty = (i / MW) | 0,
        x = (tx + 0.5) * TILE + (hsh(tx * 5, ty) - 0.5) * 8,
        y = (ty + 0.5) * TILE + 4,
        kind = hsh(tx * 13, ty * 7); // the plot in front of each stone: settled earth, a stone kerb on some, sunken on others
      a.fillStyle = kind < 0.3 ? 'rgba(52,44,32,0.75)' : 'rgba(64,62,44,0.55)';
      rr(a, x - 14, y, 28, 40, 4);
      a.fill();
      if (kind > 0.6) {
        a.strokeStyle = 'rgba(150,146,136,0.7)';
        a.lineWidth = 2.4;
        rr(a, x - 15, y - 1, 30, 42, 2);
        a.stroke();
        a.strokeStyle = 'rgba(30,28,26,0.5)';
        a.lineWidth = 0.8;
        rr(a, x - 16, y - 2, 32, 44, 2);
        a.stroke();
      } else if (kind < 0.3) {
        a.fillStyle = 'rgba(20,16,10,0.35)';
        ell(a, x, y + 21, 9, 14, 0);
        a.fill();
      }
      for (let g = 0; g < 10; g++) {
        a.strokeStyle = `rgba(${randi(70, 100)},${randi(96, 120)},${randi(52, 66)},0.6)`;
        a.lineWidth = 0.8;
        const gx = x + rand(-12, 12),
          gy = y + rand(0, 32);
        a.beginPath();
        a.moveTo(gx, gy);
        a.lineTo(gx + rand(-2, 2), gy - rand(2, 5));
        a.stroke();
      }
    }
    for (let i = 0; i < (LAYOUT === 'hospital' ? 0 : 26); i++) {
      const tx = randi(4, MW - 5),
        ty = randi(4, MH - 5);
      if (grid[ty * MW + tx] || ROAD[ty * MW + tx]) continue;
      const x = (tx + 0.5) * TILE,
        y = (ty + 0.5) * TILE;
      a.fillStyle = '#1e1810';
      rr(a, x - 9, y - 16, 18, 32, 3);
      a.fill();
      a.fillStyle = 'rgba(110,84,56,0.85)';
      for (let k = 0; k < 7; k++) {
        circ(a, x + rand(12, 20) * (Math.random() < 0.5 ? -1 : 1), y + rand(-14, 14), rand(3, 6));
        a.fill();
      }
      h.fillStyle = 'rgb(0,0,0)';
      rr(h, x - 9, y - 16, 18, 32, 3);
      h.fill();
    }
  }
  // crosswalks
  a.fillStyle = 'rgba(220,216,204,0.7)';
  for (const rx of painted ? RX : [])
    for (const ry of RY)
      for (const [dx, dy] of [
        [0, -1],
        [0, 1],
        [-1, 0],
        [1, 0],
      ]) {
        const cx = (rx + 0.5) * TILE + dx * 2.9 * TILE,
          cy = (ry + 0.5) * TILE + dy * 2.9 * TILE;
        for (let k = -2; k <= 2; k++) {
          if (Math.random() < 0.15) continue;
          if (dx) a.fillRect(cx - 14, cy + k * 22 - 6, 28, 12);
          else a.fillRect(cx + k * 22 - 6, cy - 14, 12, 28);
        }
      }
  // cracks, potholes, oil, manholes
  for (let i = 0; i < 220; i++) {
    const tx = randi(2, MW - 3),
      ty = randi(2, MH - 3);
    if (!ROAD[ty * MW + tx]) continue;
    let x = (tx + Math.random()) * TILE,
      y = (ty + Math.random()) * TILE;
    const crack = (x, y, g, n, w) => {
      a.strokeStyle = `rgba(22,22,24,${(0.32 + w * 0.12).toFixed(2)})`;
      for (let k = 0; k < n; k++) {
        const L = rand(5, 8),
          nx = x + Math.cos(g) * L,
          ny = y + Math.sin(g) * L;
        a.lineWidth = Math.max(0.5, w * (1 - k / n));
        a.beginPath();
        a.moveTo(x, y);
        a.lineTo(nx, ny);
        a.stroke();
        x = nx;
        y = ny;
        g += rand(-0.35, 0.35);
        if (k > 3 && Math.random() < 0.1)
          crack(x, y, g + (Math.random() < 0.5 ? 1 : -1) * rand(0.6, 1.1), Math.floor(n * 0.4), w * 0.6);
      }
    };
    crack(x, y, rand(0, TAU), randi(10, 22), rand(0.9, 1.6));
  } // cracks run on and taper, now and then splitting: asphalt doesn't zig-zag
  for (let i = 0; i < 40; i++) {
    const tx = randi(2, MW - 3),
      ty = randi(2, MH - 3);
    if (ROAD[ty * MW + tx] !== 1) continue;
    const x = (tx + Math.random()) * TILE,
      y = (ty + Math.random()) * TILE,
      rx = rand(7, 16),
      ry = rand(5, 11),
      g = rand(0, 3);
    const pth = c => {
      c.beginPath();
      for (let j = 0; j <= 36; j++) {
        const t = (j / 36) * TAU,
          r = 1 + 0.2 * Math.sin(t * 3 + g * 2) + 0.1 * Math.sin(t * 5 + g * 7) + 0.07 * Math.sin(t * 9 + g * 3),
          qx = x + Math.cos(t + g) * rx * r,
          qy = y + Math.sin(t + g) * ry * r;
        j ? c.lineTo(qx, qy) : c.moveTo(qx, qy);
      }
      c.closePath();
    };
    pth(a);
    a.fillStyle = rgrad(a, x, y, Math.max(rx, ry) * 1.2, [
      [0, 'rgba(30,30,32,0.95)'],
      [0.7, 'rgba(24,24,26,0.9)'],
      [1, 'rgba(14,14,16,0.6)'],
    ]);
    a.fill();
    for (let j = 0; j < 6; j++) {
      a.fillStyle = `rgba(${randi(70, 110)},${randi(68, 104)},${randi(62, 96)},0.7)`;
      ell(a, x + rand(-rx, rx), y + rand(-ry, ry), rand(0.8, 2), rand(0.6, 1.4), rand(0, 3));
      a.fill();
    }
    h.fillStyle = 'rgb(0,60,0)';
    pth(h);
    h.fill();
  } // potholes: a ragged hole with loose chippings, no outline
  for (let i = 0; i < 50; i++) {
    const x = rand(0, WW),
      y = rand(0, WH),
      r = rand(14, 36);
    a.fillStyle = rgrad(a, x, y, r, [
      [0, 'rgba(18,18,22,0.6)'],
      [1, 'rgba(18,18,22,0)'],
    ]);
    a.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (const rx of RX)
    for (let y = 8; y < MH - 6; y += 17) {
      const x = (rx + 0.5) * TILE + 30,
        yy = (y + 0.5) * TILE;
      a.fillStyle = '#3e3e40';
      circ(a, x, yy, 12);
      a.fill();
      a.strokeStyle = '#7a7a78';
      a.lineWidth = 1.4;
      a.stroke();
      for (let k = -8; k <= 8; k += 4) {
        a.beginPath();
        a.moveTo(x - 9, yy + k);
        a.lineTo(x + 9, yy + k);
        a.stroke();
      }
    }
  // old blood: smears, drag marks, handprints
  {
    // dried stains: ragged, thin at the edges, darker where it pooled, brown where it dried; the odd spray of drops thrown one way
    const rag = (x, y, r, n = 22) => {
      // (its edge runs and pools, a few slow waves round it and finer ones on them: straight lines from one point to
      // the next came out as cut paper)
      const w = [];
      for (let k = 2; k < 9; k++) w.push([k, rand(0, TAU), (rand(0.4, 1) * 0.3) / Math.sqrt(k * k - 2)]);
      const m = n * 3;
      a.beginPath();
      for (let k = 0; k <= m; k++) {
        const g = (k / m) * TAU,
          rr = r * (0.8 + w.reduce((q, [f, p, am]) => q + am * Math.sin(g * f + p), 0));
        k
          ? a.lineTo(x + Math.cos(g) * rr, y + Math.sin(g) * rr * 0.8)
          : a.moveTo(x + Math.cos(g) * rr, y + Math.sin(g) * rr * 0.8);
      }
      a.closePath();
    };
    for (let i = 0; i < 46; i++) {
      const x = rand(3 * TILE, WW - 3 * TILE),
        y = rand(3 * TILE, WH - 3 * TILE),
        r = rand(8, 26),
        br = randi(46, 74);
      a.fillStyle = `rgba(${br},${randi(10, 16)},${randi(8, 12)},${rand(0.32, 0.5)})`;
      rag(x, y, r);
      a.fill();
      a.fillStyle = `rgba(${br - 18},6,6,${rand(0.25, 0.4)})`;
      rag(x + rand(-r, r) * 0.2, y + rand(-r, r) * 0.2, r * rand(0.35, 0.55), 14);
      a.fill();
      const d = rand(0, TAU);
      for (let k = 0; k < randi(4, 12); k++) {
        const t = d + rand(-0.5, 0.5),
          dd = r + rand(2, 26),
          rr = rand(0.8, 2.6) * (1 - dd / 70);
        a.fillStyle = `rgba(${br},10,8,${rand(0.3, 0.55)})`;
        rag(x + Math.cos(t) * dd, y + Math.sin(t) * dd, Math.max(0.7, rr), 8);
        a.fill();
      }
    }
  }
  for (let i = 0; i < 16; i++) {
    let x = rand(4 * TILE, WW - 4 * TILE),
      y = rand(4 * TILE, WH - 4 * TILE),
      g = rand(0, TAU),
      w = rand(7, 12);
    // (one smear, laid on in passes that each stop a little sooner: a stroke at a time it came out as a string of beads)
    const pts = [[x, y]];
    for (let k = 0; k < 28; k++) {
      x += Math.cos(g) * 6;
      y += Math.sin(g) * 6;
      g += rand(-0.13, 0.13);
      pts.push([x, y]);
    }
    const run = (n, o) => {
      a.beginPath();
      for (let k = 0; k < n; k++) {
        const q = pts[k],
          r = pts[Math.min(k + 1, 28)],
          p = pts[Math.max(0, Math.min(k, 27) - (k === 28 ? 1 : 0))],
          t = Math.atan2(r[1] - p[1], r[0] - p[0]);
        a[k ? 'lineTo' : 'moveTo'](q[0] - Math.sin(t) * o, q[1] + Math.cos(t) * o);
      }
      a.stroke();
    };
    a.lineCap = 'butt';
    a.lineJoin = 'round';
    for (let k = 0; k < 9; k++) {
      a.strokeStyle = `rgba(62,10,8,${rand(0.05, 0.12)})`;
      a.lineWidth = w * rand(0.5, 1);
      run(randi(8, 28), rand(-0.22, 0.22) * w);
    }
    for (let k = 0; k < 6; k++) {
      a.strokeStyle = `rgba(40,6,6,${rand(0.12, 0.3)})`;
      a.lineWidth = rand(0.5, 1.4);
      run(randi(10, 29), rand(-0.45, 0.45) * w);
    }
    a.lineJoin = 'miter';
  } // drag marks: heavy where the body started, fading out, streaked by fingers or clothes
  for (let i = 0; i < 260; i++) {
    a.fillStyle = pick(['rgba(220,214,196,0.7)', 'rgba(140,40,30,0.6)', 'rgba(60,90,120,0.6)', 'rgba(200,170,60,0.6)']);
    a.save();
    a.translate(rand(0, WW), rand(0, WH));
    a.rotate(rand(0, 3));
    a.fillRect(-3, -2, rand(4, 8), rand(3, 5));
    a.restore();
  }

  // the plea painted at the crossroads
  const cx = WW / 2,
    cy = WH / 2;
  if (D === 'town' && (!LAYOUT || LAYOUT === 'main')) {
    a.save();
    a.translate(cx + 12, cy + 4);
    a.rotate(-0.05);
    a.scale(
      0.76,
      0.76
    ); /* the plea, rollered on by hand with house paint: letters that wander and shrink as the painter ran out of road, one redone, a tipped can and the roller left where they dropped them */
    const LET = {
      H: [
        [
          [0, 0],
          [0, 1],
        ],
        [
          [0.62, 0],
          [0.62, 1],
        ],
        [
          [0, 0.52],
          [0.62, 0.48],
        ],
      ],
      E: [
        [
          [0, 0],
          [0, 1],
        ],
        [
          [0, 0],
          [0.56, 0.02],
        ],
        [
          [0, 0.5],
          [0.44, 0.5],
        ],
        [
          [0, 1],
          [0.58, 0.98],
        ],
      ],
      L: [
        [
          [0, 0],
          [0, 1],
        ],
        [
          [0, 1],
          [0.5, 1],
        ],
      ],
      P: [
        [
          [0, 1],
          [0, 0],
        ],
        [
          [0, 0],
          [0.38, 0],
          [0.56, 0.1],
          [0.58, 0.3],
          [0.42, 0.46],
          [0, 0.48],
        ],
      ],
    };
    const roll = (pts, w, al) => {
      // one roller pass: a soft base coat, then dry streaks along it where the sleeve ran thin
      a.lineCap = 'round';
      a.lineJoin = 'round';
      const jp = pts.map(([x, y]) => [x + rand(-1.5, 1.5), y + rand(-1.5, 1.5)]),
        path = (ox, oy) => {
          a.beginPath();
          a.moveTo(jp[0][0] + ox, jp[0][1] + oy);
          for (let k = 1; k < jp.length; k++) a.lineTo(jp[k][0] + ox, jp[k][1] + oy);
        };
      a.lineCap = GROUND.on ? 'butt' : 'round';
      a.strokeStyle = `rgba(216,210,190,${GROUND.on ? al * 2.1 : al * 0.7})`; // (the road wears it: render/ground.js)
      a.lineWidth = w;
      path(0, 0);
      a.stroke();
      for (let k = 0; k < 6; k++) {
        const o = rand(-w * 0.38, w * 0.38);
        a.strokeStyle = `rgba(232,226,206,${al * rand(0.3, 0.75)})`;
        a.lineWidth = rand(1.2, 3.4);
        a.setLineDash([rand(10, 40), rand(2, 9)]);
        path(o * 0.7, o);
        a.stroke();
      }
      a.setLineDash([]);
      if (GROUND.on) return;
      const [sx, sy] = jp[0];
      a.fillStyle = `rgba(226,220,200,${al * 0.8})`;
      a.beginPath();
      a.ellipse(sx, sy, w * 0.62, w * 0.5, rand(0, 3), 0, TAU);
      a.fill(); /* the heavy blob where the loaded roller first touched down */
      for (let k = 0; k < 5; k++) {
        a.fillStyle = `rgba(226,220,200,${al * rand(0.3, 0.7)})`;
        a.beginPath();
        a.arc(sx + rand(-w * 1.4, w * 1.4), sy + rand(-w * 1.4, w * 1.4), rand(0.7, 2), 0, TAU);
        a.fill();
      }
    };
    const word = [
      ['H', 74, 0.012],
      ['E', 70, -0.04],
      ['L', 64, 0.05],
      ['P', 58, -0.02],
    ];
    let x = -112;
    for (const [ch, ht, tilt] of word) {
      const sc = ht,
        y0 = -ht / 2 + (ch === 'P' ? -4 : ch === 'L' ? 3 : 0);
      a.save();
      a.translate(x, y0);
      a.rotate(tilt);
      if (ch === 'E') {
        a.globalAlpha = 0.5;
        for (const st of LET.E)
          roll(
            st.map(([u, v]) => [u * 40 - 8, v * 44 + 4]),
            7,
            0.16
          );
        a.globalAlpha = 1;
        a.strokeStyle = 'rgba(30,30,32,0.5)';
        a.lineCap = 'round';
        for (let k = 0; k < 4; k++) {
          a.lineWidth = rand(11, 15);
          a.beginPath();
          a.moveTo(-12 + rand(-3, 3), 2 + k * 14);
          a.lineTo(34 + rand(-4, 4), 4 + k * 14 + rand(-3, 3));
          a.stroke();
        }
      } /* a first, too-small E, scrubbed over with dark paint and done again bigger */
      for (const st of LET[ch])
        roll(
          st.map(([u, v]) => [u * sc, v * sc]),
          ht * 0.18,
          0.21
        );
      a.restore();
      x += ht * 0.62 + (ch === 'L' ? 10 : 18);
    }
    a.save();
    a.translate(x + 10, 26); // the tipped can, its spill, and the roller dropped beside it
    a.fillStyle = 'rgba(222,216,196,0.42)';
    a.beginPath();
    a.ellipse(-8, 4, 15, 8, 0.4, 0, TAU);
    a.fill();
    a.fillStyle = 'rgba(222,216,196,0.25)';
    a.beginPath();
    a.ellipse(-16, 9, 9, 5, 0.2, 0, TAU);
    a.fill();
    a.rotate(0.5);
    a.fillStyle = 'rgba(120,124,128,0.95)';
    a.fillRect(-1, -7, 15, 14);
    a.fillStyle = 'rgba(70,72,76,0.95)';
    a.fillRect(12, -7, 3, 14);
    a.fillStyle = 'rgba(214,208,186,0.95)';
    a.beginPath();
    a.ellipse(-1, 0, 2.6, 7, 0, 0, TAU);
    a.fill();
    a.fillStyle = 'rgba(176,64,46,0.85)';
    a.fillRect(3, -7, 5, 14);
    a.restore();
    a.save();
    a.translate(x - 6, -30);
    a.rotate(-0.9);
    a.strokeStyle = 'rgba(40,40,44,0.9)';
    a.lineWidth = 2;
    a.beginPath();
    a.moveTo(9, 0);
    a.lineTo(24, 0);
    a.stroke();
    a.fillStyle = 'rgba(224,218,198,0.95)';
    a.fillRect(-9, -4, 18, 8);
    a.fillStyle = 'rgba(30,30,32,0.5)';
    a.fillRect(-9, 2.5, 18, 1.5);
    a.restore();
    a.strokeStyle = 'rgba(28,28,30,0.3)';
    a.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      const yy = rand(-22, 22);
      a.lineWidth = rand(8, 12);
      a.beginPath();
      a.moveTo(-150, yy);
      a.quadraticCurveTo(0, yy + rand(-14, 14), 150, yy + rand(-10, 10));
      a.stroke();
    } /* tyre marks across it from whoever drove through since */
    a.lineCap = 'butt';
    a.lineJoin = 'miter';
    a.restore();
  }
  {
    const id = GS.RUN && GS.RUN.journey ? LAYOUT || 'main' : null; // a stop on the road: what its people left behind
    MARKS_AT = id
      ? paintMarks(a, {
          id,
          sc: MAPS,
          ROAD,
          at: (x, y) => y * MW + x,
          MW,
          MH,
          TILE,
          isWall,
          avoid: (x, y) =>
            (id === 'main' &&
              (Math.hypot(x - cx, y - cy) < 300 ||
                (Math.abs(x - 19 * TILE) < 200 && Math.abs(y - 28.5 * TILE) < 70))) || // clear of the HELP at the crossroads, and of the diner's own
            (id === 'gas' && Math.abs(x - 18.5 * TILE) < 300 && Math.abs(y - 24.3 * TILE) < 70), // and of the NO FUEL
        })
      : [];
    SCHOOL_AT = id === 'clinic' ? paintSchool(a, 21 * TILE, 33 * TILE, 54 * TILE, 35 * TILE) : []; // the school's front walk (layouts.js)
  }
  // boundary: concrete barricade
  for (let ty = 0; ty < MH; ty++)
    for (let tx = 0; tx < MW; tx++) {
      if (ttype[ty * MW + tx] !== 1 || GROUND.on) continue; // (the ground runs on past the edge into the dark: render/ground.js)
      const x = tx * TILE,
        y = ty * TILE;
      a.fillStyle = DT.edge;
      a.fillRect(x, y, TILE, TILE);
      h.fillStyle = 'rgb(200,30,0)';
      h.fillRect(x, y, TILE, TILE);
      for (let k = 0; k < 3; k++) {
        const ex = x + rand(5, 35),
          ey = y + rand(5, 35),
          rx = rand(8, 16),
          ry = rand(6, 12),
          g = rand(0, 3);
        a.fillStyle = pick(['#5d5650', '#3e3a36', '#6a625a']);
        ell(a, ex, ey, rx, ry, g);
        a.fill();
        h.fillStyle = `rgb(${randi(170, 255)},30,0)`;
        ell(h, ex, ey, rx, ry, g);
        h.fill();
      }
    }
  a.strokeStyle = 'rgba(30,26,22,0.9)';
  a.lineWidth = 3;
  if (!GROUND.on) a.strokeRect(2 * TILE, 2 * TILE, WW - 4 * TILE, WH - 4 * TILE);
  // where a wall meets the ground: a soft dark band along its foot, on the three sides you see (the north side is
  // behind the wall as it is drawn). Without it a wall sits on the ground like a sticker
  {
    const W = (i, j) => {
      if (i < 0 || j < 0 || i >= MW || j >= MH) return true;
      const t = ttype[j * MW + i];
      return (t === 5 && !(GROUND.on && isRuin(i, j))) || (t === 1 && !GROUND.on);
    };
    const band = (x0, y0, x1, y1, rx, ry, rw, rh, k) => {
      const g = a.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, `rgba(10,12,18,${k})`);
      g.addColorStop(0.45, `rgba(10,12,18,${k * 0.42})`);
      g.addColorStop(1, 'rgba(10,12,18,0)');
      a.fillStyle = g;
      a.fillRect(rx, ry, rw, rh);
    };
    for (let ty = 0; ty < MH; ty++)
      for (let tx = 0; tx < MW; tx++) {
        if (!W(tx, ty)) continue;
        const x = tx * TILE,
          y = ty * TILE;
        if (!W(tx, ty + 1)) band(0, y + TILE, 0, y + TILE + 16, x, y + TILE, TILE, 16, 0.46);
        if (!W(tx + 1, ty)) band(x + TILE, 0, x + TILE + 12, 0, x + TILE, y, 12, TILE, 0.34);
        if (!W(tx - 1, ty)) band(x, 0, x - 12, 0, x - 12, y, 12, TILE, 0.34);
      }
  }
  // baked contact shadows
  for (let ty = 0; ty < MH; ty++)
    for (let tx = 0; tx < MW; tx++) {
      const t = ttype[ty * MW + tx];
      if (!t || t === 1 || t === 4 || t === 11) continue;
      if (t === 2 && (LAYOUT === 'quarry' || SPAN.on) && PIT.clear.has(ty * MW + tx)) continue;
      const x = tx * TILE + TILE / 2,
        y = ty * TILE + TILE / 2,
        r = t === 3 ? 22 : t === 8 ? 18 : t === 9 ? 14 : 32;
      if (t === 9) {
        const T9 = (i, j) => ttype[(ty + j) * MW + tx + i] === 9,
          hz = T9(-1, 0) || T9(1, 0),
          vt = T9(0, -1) || T9(0, 1);
        if (hz !== vt) {
          a.save();
          a.translate(x + SUN[0] * 1.4, y + SUN[1] * 1.4);
          a.scale(hz ? (TILE * 0.75) / r : 1, vt ? (TILE * 0.75) / r : 1);
          a.fillStyle = rgrad(a, 0, 0, r, [
            [0, 'rgba(14,16,22,0.32)'],
            [0.6, 'rgba(14,16,22,0.2)'],
            [1, 'rgba(14,16,22,0)'],
          ]);
          circ(a, 0, 0, r);
          a.fill();
          a.restore();
          continue;
        } // a run of fence: one soft band along it, not a row of dots
      }
      a.fillStyle = rgrad(a, x + SUN[0] * 1.4, y + SUN[1] * 1.4, r, [
        [0, 'rgba(14,16,22,0.5)'],
        [0.6, 'rgba(14,16,22,0.3)'],
        [1, 'rgba(14,16,22,0)'],
      ]);
      circ(a, x + SUN[0] * 1.4, y + SUN[1] * 1.4, r);
      a.fill();
    }
  for (let ty = 0; ty < MH; ty++)
    for (let tx = 0; tx < MW; tx++) {
      const t = ttype[ty * MW + tx];
      if (!t || t === 1 || t === 4 || t === 6 || t === 11) continue;
      if (t === 5 && GROUND.on && isRuin(tx, ty)) continue; // (the floor of it, laid already)
      const x = tx * TILE + TILE / 2,
        y = ty * TILE + TILE / 2;
      if (t === 2 && GROUND.on) {
        // (a heap of broken concrete: modelled, render/ground.js)
      } else if (t === 2) {
        for (let k = 0; k < 6; k++) {
          const px = x + rand(-12, 12),
            py = y + rand(-12, 12),
            pts = [];
          for (let j = 0; j < 5; j++) {
            const g = (j / 5) * TAU + rand(-0.3, 0.3),
              r2 = rand(7, 14);
            pts.push([px + Math.cos(g) * r2, py + Math.sin(g) * r2]);
          }
          const path = c => {
            c.beginPath();
            pts.forEach(([qx, qy], j) => (j ? c.lineTo(qx, qy) : c.moveTo(qx, qy)));
            c.closePath();
          };
          path(a);
          a.fillStyle = grad(a, px - 12, py - 12, px + 12, py + 12, [
            [0, pick(['#88827a', '#7e796f', '#7a6e62'])],
            [1, '#48443e'],
          ]);
          a.fill();
          a.strokeStyle = '#2a2724';
          a.lineWidth = 1.6;
          a.stroke();
          path(h);
          h.fillStyle = `rgb(${randi(120, 190)},40,0)`;
          h.fill(); /* dusty broken concrete: duller, and lower edges so it doesn't shine */
        }
        a.strokeStyle = '#7a4a2a';
        a.lineWidth = 1.6;
        for (let k = 0; k < 3; k++) {
          const g = rand(0, TAU);
          a.beginPath();
          a.moveTo(x + rand(-8, 8), y + rand(-8, 8));
          a.lineTo(x + Math.cos(g) * 22, y + Math.sin(g) * 22);
          a.stroke();
        }
      } else if (t === 5 && D !== 'town') {
        const stone = D === 'cemetery';
        a.fillStyle = stone ? '#6e6a64' : '#9a9890';
        a.fillRect(x - 20, y - 20, 40, 40);
        a.strokeStyle = stone ? 'rgba(30,28,26,0.6)' : 'rgba(60,58,54,0.5)';
        a.lineWidth = 1.4;
        if (stone) {
          for (let k = 0; k < 3; k++) {
            const yy = y - 20 + k * 13.3;
            a.beginPath();
            a.moveTo(x - 20, yy);
            a.lineTo(x + 20, yy);
            a.stroke();
            for (let j = (k & 1) * 10; j < 40; j += 20) {
              a.beginPath();
              a.moveTo(x - 20 + j, yy);
              a.lineTo(x - 20 + j, yy + 13.3);
              a.stroke();
            }
          }
          a.fillStyle = 'rgba(80,110,60,0.45)';
          for (let k = 0; k < 5; k++) {
            circ(a, x + rand(-18, 18), y + rand(-18, 18), rand(2, 5));
            a.fill();
          }
        } else {
          a.beginPath();
          a.moveTo(x - 20, y);
          a.lineTo(x + 20, y);
          a.stroke();
          a.fillStyle = 'rgba(240,200,60,0.5)';
          a.fillRect(x - 20, y - 3, 40, 2);
        }
        a.strokeStyle = '#1e1c1a';
        a.lineWidth = 2.2;
        a.strokeRect(x - 20, y - 20, 40, 40);
        h.fillStyle = 'rgb(150,30,0)';
        h.fillRect(x - 20, y - 20, 40, 40);
        h.fillStyle = 'rgb(235,30,0)';
        h.fillRect(x - 16, y - 16, 32, 32);
      } else if (t === 8) {
        const kind = randi(0, 3);
        a.fillStyle = 'rgba(90,70,48,0.8)';
        rr(a, x - 9, y - 2, 18, 22, 4);
        a.fill();
        if (kind === 1) {
          a.fillStyle = '#8c8a84';
          a.fillRect(x - 3, y - 14, 6, 20);
          a.fillRect(x - 9, y - 9, 18, 6);
          a.strokeStyle = '#2a2826';
          a.lineWidth = 1.6;
          a.strokeRect(x - 3, y - 14, 6, 20);
          a.strokeRect(x - 9, y - 9, 18, 6);
        } else {
          const w = kind === 2 ? 22 : 18,
            hh = kind === 2 ? 12 : 9,
            rot = kind === 3 ? rand(-0.5, 0.5) : rand(-0.08, 0.08);
          a.save();
          a.translate(x, y - 8);
          a.rotate(rot);
          a.fillStyle = kind === 2 ? '#7a7670' : '#9a968e';
          rr(a, -w / 2, -hh / 2, w, hh, kind === 0 ? 5 : 2);
          a.fill();
          a.strokeStyle = '#2a2826';
          a.lineWidth = 1.6;
          a.stroke();
          a.fillStyle = 'rgba(70,100,56,0.55)';
          circ(a, rand(-6, 6), rand(-2, 2), 2.5);
          a.fill();
          a.restore();
        }
        h.fillStyle = 'rgb(220,30,0)';
        rr(h, x - 10, y - 14, 20, 12, 3);
        h.fill();
      } else if (t === 9) {
        const horiz = ttype[ty * MW + tx - 1] === 9 || ttype[ty * MW + tx + 1] === 9;
        a.strokeStyle = '#141414';
        a.lineWidth = 2.4;
        a.beginPath();
        if (horiz) {
          a.moveTo(x - 20, y);
          a.lineTo(x + 20, y);
        } else {
          a.moveTo(x, y - 20);
          a.lineTo(x, y + 20);
        }
        a.stroke();
        a.fillStyle = '#1a1a1a';
        for (let k = -16; k <= 16; k += 8) {
          const px = horiz ? x + k : x,
            py = horiz ? y : y + k;
          circ(a, px, py, 2);
          a.fill();
        }
        a.fillStyle = '#2a2a2a';
        a.fillRect(x - 3, y - 3, 6, 6);
        h.fillStyle = 'rgb(160,80,0)';
        if (horiz) h.fillRect(x - 20, y - 2, 40, 4);
        else h.fillRect(x - 2, y - 20, 4, 40);
      } else if (t === 5) {
        a.fillStyle = '#8a5a46';
        a.fillRect(x - 20, y - 20, 40, 40);
        a.strokeStyle = 'rgba(200,190,170,0.55)';
        a.lineWidth = 1.2;
        for (let k = 0; k < 4; k++) {
          const yy = y - 20 + k * 10;
          a.beginPath();
          a.moveTo(x - 20, yy);
          a.lineTo(x + 20, yy);
          a.stroke();
          for (let j = (k & 1) * 10; j < 40; j += 20) {
            a.beginPath();
            a.moveTo(x - 20 + j, yy);
            a.lineTo(x - 20 + j, yy + 10);
            a.stroke();
          }
        }
        a.fillStyle = 'rgba(40,24,18,0.35)';
        for (let k = 0; k < 4; k++) {
          circ(a, x + rand(-18, 18), y + rand(-18, 18), rand(2, 5));
          a.fill();
        }
        a.strokeStyle = '#2e1e18';
        a.lineWidth = 2.2;
        a.strokeRect(x - 20, y - 20, 40, 40);
        h.fillStyle = 'rgb(150,30,0)';
        h.fillRect(x - 20, y - 20, 40, 40);
        h.fillStyle = 'rgb(235,30,0)';
        h.fillRect(x - 16, y - 16, 32, 32);
      } else if (t === 3 && GROUND.on) {
        // (a dead tree: modelled, root and all, render/ground.js)
      } else if (t === 3) {
        circ(a, x, y, 13);
        a.fillStyle = grad(a, x - 13, y - 13, x + 13, y + 13, [
          [0, '#6a5a48'],
          [1, '#3a3028'],
        ]);
        a.fill();
        a.strokeStyle = '#1e1812';
        a.lineWidth = 2.5;
        a.stroke();
        a.strokeStyle = 'rgba(30,24,18,0.6)';
        a.lineWidth = 1.2;
        circ(a, x, y, 7);
        a.stroke();
        for (let k = 0; k < 5; k++) {
          const g = rand(0, TAU);
          a.strokeStyle = '#4a3c30';
          a.lineWidth = 5;
          a.beginPath();
          a.moveTo(x + Math.cos(g) * 10, y + Math.sin(g) * 10);
          a.lineTo(x + Math.cos(g) * 22, y + Math.sin(g) * 22);
          a.stroke();
          h.strokeStyle = 'rgb(120,20,0)';
          h.lineWidth = 5;
          h.beginPath();
          h.moveTo(x + Math.cos(g) * 10, y + Math.sin(g) * 10);
          h.lineTo(x + Math.cos(g) * 22, y + Math.sin(g) * 22);
          h.stroke();
        }
        h.fillStyle = rgrad(h, x, y, 15, [
          [0, 'rgb(255,40,0)'],
          [1, 'rgb(140,20,0)'],
        ]);
        circ(h, x, y, 13);
        h.fill();
      } else if (t === 7) {
        circ(a, x, y, 15);
        a.fillStyle = grad(a, x - 15, y - 15, x + 15, y + 15, [
          [0, '#7a4a30'],
          [1, '#3a2418'],
        ]);
        a.fill();
        a.strokeStyle = '#1a100a';
        a.lineWidth = 2.6;
        a.stroke();
        circ(a, x, y, 11);
        a.fillStyle = '#1a120c';
        a.fill();
        for (let k = 0; k < 7; k++) {
          a.fillStyle = pick(['#ff9a30', '#ffcf60', '#c84a10']);
          circ(a, x + rand(-7, 7), y + rand(-7, 7), rand(2, 4));
          a.fill();
        }
        e.fillStyle = rgrad(e, x, y, 12, [
          [0, 'rgba(255,170,60,1)'],
          [1, 'rgba(255,90,20,0.4)'],
        ]);
        circ(e, x, y, 11);
        e.fill();
        a.fillStyle = 'rgba(30,24,20,0.5)';
        for (let k = 0; k < 10; k++) {
          circ(a, x + rand(-30, 30), y + rand(-30, 30), rand(2, 5));
          a.fill();
        }
        h.fillStyle = 'rgb(200,40,0)';
        circ(h, x, y, 15);
        h.fill();
        h.fillStyle = 'rgb(120,40,0)';
        circ(h, x, y, 11);
        h.fill();
      }
    }
  // under each car, what's on the street there (the car itself is its mesh, drawn standing on it: nothing of it painted
  // into the street, no wheels or body or raised patch for the light to catch): the dark it keeps off the street
  // under it, soft at its edges, old oil and fluid soaked in, and glass round it
  for (const c of cars) {
    const L = c.truck ? 118 : 78,
      W = c.truck ? 44 : 38;
    a.save();
    a.translate(c.x, c.y);
    a.rotate(c.a);
    for (const [g, al] of [
      [4, 0.1],
      [0, 0.14],
      [-5, 0.2],
      [-10, 0.24],
    ]) {
      a.fillStyle = `rgba(8,8,10,${al})`;
      rr(a, -L / 2 - g, -W / 2 - g * 0.6, L + g * 2, W + g * 1.2, 10);
      a.fill();
    }
    a.fillStyle = c.burnt ? 'rgba(14,12,10,0.55)' : 'rgba(22,20,16,0.4)';
    ell(a, rand(-L * 0.25, L * 0.25), rand(-4, 4), rand(8, 16), rand(5, 9), rand(0, 3));
    a.fill();
    a.fillStyle = 'rgba(200,220,230,0.5)';
    for (let k = 0; k < 14; k++) {
      const u = rand(-L / 2 - 10, L / 2 + 10),
        v = (Math.random() < 0.5 ? -1 : 1) * rand(W / 2 + 1, W / 2 + 10);
      circ(a, u, v, rand(0.5, 1.4));
      a.fill();
    }
    a.restore();
  }
  // tire marks: skids and swerves left by the panic
  for (let i = 0; i < (D === 'cemetery' ? 4 : 26); i++) {
    const tx = randi(3, MW - 4),
      ty = randi(3, MH - 4),
      rd = ROAD[ty * MW + tx];
    if (rd !== 1 && rd !== 3) continue;
    let x = (tx + 0.5) * TILE,
      y = (ty + 0.5) * TILE,
      g =
        (ROAD[ty * MW + tx + 1] && ROAD[ty * MW + tx - 1] ? 0 : Math.PI / 2) +
        (Math.random() < 0.5 ? Math.PI : 0) +
        rand(-0.25, 0.25),
      bend = rand(-0.03, 0.03);
    const n = randi(10, 26),
      al = rand(0.25, 0.5);
    for (const off of [-9, 9]) {
      let px = x - Math.sin(g) * off,
        py = y + Math.cos(g) * off,
        gg = g;
      a.strokeStyle = `rgba(12,12,14,${al})`;
      a.lineWidth = rand(4, 6);
      a.lineCap = 'round';
      a.beginPath();
      a.moveTo(px, py);
      for (let k = 0; k < n; k++) {
        gg += bend;
        px += Math.cos(gg) * 8;
        py += Math.sin(gg) * 8;
        a.lineTo(px, py);
      }
      a.stroke();
    }
  }
  // damp gutters: the rain ran to the kerbs and is still there, a darker band that catches the lamps
  for (let ty = 1; ty < MH - 1; ty++)
    for (let tx = 1; tx < MW - 1; tx++) {
      const i = ty * MW + tx;
      if (ROAD[i] !== 1) continue;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        if (ROAD[i + dy * MW + dx] !== 2) continue;
        const ex = (tx + 0.5 + dx * 0.5) * TILE,
          ey = (ty + 0.5 + dy * 0.5) * TILE;
        for (let k = 0; k < 6; k++) {
          const along = ((k + Math.random()) / 6 - 0.5) * TILE,
            w = rand(4, 12),
            cx = ex + (dy ? along : -dx * w * 0.45),
            cy = ey + (dx ? along : -dy * w * 0.45),
            rx2 = dy ? rand(6, 10) : w * 0.55,
            ry2 = dx ? rand(6, 10) : w * 0.55;
          a.fillStyle = 'rgba(6,8,12,0.14)';
          a.beginPath();
          a.ellipse(cx, cy, rx2, ry2, 0, 0, TAU);
          a.fill();
          h.fillStyle = 'rgba(0,120,0,0.55)';
          h.beginPath();
          h.ellipse(cx, cy, rx2, ry2, 0, 0, TAU);
          h.fill();
        }
      }
    }
  // rain puddles: dark, glassy, and they catch every light
  const LP = lamps.filter(L => !L.broken && Math.random() < 0.7);
  for (let i = 0; i < (D === 'cemetery' ? 45 : 75) + LP.length; i++) {
    const nl = i < LP.length ? LP[i] : null,
      px0 = nl ? nl.hx + rand(-30, 30) : 0,
      py0 = nl ? nl.hy + rand(20, 70) : 0;
    const tx = nl ? Math.floor(px0 / TILE) : randi(3, MW - 4),
      ty = nl ? Math.floor(py0 / TILE) : randi(3, MH - 4),
      rd = ROAD[ty * MW + tx];
    if (!rd || grid[ty * MW + tx]) continue;
    const x = nl ? px0 : (tx + Math.random()) * TILE,
      y = nl ? py0 : (ty + Math.random()) * TILE,
      base = rand(8, rd === 2 ? 16 : 30),
      pts = [];
    for (let j = 0; j < 9; j++) {
      const g = (j / 9) * TAU,
        r2 = base * rand(0.6, 1.25);
      pts.push([x + Math.cos(g) * r2 * 1.35, y + Math.sin(g) * r2 * 0.85]);
    }
    const path = c => {
      c.beginPath();
      pts.forEach(([qx, qy], j) => {
        const [nx, ny] = pts[(j + 1) % pts.length];
        if (!j) c.moveTo((qx + nx) / 2, (qy + ny) / 2);
        else c.quadraticCurveTo(qx, qy, (qx + nx) / 2, (qy + ny) / 2);
      });
      const [qx, qy] = pts[0],
        [nx, ny] = pts[1];
      c.quadraticCurveTo(qx, qy, (qx + nx) / 2, (qy + ny) / 2);
      c.closePath();
    };
    const ring = c => {
      c.save();
      c.translate(x, y);
      c.scale(1.32, 1.32);
      c.translate(-x, -y);
      path(c);
      c.restore();
    }; // the wet edge spreading round it
    ring(a);
    a.fillStyle = 'rgba(8,10,16,0.12)';
    a.fill();
    ring(h);
    h.fillStyle = 'rgba(0,110,0,0.5)';
    h.fill();
    path(a);
    a.fillStyle = 'rgba(8,10,16,0.3)';
    a.fill(); // the water darkens the road a little; the reflections do the rest
    path(h);
    h.fillStyle = 'rgb(0,180,0)';
    h.fill();
  }
  // dry weeds on the lots
  grassCells = Array.from({ length: MW * MH }, () => []);
  const gst = GROUND.on ? 24 : 38; // (the modelled clumps are smaller, and more of them)
  for (let gy = 0; gy < WH; gy += gst)
    for (let gx = 0; gx < WW; gx += gst) {
      const x = gx + rand(0, gst * 1.2),
        y = gy + rand(0, gst * 1.2),
        tx = Math.floor(x / TILE),
        ty = Math.floor(y / TILE);
      if (
        isWall(tx, ty) ||
        ROAD[ty * MW + tx] ||
        Math.random() <
          0.12 +
            0.7 * (0.5 + 0.5 * Math.sin(x * 0.0061 + Math.sin(y * 0.0043) * 2.1) * Math.cos(y * 0.0057 - x * 0.0021)) ||
        houses.some(o => tx >= o.x && tx < o.x + o.w && ty >= o.y && ty < o.y + o.h)
      )
        continue;
      let near = false;
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const t = ttype[(ty + j) * MW + tx + i];
          if (t && t !== 1 && Math.hypot((tx + i + 0.5) * TILE - x, (ty + j + 0.5) * TILE - y) < 34) near = true;
        }
      if (near) continue;
      grassCells[ty * MW + tx].push({
        x,
        y,
        v: randi(0, GROUND.on ? GROUND.tufts - 1 : 3),
        s: GROUND.on ? rand(0.42, 0.92) : rand(0.7, 1.05),
        c: rand(0.95, 1.4),
        f: Math.random() < 0.5 ? -1 : 1,
        r: rand(0, TAU),
        ph: rand(0, TAU),
        bend: 0,
      });
    }
  placeHatches(); // the manhole lids, in the asphalt (sewers.js)
  paintLayout(a, h, LAYOUT); // the place's own features, last: nothing painted over the river or the helipad
  // map normals from height field + painted detail
  const hd = h.getImageData(0, 0, NM, NM).data,
    tmp = document.createElement('canvas');
  tmp.width = tmp.height = NM;
  const tc = tmp.getContext('2d', { willReadFrequently: true });
  tc.drawImage(mapA, 0, 0, NM, NM);
  const ad = tc.getImageData(0, 0, NM, NM).data;
  const Hh = new Float32Array(NM * NM),
    Sp = new Uint8Array(NM * NM);
  for (let i = 0; i < NM * NM; i++) {
    Hh[i] = hd[i * 4] / 255 + ((ad[i * 4] * 0.3 + ad[i * 4 + 1] * 0.59 + ad[i * 4 + 2] * 0.11) / 255) * 0.12;
    Sp[i] = hd[i * 4 + 1];
  }
  const Hb = boxBlur(boxBlur(Hh, NM, NM, 2), NM, NM, 1);
  const nimg = new ImageData(NM, NM);
  heightToNormals(Hb, NM, NM, 7, nimg.data, NM, 0, 0, Sp, null);
  mapN.getContext('2d').putImageData(nimg, 0, 0);
  texMapA && gl.deleteTexture(texMapA);
  texMapE && gl.deleteTexture(texMapE);
  texMapN && gl.deleteTexture(texMapN);
  texMapA = texFromCanvas(mapA, true);
  texMapE = texFromCanvas(mapE, true);
  texMapN = texFromCanvas(mapN, false, false);
  bakeRadar();
  groundMap();
}

// runs once, in order with every other part's init, when the game starts (see src/index.js)
export function init() {
  MAPS = !matchMedia('(pointer: coarse)').matches && (window.devicePixelRatio || 1) >= 1 && MAXTEX >= 4096 ? 1.5 : 1;
  mapA.width = mapA.height = Math.round(WW * MAPS);
  mapE.width = mapE.height = WW;
  NM = 1200;
  mapH = document.createElement('canvas');
  mapH.width = mapH.height = NM;
  mapN = document.createElement('canvas');
  mapN.width = mapN.height = NM;
  MAPREG = { w: WW, h: WH, u0: 0, v0: 0, u1: 1, v1: 1 };
  GS.texAtlA = undefined;
  GS.texAtlE = undefined;
  GS.texAtlN = undefined;
  texMapA = undefined;
  texMapE = undefined;
  texMapN = undefined;
  trees = [];
  barrelSpots = [];
  crystals = [];
  grassCells = [];
  TRAD = t => (t === 3 ? 14 : t === 8 ? 11 : t === 9 ? 13 : t === 4 ? 12 : 20); // (an electrical box or a pump, at life size: 4)
  isWall = (tx, ty) => tx < 0 || ty < 0 || tx >= MW || ty >= MH || grid[ty * MW + tx] === 1;
  SUN = [9, 11];
  lamps = [];
  cars = [];
  houses = [];
  fires = [];
  roofs = [];
  ROAD = new Uint8Array(MW * MH);
  RX = [12, 30, 47];
  RY = [13, 30, 46];
  CAR_COLS = ['#8a3a32', '#3e5a7a', '#c8c4b8', '#4a6a4a', '#7a6a3a', '#5a5a60'];
  asphaltTileCache = null;
}
