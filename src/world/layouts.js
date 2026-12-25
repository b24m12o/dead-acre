/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The campaign's own places (route.js). Main Street, the gas station and Hollow Hill are their districts' maps as
// they always were; these five are laid out here, on the same ground, walls, cars and props as their district so
// they belong to it, but each is its own place: St. Mary's clinic and the school behind it, the Starlite Motel and
// the burnt-out fire station, the quarry pit, Mill River and its bridge, and the County Hospital with its helipad.
// Every one keeps an east-west road across the middle (row 30) where it has a road at all, so the way in from the
// last place and the way on to the next line up, and leaves room for the open ruin a siege is fought in.
// k: the map builder's own tools (set, free, the arrays, bigRuin, lampAt), passed in by generateMap.
import { TAU, pick, rand, randi } from '../core/util.js';
import { MH, MW, ROAD, TILE, grid } from './map.js';
import { spray } from './marks.js';
import { paintClues, putAmbulance, putDaniel } from './clues.js';

const at = (x, y) => y * MW + x;
// the quarry's own things: what stands there, for the street's furniture to draw (render/decor.js), and the squares its
// rock and machines take up, where no heap of rubble's drawn (render/ground.js)
export const PIT = { props: [], tiles: new Set(), clear: new Set() }; // (clear: no soft shadow painted under it: a machine's own does)
function stone(k, x, y) {
  k.set(x, y, 2);
  PIT.tiles.add(at(x, y));
}
function machine(k, kind, tx, ty, a, ...boxes) {
  for (const [x0, y0, x1, y1] of boxes)
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        stone(k, x, y);
        PIT.clear.add(at(x, y));
      }
  PIT.props.push({ kind, x: tx * TILE, y: ty * TILE, a });
}
// Mill River's banks, in tiles: two gentle curves, a little different each time
const RIVER = { ph: 0 };
export const riverPh = () => RIVER.ph;
// the part of the bridge that opens (game/drawbridge.js), in tiles, up to but not with x1 and y1; its middle, the tender's
// house and the box on its wall that works it, in px
export const SPAN = {
  on: false,
  x0: 27,
  x1: 33,
  y0: 26,
  y1: 35,
  cx: 0,
  house: [0, 0],
  box: [0, 0],
};
// the Starlite's swimming pool (game/pool.js): its water in tiles, up to but not with x1 and y1; its middle and the foot
// of the sign over it, in px
export const POOL = { on: false, x0: 17, x1: 25, y0: 19, y1: 23, cx: 840, cy: 840, sign: [845, 744] };
// in its water, m px or more out from the edge (less than none: further in)
export const inPool = (x, y, m = 0) =>
  POOL.on && x > POOL.x0 * TILE - m && x < POOL.x1 * TILE + m && y > POOL.y0 * TILE - m && y < POOL.y1 * TILE + m;
// the fire hose at the burnt-out station (game/hose.js): the hydrant it's coupled to, and where its nozzle lies, in px
// the quarry's last shot (game/quarryshot.js), in px: the middle of the haul ramp at the rim, the blasting box in the yard,
// and the charges in the wall's step to each side of it, the next to go first; how high the step is
export const SHOT = {
  on: false,
  x: 30.5 * TILE,
  y: 36.5 * TILE,
  box: [25.1 * TILE, 32.9 * TILE],
  caps: [-1, 1].flatMap(s =>
    [0, 1, 2].map(i => [(30.5 + s * (2.95 + i * 0.62)) * TILE, 36.5 * TILE + 11 + (i % 2) * 1.5])
  ),
  z: 12,
};
export const HOSE = {
  on: false,
  hyd: [29.4 * TILE, 34.75 * TILE],
  tap: [29.4 * TILE + 5, 34.75 * TILE],
  at: [1352, 1432],
};
// Route 9's truck stop (game/truckpark.js): the refrigerated trailers, by the tile of their nose and the six under them, their
// doors to the south; the log trailers, likewise, dir the way their load goes (1 east); how far off, in tiles, the logs
// come to rest, and the rows they lie across; and the yard between them, kept clear: [x0, y0, x1, y1]
export const PARK = {
  on: false,
  cold: [17, 21, 25, 29].map(x => [x, 38]),
  logs: [
    [11, 45, 1],
    [35, 45, -1],
  ],
  rest: [3, 6, 9],
  rows: [46, 49],
  yard: [12, 44, 34, 51],
  jobs: { gen: [23, 48], rescue: [35, 40] },
};
// what's inside St. Mary's (tools/mesh/ward.mjs): the ward's beds, along its two long walls, the aisle between them
// clear to fight in; the front desk, its back to the wall, with a lantern on it, and one on the ward's floor; and the seats you waited on. Each as
// solid as a car, and as low: you shoot over it
export const WARD = { lamps: [] }; // (its lanterns: where, how far each lights, and how high its flame is)
const putIn =
  k =>
  (kind, tx, ty, a, tiles, dx = 0, dy = 0) => {
    PIT.props.push({ kind, x: tx * TILE + dx, y: ty * TILE + dy, a });
    for (const [x, y] of tiles) k.set(x, y, 11);
  };
