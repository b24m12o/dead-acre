/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Horde Mode is fought wave after wave on the same ground, so what a place has to use up (the truck stop's loads, the
// bridge's mines, the clinic's oxygen) is made good every third wave. Never where you can see it: each waits till it's
// out of view
import { GS } from '../core/gs.js';
import { viewH, viewW } from '../render/sprites.js';
import { cam } from './state.js';

export const freshWave = () => !!(GS.RUN && GS.RUN.hm && GS.wave > 1 && GS.wave % 3 === 1);
// whether all of a stretch of ground is off the screen, with something to spare for what stands on it
export const outOfView = (x0, y0, x1 = x0, y1 = y0, m = 90) =>
  x1 < cam.x - m || x0 > cam.x + viewW + m || y1 < cam.y - m || y0 > cam.y + viewH + m;
