/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The frame rate test's scenes, in the order they're played: fifteen nights, the truck rides between, and the evac.
import { STOPS, stopAt } from '../../src/game/route.js';

const place = w => STOPS[stopAt(w)].name;
const night = (w, what) => ({ id: 'n' + w, w, name: `Night ${w}`, what: what || place(w) });
const ride = (w, id, what) => ({ id, w, name: id === 'n10' ? 'Night 10' : `Ride after ${w}`, what, ride: true });
export const SCENES = [
  night(1),
  night(2, 'Main Street, small horde'),
  night(3),
  night(4, "St. Mary's, horde"),
  night(5, 'Abomination'),
  ride(5, 'r5', 'Truck to Route 9'),
  night(6, 'Gas station'),
  night(7, 'Gas station'),
  night(8, 'Fire Chief'),
  night(9),
  ride(9, 'n10', 'Truck, Roadkill'),
  night(11, 'Mill River, horde'),
  night(12, 'Mill River'),
  night(13, 'Gravekeeper, horde'),
  night(14, 'Hollow Hill, graves'),
  ride(14, 'r14', 'Truck to the hospital'),
  night(15, 'Patient Zero'),
  { id: 'evac', w: 15, name: 'Evac', what: 'Hospital, last horde', evac: true },
];
