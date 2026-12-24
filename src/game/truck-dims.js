/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The box truck's sides, for the dead that hang off them on the ride (journey.js puts them there, fig3d.js poses
// them): how high one is up its side, where the top edge of the box is (its roof, where you stand), how far out from
// the middle its side is, and the length of the box along the truck (back to the cab)
export const CLING = { z: 15, top: 54.5, w: 21.8, u0: -56, u1: 27, reach: 26, door: 33, doorZ: 7, doorTop: 30 }; // reach: how near you one must hang on to claw at you (game/journey.js); door, doorZ, doorTop: where one hangs to wrench at the cab door, at its back edge, how high up, and where its hands are (game/cab.js)
// how far the ram on the nose of the truck you leave by stands out past the 59 from its middle that a box truck
// reaches: its prow, and (rigNose) at v to the side of that, swept back as its plates are (tools/mesh/vehicles.mjs)
export const RIG_NOSE = 13;
export const rigNose = v => RIG_NOSE - Math.min(Math.abs(v), 23) * 0.43;