function ward(k) {
  const put = putIn(k);
  WARD.lamps = [
    [31.12 * TILE, 17.67 * TILE, 185, 25.8],
    [38.6 * TILE, 11.4 * TILE, 260, 3.6],
  ];
  for (const [x, y, v, j] of [
    [34, 10, 0, 0],
    [34, 12, 1, 0.05],
    [34, 14, 0, -0.03],
    [34, 16, 1, 0],
    [41, 9, 1, 0],
    [41, 12, 0, 0.04],
    [41, 14, 1, -0.06],
    [41, 16, 0, 0],
    [41, 19, 1, 0.09],
  ])
    put('wbed' + v, x + 0.5, y + 0.5, (x > 40 ? Math.PI : 0) + j, [[x, y]]);
  put('wlamp', 38.6, 11.4, 0, []);
  put('wdesk', 31, 17.5, 0, [
    [30, 17],
    [31, 17],
  ]);
  for (const [x, y, a] of [
    [23, 16, 0],
    [24, 16, 0],
    [24, 20, Math.PI],
    [25, 20, Math.PI],
  ])
    put('wseats', x + 0.5, y + 0.5, a, [[x, y]], 0, a ? 6 : -6);
}
// County Hospital's: two wards to a wing, their beds down both long walls and the aisle clear, the gap between the two
// and every doorway too; the front desk facing the doors he comes out of, and the seats down each side of the lobby.
// Whoever had the wards last left a lantern on the floor of each wing
function wards(k) {
  const put = putIn(k);
  // [x, which way the head is, the rows]
  for (const [x, left, rows] of [
    [13, true, [9, 11, 13, 16, 18, 20]],
    [17, false, [9, 11, 13, 17]],
    [19, true, [9, 11, 13, 17, 19]],
    [23, false, [9, 11, 13, 19]],
    [35, true, [9, 11, 13, 18, 20]],
    [39, false, [9, 11, 13, 17]],
    [41, true, [9, 11, 13, 17, 19]],
    [45, false, [9, 13, 15, 17, 19]],
  ])
    rows.forEach((y, i) => {
      const h = (x * 7 + y * 13 + i) % 11; // (made up, or stripped and bled on; a few pulled askew)
      put(
        'wbed' + (h < 5 ? 0 : 1),
        x + 0.5,
        y + 0.5,
        (left ? 0 : Math.PI) + (h % 4 ? 0 : 0.07) - (h === 6 ? 0.08 : 0),
        [[x, y]]
      );
    });
  put('wdesk', 30, 14.5, 0, [
    [29, 14],
    [30, 14],
  ]);
  for (const [x, y, a] of [
    [26, 13, 0],
    [32, 13, 0],
    [26, 19, Math.PI],
    [27, 19, Math.PI],
    [31, 19, Math.PI],
    [32, 19, Math.PI],
  ])
    put('wseats', x + 0.5, y + 0.5, a, [[x, y]], 0, a ? 6 : -6);
  put('wlamp', 15.4, 14.7, 0, []);
  put('wlamp', 43.4, 14.9, 0, []);
  WARD.lamps = [
    [30.12 * TILE, 14.67 * TILE, 200, 25.8],
    [15.4 * TILE, 14.7 * TILE, 230, 3.6],
    [43.4 * TILE, 14.9 * TILE, 230, 3.6],
  ];
}
// St. Mary's oxygen (game/oxygen.js): where each bottle stands, in px, and how high (on a trolley); the trolleys; and the spots a
// night's job is done at, in squares
export const OXY = { on: false, at: [], carts: [], jobs: { gen: [31.5, 25.5], rescue: [37.5, 18.5] } };
function oxygen(k) {
  const keep = [];
  OXY.on = true;
  OXY.at = [];
  OXY.carts = [];
  for (const [tx, ty, a] of [
    [26.4, 26.3, 0.12],
    [45.4, 25.5, -0.2],
    [50.4, 33.5, 0.08],
  ]) {
    const x = tx * TILE,
      y = ty * TILE,
      c = Math.cos(a),
      s = Math.sin(a);
    PIT.props.push({ kind: 'oxytr', x, y, a });
    OXY.carts.push([x, y]);
    for (const [u, v] of [
      [-4.6, -4],
      [4.6, -4],
      [-4.6, 4],
      [4.6, 4],
    ])
      OXY.at.push([x + u * c - v * s, y + u * s + v * c, 2.8]);
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) keep.push([Math.floor(tx) + i, Math.floor(ty) + j]); // (room to walk round it)
  }
  OXY.at.push([34.35 * TILE, 13.55 * TILE, 0], [41.6 * TILE, 11.5 * TILE, 0]); // by the beds
  for (const [x, y] of Object.values(OXY.jobs)) keep.push([Math.floor(x), Math.floor(y)]);
  const held = keep.filter(([x, y]) => k.free(x, y));
  for (const [x, y] of held) k.set(x, y, 1);
  return () => held.forEach(([x, y]) => k.clear(x, y));
}
// what the Guard left at Mill River (game/guardpost.js), in px but for walls (squares of the map): the heavy gun and the way
// it was left pointing, the sandbags round it, the spots its belts lie, the strips of mines ([x0, y0, x1, y1] and where
// each one's sign is) and every mine in them, where the relay's generator is, and the lanterns
export const POST = {
  on: false,
  gun: [0, 0],
  face: 0,
  walls: [],
  belts: [],
  fields: [],
  mines: [],
  gen: [0, 0],
  lamps: [],
};
// the squares it needs kept clear till the rest is laid out; then put, and the ground made good
function guardCamp(k) {
  Object.assign(POST, { on: true, gun: [21 * TILE, 35 * TILE], face: 0, walls: [], fields: [], mines: [] });
  POST.belts = [
    [14.55, 24.5],
    [20.6, 47.2],
    [44.3, 24.4],
  ].map(([x, y]) => [x * TILE, y * TILE]);
  POST.gen = [18.1 * TILE, 37.6 * TILE];
  POST.lamps = [
    [14.5 * TILE, 24.7 * TILE],
    [19.4 * TILE, 33.4 * TILE],
    [20.7 * TILE, 46.6 * TILE],
  ];
  const wall = (...sq) => sq.forEach(([x, y]) => (stone(k, x, y), PIT.clear.add(at(x, y)), POST.walls.push(at(x, y)))),
    bags = (...at3) => at3.forEach(([x, y, a = 0]) => PIT.props.push({ kind: 'bags', x: x * TILE, y: y * TILE, a })),
    Q = Math.PI / 2;
  wall([20, 33], [21, 33], [22, 33], [22, 34], [22, 35], [22, 36], [21, 36], [20, 36]);
  bags(
    [20.5, 33.6],
    [21.5, 33.6],
    [22.4, 33.75, Q],
    [22.4, 34.6, Q],
    [22.4, 35.5, Q],
    [22.4, 36.3, Q],
    [21.4, 36.42],
    [20.4, 36.42]
  );
  // the lookout down the river
  wall([22, 46], [22, 47], [21, 45]);
  bags([22.3, 46.2, Q], [22.3, 47.2, Q], [21.6, 45.55]);
  machine(k, 'gtent', 16.6, 22.4, 0, [15, 21, 17, 23]);
  machine(k, 'gtent', 12.4, 22.6, 0.05, [11, 21, 13, 23]);
  machine(k, 'gcrates', 18.7, 23.4, 0.1, [18, 23, 18, 23]);
  machine(k, 'gcrates', 45.6, 24.4, -0.25, [45, 24, 45, 24]);
  const keep = [];
  for (const [x0, y0, x1, y1] of [
    [20, 34, 21, 35],
    [17, 33, 19, 38],
    [11, 24, 18, 24],
    [19, 46, 21, 48],
    [43, 24, 44, 24],
    [11, 35, 16, 39],
    [37, 20, 40, 25],
    [36, 35, 42, 40],
  ])
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) if (!grid[at(x, y)]) keep.push([x, y]), k.set(x, y, 1);
  for (const [x0, y0, x1, y1, sx, sy] of [
    [11.2, 36.2, 16.6, 39.4, 14, 36.05],
    [37, 20.4, 40.6, 24.9, 38.6, 25.05],
    [36.8, 36.3, 42.2, 40, 39.4, 36.15],
  ]) {
    POST.fields.push([x0, y0, x1, y1, sx, sy].map(v => v * TILE));
    PIT.props.push({ kind: 'minesign', x: sx * TILE, y: sy * TILE, a: rand(-0.06, 0.06) });
    const nx = Math.round((x1 - x0) / 1.15),
      ny = Math.round((y1 - y0) / 1.05);
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++)
        POST.mines.push([
          (x0 + ((i + 0.5 + (j % 2 ? 0.22 : -0.22)) * (x1 - x0)) / nx + rand(-0.12, 0.12)) * TILE,
          (y0 + ((j + 0.5) * (y1 - y0)) / ny + rand(-0.12, 0.12)) * TILE,
        ]);
  }
  return () => keep.forEach(([x, y]) => k.clear(x, y));
}
export const onSpanT = (tx, ty, m = 0) =>
  SPAN.on && tx >= SPAN.x0 - m && tx < SPAN.x1 + m && ty >= SPAN.y0 && ty < SPAN.y1;
