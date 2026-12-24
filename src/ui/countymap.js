/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The setup screen's county map: a worn paper road map of the way out, drawn from the stops themselves (route.js),
// so a stop added, moved or cut redraws it. The printed map shows the towns, Route 9, the river and the hill; over it
// in pencil, the bosses on their nights and your furthest night, pinned, with the road you've driven traced in red.
import { STOPS, stopAt, BOSS_J } from '../game/route.js';
import { BOSS_THE } from '../game/combat.js';

const NS = 'http://www.w3.org/2000/svg',
  W = 440,
  H = 270;
const el = (t, a = {}, parent, text) => {
  const n = document.createElementNS(NS, t);
  for (const k in a) if (a[k] !== null && a[k] !== undefined) n.setAttribute(k, a[k]);
  if (text !== undefined) n.textContent = text;
  if (parent) parent.appendChild(n);
  return n;
};
// a fixed random, so the same county prints the same way every time
const seeded = s => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const f1 = v => Math.round(v * 10) / 10;
// a smooth line through points (Catmull-Rom as cubic curves)
function smooth(P) {
  let d = `M${f1(P[0][0])} ${f1(P[0][1])}`;
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[i - 1] || P[i],
      p1 = P[i],
      p2 = P[i + 1],
      p3 = P[i + 2] || p2;
    d += `C${f1(p1[0] + (p2[0] - p0[0]) / 6)} ${f1(p1[1] + (p2[1] - p0[1]) / 6)} ${f1(p2[0] - (p3[0] - p1[0]) / 6)} ${f1(p2[1] - (p3[1] - p1[1]) / 6)} ${f1(p2[0])} ${f1(p2[1])}`;
  }
  return d;
}
// where each stop sits: the road climbs from the town at the bottom left to the hospital on the hill at the top right
const spot = i => {
  const t = STOPS.length > 1 ? i / (STOPS.length - 1) : 0;
  return [48 + t * (W - 104), 222 - t * 158 + Math.sin(t * Math.PI * 2) * 20];
};
// the nights spent at each stop
const nightsAt = i => [i ? STOPS[i - 1].to + 1 : 1, STOPS[i].to];
const nightsTxt = i => {
  const [a, b] = nightsAt(i);
  return a >= b ? `night ${b}` : `nights ${a}–${b}`;
};
// a little ring, wobbled, as a contour line or a pencil circle is
function ring(cx, cy, rx, ry, rnd, wob) {
  const P = [];
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * Math.PI * 2,
      r = 1 + (rnd() - 0.5) * wob;
    P.push([cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]);
  }
  P.push(P[0], P[1], P[2]);
  return smooth(P.slice(0, 20));
}

