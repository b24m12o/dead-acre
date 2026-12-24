/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The Abomination's tail, as a line on the street in its own frame: what you can shoot, and what's drawn
// (seven points down it, from where its spine leaves its body to the mouth at the end, as it's drawn: render/abom.js)
import { GS } from '../core/gs.js';
import { lerp } from '../core/util.js';

const TAIL_SEG = 22.6,
  // reared right over its back: how far ahead of its middle each point is, and how high over the first of them
  OVER = [
    [-46, 0],
    [-60, 18],
    [-54, 40],
    [-33, 48],
    [-10, 49],
    [12, 45],
    [33, 36],
  ];
export function queenTail(e) {
  const pts = [],
    r = e.hoseR || 0,
    lag = e.tlag || 0, // (swung after its turns: abom.js)
    live = e.tailLimp > 0 || e.dead ? 0.15 : 1;
  let x = -46,
    y = 0,
    a = Math.PI;
  for (let i = 0; i <= 6; i++) {
    pts.push([x, y]);
    a += (Math.sin(GS.time * 1.5 - i * 0.75) * 0.25 * live + lag * 0.42) * Math.min(1, 0.35 + i * 0.2);
    x += Math.cos(a) * TAIL_SEG;
    y += Math.sin(a) * TAIL_SEG;
  }
  if (r > 0.001)
    for (let i = 0; i <= 6; i++) {
      const ay = Math.sin((i / 6) * Math.PI) * 9 * (e.hoseDir || 1);
      pts[i] = [lerp(pts[i][0], OVER[i][0], r), lerp(pts[i][1], ay, r)];
    } // rearing to hose: the tail arcs up over its back so the mouth hangs above its neck
  return pts;
}
// how high over its root each of them is then
export const tailUp = i => OVER[i][1];