export function riverAt(y) {
  const p = RIVER.ph;
  return [
    25 + Math.sin(y * 0.21 + p) * 1.4 + Math.sin(y * 0.53 + p * 2) * 0.45,
    34.5 + Math.sin(y * 0.17 + p + 2) * 1.3 + Math.sin(y * 0.61 + p * 3) * 0.4,
  ];
}
function paint(x0, y0, x1, y1, code) {
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) if (x > 1 && y > 1 && x < MW - 2 && y < MH - 2) ROAD[at(x, y)] = code;
}
// a street: three tiles of asphalt and a sidewalk each side, the whole width or height of the map
function streetX(rx) {
  for (let y = 2; y < MH - 2; y++)
    for (let d = -2; d <= 2; d++)
      ROAD[at(rx + d, y)] = Math.abs(d) <= 1 ? 1 : Math.max(ROAD[at(rx + d, y)] === 1 ? 1 : 0, 2);
}
function streetY(ry, x0 = 2, x1 = MW - 3) {
  for (let x = x0; x <= x1; x++)
    for (let d = -2; d <= 2; d++) ROAD[at(x, ry + d)] = Math.abs(d) <= 1 ? 1 : ROAD[at(x, ry + d)] === 1 ? 1 : 2;
}
function highway() {
  for (let x = 2; x < MW - 2; x++) for (let d = -4; d <= 4; d++) ROAD[at(x, 30 + d)] = Math.abs(d) <= 3 ? 1 : 2;
}
// a room: walls round a floor, gaps for its doors ([side 0 top, 1 right, 2 bottom, 3 left; where along it; how
// wide]). Rooms may share a wall: a door cut in it opens it for both
function room(k, x, y, w, h, o = {}) {
  const doors = o.doors || [],
    p = o.p ?? 1,
    gap = (side, i) => doors.some(([s, a, wd = 1]) => s === side && i >= a && i < a + wd),
    wall = (tx, ty, isGap) => {
      if (isGap) k.clear(tx, ty);
      else if (Math.random() < p) k.set(tx, ty, 5);
    };
  for (let i = 0; i < w; i++) {
    wall(x + i, y, gap(0, i));
    wall(x + i, y + h - 1, gap(2, i));
  }
  for (let j = 1; j < h - 1; j++) {
    wall(x, y + j, gap(3, j));
    wall(x + w - 1, y + j, gap(1, j));
  }
  k.houses.push({ x, y, w, h, style: o.style, open: !!o.open, shop: o.shop });
}
function car(k, tx, ty, o = {}) {
  const n = o.truck ? 3 : 2,
    cells = [];
  for (let i = 0; i < n; i++) cells.push(o.vert ? [tx, ty + i] : [tx + i, ty]);
  if (cells.some(([x, y]) => !k.free(x, y))) return false;
  for (const [x, y] of cells) k.set(x, y, 6);
  k.cars.push({
    tx,
    ty,
    x: (tx + (o.vert ? 0.5 : n / 2)) * TILE,
    y: (ty + (o.vert ? n / 2 : 0.5)) * TILE,
    a: (o.vert ? Math.PI / 2 : 0) + (o.flip ? Math.PI : 0) + (o.jit ?? rand(-0.08, 0.08)),
    col: o.col || pick(k.CAR_COLS),
    burnt: o.burnt ?? Math.random() < 0.2,
    truck: !!o.truck,
    tanker: !!o.tanker,
    police: !!o.police,
    amb: !!o.amb,
    kerb: !!o.kerb,
  });
  return true;
}
function tree(k, x, y, s = 1) {
  if (!k.free(x, y) || ROAD[at(x, y)]) return false;
  k.set(x, y, 3);
  k.trees.push({
    tx: x,
    ty: y,
    x: (x + 0.5) * TILE,
    y: (y + 0.5) * TILE,
    v: randi(0, 2),
    rot: rand(0, TAU),
    s: rand(0.85, 1.15) * s,
    fade: 1,
    sway: rand(0, TAU),
  });
  return true;
}
function fire(k, x, y) {
  if (!k.free(x, y)) return false;
  k.set(x, y, 7);
  k.fires.push({ tx: x, ty: y, x: (x + 0.5) * TILE, y: (y + 0.5) * TILE, ph: rand(0, 10) });
  return true;
}
function box(k, x, y, hue = 0, hp = 45) {
  if (!k.free(x, y)) return false;
  k.set(x, y, 4);
  k.crystals.push({
    x: (x + 0.5) * TILE,
    y: (y + 0.5) * TILE,
    tx: x,
    ty: y,
    hue,
    alive: true,
    hp,
    flash: 0,
    grow: 1,
    rot: rand(-0.1, 0.1),
    s: rand(0.9, 1.05),
  });
  return true;
}
function fence(k, x, y, n, hz, gaps = []) {
  for (let i = 0; i < n; i++) {
    if (gaps.some(([a, b]) => i >= a && i <= b)) continue;
    const tx = hz ? x + i : x,
      ty = hz ? y : y + i;
    if (k.free(tx, ty) && !ROAD[at(tx, ty)]) k.set(tx, ty, 9);
  }
}
function rubble(k, x, y, n = randi(1, 3)) {
  for (let i = 0; i < n; i++) {
    if (k.free(x, y) && ROAD[at(x, y)] !== 1 && !roofed(k, x, y, 1)) k.set(x, y, 2); // never in a doorway
    x = Math.max(3, Math.min(MW - 4, x + randi(-1, 1)));
    y = Math.max(3, Math.min(MH - 4, y + randi(-1, 1)));
  }
}
// tries a placement at random spots in a box until n of them take
function scatter(n, x0, y0, x1, y1, fn, tries = 300) {
  for (let i = 0, t = 0; i < n && t < tries; t++) if (fn(randi(x0, x1), randi(y0, y1))) i++;
}
// small houses, like the town's, inside a box
function homes(k, n, x0, y0, x1, y1, p = 0.8) {
  scatter(
    n,
    x0,
    y0,
    x1,
    y1,
    (x, y) => {
      const w = randi(4, 6),
        h = randi(4, 6);
      if (x + w > x1 || y + h > y1) return false;
      for (let j = -1; j <= h; j++)
        for (let i = -1; i <= w; i++) if (ROAD[at(x + i, y + j)] || grid[at(x + i, y + j)]) return false;
      if (k.houses.some(o => x < o.x + o.w + 2 && x + w + 2 > o.x && y < o.y + o.h + 2 && y + h + 2 > o.y))
        return false;
      const door = randi(0, 3),
        mid = s => (s % 2 ? Math.floor(h / 2) : Math.floor(w / 2));
      room(k, x, y, w, h, { p, doors: [[door, mid(door), 2]] });
      return true;
    },
    500
  );
}
// under a roof (or within m tiles of one, so nothing blocks a door), or on ground kept clear (a helipad)
const roofed = (k, x, y, m) =>
  k.houses.some(o => !o.open && x >= o.x - m && x <= o.x + o.w - 1 + m && y >= o.y - m && y <= o.y + o.h - 1 + m);
