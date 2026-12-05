/* Dead Acre · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The buildings with a dawn of their own (route.js: a stop's inside; game/inside.js plays it). Each is rooms that
// share their walls, so each inner doorway gets a door (game/doors.js), each room its own roof that lifts only once
// you are in that room (render/decor.js), and in the dark under them (render/post.js: the indoor mask) you see a
// room when you stand in it, by your flashlight. Shut until their dawn: the front door is locked, and nobody is in
// them until then (the dead in them are put there when it starts).
import { MH, MW } from './map.js';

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
export function pharmacy(k) {
  // the four blocks round the crossroads (streets at 12, 30, 47 each way, three lanes and a sidewalk either side)
  const spots = [
    [16, 17, false],
    [34, 17, false],
    [16, 34, false],
    [34, 34, false],
  ].filter(([x, y]) => x + PH.w < MW - 3 && y + PH.h < MH - 3);
  const [x0, y0, flip] = spots[Math.floor(Math.random() * spots.length)];
  const rooms = [];
  for (const [id, rx, ry, w, h, gaps] of PH.rooms) {
    const y = flip ? y0 + PH.h - ry - h : y0 + ry,
      g = flip ? gaps.map(([s, a, wd]) => [s === 0 ? 2 : s === 2 ? 0 : s, a, wd]) : gaps;
    walls(k, x0 + rx, y, w, h, g);
    rooms.push({ id, x: x0 + rx, y, w, h });
  }
  for (const r of rooms)
    k.houses.push((r.house = { x: r.x, y: r.y, w: r.w, h: r.h, style: 'store', inside: 'pharmacy' }));
  // nothing else is put in it, at its doors, or on the step outside them
  for (let j = -1; j <= PH.h; j++) for (let i = -1; i <= PH.w; i++) k.keep(x0 + i, y0 + j);
  const fy = flip ? y0 : y0 + PH.h - 1,
    by = flip ? y0 + PH.h - 1 : y0;
  INSIDE = {
    id: 'pharmacy',
    x: x0,
    y: y0,
    w: PH.w,
    h: PH.h,
    rooms,
    front: [
      [x0 + 5, fy],
      [x0 + 6, fy],
    ],
    back: [x0 + 9, by],
    out: [0, flip ? -1 : 1],
  };
  return INSIDE;
}
