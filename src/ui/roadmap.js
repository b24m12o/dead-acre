/* Dead Acre · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The road map on the run's summary: the stops from Dead Acre to the hospital, the road behind you and ahead, and
// the van where you finished.
import { STOPS } from '../game/route.js';

const NS = 'http://www.w3.org/2000/svg',
  VW = 560,
  VH = 112,
  Y = 58,
  PADX = 34,
  BOW_PAST = 11;
const el = (t, a = {}, parent) => {
  const n = document.createElementNS(NS, t);
  for (const k in a) if (a[k] !== null && a[k] !== undefined) n.setAttribute(k, a[k]);
  if (parent) parent.appendChild(n);
  return n;
};
const X = i => PADX + (i / (STOPS.length - 1)) * (VW - 2 * PADX);
const legPath = (i, side, bow) => {
  const x0 = X(i - 1),
    x1 = X(i),
    b = (side || 0) * bow;
  return { d: `M${x0} ${Y}Q${(x0 + x1) / 2} ${Y + 2 * b} ${x1} ${Y}`, mx: (x0 + x1) / 2, my: Y + b };
};
// draw the road into a box (the summary): the legs behind you and ahead, the stops, and the van where you are. to:
// the stop you are heading for; end: the run's over, no leg ahead is lit
export function drawRoad(box, to, end = false) {
  box.innerHTML = '';
  const svg = el('svg', { viewBox: `0 0 ${VW} ${VH}`, class: 'rmap' }, box);
  for (let i = 1; i < STOPS.length; i++)
    el(
      'path',
      {
        d: legPath(i, 0, i < to ? BOW_PAST : 0).d,
        class: i < to ? 'rleg past' : i === to && !end ? 'rleg fork solo' : 'rleg ahead',
      },
      svg
    );
  STOPS.forEach((s, i) => {
    const x = X(i),
      g = el('g', { class: `rstop${i < to ? ' done' : ''}${i === to && !end ? ' next' : ''}` }, svg);
    el('circle', { cx: x, cy: Y, r: 5.5 }, g);
    const t = el('text', { x, y: i % 2 ? 22 : 102, 'text-anchor': 'middle' }, g);
    t.textContent = s.short;
  });
  const van = el('g', { class: 'rvan', transform: `translate(${X(Math.max(0, to - 1))} ${Y})` }, svg);
  el('rect', { x: -10, y: -5, width: 20, height: 10, rx: 3 }, van);
  return svg;
}