// the things every place has a few of: rubble, fire barrels, electrical boxes on the sidewalks, dead trees
function dressing(k, o = {}) {
  const kept = (x, y, m) =>
    roofed(k, x, y, m) || (o.keep || []).some(([x0, y0, x1, y1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1);
  scatter(
    o.rubble ?? 10,
    4,
    4,
    MW - 5,
    MH - 5,
    (x, y) => k.clearOK(x, y, 7) && !ROAD[at(x, y)] && k.free(x, y) && !kept(x, y, 1) && (rubble(k, x, y), true)
  );
  scatter(
    o.fires ?? 5,
    4,
    4,
    MW - 5,
    MH - 5,
    (x, y) =>
      ROAD[at(x, y)] !== 1 &&
      k.clearOK(x, y, 5) &&
      !kept(x, y, 1) &&
      !k.fires.some(f => Math.hypot(f.tx - x, f.ty - y) < 9) &&
      fire(k, x, y)
  );
  scatter(
    o.boxes ?? 6,
    4,
    4,
    MW - 5,
    MH - 5,
    (x, y) =>
      ROAD[at(x, y)] === 2 &&
      k.clearOK(x, y, 6) &&
      !kept(x, y, 1) &&
      !k.crystals.some(c => Math.hypot(c.tx - x, c.ty - y) < 6) &&
      box(k, x, y, Math.random() < 0.5 ? 0 : 1)
  );
  scatter(
    o.trees ?? 12,
    4,
    4,
    MW - 5,
    MH - 5,
    (x, y) =>
      k.clearOK(x, y, 6) && !kept(x, y, 1) && !k.trees.some(t => Math.hypot(t.tx - x, t.ty - y) < 4) && tree(k, x, y)
  );
}
// lamps along the streets, alternating sides, as in town
function streetLamps(k, RX, RY) {
  for (const rx of RX)
    for (let y = 5, s = 1; y < MH - 4; y += 7, s = -s) {
      if (RY.some(r => Math.abs(r - y) < 3)) continue;
      const bx = (rx + s * 2 + 0.5) * TILE + s * 12,
        by = (y + 0.5) * TILE;
      k.lampAt(bx, by, bx - s * 54, by);
    }
  for (const ry of RY)
    for (let x = 5, s = 1; x < MW - 4; x += 7, s = -s) {
      if (RX.some(r => Math.abs(r - x) < 3)) continue;
      const by = (ry + s * 2 + 0.5) * TILE + s * 12,
        bx = (x + 0.5) * TILE;
      k.lampAt(bx, by, bx, by - s * 54);
    }
}
function highwayLamps(k, skip = () => false) {
  for (let x = 5, i = 0; x < MW - 4; x += 8, i++) {
    if (skip(x)) continue;
    const top = i % 2 === 0,
      by = top ? 26.5 * TILE - 14 : 34.5 * TILE + 14;
    k.lampAt((x + 0.5) * TILE, by, (x + 0.5) * TILE, by + (top ? 60 : -60));
  }
}
// wrecks along a highway's lanes, and the odd concrete barrier
function highwayWrecks(k, n, skip = () => false) {
  scatter(
    n,
    3,
    0,
    MW - 6,
    0,
    x => {
      const lane = pick([-3, -2, -1, 1, 2, 3]),
        y = 30 + lane,
        truck = Math.random() < 0.12;
      if (skip(x) || (Math.abs(x - k.c0) < 5 && Math.abs(lane) < 3)) return false;
      if (k.cars.some(c => Math.abs(c.ty - y) < 1 && Math.abs(c.tx - x) < 5)) return false;
      return car(k, x, y, {
        truck,
        flip: lane < 0,
        col: truck ? '#c8c8c0' : undefined,
        burnt: Math.random() < 0.3,
        jit: Math.random() < 0.15 ? rand(0.25, 0.5) * (Math.random() < 0.5 ? -1 : 1) : rand(-0.12, 0.12),
      });
    },
    600
  );
}
function roadWrecks(k, RX, RY, n) {
  scatter(
    n,
    0,
    0,
    0,
    0,
    () => {
      const vert = RX.length && (Math.random() < 0.5 || !RY.length),
        rc = pick(vert ? RX : RY),
        lane = pick([-1, 1, 0]),
        along = randi(4, MH - 6),
        x = vert ? rc + lane : along,
        y = vert ? along : rc + lane;
      if (!k.clearOK(x, y, 6) || k.cars.some(c => Math.hypot(c.tx - x, c.ty - y) < 5)) return false;
      return car(k, x, y, { vert, flip: Math.random() < 0.5, jit: rand(-0.22, 0.22), burnt: Math.random() < 0.3 });
    },
    400
  );
}

// the school's bell: the tile of its front wall it hangs on, no window there (houses.js), and whether this map has it
export const BELL_AT = { on: false, tile: [32, 42] };
const shop = (k, x, y, w, h, name, doors) => room(k, x, y, w, h, { style: 'store', shop: name, doors });

// south of Route 9 from the pumps: where the trucks pulled in for the night and never pulled out. The shapes are models of
// their own (tools/mesh/truckstop.mjs); their tiles are tall furniture to the dead, to light and to rounds
export function truckPark(k, keep) {
  const tall = (x0, y0, x1, y1) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) k.set(x, y, 13);
  };
  PARK.on = true;
  PIT.props = [];
  paint(8, 37, 50, 56, 3);
  paint(25, 34, 32, 36, 3); // the way in off the road
  room(k, 41, 38, 9, 7, { style: 'store', shop: 'garage', doors: [[2, 3, 3]] }); // the workshop
  for (const [x, y] of PARK.cold) tall(x, y, x, y + 5);
  for (const [x, y] of PARK.logs) tall(x, y, x, y + 5);
  // the back row: a trailer still on its tractor, one dropped on its legs, and two tractors with nothing behind them
  const parked = (kind, x, y, a, ...box) => {
    tall(...box);
    PIT.props.push({ kind, x: x * TILE, y: y * TILE, a });
  };
  parked('boxtr', 15, 54.5, Math.PI, 12, 54, 17, 54);
  parked('rig0', 19.45, 54.5, 0, 18, 54, 20, 54);
  parked('boxtr', 28, 54.5, 0, 25, 54, 30, 54);
  parked('rig1', 38.5, 49.6, -Math.PI / 2, 38, 48, 38, 51);
  parked('rig0', 10.5, 40.6, Math.PI / 2, 10, 39, 10, 42);
  keep(...PARK.yard);
  car(k, 44, 47, { burnt: false });
  car(k, 45, 52, { truck: true, col: '#8a8f6a', burnt: false });
  if (Math.random() < 0.6) car(k, 34, 55, { burnt: true });
  if (Math.random() < 0.6) car(k, 13, 39, { vert: true });
  for (const [x, y] of [
    [14.2, 44.3],
    [23.5, 44.3],
    [33.2, 44.3],
    [22.5, 53],
    [40.2, 46],
  ])
    k.lampAt(x * TILE, y * TILE, x * TILE, y * TILE + 44);
}
// what's painted on it: the bays, the lanes' arrows, what the tyres and the tanks have left
function paintPark(a) {
  const T = TILE;
  a.strokeStyle = 'rgba(232,228,214,0.42)';
  a.lineWidth = 3;
  for (let x = 15.5; x <= 32; x += 4) {
    a.beginPath();
    a.moveTo(x * T, 37.6 * T);
    a.lineTo(x * T, 43.8 * T);
    a.stroke();
  }
  for (let x = 11.4; x <= 32; x += 6.6) {
    a.beginPath();
    a.moveTo(x * T, 53.3 * T);
    a.lineTo(x * T, 55.9 * T);
    a.stroke();
  }
  a.fillStyle = 'rgba(232,228,214,0.3)';
  a.font = '900 40px Kanit, sans-serif';
  a.textAlign = 'center';
  a.textBaseline = 'middle';
  a.fillText('TRUCKS ONLY', 28.5 * T, 36 * T);
  a.font = '900 26px Kanit, sans-serif';
  a.fillText('NO OVERNIGHT PARKING', 23.5 * T, 52.4 * T);
  // before the doors of two of them, in the words of whoever loaded them (marks.js)
  for (const [i, c, ...w] of [
    [1, '#b23a2c', 'DEAD', 'INSIDE'],
    [2, '#ded6c2', 'KEEP', 'COLD'],
  ])
    w.forEach((t, j) =>
      spray(a, 1, (PARK.cold[i][0] + 0.5) * T, (PARK.cold[i][1] + 7.5 + j * 0.62) * T, t, rand(-0.06, 0.06), c, 27)
    );
  a.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    // wide turns, locked wheels
    const x = rand(10, 48) * T,
      y = rand(44.5, 52) * T,
      r = rand(60, 190),
      g = rand(0, TAU);
    a.strokeStyle = `rgba(16,16,17,${rand(0.14, 0.34)})`;
    a.lineWidth = rand(5, 8);
    for (const o of [0, 13]) {
      a.beginPath();
      a.arc(x, y, r + o, g, g + rand(0.4, 1.1));
      a.stroke();
    }
  }
  const stain = (x, y, r, c) => {
    const g = a.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, c);
    g.addColorStop(1, 'rgba(10,10,11,0)');
    a.fillStyle = g;
    a.beginPath();
    a.ellipse(x, y, r, r * rand(0.6, 0.9), rand(0, TAU), 0, TAU);
    a.fill();
  };
  for (let i = 0; i < 40; i++) stain(rand(9, 49) * T, rand(37.5, 55.5) * T, rand(10, 46), 'rgba(10,10,11,0.4)');
  for (const [x, y] of PARK.cold) {
    // what has run out under the doors, and been walked in
    for (let i = 0; i < 5; i++)
      stain((x + rand(0.1, 0.9)) * T, (y + 6 + rand(0, 0.5)) * T, rand(9, 24), 'rgba(52,10,8,0.6)');
    for (let i = 0; i < 3; i++) {
      const x0 = (x + rand(0.2, 0.8)) * T;
      a.strokeStyle = 'rgba(50,11,8,0.38)';
      a.lineWidth = rand(6, 11);
      a.beginPath();
      a.moveTo(x0, (y + 6.1) * T);
      a.quadraticCurveTo(x0 + rand(-20, 20), (y + 6.8) * T, x0 + rand(-50, 50), (y + rand(7, 8.2)) * T);
      a.stroke();
    }
  }
}

