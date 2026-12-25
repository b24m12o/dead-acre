/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What's inside the places you can walk into: the shops' shelves and counters, the laundromat's machines, a bed in each
// of the motel's rooms, the school's tables, the chapel's pews. (The two hospitals' wards are layouts.js's own.) Waist
// high to the game, as the beds are: nobody walks through it, but shots and sight go over it. Set out by hand so that
// every doorway, the way between and every open square stay reachable, and clear of the diner's front windows, where the
// ones shut in there stand (game/moments.js). The models: tools/mesh/rooms.mjs; drawn by render/decor.js.
import { TILE } from './map.js';

export const ROOM = { props: [] };
const NORTH = Math.PI, // (a front faces south as it's modelled)
  WEST = Math.PI / 2,
  BACK = -12; // set back against the wall behind it, px
// [model, x, y, which way it's turned, squares long, px back from the middle of its square]
// (v: 0 groceries, 1 tools; every other one with different things left on it)
const shelves = (v, y, ...xs) => xs.map((x, i) => ['shelf' + (v + (i % 2) * 2), x, y, 0, 1, BACK]);
const till = (x, y, a = 0) => ['till', x, y, a, 2];
const tables = (...at) => at.map(([x, y]) => ['table', x, y, 0, 1]);
const SETS = {
  main: [
    // the laundromat
    ...[4, 5, 6, 7, 8].map(x => ['washer', x, 23, 0, 1, -8]),
    ['table', 8, 25, 0, 1],
    // the diner
    till(18, 23),
    ...tables([16, 24], [21, 22], [21, 24]),
    // the pharmacy
    ...shelves(0, 23, 23, 24, 25, 26),
    till(23, 25),
    // the hardware store
    ...shelves(1, 22, 34, 35, 36, 37, 38),
    ...shelves(1, 24, 34, 35),
    till(37, 24),
    // the barber's
    till(41, 23),
    ['wseats', 43, 25, WEST, 1, -8],
    // the bank
    till(51, 23),
    till(54, 23),
  ],
  clinic: [
    ['wdesk', 24, 11, 0, 2],
    ['wdesk', 30, 11, 0, 2],
    // the classrooms, and the benches down the side of the gym
    ...tables([23, 38], [26, 38], [23, 40], [26, 40]),
    ...tables([29, 38], [33, 38], [29, 40], [33, 40]),
    ...tables([35, 37], [38, 37], [35, 40], [38, 40]),
    ['pew', 50, 38, WEST, 2],
    ['pew', 50, 41, WEST, 2],
  ],
  gas: [...shelves(0, 17, 28, 29, 30, 31, 32, 33), till(29, 19), ...shelves(1, 39, 42, 43, 47, 48)],
  motel: [
    ...Array.from({ length: 8 }, (_, i) => ['mbed', (i % 2 ? 11 : 9) + i * 4, 10, WEST, 1]), // (its head to the back wall)
    till(43, 12),
    ['wseats', 45, 14, WEST, 1, -8],
  ],
  quarry: [...shelves(1, 11, 14, 15, 16), ['table', 11, 13, 0, 1], ...shelves(1, 11, 35, 36, 37, 42, 43, 44)],
  bridge: [...shelves(0, 19, 43, 44, 45, 46), till(45, 21)],
  hill: [38, 40].flatMap(y => [
    ['pew', 39, y, NORTH, 2],
    ['pew', 43, y, NORTH, 2],
  ]),
  // the annex: where County ate
  hospital: [till(42, 39), ...tables([36, 40], [36, 42], [39, 42], [42, 42], [44, 42])],
};
export function furnish(k, id) {
  ROOM.props = [];
  for (const [kind, x, y, a, n, back = 0] of SETS[id] || []) {
    const side = a === WEST,
      sq = Array.from({ length: n }, (_, i) => (side ? [x, y + i] : [x + i, y]));
    if (sq.some(([tx, ty]) => !k.free(tx, ty))) continue; // (a wall that fell, or something of tonight's is there)
    for (const [tx, ty] of sq) k.set(tx, ty, 11);
    ROOM.props.push({
      kind,
      x: (x + (side ? 0.5 : n / 2)) * TILE - Math.sin(a) * back,
      y: (y + (side ? n / 2 : 0.5)) * TILE + Math.cos(a) * back,
      a,
    });
  }
}