// draw the map into box. best: nights survived in your best run; evacs: runs that made it out; saved: the night a
// saved run stopped at the dawn after (or 0). run: a run just over (the end screens), { at: its stop, night, won }:
// then the map is that run's, its road traced and the pin where it ended
export function drawCounty(box, { best = 0, evacs = 0, saved = 0, run = null } = {}) {
  box.innerHTML = '';
  const rnd = seeded(9),
    n = STOPS.length,
    S = STOPS.map((s, i) => spot(i));
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'cmap', role: 'img' }, box);
  const ttl = el('title', {}, svg);
  const defs = el('defs', {}, svg);
  // the paper: grain, a darker edge, and a shape with its corners worn off
  const grain = el('filter', { id: 'cmGrain', x: 0, y: 0, width: 1, height: 1 }, defs);
  el('feTurbulence', { type: 'fractalNoise', baseFrequency: 0.85, numOctaves: 3, seed: 4, result: 'n' }, grain);
  el(
    'feColorMatrix',
    { in: 'n', type: 'matrix', values: '0 0 0 0 0.3 0 0 0 0 0.24 0 0 0 0 0.16 0 0 0 0.5 -0.12' },
    grain
  );
  el('feComposite', { in2: 'SourceGraphic', operator: 'in', result: 'g' }, grain);
  el('feMerge', {}, grain).append(el('feMergeNode', { in: 'SourceGraphic' }), el('feMergeNode', { in: 'g' }));
  const blot = el('filter', { id: 'cmBlot' }, defs);
  el('feTurbulence', { type: 'fractalNoise', baseFrequency: 0.04, numOctaves: 2, seed: 11, result: 'n' }, blot);
  el('feDisplacementMap', { in: 'SourceGraphic', in2: 'n', scale: 14 }, blot);
  const edge = el('radialGradient', { id: 'cmEdge', cx: '50%', cy: '48%', r: '72%' }, defs);
  el('stop', { offset: '62%', 'stop-color': '#3a2a14', 'stop-opacity': 0 }, edge);
  el('stop', { offset: '100%', 'stop-color': '#3a2a14', 'stop-opacity': 0.42 }, edge);
  const torn = [];
  const side = (x0, y0, x1, y1, k) => {
    for (let j = 0; j < k; j++) {
      const t = j / k;
      torn.push([x0 + (x1 - x0) * t + (rnd() - 0.5) * 1.6, y0 + (y1 - y0) * t + (rnd() - 0.5) * 1.6]);
    }
  };
  side(10, 4, W - 6, 6, 26);
  side(W - 3, 9, W - 6, H - 8, 14);
  side(W - 12, H - 3, 5, H - 5, 26);
  side(3, H - 10, 4, 12, 14);
  const paper = 'M' + torn.map(p => `${f1(p[0])} ${f1(p[1])}`).join('L') + 'Z';
  const clip = el('clipPath', { id: 'cmClip' }, defs);
  el('path', { d: paper }, clip);
  el('path', { d: paper, class: 'cm-shadow', transform: 'translate(0 3)' }, svg);
  const G = el('g', { 'clip-path': 'url(#cmClip)' }, svg);
  el('rect', { width: W, height: H, class: 'cm-paper', filter: 'url(#cmGrain)' }, G);
  // the printed map: a faint section grid, the woods, the river, the hill, the towns, the roads
  for (let x = 40; x < W; x += 60) el('line', { x1: x, y1: 0, x2: x, y2: H, class: 'cm-grid' }, G);
  for (let y = 30; y < H; y += 60) el('line', { x1: 0, y1: y, x2: W, y2: y, class: 'cm-grid' }, G);
  for (let k = 0; k < 5; k++) {
    const cx = 30 + rnd() * (W - 60),
      cy = 30 + rnd() * (H - 60);
    if (S.some(p => Math.hypot(p[0] - cx, p[1] - cy) < 52)) continue;
    el(
      'path',
      { d: ring(cx, cy, 30 + rnd() * 34, 18 + rnd() * 20, rnd, 0.5), class: 'cm-wood', filter: 'url(#cmBlot)' },
      G
    );
  }
  // the river, through the stop by it, north to south and a little crooked
  STOPS.forEach((s, i) => {
    if (!/river/i.test(s.area)) return;
    const [x, y] = S[i],
      P = [];
    for (let k = -1; k <= 6; k++) {
      const v = y + (k - 2.5) * 62;
      P.push([x + (k - 2.5) * -9 + Math.sin(k * 1.7) * 14, v]);
    }
    const d = smooth(P);
    el('path', { d, class: 'cm-river' }, G);
    el('path', { d, class: 'cm-river in' }, G);
    el('text', { x: x + 16, y: y + 74, class: 'cm-water', transform: `rotate(76 ${x + 16} ${y + 74})` }, G, s.area);
  });
  // the hill: contour lines round the stops on it, a cemetery square, the hospital's cross
  const hill = STOPS.map((s, i) => i).filter(i => /hill/i.test(STOPS[i].area) || STOPS[i].map === 'cemetery');
  if (hill.length) {
    const cx = hill.reduce((a, i) => a + S[i][0], 0) / hill.length + 4,
      cy = hill.reduce((a, i) => a + S[i][1], 0) / hill.length - 6;
    for (let k = 4; k >= 1; k--)
      el(
        'path',
        { d: ring(cx, cy, 18 + k * 17, 12 + k * 11, rnd, 0.14), class: `cm-contour${k === 4 ? ' idx' : ''}` },
        G
      );
  }
  // the towns: a pink tint and a few blocks round the stops in town
  STOPS.forEach((s, i) => {
    if (s.map !== 'town') return;
    const [x, y] = S[i];
    el('path', { d: ring(x, y + 2, 34, 24, rnd, 0.3), class: 'cm-urban' }, G);
    for (let k = 0; k < 7; k++) {
      const bx = x - 26 + rnd() * 46,
        by = y - 18 + rnd() * 34;
      if (Math.abs(by - y) < 5) continue;
      el('rect', { x: f1(bx), y: f1(by), width: f1(3 + rnd() * 5), height: f1(3 + rnd() * 4), class: 'cm-block' }, G);
    }
  });
  // a few back roads off the main one, going nowhere the convoy is going
  for (let i = 0; i < n; i += 2) {
    const [x, y] = S[i],
      dir = i % 4 ? -1 : 1;
    el(
      'path',
      {
        d: smooth([
          [x, y],
          [x + 22, y + dir * 40],
          [x + 8 + rnd() * 30, y + dir * 110],
        ]),
        class: 'cm-back',
      },
      G
    );
  }
  const road = smooth(S);
  el('path', { d: road, class: 'cm-road case' }, G);
  el('path', { d: road, class: 'cm-road' }, G);
  // the road's number, on the stretch of it named for it
  {
    const r9 = STOPS.map((s, i) => i).filter(i => /route/i.test(STOPS[i].area));
    if (r9.length > 1) {
      const a = S[r9[0]],
        b = S[r9[1]],
        x = (a[0] + b[0]) / 2,
        y = (a[1] + b[1]) / 2 + 3;
      const g = el('g', { class: 'cm-shield', transform: `translate(${f1(x)} ${f1(y)})` }, G);
      el('path', { d: 'M-8 -8H8V1Q8 7 0 10Q-8 7 -8 1Z' }, g);
      el('text', { y: 3 }, g, (STOPS[r9[0]].area.match(/\d+/) || ['9'])[0]);
    }
  }
  // what's printed where, so nothing printed or pencilled goes over anything else: boxes [x0, y0, x1, y1]
  const busy = [];
  for (let i = 0; i < n - 1; i++)
    for (let j = 0; j <= 6; j++) {
      const x = S[i][0] + ((S[i + 1][0] - S[i][0]) * j) / 6,
        y = S[i][1] + ((S[i + 1][1] - S[i][1]) * j) / 6;
      busy.push([x - 4, y - 4, x + 4, y + 4]);
    }
  {
    const [x, y] = S[n - 1];
    busy.push([x + 7, y - 8, x + 19, y + 4]); // (the hospital's cross)
  }
  busy.push([10, 8, 168, 58], [W - 124, H - 34, W - 30, H - 14], [W - 34, H - 72, W - 18, H - 42]);
  // the goal, circled: the helipad (and where you start, the pin): kept clear before anything is written
  busy.push([S[n - 1][0] - 12, S[n - 1][1] - 11, S[n - 1][0] + 22, S[n - 1][1] + 9]);
  const pinAt = run ? Math.max(0, Math.min(n - 1, run.at)) : 0;
  busy.push([S[pinAt][0] - 12, S[pinAt][1] - 20, S[pinAt][0] + 6, S[pinAt][1] + 18]);
  // put a thing of size w×h near (ax, ay): of the places tried (offsets of its top left), the one over the least
  // else and on the paper, nearest first (bias: a cost added to each try, to lean one way); then it's taken
  const place = (ax, ay, w, h, tries, bias = () => 0) => {
    let best = null;
    for (const [dx, dy] of tries) {
      const x0 = ax + dx,
        y0 = ay + dy,
        b = [x0 - 1.5, y0 - 1.5, x0 + w + 1.5, y0 + h + 1.5];
      let cost = Math.hypot(dx + w / 2, dy + h / 2) * 0.4 + bias(dx, dy);
      for (const o of busy)
        cost +=
          3 *
          Math.max(0, Math.min(b[2], o[2]) - Math.max(b[0], o[0])) *
          Math.max(0, Math.min(b[3], o[3]) - Math.max(b[1], o[1]));
      cost +=
        (Math.max(0, 8 - x0) + Math.max(0, x0 + w - (W - 8)) + Math.max(0, 8 - y0) + Math.max(0, y0 + h - (H - 8))) *
        60;
      if (!best || cost < best.cost) best = { cost, dx, dy };
    }
    busy.push([ax + best.dx, ay + best.dy, ax + best.dx + w, ay + best.dy + h]);
    return best;
  };
  const ringTries = (w, h, rs = [26, 36, 48]) => {
    const T = [];
    for (const r of rs)
      for (let a = 0; a < 16; a++) {
        const c = Math.cos((a / 16) * Math.PI * 2),
          sn = Math.sin((a / 16) * Math.PI * 2);
        T.push([c * r - w / 2 + c * w * 0.3, sn * r * 0.8 - h / 2]);
      }
    return T;
  };
  // the stops: a dot, and by it the name and the nights there, every other one above the road where there's room
  const G2 = el('g', {}, G),
    nameUp = [];
  STOPS.forEach((s, i) => {
    const [x, y] = S[i];
    el('circle', { cx: x, cy: y, r: s.map === 'town' ? 4.2 : 3.4, class: 'cm-dot' }, G2);
  });
  STOPS.forEach((s, i) => {
    const [x, y] = S[i],
      nt = nightsTxt(i),
      w = Math.max(s.short.length * 10.5 * 0.74, nt.length * 7.5 * 0.62),
      h = 21,
      up = i % 2 === 1;
    const at = place(
      x,
      y,
      w,
      h,
      [
        [-w / 2, -h - 6],
        [-w / 2, 6],
        [-w / 2 + 14, -h - 5],
        [-w / 2 - 14, -h - 5],
        [-w / 2 + 14, 5],
        [-w / 2 - 14, 5],
        [8, -h / 2],
        [-w - 8, -h / 2],
        [-w / 2, -h - 12],
        [-w / 2, 12],
        [-w / 2 - 10, 12],
        [-w / 2 - 10, -h - 12],
      ],
      (dx, dy) => (dy < 0 === up ? 0 : 6)
    );
    const cx = x + at.dx + w / 2,
      top = y + at.dy,
      above = at.dy < -h / 2;
    nameUp[i] = above;
    // the name nearest the stop, the nights on the far side of it
    el('text', { x: f1(cx), y: f1(above ? top + h - 1 : top + 9), class: 'cm-name' }, G2, s.short);
    el('text', { x: f1(cx), y: f1(above ? top + 7 : top + h - 1), class: 'cm-nights' }, G2, nt);
  });
  // each place's name large and faint near its stops, where there's room
  {
    const seen = new Set();
    STOPS.forEach((s, i) => {
      if (seen.has(s.area) || /route|river/i.test(s.area)) return;
      seen.add(s.area);
      const I = STOPS.map((q, j) => j).filter(j => STOPS[j].area === s.area),
        x = I.reduce((a, j) => a + S[j][0], 0) / I.length,
        y = I.reduce((a, j) => a + S[j][1], 0) / I.length,
        t = s.area.toUpperCase(),
        w = t.length * 12 * 0.95,
        at = place(x, y, w, 12, ringTries(w, 12, [30, 42, 56]));
      el('text', { x: f1(x + at.dx + w / 2), y: f1(y + at.dy + 11), class: 'cm-area' }, G2, t);
    });
    const [x, y] = S[n - 1];
    const h = el('g', { class: 'cm-hosp', transform: `translate(${x + 13} ${y - 2})` }, G2);
    el('rect', { x: -5, y: -5, width: 10, height: 10 }, h);
    el('path', { d: 'M0 -3V3M-3 0H3' }, h);
  }
  // the cartouche, the scale and north
  {
    const c = el('g', { class: 'cm-cart', transform: 'translate(16 14)' }, G);
    el('rect', { width: 146, height: 38 }, c);
    el('text', { x: 9, y: 17, class: 'big' }, c, 'DEAD ACRE COUNTY');
    el('text', { x: 9, y: 31 }, c, 'ROAD MAP · STATE HIGHWAY DEPT.');
    const sc = el('g', { class: 'cm-scale', transform: `translate(${W - 118} ${H - 22})` }, G);
    el('path', { d: 'M0 0H80M0 -3V3M40 -2V2M80 -3V3' }, sc);
    el('text', { x: 0, y: -6 }, sc, '0');
    el('text', { x: 80, y: -6 }, sc, '5 MI');
    const no = el('g', { class: 'cm-north', transform: `translate(${W - 26} ${H - 50})` }, G);
    el('path', { d: 'M0 -12L5 6L0 2L-5 6Z' }, no);
    el('text', { y: -15 }, no, 'N');
  }
  // the folds, and the paper going brown at its edges
  el('line', { x1: W / 2, y1: 0, x2: W / 2, y2: H, class: 'cm-fold' }, G);
  el('line', { x1: W / 2 + 1.2, y1: 0, x2: W / 2 + 1.2, y2: H, class: 'cm-fold lit' }, G);
  el('line', { x1: 0, y1: H / 2, x2: W, y2: H / 2, class: 'cm-fold' }, G);
  el('line', { x1: 0, y1: H / 2 + 1.2, x2: W, y2: H / 2 + 1.2, class: 'cm-fold lit' }, G);
  el('rect', { width: W, height: H, fill: 'url(#cmEdge)' }, G);
  // in pencil: how far you've got before (traced in red, a stroke across its end), the helipad circled, and the
  // pin where this run starts, Main Street, night 1: the map is the road ahead of you, your record a note in the margin
  const pen = el('g', { class: 'cm-pen' }, G);
  const reached = run ? pinAt : Math.min(n - 1, evacs ? n - 1 : stopAt(best + 1));
  if ((run || best > 0 || evacs) && reached > 0) {
    const P = S.slice(0, reached + 1).map(([x, y]) => [x + (rnd() - 0.5) * 3, y + 2 + (rnd() - 0.5) * 3]);
    el('path', { d: smooth(P), class: 'cm-trace', pathLength: 1 }, pen);
    if (!evacs && !run) {
      const [x, y] = P[P.length - 1];
      el('path', { d: `M${f1(x - 4)} ${f1(y + 5)}L${f1(x + 4)} ${f1(y - 5)}`, class: 'cm-trace end' }, pen);
    }
  }
  el('path', { d: ring(S[n - 1][0] + 5, S[n - 1][1] - 1, 15, 9, rnd, 0.12), class: 'cm-circle' }, pen); // (the stop and its cross)
  const record = run
    ? ''
    : evacs
      ? `Your best: made it out${evacs > 1 ? ` ×${evacs}` : ''}`
      : best > 0
        ? `Your best: night ${best + 1}`
        : '';
  const note = !run ? 'You start here · night 1' : run.won ? 'Out on the chopper' : `Down on night ${run.night}`;
  const tw = 8 + note.length * 5.4;
  const [px, py] = S[pinAt],
    lean = run && nameUp[pinAt] ? [-8, 11] : [-3, -14];
  const tagAt = place(px, py, tw + 4, 22, [
    [-tw / 2 + 20, -44],
    [12, -30],
    [-tw / 2 + 20, 14],
    [12, 4],
    ...ringTries(tw + 4, 22, [30, 44, 58, 72]),
  ]);
  // your record, in the margin, where there's room (the bottom right, the paper's emptiest corner, first)
  let recAt = null;
  const rw = 8 + record.length * 5.4;
  if (record) recAt = place(W * 0.7, H * 0.66, rw + 4, 22, ringTries(rw + 4, 22, [0, 16, 32, 48, 64, 90, 120]));
  // in pencil: the bosses on their nights (named once you've got that far)
  for (const k of Object.keys(BOSS_J)) {
    const night = +k,
      i = stopAt(night),
      prev = STOPS[i - 1];
    // a boss on the road between two stops (the chase) is marked on the road between them
    const onRoad = prev && prev.chase && night === prev.to + 1;
    const [x, y] = onRoad ? [(S[i - 1][0] + S[i][0]) / 2, (S[i - 1][1] + S[i][1]) / 2] : S[i];
    const met = best + 1 >= night || evacs;
    const label = met ? `${(BOSS_THE[BOSS_J[k]] || '?').replace(/^the /, '')} · ${night}` : `? · ${night}`;
    const w = 12 + label.length * 5.8,
      at = place(x, y, w, 14, ringTries(w, 14, [26, 36, 48, 62, 78]));
    const bx = x + at.dx + 5,
      by = y + at.dy + 7;
    const g = el('g', { class: `cm-boss${met ? ' met' : ''}`, transform: `translate(${f1(bx)} ${f1(by)})` }, pen);
    // a pencil line from the note to the place, stopping short of both
    const lx = x - bx,
      ly = y - by,
      L = Math.hypot(lx, ly) || 1;
    if (L > 16)
      el(
        'path',
        {
          d: `M${f1((lx / L) * 7)} ${f1((ly / L) * 7)}L${f1(lx - (lx / L) * 6)} ${f1(ly - (ly / L) * 6)}`,
          class: 'lead',
        },
        g
      );
    el('path', { d: 'M-4 -4L4 4M4 -4L-4 4' }, g);
    el('text', { x: 7, y: 3.5 }, g, label);
  }
  {
    const pin = el('g', { class: 'cm-pin', transform: `translate(${f1(px)} ${f1(py)})` }, svg);
    el('ellipse', { cx: 3, cy: 1, rx: 4, ry: 1.6, class: 'sh' }, pin);
    el('path', { d: `M0 0L${f1(lean[0] * 0.8)} ${f1(lean[1] * 0.8)}`, class: 'needle' }, pin);
    el('circle', { cx: lean[0], cy: lean[1], r: 5.6, class: 'head' }, pin);
    el('circle', { cx: lean[0] - 1.6, cy: lean[1] - 1.6, r: 1.6, class: 'hi' }, pin);
    const tag = el(
      'g',
      { class: 'cm-tag', transform: `translate(${f1(tagAt.dx + 2)} ${f1(tagAt.dy + 3)}) rotate(-3 ${f1(tw / 2)} 8)` },
      pin
    );
    el('rect', { width: f1(tw), height: 16 }, tag);
    el('text', { x: 5, y: 11.5 }, tag, note);
    if (recAt) {
      const r = el(
        'g',
        {
          class: 'cm-tag cm-note',
          transform: `translate(${f1(W * 0.7 + recAt.dx + 2)} ${f1(H * 0.66 + recAt.dy + 3)}) rotate(2 ${f1(rw / 2)} 8)`,
        },
        pen
      );
      el('rect', { width: f1(rw), height: 16 }, r);
      el('text', { x: 5, y: 11.5 }, r, record);
    }
    ttl.textContent = `Map of the road out, from ${STOPS[0].name} to ${STOPS[n - 1].name}. ${note}.${record ? ' ' + record + '.' : ''}`;
  }
  // a saved run: the truck where it stopped
  if (saved > 0) {
    const i = stopAt(saved + 1),
      [x, y] = S[i];
    const txt = `saved · night ${saved + 1}`,
      w = 24 + txt.length * 4.6,
      at = place(x, y, w, 10, ringTries(w, 10, [18, 28, 40]));
    const v = el('g', { class: 'cm-van', transform: `translate(${f1(x + at.dx + 7)} ${f1(y + at.dy + 5)})` }, svg);
    el('rect', { x: -7, y: -3.5, width: 14, height: 7, rx: 1.5 }, v);
    el('text', { x: 10, y: 3 }, v, txt);
  }
  return svg;
}