export const LAYOUTS = {
  // Main Street: the town's three streets each way, and along the north side of Route 9 its shops, shoulder to
  // shoulder with their windows on the pavement: the laundromat, the diner and the pharmacy, the hardware store with the
  // relay's mast on its roof, the barber's, the bank. Behind them and across the road, what's left of people's houses
  main(k) {
    const RX = [12, 30, 47],
      RY = [13, 30, 46];
    k.roads(RX, RY);
    RX.forEach(streetX);
    RY.forEach(y => streetY(y));
    shop(k, 3, 22, 7, 6, 'laundry', [[2, 3, 1]]);
    shop(k, 15, 21, 8, 7, 'diner', [[2, 3, 2]]);
    shop(k, 22, 22, 6, 6, 'pharmacy', [[2, 3, 1]]);
    shop(k, 33, 21, 7, 7, 'hardware', [[2, 3, 1]]);
    shop(k, 39, 22, 6, 6, 'barber', [[2, 2, 1]]);
    shop(k, 50, 21, 7, 7, 'bank', [[2, 3, 1]]);
    // parked at the kerb where they were left. The one outside the diner is what the moment there turns on (moments.js):
    // always a plain car, as the radio calls it (fire.js: never the fuel van)
    car(k, 16, 29, { burnt: false, kerb: true, jit: rand(-0.03, 0.03) });
    for (const [x, y, p] of [
      [5, 29, 0.6],
      [40, 29, 0.8],
      [52, 29, 0.7],
      [20, 31, 0.6],
      [38, 31, 0.6],
      [54, 31, 0.5],
    ])
      if (Math.random() < p) car(k, x, y, { flip: y > 30, jit: rand(-0.05, 0.05) });
    k.bigRuin();
    homes(k, 10, 3, 33, MW - 4, MH - 4);
    homes(k, 5, 3, 3, MW - 4, 11);
    fence(k, 15, 18, 5, true);
    fence(k, 24, 18, 4, true);
    fence(k, 35, 18, 6, true);
    fence(k, 51, 18, 5, true);
    roadWrecks(k, RX, RY, 8);
    dressing(k, { rubble: 9, fires: 7, boxes: 9, trees: 14 });
    streetLamps(k, RX, RY);
  },
  // St. Mary's: an avenue with one cross street; the clinic and its car park north of it, the school and its
  // fenced yard south, a few houses west, a gym the size of a barn
  clinic(k) {
    BELL_AT.on = true;
    const RX = [16],
      RY = [30];
    k.roads(RX, RY);
    streetX(16);
    streetY(30);
    paint(21, 22, 46, 27, 3); // the clinic car park
    paint(21, 33, 53, 34, 2); // the school's front walk
    room(k, 22, 8, 12, 8, { style: 'store', doors: [[2, 5, 1]] }); // offices
    room(k, 22, 15, 12, 7, {
      style: 'store',
      doors: [
        [2, 5, 3],
        [0, 5, 1],
        [1, 3, 1],
      ],
    }); // the lobby
    room(k, 33, 8, 10, 14, {
      style: 'store',
      doors: [
        [3, 10, 1],
        [2, 4, 1],
      ],
    }); // the ward
    ward(k);
    for (const x of [24, 27, 30, 37, 40])
      if (Math.random() < 0.65) car(k, x, 23, { vert: true, flip: Math.random() < 0.5 });
    car(k, 43, 23, { vert: true, truck: true, amb: true, col: '#e6e4dc', burnt: false }); // the ambulance, still where it was left
    for (const x of [22, 28, 34]) {
      const doors = [[2, 2, 1]];
      if (x === 28) doors.push([0, 3, 1]); // the front door, off the walk
      if (x === 34) doors.push([1, 2, 1]); // through to the gym
      room(k, x, 36, 7, 7, { style: 'store', doors });
    } // classrooms
    room(k, 40, 35, 12, 11, {
      style: 'store',
      doors: [
        [3, 3, 1],
        [2, 5, 1],
        [0, 5, 1],
      ],
    }); // the gym
    fence(k, 20, 47, 35, true, [
      [4, 6],
      [11, 12],
      [25, 26],
    ]);
    fence(k, 20, 48, 8, false);
    fence(k, 54, 48, 8, false);
    fence(k, 20, 55, 35, true, [[16, 18]]);
    paint(28, 49, 40, 53, 3); // the basketball court
    const oxyDone = oxygen(k); // the clinic's oxygen, and where the jobs are
    k.bigRuin();
    homes(k, 4, 3, 3, 13, 56);
    homes(k, 2, 45, 3, 56, 20);
    roadWrecks(k, RX, RY, 9);
    dressing(k, { trees: 14 });
    streetLamps(k, RX, RY);
    k.lampAt(34 * TILE, 24.5 * TILE, 34 * TILE, 24.5 * TILE + 40); // between the bays
    k.lampAt(48.5 * TILE, 47.5 * TILE, 48.5 * TILE, 47.5 * TILE + 40); // beside the school gate, not in it
    oxyDone();
  },
  // the Starlite Motel: a row of rooms with the office at the end, their car park and the pool, on Route 9; across the
  // highway the fire station, burnt out, its engines still inside
  motel(k) {
    k.roads([], [30]);
    highway();
    paint(7, 15, 39, 24, 3);
    paint(40, 17, 47, 24, 3); // the car park, up to the rooms' doors and round the office
    for (let i = 0; i < 8; i++) room(k, 8 + i * 4, 9, 5, 6, { doors: [[2, 2, 1]] });
    room(k, 40, 9, 7, 8, {
      style: 'store',
      doors: [
        [2, 3, 1],
        [3, 3, 1],
      ],
    }); // the office
    // the pool, in its concrete, and at its edge the box the neon sign is wired to: nothing else stands in it or round it
    POOL.on = true;
    paint(POOL.x0 - 1, POOL.y0 - 1, POOL.x1, POOL.y1, 2);
    const wet = [];
    for (let y = POOL.y0 - 1; y <= POOL.y1; y++) for (let x = POOL.x0 - 1; x <= POOL.x1; x++) wet.push([x, y]);
    box(k, 19, 18, 1);
    Object.assign(k.crystals[k.crystals.length - 1], { pool: true, rot: 0 });
    // the hose, from the hydrant at the kerb across the station's apron: kept clear too
    HOSE.on = true;
    for (let y = 34; y <= 36; y++) for (let x = 28; x <= 35; x++) wet.push([x, y]);
    const held = wet.filter(([x, y]) => k.free(x, y));
    for (const [x, y] of held) k.set(x, y, 1); // (kept, till everything else has its place: below)
    PIT.props = [
      { kind: 'ladder', x: POOL.x1 * TILE + 2, y: 20.4 * TILE, a: 0 },
      { kind: 'lounger', x: 17.9 * TILE, y: 23.5 * TILE, a: 0.12 },
      { kind: 'lounger', x: 20.2 * TILE, y: 23.55 * TILE, a: -0.3 },
      { kind: 'lounger', x: 24.1 * TILE, y: 23.5 * TILE, a: 2.7 },
      { kind: 'hydrant', x: HOSE.hyd[0], y: HOSE.hyd[1], a: 0 },
    ];
    for (let i = 0; i < 8; i++) if (Math.random() < 0.65) car(k, 9 + i * 4, 16, { vert: true, flip: true });
    for (let i = 0; i < 6; i++) if (Math.random() < 0.45) car(k, 10 + i * 6, 21, { vert: true });
    paint(29, 35, 43, 36, 3); // the fire station apron
    room(k, 30, 37, 13, 9, { style: 'store', p: 0.82, open: true, doors: [[0, 3, 7]] }); // burnt out: its roof fell in on the engines
    car(k, 33, 39, { vert: true, truck: true, col: '#9a2a22', burnt: true });
    car(k, 38, 39, { vert: true, truck: true, col: '#a8322a', burnt: false });
    fire(k, 35, 43);
    fire(k, 40, 44);
    k.bigRuin();
    homes(k, 3, 3, 38, 27, 56, 0.75);
    for (let i = 0; i < 5; i++) {
      const x = randi(4, MW - 8),
        y = 30 + pick([-2, 2]);
      let ok = Math.abs(x - k.c0) > 6;
      for (let j = 0; j < 3; j++) if (!k.free(x + j, y)) ok = false;
      if (ok) for (let j = 0; j < 3; j++) k.set(x + j, y, 5);
    }
    highwayWrecks(k, 18);
    dressing(k, { boxes: 0, trees: 12, keep: [[POOL.x0 - 3, POOL.y0 - 2, POOL.x1 + 2, POOL.y1 + 3]] });
    highwayLamps(k);
    for (const x of [14, 26, 38]) k.lampAt(x * TILE, 19.5 * TILE, x * TILE, 19.5 * TILE + 40);
    for (const [x, y] of held) k.clear(x, y);
  },
  // the quarry: a gravel haul road, the yard with its office, shed and machines, and south of it the pit, its
  // rocky rim broken by the ramp the trucks went down. The convoy's trucks are still in it
  quarry(k) {
    PIT.props = [];
    PIT.tiles.clear();
    PIT.clear.clear();
    k.roads([], [30]);
    paint(2, 29, MW - 3, 31, 4);
    paint(8, 18, 50, 27, 4);
    paint(28, 32, 32, 36, 4);
    paint(9, 37, 51, 56, 4);
    putDaniel(k, car, tree); // on the road in (clues.js)
    room(k, 10, 10, 8, 7, { style: 'store', doors: [[2, 3, 1]] }); // the office
    room(k, 34, 10, 12, 8, { style: 'store', p: 0.9, doors: [[2, 2, 8]] }); // the equipment shed, open at the front
    // the pit's wall, cut back in steps: along its north edge, but for the ramp, and down both its sides
    for (let x = 8; x <= 52; x += x === 26 ? 7 : 2) {
      for (let i = 0; i < 2; i++) if (x + i <= 52) stone(k, x + i, 36);
      PIT.props.push({ kind: 'pitwall', x: (x + 1) * TILE, y: 36.5 * TILE, a: 0 });
    }
    for (let y = 37; y <= 56; y += 2)
      for (const x of [8, 52]) {
        stone(k, x, y);
        stone(k, x, y + 1);
        PIT.props.push({
          kind: 'pitwall',
          x: (x + 0.5) * TILE,
          y: (y + 1) * TILE,
          a: ((x === 8 ? -1 : 1) * Math.PI) / 2,
        });
      }
    // what dug it: the excavator, stopped with its bucket down in a heap; the belt the stone went up, in the yard
    machine(k, 'digger', 47.5, 52, Math.PI, [47, 51, 49, 52], [45, 51, 45, 52]);
    machine(k, 'heap', 43.7, 52, 0.7, [42, 51, 44, 52]);
    machine(k, 'belt', 40.4, 24, 0, [38, 23, 38, 24], [41, 23, 41, 24]);
    machine(k, 'heap', 43.6, 24, 0, [42, 23, 44, 24]);
    machine(k, 'heap', 12.6, 47.5, 2.1, [11, 46, 13, 48]);
    machine(k, 'heap', 37.6, 41, 4, [36, 40, 38, 41]);
    const trucks = [
      [14, 42],
      [21, 46, true],
      [33, 44],
      [40, 49, true],
      [16, 51],
      [44, 40],
    ];
    for (const [x, y, tk] of trucks)
      car(k, x, y, {
        truck: true,
        tanker: !!tk,
        col: tk ? undefined : pick(['#c8c8c0', '#8a8f6a', '#b0a890']),
        burnt: Math.random() < 0.25,
        flip: Math.random() < 0.5,
      });
    scatter(
      6,
      11,
      39,
      49,
      54,
      (x, y) => k.free(x, y) && Math.hypot(x - 30, y - 38) > 4 && (rubble(k, x, y, randi(2, 4)), true)
    ); // rock piles on the pit floor
    scatter(3, 10, 19, 36, 26, (x, y) => k.free(x, y) && (rubble(k, x, y, randi(2, 5)), true)); // broken stone in the yard
    car(k, 22, 21, { truck: true, col: '#c9a23a', burnt: false });
    car(k, 27, 24, { col: '#c9a23a', burnt: false });
    for (const [x, y] of [
      [20, 40],
      [38, 53],
      [46, 45],
    ])
      fire(k, x, y);
    k.bigRuin();
    dressing(k, { rubble: 4, fires: 2, boxes: 0, trees: 10 });
    // the ramp, and round the blasting box, kept clear: rock's coming down on the one, and you stand at the other
    SHOT.on = true;
    for (let y = 32; y <= 38; y++)
      for (let x = y < 35 ? 23 : 28; x <= 32; x++) if (!PIT.tiles.has(at(x, y))) k.clear(x, y);
    for (const [x, y] of [
      [12, 27.6],
      [30, 27.6],
      [46, 27.6],
      [26, 37.6],
      [34, 37.6],
    ])
      k.lampAt(x * TILE, y * TILE, x * TILE, y * TILE + 50, true);
  },
  // Mill River: Route 9 crosses it on a bridge. The water can't be waded (you can shoot over it), so the
  // bridge is the only way over: everything coming from the far bank comes across it
  bridge(k) {
    k.roads([], [30]);
    highway();
    RIVER.ph = rand(0, TAU);
    for (let y = 2; y < MH - 2; y++) {
      if (y >= 26 && y <= 34) continue;
      const [l, r] = riverAt(y + 0.5);
      for (let x = 2; x < MW - 2; x++) if (x + 0.5 > l && x + 0.5 < r) k.set(x, y, 11); // water (11: 10 is a dumpster)
    } // a tile is water where its middle is in the river: the banks are drawn on the same curves
    SPAN.on = true;
    SPAN.cx = 30 * TILE;
    SPAN.house = [21.5 * TILE, 24 * TILE];
    SPAN.box = [21.5 * TILE + 38, 25.5 * TILE];
    const clear = [];
    for (let y = SPAN.y0; y < SPAN.y1; y++) for (let x = SPAN.x0 - 1; x <= SPAN.x1; x++) clear.push([x, y]);
    for (const x of [20, 21, 22]) clear.push([x, 25]);
    for (const [x, y] of clear) k.set(x, y, 1); // (nothing left standing on the part that opens, or before its box: free again below)
    PIT.props = [];
    PIT.tiles.clear();
    PIT.clear.clear();
    machine(k, 'tender', SPAN.house[0] / TILE, SPAN.house[1] / TILE, 0, [20, 23, 22, 24]); // the tender's house, at the end of it
    car(k, 22, 29, { truck: true, col: '#c8c8c0', jit: 0.42, burnt: false }); // jack-knifed where the bridge begins
    car(k, 36, 32, { flip: true, burnt: true });
    room(k, 41, 18, 7, 6, { style: 'store', doors: [[2, 2, 1]] }); // the bait shop
    const campDone = guardCamp(k); // the Guard's post, on both banks
    homes(k, 3, 3, 3, 22, 20);
    homes(k, 3, 3, 40, 19, 56);
    homes(k, 3, 38, 42, 56, 56);
    k.bigRuin();
    for (let y = 4; y < MH - 4; y++) {
      if (y >= 25 && y <= 35) continue;
      const [l, r] = riverAt(y + 0.5);
      for (const x of [Math.floor(l) - 1, Math.ceil(r)])
        if (!ROAD[at(x, y)] && Math.random() < 0.18) Math.random() < 0.6 ? tree(k, x, y, 1.1) : rubble(k, x, y, 1);
    } // trees and rocks along the banks
    highwayWrecks(k, 14, x => x >= 18 && x <= 38);
    dressing(k, { boxes: 3, trees: 10 });
    highwayLamps(k, x => x >= SPAN.x0 - 2 && x <= SPAN.x1);
    for (const x of [24.4, 35.6]) k.lampAt(x * TILE, 34.5 * TILE + 14, x * TILE, 34.5 * TILE - 46);
    for (const [x, y] of clear) k.clear(x, y);
    campDone();
    // its railings, bank to bank: over the part that opens they're there only while it's down
    for (const [y, s] of [
      [SPAN.y0, 1],
      [SPAN.y1, -1],
    ]) {
      const [l, r] = riverAt(y),
        x0 = Math.floor(l) - 1;
      for (let x = SPAN.x0 - 2; x >= x0 - 1; x -= 2)
        PIT.props.push({ kind: 'rail', x: (x + 1) * TILE, y: y * TILE + s * 2, a: 0 });
      for (let x = SPAN.x0; x < SPAN.x1; x += 2)
        PIT.props.push({ kind: 'rail', x: (x + 1) * TILE, y: y * TILE + s * 2, a: 0, span: true });
      for (let x = SPAN.x1; x <= Math.ceil(r); x += 2)
        PIT.props.push({ kind: 'rail', x: (x + 1) * TILE, y: y * TILE + s * 2, a: 0 });
    }
  },
  // County Hospital: the main building (two wings and the lobby between), its car park on the road, the annex
  // across it, and the helipad on the lawn east of the building, where the evac comes down
  hospital(k) {
    const RX = [],
      RY = [30];
    k.roads(RX, RY);
    streetY(30);
    paint(10, 22, 46, 27, 3);
    room(k, 12, 8, 13, 14, {
      style: 'store',
      doors: [
        [1, 8, 1],
        [2, 5, 1],
      ],
    }); // west wing
    for (let y = 9; y <= 20; y++) if (y < 14 || y > 15) k.set(18, y, 5); // wards along the west wing
    room(k, 24, 12, 11, 10, {
      style: 'store',
      doors: [
        [3, 4, 1],
        [1, 4, 1],
        [2, 4, 3],
      ],
    }); // the lobby
    room(k, 34, 8, 13, 14, {
      style: 'store',
      doors: [
        [3, 8, 1],
        [1, 3, 1],
        [2, 4, 1], // (clear of the wall between its wards)
      ],
    }); // east wing
    for (let y = 9; y <= 20; y++) if (y < 14 || y > 15) k.set(40, y, 5);
    paint(48, 9, 56, 17, 2); // the helipad: a concrete pad
    paint(47, 18, 48, 27, 2); // the path to it from the car park
    k.helipad([52.5 * TILE, 13.5 * TILE]);
    for (const x of [13, 16, 19, 36, 39, 42])
      if (Math.random() < 0.6) car(k, x, 23, { vert: true, flip: Math.random() < 0.5 });
    PIT.props = [];
    wards(k);
    putAmbulance(k, car); // St. Mary's (clues.js)
    car(k, 31, 23, { vert: true, truck: true, amb: true, col: '#e6e4dc', burnt: false }); // and one of County's own
    room(k, 34, 37, 12, 8, { style: 'store', doors: [[0, 4, 1]] }); // the annex
    paint(10, 36, 30, 37, 4);
    paint(19, 38, 20, 52, 4); // the garden paths
    fence(k, 8, 34, 24, true, [[9, 13]]);
    k.bigRuin();
    homes(k, 2, 3, 40, 30, 56, 0.85);
    roadWrecks(k, RX, RY, 6);
    dressing(k, { rubble: 6, trees: 18, keep: [[46, 8, 57, 28]] });
    streetLamps(k, RX, RY);
    for (const [x, y] of [
      [49, 9],
      [56, 9],
      [49, 17],
      [56, 17],
    ])
      k.lampAt(x * TILE, y * TILE, x * TILE + 1, y * TILE - 16, true);
  },
};

