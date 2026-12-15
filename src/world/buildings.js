/* Dead Acre · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The buildings with a dawn of their own (route.js: a stop's inside; game/inside.js plays it). Each is rooms that
// share their walls, so each inner doorway gets a door (game/doors.js), each room its own roof that lifts only once
// you are in that room (render/decor.js), and in the dark under them (render/post.js: the indoor mask) you see a
// room when you stand in it, by your flashlight. Shut until their dawn: the front door is locked, and nobody is in
// them until then (the dead in them are put there when it starts).
import { TILE } from './map.js';

// the building on this map, or null: { id, x, y, w, h (tiles), rooms: [{ x, y, w, h, id }], front: [tx, ty] the
// doorway's tiles, back: the back door's tile, out: [nx, ny] the way out of the front door. A room's house: its
// entry in the map's houses (its roof) }
export let INSIDE = null;
export const resetInside = () => (INSIDE = null);

// walls round a room with gaps where its doorways are: gaps [[side 0 top, 1 right, 2 bottom, 3 left, from, wide]]
function walls(k, x, y, w, h, gaps) {
  const gap = (side, i) => gaps.some(([s, a, wd]) => s === side && i >= a && i < a + wd);
  const put = (tx, ty, g) => (g ? k.clear(tx, ty) : k.set(tx, ty, 5));
  for (let i = 0; i < w; i++) {
    put(x + i, y, gap(0, i));
    put(x + i, y + h - 1, gap(2, i));
  }
  for (let j = 1; j < h - 1; j++) {
    put(x, y + j, gap(3, j));
    put(x + w - 1, y + j, gap(1, j));
  }
}

// The Starlite Motel's row: eight rooms side by side (sharing their walls), each its door onto the car park, and the
// office at the end with its double door; from layouts.js's motel, which builds the walls. Each room: the bed against
// its back wall, the dresser with its TV in the far corner. The office: the front desk across it, the key rack on the
// wall behind (the master key's hook empty), a vending machine, a sofa by the door; clear of the office's side door
// into room 8 (a doorway with furniture against it gets no door, nor do its rooms). Every room roofed (some of the
// motel's weren't) so each is dark till you're in it. Shut through its nights: the office's door locked till its dawn,
// the rooms' doors locked till you have the master key
const MOTEL_ROOM_FURN = [
  ['bed', 1, 1, 1, 2, 0],
  ['dresser', 3, 1, 1, 1, 0],
];
const MOTEL_OFFICE_FURN = [
  ['counter', 2, 3, 1, 1, 0],
  ['counter', 3, 3, 1, 1, 0],
  ['counter', 4, 3, 1, 1, 0],
  ['vending', 5, 1, 1, 1, 1],
  ['sofa', 5, 4, 1, 2, 0],
];
export function motel(k, rooms, office) {
  const R = [],
    furn = [],
    put = (base, list, ox, oy) => {
      for (const [m, fx, fy, w, h, tall] of list) {
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) k.set(ox + fx + i, oy + fy + j, tall ? 13 : 14);
        furn.push({ m, x: (ox + fx + w / 2) * TILE, y: (oy + fy + h / 2) * TILE, rot: 0, z: 0, E: {}, room: base });
      }
    };
  rooms.forEach((o, i) => {
    o.inside = 'motel';
    R.push({ id: 'r' + (i + 1), x: o.x, y: o.y, w: o.w, h: o.h, house: o, door: [o.x + 2, o.y + o.h - 1] });
    put('r' + (i + 1), MOTEL_ROOM_FURN, o.x, o.y);
  });
  office.inside = 'motel';
  R.push({ id: 'office', x: office.x, y: office.y, w: office.w, h: office.h, house: office });
  put('office', MOTEL_OFFICE_FURN, office.x, office.y);
  const x0 = Math.min(...R.map(r => r.x)),
    y0 = Math.min(...R.map(r => r.y)),
    x1 = Math.max(...R.map(r => r.x + r.w)),
    y1 = Math.max(...R.map(r => r.y + r.h));
  INSIDE = {
    id: 'motel',
    x: x0,
    y: y0,
    w: x1 - x0,
    h: y1 - y0,
    rooms: R,
    furn,
    // the office's door onto the car park, locked till its dawn; the rooms' doors, each on the master key (room 8's
    // two: the car park's and the one through to the office)
    front: [[office.x + 3, office.y + office.h - 1]],
    keyed: Object.fromEntries(R.filter(r => r.id !== 'office').map(r => [r.id, 'master'])),
    out: [0, 1],
  };
  return INSIDE;
}

// Mill River's bridge tender's house: on the east bank by the bridge's end, south of the road. Two rooms sharing a wall:
// the radio room (its door onto the road, the Guard's radio set on its desk, a locker) and the generator room behind it
// (the generator, a fuel drum), a door between, each clear of every doorway's inside (one blocked gets no door).
// Its windows are walls through its nights; at its dawn they're
// knocked out and boarded (game/inside.js): the planks the dead break and you nail back. Its door locked till then
const TENDER_FURN = [
  ['console', 1, 3, 1, 2, 0],
  ['locker', 3, 1, 1, 1, 1],
  ['genset', 1, 1, 2, 1, 0],
  ['drum', 3, 4, 1, 1, 1],
];
export function tender(k, x0, y0) {
  const rooms = [
    { id: 'radio', x: x0, y: y0, w: 5, h: 6 },
    { id: 'gen', x: x0 + 4, y: y0, w: 5, h: 6 },
  ];
  walls(k, x0, y0, 5, 6, [
    [0, 2, 1],
    [1, 3, 1],
  ]);
  walls(k, x0 + 4, y0, 5, 6, [[3, 3, 1]]);
  for (const r of rooms)
    k.houses.push((r.house = { x: r.x, y: r.y, w: r.w, h: r.h, style: 'store', inside: 'tender' }));
  const furn = [];
  TENDER_FURN.forEach(([m, fx, fy, w, h, tall], i) => {
    const ox = i < 2 ? x0 : x0 + 4;
    for (let j = 0; j < h; j++) for (let q = 0; q < w; q++) k.set(ox + fx + q, y0 + fy + j, tall ? 13 : 14);
    furn.push({
      m,
      x: (ox + fx + w / 2) * TILE,
      y: (y0 + fy + h / 2) * TILE,
      rot: 0,
      z: 0,
      E: {},
      room: i < 2 ? 'radio' : 'gen',
    });
  });
  INSIDE = {
    id: 'tender',
    x: x0,
    y: y0,
    w: 9,
    h: 6,
    rooms,
    furn,
    front: [[x0 + 2, y0]],
    out: [0, -1],
    // the windows, knocked out and boarded at its dawn: [tx, ty, side the outside faces]
    windows: [
      [x0, y0 + 2, 3],
      [x0 + 2, y0 + 5, 2],
      [x0 + 8, y0 + 2, 1],
      [x0 + 6, y0 + 5, 2],
    ],
    console: [(x0 + 2.25) * TILE, (y0 + 4) * TILE], // where you stand at the radio (east of the desk along the west wall)
    gen: [(x0 + 6) * TILE, (y0 + 2.45) * TILE], // and at the generator (in front of it)
  };
  return INSIDE;
}
