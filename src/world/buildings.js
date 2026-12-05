/* Dead Acre · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The buildings with a dawn of their own (route.js: a stop's inside; game/inside.js plays it). Each is rooms that
// share their walls, so each inner doorway gets a door (game/doors.js), each room its own roof that lifts only once
// you are in that room (render/decor.js), and in the dark under them (render/post.js: the indoor mask) you see a
// room when you stand in it, by your flashlight. Shut until their dawn: the front door is locked, and nobody is in
// them until then (the dead in them are put there when it starts).
import { MH, MW, TILE } from './map.js';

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

// Main Street's pharmacy: a shop floor across the front, its double door on the street, and three rooms behind it,
// the stockroom, the manager's office and the back room with the door to the alley. 11 × 9 tiles in one of the four
// blocks round the crossroads, its door on the south side, onto a street (every block has one there): the rooms
// behind the shop are north of it, so from the shop floor you see their walls' faces and doors (turned round, their
// roofs hid them)
const PH = {
  w: 11,
  h: 9,
  rooms: [
    // [id, x, y, w, h, doorways (south-facing layout)]
    [
      'shop',
      0,
      3,
      11,
      6,
      [
        [0, 2, 1],
        [0, 5, 1],
        [0, 8, 1],
        [2, 5, 2],
      ],
    ],
    ['stock', 0, 0, 5, 4, [[2, 2, 1]]],
    ['office', 4, 0, 4, 4, [[2, 1, 1]]],
    [
      'back',
      7,
      0,
      4,
      4,
      [
        [2, 1, 1],
        [0, 2, 1],
      ],
    ],
  ],
};
// what furnishes it, tile by tile, in its own tiles from its corner: [model, x, y, tiles wide, turned (1: a quarter,
// its length along y), tall]. Tall things (gondolas, the fridge, the rack) stop sight as well as feet: you don't see
// over a shelf, and whatever is down the next aisle doesn't see you. Counters and the desk you can see across.
// The shop floor: two gondola aisles, the dispensing counter at the back on the left (the pharmacist's place, behind
// it), the checkout by the street door on the right with its till; the stockroom: the fridge, a steel rack; the
// office: the manager's desk. Lanes kept clear along the back and the front of the shop, and to every door
const PH_FURN = [
  ['shelf', 3, 5, 1, 1, true],
  ['shelf', 3, 6, 1, 1, true],
  ['shelf', 7, 5, 1, 1, true],
  ['shelf', 7, 6, 1, 1, true],
  ['counter', 1, 5, 1, 0, false],
  ['counter', 2, 5, 1, 0, false],
  ['counter', 8, 6, 1, 0, false],
  ['counter', 9, 6, 1, 0, false],
  ['till', 9, 6, 0, 0, false],
  ['fridge', 1, 1, 1, 0, true],
  ['rack', 3, 1, 1, 0, true],
  ['desk', 5, 1, 2, 0, false],
];
export function pharmacy(k) {
  // the four blocks round the crossroads (streets at 12, 30, 47 each way, three lanes and a sidewalk either side)
  const spots = [
    [16, 17],
    [34, 17],
    [16, 34],
    [34, 34],
  ].filter(([x, y]) => x + PH.w < MW - 3 && y + PH.h < MH - 3);
  const [x0, y0] = spots[Math.floor(Math.random() * spots.length)];
  const rooms = [];
  for (const [id, rx, ry, w, h, gaps] of PH.rooms) {
    walls(k, x0 + rx, y0 + ry, w, h, gaps);
    rooms.push({ id, x: x0 + rx, y: y0 + ry, w, h });
  }
  for (const r of rooms)
    k.houses.push((r.house = { x: r.x, y: r.y, w: r.w, h: r.h, style: 'store', inside: 'pharmacy' }));
  // nothing else is put in it, at its doors, or on the step outside them
  for (let j = -1; j <= PH.h; j++) for (let i = -1; i <= PH.w; i++) k.keep(x0 + i, y0 + j);
  // its furniture: solid, of a kind (13 tall, 14 low) that's drawn as itself (render/draw-props.js), not as a wall
  const furn = [];
  for (const [m, fx, fy, w, rot, tall] of PH_FURN) {
    for (let i = 0; i < w; i++) k.set(x0 + fx + i, y0 + fy, tall ? 13 : 14);
    furn.push({
      m,
      x: (x0 + fx + Math.max(w, 1) / 2) * TILE,
      y: (y0 + fy + 0.5) * TILE,
      rot,
      z: m === 'till' ? 13.9 : 0,
      E: {},
    });
  }
  INSIDE = {
    id: 'pharmacy',
    x: x0,
    y: y0,
    w: PH.w,
    h: PH.h,
    rooms,
    furn,
    front: [
      [x0 + 5, y0 + PH.h - 1],
      [x0 + 6, y0 + PH.h - 1],
    ],
    back: [x0 + 9, y0],
    out: [0, 1],
  };
  return INSIDE;
}