// round the pool: its coping, a band of tile, what was painted on the concrete, the sign's cable, and the hoses the
// convoy left when it drew its water here (the water itself is render/ground.js's)
function paintPool(a) {
  const x = POOL.x0 * TILE,
    y = POOL.y0 * TILE,
    w = (POOL.x1 - POOL.x0) * TILE,
    h = (POOL.y1 - POOL.y0) * TILE,
    rr = (m, r) => {
      a.beginPath();
      a.roundRect(x - m, y - m, w + 2 * m, h + 2 * m, r);
    };
  a.save();
  a.fillStyle = 'rgba(20,24,26,0.35)';
  rr(17, 34);
  a.fill(); // the concrete round it, dark with wet
  a.fillStyle = 'rgba(158,156,146,0.95)';
  rr(9, 28);
  a.fill();
  a.strokeStyle = 'rgba(40,40,38,0.55)';
  a.lineWidth = 1.2;
  rr(9, 28);
  a.stroke();
  for (let i = x + 20; i < x + w - 10; i += 22)
    for (const j of [y - 9, y + h]) {
      a.beginPath();
      a.moveTo(i, j);
      a.lineTo(i, j + 9);
      a.stroke();
    }
  for (let j = y + 20; j < y + h - 10; j += 22)
    for (const i of [x - 9, x + w]) {
      a.beginPath();
      a.moveTo(i, j);
      a.lineTo(i + 9, j);
      a.stroke();
    } // its coping stones
  a.fillStyle = '#16323a';
  rr(0, 22);
  a.fill(); // (the water, where the ground's own can't be drawn)
  a.font = '900 13px Kanit, sans-serif';
  a.textAlign = 'center';
  a.fillStyle = 'rgba(150,44,34,0.62)';
  a.fillText('NO DIVING', 22.4 * TILE, y + h + 25);
  a.lineCap = 'round';
  for (const [c, lw, pts] of [
    [
      'rgba(12,12,13,0.95)',
      2.4,
      [
        [784, 750],
        [806, 757],
        [826, 741],
        [845, 744],
      ],
    ],
    [
      'rgba(44,52,40,0.95)',
      5,
      [
        [1003, 868],
        [1022, 874],
        [1040, 905],
        [1028, 948],
        [1060, 990],
        [1052, 1030],
      ],
    ],
    [
      'rgba(52,46,34,0.95)',
      5,
      [
        [1000, 884],
        [1016, 900],
        [1012, 940],
        [1046, 962],
        [1090, 1000],
      ],
    ],
  ]) /* prettier-ignore */ {
    a.strokeStyle = c;
    a.lineWidth = lw;
    a.beginPath();
    a.moveTo(...pts[0]);
    for (let i = 1; i < pts.length - 1; i++)
      a.quadraticCurveTo(...pts[i], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
    a.lineTo(...pts[pts.length - 1]);
    a.stroke();
  }
  a.restore();
}
// what's painted on the ground of these places: water and its banks, the helipad, a court, stall lines
export function paintLayout(a, h, L) {
  if (PARK.on) {
    a.save();
    paintPark(a);
    a.restore();
  }
  if (!L) return;
  a.save();
  if (SHOT.on)
    ['BLASTING', 'KEEP OFF'].forEach((t, j) =>
      spray(a, 1, SHOT.x, SHOT.y - (4.1 - j * 0.66) * TILE, t, rand(-0.03, 0.03), '#d9822b', 27)
    ); // at the top of the ramp, by the men who loaded it
  if (POST.on) {
    // the Guard's post: the earth dug over and put back where each mine is, and trodden bare round the gun and the tents
    const bare = (x, y, rx, ry, c) => {
      const g = a.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, c + '0.55)');
      g.addColorStop(0.6, c + '0.3)');
      g.addColorStop(1, c + '0)');
      a.save();
      a.translate(x, y);
      a.scale(rx, ry);
      a.fillStyle = g;
      a.beginPath();
      a.arc(0, 0, 1, 0, TAU);
      a.fill();
      a.restore();
    };
    for (const [x, y] of POST.mines) {
      bare(x + rand(-2, 2), y + rand(-2, 2), rand(13, 17), rand(11, 14), 'rgba(48,37,24,');
      for (let i = 0; i < 5; i++) {
        const q = rand(0, TAU),
          d = rand(7, 14);
        a.fillStyle = `rgba(${Math.random() < 0.5 ? '40,31,20' : '128,108,78'},0.5)`;
        a.fillRect(x + Math.cos(q) * d, y + Math.sin(q) * d * 0.8, rand(1, 2.6), rand(1, 2));
      }
    }
    for (const [x, y, rx, ry] of [
      [POST.gun[0] - 20, POST.gun[1], 78, 46],
      [14.5 * TILE, 24.6 * TILE, 170, 34],
      [20.4 * TILE, 47 * TILE, 60, 48],
    ])
      for (let i = 0; i < 3; i++)
        bare(x + rand(-12, 12), y + rand(-6, 6), rx * rand(0.7, 1), ry * rand(0.7, 1), 'rgba(58,46,31,');
  }
  if (L === 'bridge') {
    // the river is painted along the same two curves its water tiles were cut from (riverAt), above and below the
    // bridge, so the banks are smooth and the edge you can't walk past is where it looks to be
    const stretch = (ya, yb) => {
      const L0 = [],
        R0 = [];
      for (let y = ya; y <= yb + 1e-6; y += 0.25) {
        const [l, r] = riverAt(y);
        L0.push([l * TILE, y * TILE]);
        R0.push([r * TILE, y * TILE]);
      }
      const line = pts => {
          a.moveTo(pts[0][0], pts[0][1]);
          for (const [x, y] of pts) a.lineTo(x, y);
        },
        shape = () => {
          a.beginPath();
          line(L0);
          for (let k = R0.length - 1; k >= 0; k--) a.lineTo(R0[k][0], R0[k][1]);
          a.closePath();
        },
        banks = () => {
          a.beginPath();
          line(L0);
          line(R0);
        };
      a.lineCap = a.lineJoin = 'round';
      a.strokeStyle = 'rgba(46,40,30,0.5)';
      a.lineWidth = 36;
      banks();
      a.stroke();
      a.strokeStyle = 'rgba(64,54,38,0.9)';
      a.lineWidth = 20;
      banks();
      a.stroke(); // a muddy bank either side
      shape();
      const mid = riverAt((ya + yb) / 2),
        g = a.createLinearGradient((mid[0] - 1) * TILE, 0, (mid[1] + 1) * TILE, 0);
      g.addColorStop(0, '#202d2d');
      g.addColorStop(0.5, '#152122');
      g.addColorStop(1, '#202d2d');
      a.fillStyle = g;
      a.fill(); // deeper in the middle
      a.save();
      shape();
      a.clip();
      for (let i = 0; i < (yb - ya) * 9; i++) {
        const y = rand(ya, yb),
          [l, r] = riverAt(y),
          xx = rand(l + 0.4, r - 0.8) * TILE,
          yy = y * TILE;
        a.strokeStyle = `rgba(150,180,180,${rand(0.04, 0.12)})`;
        a.lineWidth = rand(0.8, 1.6);
        a.beginPath();
        a.moveTo(xx, yy);
        a.quadraticCurveTo(xx + 3, yy + 6, xx + rand(-2, 2), yy + rand(10, 22));
        a.stroke();
      } // the current, running down the river
      a.strokeStyle = 'rgba(140,160,150,0.22)';
      a.lineWidth = 3;
      banks();
      a.stroke(); // the scum line along the water's edge
      a.restore();
    };
    stretch(0, 26);
    stretch(35, MH);
    for (const [yy, sg] of [
      [26, -1],
      [35, 1],
    ]) {
      const [l, r] = riverAt(yy),
        x0 = (Math.floor(l) - 1) * TILE,
        x1 = (Math.ceil(r) + 1) * TILE,
        y = yy * TILE;
      const g = a.createLinearGradient(0, y, 0, y + sg * 26);
      g.addColorStop(0, 'rgba(0,0,0,0.6)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      a.fillStyle = g;
      a.fillRect(x0 + TILE, sg < 0 ? y - 26 : y, x1 - x0 - 2 * TILE, 26); // the deck's shadow on the water
      a.fillStyle = 'rgba(118,116,108,0.95)';
      a.fillRect(x0, y - 7, x1 - x0, 14); // the concrete parapet
      a.fillStyle = 'rgba(165,162,150,0.7)';
      a.fillRect(x0, y - 7, x1 - x0, 3);
      a.fillStyle = 'rgba(30,30,30,0.55)';
      a.fillRect(x0, y + 5, x1 - x0, 2);
      a.fillStyle = 'rgba(80,78,72,1)';
      for (const xa of [x0, x1 - 16]) a.fillRect(xa, y - 11, 16, 22); // the abutments at each bank
      a.fillStyle = 'rgba(60,58,54,0.6)';
      for (let x = x0 + 30; x < x1 - 24; x += 34) a.fillRect(x, y - 7, 2, 14); // the joints
    } // the bridge's parapets, bank to bank
    // the part that opens: steel plates with a grip to them, the joints they lift by, hazard stripes either side of those
    const sx = SPAN.x0 * TILE,
      sw = (SPAN.x1 - SPAN.x0) * TILE,
      sy = SPAN.y0 * TILE + 7,
      sh = (SPAN.y1 - SPAN.y0) * TILE - 14;
    a.fillStyle = 'rgba(40,45,49,0.94)';
    a.fillRect(sx, sy, sw, sh);
    a.fillStyle = 'rgba(92,96,92,0.95)';
    for (const y of [sy, sy + sh - 34]) a.fillRect(sx, y, sw, 34); // the walkways
    a.strokeStyle = 'rgba(16,18,20,0.8)';
    a.lineWidth = 1.4;
    for (let y = sy + 34; y <= sy + sh - 34; y += 26) {
      a.beginPath();
      a.moveTo(sx, y);
      a.lineTo(sx + sw, y);
      a.stroke();
    }
    for (let x = sx; x <= sx + sw; x += 40) {
      a.beginPath();
      a.moveTo(x, sy);
      a.lineTo(x, sy + sh);
      a.stroke();
    }
    const my = 30.5 * TILE;
    a.fillStyle = 'rgba(176,140,42,0.8)';
    for (const d of [-4.6, 1.8]) a.fillRect(sx, my + d, sw, 2.8);
    a.fillStyle = 'rgba(184,180,166,0.75)';
    for (const d of [-68, 65]) for (let x = sx + 12; x < sx + sw - 20; x += 60) a.fillRect(x, my + d, 26, 3);
    for (const x of [sx, SPAN.cx - 11, SPAN.cx + 1, sx + sw - 10]) {
      a.save();
      a.beginPath();
      a.rect(x, sy + 34, 10, sh - 68);
      a.clip();
      a.fillStyle = 'rgba(190,146,32,0.85)';
      a.fillRect(x, sy, 10, sh);
      a.strokeStyle = 'rgba(22,22,22,0.9)';
      a.lineWidth = 7;
      for (let y = sy; y < sy + sh + 20; y += 20) {
        a.beginPath();
        a.moveTo(x - 4, y + 10);
        a.lineTo(x + 14, y - 8);
        a.stroke();
      }
      a.restore();
    }
    a.fillStyle = 'rgba(6,8,9,0.95)';
    for (const x of [sx - 1.5, SPAN.cx - 1, sx + sw - 1.5]) a.fillRect(x, sy, 3, sh); // the gaps it lifts by
  }
  if (L === 'motel' && POOL.on) paintPool(a);
  if (L === 'hospital') {
    const cx = 52.5 * TILE,
      cy = 13.5 * TILE;
    a.strokeStyle = 'rgba(232,226,200,0.8)';
    a.lineWidth = 7;
    a.beginPath();
    a.arc(cx, cy, 3.4 * TILE, 0, TAU);
    a.stroke();
    a.font = '900 120px Kanit, sans-serif';
    a.textAlign = 'center';
    a.textBaseline = 'middle';
    a.fillStyle = 'rgba(232,226,200,0.82)';
    a.fillText('H', cx, cy + 6);
    a.font = '900 34px Kanit, sans-serif';
    a.fillStyle = 'rgba(214,72,58,0.75)';
    a.fillText('EMERGENCY', 29.5 * TILE, 27.3 * TILE); // in front of the bay, not under the ambulances
  }
  if (L === 'clinic') {
    a.strokeStyle = 'rgba(232,228,214,0.55)';
    a.lineWidth = 3;
    a.strokeRect(28.2 * TILE, 49.2 * TILE, 12.6 * TILE, 4.6 * TILE);
    a.beginPath();
    a.moveTo(34.5 * TILE, 49.2 * TILE);
    a.lineTo(34.5 * TILE, 53.8 * TILE);
    a.stroke();
    for (const x of [28.2, 40.8]) {
      a.beginPath();
      a.arc(
        x * TILE,
        51.5 * TILE,
        1.6 * TILE,
        x < 30 ? -Math.PI / 2 : Math.PI / 2,
        x < 30 ? Math.PI / 2 : (3 * Math.PI) / 2
      );
      a.stroke();
    } // the court's keys
    a.beginPath();
    a.arc(34.5 * TILE, 51.5 * TILE, 1.3 * TILE, 0, TAU);
    a.stroke(); // the centre circle
    a.fillStyle = 'rgba(30,30,32,0.85)';
    for (const x of [28.6, 40.4]) {
      a.fillRect(x * TILE - 2, 50.7 * TILE, 4, 1.6 * TILE); // the backboards
      a.strokeStyle = 'rgba(214,96,52,0.8)';
      a.lineWidth = 2;
      a.beginPath();
      a.arc(x * TILE + (x < 30 ? 9 : -9), 51.5 * TILE, 7, 0, TAU);
      a.stroke(); // and their rims
    }
    a.font = '900 30px Kanit, sans-serif';
    a.textAlign = 'center';
    a.font = '900 24px Kanit, sans-serif';
    a.fillStyle = 'rgba(232,228,214,0.18)';
    a.fillText('AMBULANCE ONLY', 43.5 * TILE, 26.6 * TILE); // worn into the asphalt
  }
  if (L === 'clinic' || L === 'motel' || L === 'hospital') {
    const lots = { clinic: [21, 22, 46, 22], motel: [7, 15, 47, 15], hospital: [10, 22, 46, 22] }[L];
    a.strokeStyle = 'rgba(232,228,214,0.4)';
    a.lineWidth = 2;
    for (let x = lots[0] + 1; x <= lots[2]; x += 1.5) {
      const tx = Math.floor(x),
        ty = Math.floor(lots[1] + 1);
      if (ROAD[at(tx, ty)] !== 3 || grid[at(tx, ty)] || ROAD[at(tx - 1, ty)] !== 3) continue; // only on the lot itself
      a.beginPath();
      a.moveTo(x * TILE, (lots[1] + 0.1) * TILE);
      a.lineTo(x * TILE, (lots[1] + 2.4) * TILE);
      a.stroke();
    }
  } // stall lines
  paintClues(a, L);
  a.restore();
  void h;
}
