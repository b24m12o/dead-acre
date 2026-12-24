/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The atlas: what a blast leaves lying in the street (world/shock.js): the hole it digs in the road, in the paving and
// in the dirt, the glass under a broken window, a car's bonnet. Painted last, from a random sequence of its own, so
// nothing before it moves.
import { region } from '../atlas.js';

let s0 = 20771;
const rnd = () => {
    s0 = (s0 * 48271) % 2147483647;
    return s0 / 2147483647;
  },
  rr = (a, b) => a + (b - a) * rnd(),
  T2 = Math.PI * 2;
const poly = (a, pts, fill) => {
  a.beginPath();
  pts.forEach(([x, y], i) => (i ? a.lineTo(x, y) : a.moveTo(x, y)));
  a.closePath();
  a.fillStyle = fill;
  a.fill();
};
const soft = (a, r, stops) => {
  const g = a.createRadialGradient(0, 0, 0, 0, 0, r);
  for (const [k, c] of stops) g.addColorStop(k, c);
  a.fillStyle = g;
  a.beginPath();
  a.arc(0, 0, r, 0, T2);
  a.fill();
};
// a crack running out from the middle, forking now and then, thinner as it goes; its far lip catches the light
function crack(a, g, r0, r1, w, dark, lit) {
  let x = Math.cos(g) * r0,
    y = Math.sin(g) * r0,
    r = r0;
  while (r < r1) {
    const st = rr(3, 7),
      ga = g + rr(-0.5, 0.5),
      nx = x + Math.cos(ga) * st,
      ny = y + Math.sin(ga) * st,
      k = 1 - (r - r0) / (r1 - r0);
    for (const [c, o, lw] of [
      [lit, 0.7, w * k * 0.8],
      [dark, 0, w * k + 0.25],
    ]) {
      a.strokeStyle = c;
      a.lineWidth = lw;
      a.beginPath();
      a.moveTo(x + o, y + o);
      a.lineTo(nx + o, ny + o);
      a.stroke();
    }
    if (rnd() < 0.2 && r1 - r > 10)
      crack(a, g + rr(0.5, 0.9) * (rnd() < 0.5 ? -1 : 1), r, r + (r1 - r) * 0.5, w * k * 0.7, dark, lit);
    x = nx;
    y = ny;
    r += st * 0.9;
  }
}
// broken surface: slabs heaved up round the hole, each tilted its own way, over the raw bed under them
function broken(a, C) {
  soft(a, 48, [
    [0, C.dust + '0.55)'],
    [0.55, C.dust + '0.3)'],
    [1, C.dust + '0)'],
  ]); // the dust it threw, settled round it
  for (let i = 0; i < 10; i++) crack(a, (i / 10) * T2 + rr(-0.25, 0.25), 12, rr(30, 48), rr(1, 1.7), C.dark, C.lit);
  const N = 11,
    at = (g, r) => [Math.cos(g) * r, Math.sin(g) * r],
    cut = Array.from({ length: N }, (_, i) => [(i / N) * T2 + rr(-0.16, 0.16), rr(10, 15), rr(18, 27)]);
  for (let i = 0; i < N; i++) {
    const [g0, a0, b0] = cut[i],
      [g1, a1, b1] = cut[(i + 1) % N],
      G1 = i === N - 1 ? g1 + T2 : g1,
      v = rr(-0.5, 0.5),
      L = C.slab.map(c => Math.round(c * (1 + v * 0.34)));
    if (rnd() < 0.16) continue; // (one gone altogether)
    const p = [
      at(g0 + 0.05, a0),
      at(g0 + 0.04, b0),
      at((g0 + G1) / 2, (b0 + b1) / 2 + rr(-2, 2)),
      at(G1 - 0.04, b1),
      at(G1 - 0.05, a1),
    ];
    poly(
      a,
      p.map(([x, y]) => [x + 0.9, y + 1.1]),
      'rgba(6,6,7,0.65)'
    );
    poly(a, p, `rgb(${L})`);
    a.strokeStyle = C.lit;
    a.lineWidth = 0.7;
    a.beginPath();
    a.moveTo(...p[4]);
    a.lineTo(...p[0]);
    a.stroke(); // the broken edge, over the hole
  }
  poly(
    a,
    Array.from({ length: 16 }, (_, i) => at((i / 16) * T2, rr(9.5, 14))),
    C.bed
  );
  soft(a, 12, [
    [0, 'rgba(4,4,4,0.75)'],
    [0.6, 'rgba(6,5,5,0.4)'],
    [1, 'rgba(8,7,6,0)'],
  ]);
  for (let i = 0; i < 150; i++) {
    const g = rr(0, T2),
      r = 46 * Math.pow(rnd(), 0.75),
      z = rr(0.5, r < 28 ? 2.1 : 1.3),
      c = C.slab.map(q => Math.round(q * rr(0.6, 1.5)));
    a.save();
    a.translate(Math.cos(g) * r, Math.sin(g) * r);
    a.rotate(rr(0, T2));
    a.fillStyle = 'rgba(5,5,6,0.5)';
    a.fillRect(-z / 2 + 0.35, -z / 2 + 0.45, z, z * 0.75);
    a.fillStyle = `rgb(${c})`;
    a.fillRect(-z / 2, -z / 2, z, z * 0.75);
    a.restore();
  } // the crumbs of it
}
export function paintBlast() {
  region(
    'crater_a',
    100,
    100,
    a =>
      broken(a, {
        slab: [58, 58, 62],
        bed: '#2b2620',
        dark: 'rgba(8,8,9,0.85)',
        lit: 'rgba(150,150,155,0.4)',
        dust: 'rgba(96,92,88,',
      }),
    0.2,
    0.6,
    1.4
  );
  region(
    'crater_c',
    100,
    100,
    a =>
      broken(a, {
        slab: [126, 121, 112],
        bed: '#4a3f31',
        dark: 'rgba(20,18,16,0.8)',
        lit: 'rgba(215,208,196,0.5)',
        dust: 'rgba(150,143,132,',
      }),
    0.2,
    0.6,
    1.4
  );
  region(
    'crater_d',
    100,
    100,
    a => {
      // in dirt: earth thrown out in streaks, a soft raised rim of clods, the raw damp earth in the hole
      for (let i = 0; i < 26; i++) {
        const g = rr(0, T2),
          r1 = rr(28, 48),
          w = rr(0.05, 0.13);
        a.fillStyle = `rgba(${rr(44, 60) | 0},${rr(37, 48) | 0},${rr(27, 35) | 0},${rr(0.25, 0.5)})`;
        a.beginPath();
        a.moveTo(Math.cos(g - w * 2) * 14, Math.sin(g - w * 2) * 14);
        a.lineTo(Math.cos(g) * r1, Math.sin(g) * r1);
        a.lineTo(Math.cos(g + w * 2) * 14, Math.sin(g + w * 2) * 14);
        a.fill();
      }
      soft(a, 27, [
        [0, 'rgba(30,22,15,1)'],
        [0.42, 'rgba(36,29,21,1)'],
        [0.68, 'rgba(60,50,37,0.85)'],
        [1, 'rgba(58,48,35,0)'],
      ]);
      soft(a, 14, [
        [0, 'rgba(10,7,5,0.85)'],
        [1, 'rgba(14,10,7,0)'],
      ]);
      // clods: lumps with corners, thick on the side it threw most to, small ones furthest out
      for (let i = 0; i < 260; i++) {
        const g = rr(0, T2),
          heavy = 0.5 + 0.5 * Math.cos(g - 0.9) * Math.cos(g * 2.3 + 1),
          r = 12 + 36 * Math.pow(rnd(), 1.9 - heavy * 0.7),
          z = rr(0.35, 0.9) + (rnd() < 0.22 ? rr(0.6, 1.9) : 0) * (1.2 - r / 50),
          v = rr(0.55, 1.25),
          x = Math.cos(g) * r,
          y = Math.sin(g) * r,
          t = rr(0, T2),
          p = [0, 1.2, 2.4, 3.9, 5.1].map(o => [t + o + rr(-0.25, 0.25), z * rr(0.7, 1.25)]);
        for (const [o, c] of [
          [0.45, 'rgba(8,7,5,0.45)'],
          [0, `rgb(${(74 * v) | 0},${(63 * v) | 0},${(48 * v) | 0})`],
        ])
          poly(
            a,
            p.map(([q, w]) => [x + o + Math.cos(q) * w, y + o + Math.sin(q) * w]),
            c
          );
      }
    },
    0.08,
    1,
    1.3
  );
  region(
    'glassfall',
    46,
    28,
    a => {
      // broken glass, thickest under where it fell from (the top): slivers, each with an edge that catches the light
      for (let i = 0; i < 130; i++) {
        const y = -12 + 25 * Math.pow(rnd(), 1.7),
          x = rr(-1, 1) * (14 + (y + 12) * 0.32),
          z = rr(0.35, 1.5) * (1 - (y + 12) * 0.015),
          g = rr(0, T2),
          b = rr(0.55, 1);
        const p = [0, 2.2 + rr(-0.4, 0.4), 4.1 + rr(-0.4, 0.4)].map((o, k) => [
          x + Math.cos(g + o) * z * (k ? 0.7 : 1.3),
          y + Math.sin(g + o) * z * (k ? 0.7 : 1.3),
        ]);
        poly(a, p, `rgba(${(150 * b) | 0},${(178 * b) | 0},${(190 * b) | 0},${rr(0.35, 0.85)})`);
        a.strokeStyle = 'rgba(225,238,245,0.55)';
        a.lineWidth = 0.22;
        a.beginPath();
        a.moveTo(...p[0]);
        a.lineTo(...p[1]);
        a.stroke();
      }
    },
    1,
    0.2,
    1
  );
  region(
    'bonnet',
    26,
    24,
    a => {
      // a car's bonnet, blown off: buckled across the middle, its paint blistered and sooted
      const p = [
        [-11, -10],
        [9, -8.5],
        [11.5, -3],
        [11, 5],
        [8.5, 9.5],
        [-11, 10],
        [-12, 0],
      ];
      poly(a, p, '#c9c9cb');
      a.save();
      a.clip();
      for (const [x0, y0, x1, y1, w, c] of [
        [-2, -12, 1.5, 12, 1.4, 'rgba(30,30,32,0.6)'],
        [-0.4, -12, 3.1, 12, 1, 'rgba(255,255,255,0.55)'],
        [-12, -4, 11, -3, 0.7, 'rgba(40,40,44,0.5)'],
        [-12, 4, 11, 3.4, 0.7, 'rgba(40,40,44,0.5)'],
      ]) {
        a.strokeStyle = c;
        a.lineWidth = w;
        a.beginPath();
        a.moveTo(x0, y0);
        a.lineTo(x1, y1);
        a.stroke();
      }
      for (let i = 0; i < 26; i++) {
        a.fillStyle = `rgba(${rnd() < 0.3 ? '74,44,26' : '20,18,17'},${rr(0.12, 0.4)})`;
        a.beginPath();
        a.ellipse(rr(-12, 12), rr(-10, 10), rr(1.5, 6), rr(1, 4), rr(0, 3), 0, T2);
        a.fill();
      }
      a.restore();
      a.strokeStyle = 'rgba(16,16,18,0.8)';
      a.lineWidth = 0.7;
      a.beginPath();
      p.forEach(([x, y], i) => (i ? a.lineTo(x, y) : a.moveTo(x, y)));
      a.closePath();
      a.stroke();
    },
    0.45,
    0.8,
    1
  );
}
