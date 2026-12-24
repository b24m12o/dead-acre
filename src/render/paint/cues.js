/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The atlas: what tells you about a thing without a word over it: frost on the ground, ice in pieces, and what's
// painted on a fuel tank. (Painted last, so that nothing before it changes.)
import { radial, region } from '../atlas.js';
import { TAU, rand } from '../../core/util.js';
export function paintCues() {
  region(
    'rime',
    110,
    110,
    a => {
      // hoarfrost, as it creeps out over a road: patches of it run together, no two edges alike, thinning to a scatter
      // of grains; here and there a feather of it where a crack in the ground let it grow
      const lobes = [];
      for (let i = 0; i < 9; i++) lobes.push([rand(0, TAU), rand(4, 25), rand(11, 21)]);
      const inside = (x, y) => {
        let f = 0;
        for (const [g, d, r] of lobes)
          f += Math.max(0, 1 - Math.hypot(x - Math.cos(g) * d, y - Math.sin(g) * d) / r) ** 1.2;
        return f;
      };
      for (const [g, d, r] of lobes)
        radial(a, Math.cos(g) * d, Math.sin(g) * d, r, [
          [0, 'rgba(214,226,236,0.3)'],
          [0.55, 'rgba(208,222,234,0.17)'],
          [1, 'rgba(204,220,234,0)'],
        ]);
      for (let i = 0; i < 5200; i++) {
        const x = rand(-54, 54),
          y = rand(-54, 54),
          f = inside(x, y);
        if (Math.random() > f * 0.75) continue;
        const w = rand(0.35, 1.15);
        a.fillStyle = `rgba(${Math.random() < 0.5 ? '236,243,248' : '206,221,233'},${rand(0.1, 0.5) * Math.min(1, 0.35 + f)})`;
        a.fillRect(x, y, w, w * rand(0.6, 1.5));
      }
      a.lineCap = 'round';
      for (let i = 0; i < 46; i++) {
        const g = rand(0, TAU),
          d = rand(14, 40),
          x = Math.cos(g) * d,
          y = Math.sin(g) * d;
        if (inside(x, y) < 0.12) continue;
        const h = rand(0, TAU),
          l = rand(3, 8);
        a.strokeStyle = `rgba(232,241,248,${rand(0.12, 0.3)})`;
        a.lineWidth = rand(0.3, 0.6);
        a.beginPath();
        a.moveTo(x, y);
        a.lineTo(x + Math.cos(h) * l, y + Math.sin(h) * l);
        for (let j = 1; j < 4; j++)
          for (const s of [-1, 1]) {
            const bx = x + (Math.cos(h) * l * j) / 4,
              by = y + (Math.sin(h) * l * j) / 4,
              q = l * (0.45 - j * 0.08);
            a.moveTo(bx, by);
            a.lineTo(bx + Math.cos(h + s * 0.9) * q, by + Math.sin(h + s * 0.9) * q);
          }
        a.stroke();
      }
    },
    0.7,
    0.4,
    0.5
  );
  for (let k = 0; k < 3; k++)
    region(
      'ice' + k,
      16,
      16,
      a => {
        // a piece of ice with cloth or skin frozen into it: sharp corners, a bright face and a dark one
        const n = 5 + k,
          p = [];
        for (let i = 0; i < n; i++) {
          const g = (i / n) * TAU + rand(-0.25, 0.25),
            r = rand(3.6, 7);
          p.push([Math.cos(g) * r, Math.sin(g) * r * 0.72]);
        }
        const path = () => {
          a.beginPath();
          p.forEach(([x, y], i) => a[i ? 'lineTo' : 'moveTo'](x, y));
          a.closePath();
        };
        path();
        a.fillStyle = ['#b9d3e4', '#a3bfd2', '#c9dce6'][k];
        a.fill();
        a.save();
        path();
        a.clip();
        a.fillStyle = 'rgba(70,86,104,0.55)';
        a.fillRect(-8, 1, 16, 8);
        a.fillStyle = ['rgba(120,44,40,0.5)', 'rgba(58,66,72,0.5)', 'rgba(120,44,40,0.35)'][k];
        a.beginPath();
        a.arc(rand(-2, 2), rand(-1, 2), 2.6, 0, TAU);
        a.fill();
        a.strokeStyle = 'rgba(248,253,255,0.95)';
        a.lineWidth = 1.1;
        a.beginPath();
        a.moveTo(p[n - 1][0], p[n - 1][1]);
        a.lineTo(rand(-1, 1), rand(-2, 0));
        a.lineTo(p[2][0], p[2][1]);
        a.stroke();
        a.restore();
      },
      1,
      0.5,
      0.4
    );
  region(
    'flammable',
    66,
    11,
    a => {
      a.font = '900 11.5px Kanit, Arial, sans-serif';
      a.textAlign = 'center';
      a.textBaseline = 'middle';
      a.fillStyle = '#b3231a';
      a.fillText('FLAMMABLE', 0, 0.8, 63);
    },
    0.3,
    0.6,
    0.2
  );
  region(
    'hazard',
    14,
    14,
    a => {
      // the red diamond a load of fuel carries: a white line round it, a flame
      a.save();
      a.rotate(Math.PI / 4);
      a.fillStyle = '#f0ece4';
      a.fillRect(-4.6, -4.6, 9.2, 9.2);
      a.fillStyle = '#c4261b';
      a.fillRect(-3.9, -3.9, 7.8, 7.8);
      a.restore();
      a.fillStyle = '#f6f2ea';
      a.beginPath();
      a.moveTo(0, -3.8);
      a.quadraticCurveTo(3.4, 0, 1.7, 2.4);
      a.quadraticCurveTo(0, 3.6, -1.7, 2.4);
      a.quadraticCurveTo(-3, 0.4, -0.9, -0.9);
      a.quadraticCurveTo(-0.5, -2, 0, -3.8);
      a.fill();
    },
    0.3,
    0.6,
    0.2
  );
}
