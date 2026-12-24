/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The crosshair in Settings, as it looks in the game: a patch of night street under a lamp, and one of the dead, the
// very figure that walks the town (render/fig3d.js walkSheets), going across it under the sights
import { GS } from '../core/gs.js';
import { $ } from '../core/errors.js';
import { clamp } from '../core/util.js';
import { makeEnemy } from '../actors/enemies.js';
import { drawEnemy } from '../render/draw-enemies.js';
import { walkSheets } from '../render/fig3d.js';
import { ZOOM } from '../render/sprites.js';
import { asphaltTile } from '../world/map.js';
import { CH_COLS, paintCH } from './crosshair.js';

const FPS = 20,
  SPAN = 44, // units across one picture of it
  SPEED = 30; // units a second, as they walk in the street
let raf = 0,
  hot = 0,
  walk = null, // { e, L (its pictures so far), n (how many a crossing takes) }
  street = null,
  t0 = 0;
const cv = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

// one picture, lit: a warm lamp up to the left, the night's blue from behind
function lit(s) {
  const c = cv(s.w, s.h),
    x = c.getContext('2d'),
    im = x.createImageData(s.w, s.h),
    o = im.data,
    tone = v => 255 * Math.pow(1 - Math.exp(-v * 1.9), 0.78);
  for (let j = 0; j < s.h; j++)
    for (let i = 0; i < s.w; i++) {
      const q = ((s.h - 1 - j) * s.w + i) * 4, // (read from the bottom up)
        p = (j * s.w + i) * 4,
        a = s.nrm[q + 3] / 255;
      if (a < 0.02) continue;
      const nx = (s.nrm[q] / 255 / a) * 2 - 1,
        ny = (s.nrm[q + 1] / 255 / a) * 2 - 1,
        nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)),
        d = Math.max(0, nx * -0.52 + ny * -0.6 + nz * 0.61),
        bk = Math.max(0, nx * 0.6 + ny * 0.55 + nz * 0.3) * 0.22;
      o[p] = tone((s.alb[q] / 255) * (0.34 + 1.25 * d + bk * 0.6));
      o[p + 1] = tone((s.alb[q + 1] / 255) * (0.35 + 1.05 * d + bk * 0.8));
      o[p + 2] = tone((s.alb[q + 2] / 255) * (0.42 + 0.78 * d + bk * 1.2));
      o[p + 3] = 255 * Math.min(1, a);
    }
  x.putImageData(im, 0, 0);
  return c;
}
// one of the ordinary dead, whoever's at the door: the settings open from the menu too, with no run yet
function someone() {
  const run = GS.RUN,
    id = GS.nid;
  if (!run) GS.RUN = { district: 'town' };
  try {
    let e;
    for (let i = 0; i < 40; i++) {
      e = makeEnemy('skitter', 0, 0);
      if (!e.kind && !e.trait && !e.elite && !e.shield) break;
    }
    return Object.assign(e, { a: 0, face: 0, vx: SPEED, vy: 0, emerge: 1, run: false, los: true, sv: 1, hunch: 0 });
  } finally {
    GS.RUN = run;
    GS.nid = id;
  }
}
function paintStreet(W, H, dpr) {
  const c = cv(W * dpr, H * dpr),
    x = c.getContext('2d');
  x.scale(dpr, dpr);
  x.save();
  x.scale(0.62, 0.62);
  x.fillStyle = x.createPattern(asphaltTile(), 'repeat');
  x.fillRect(0, 0, W / 0.62, H / 0.62);
  x.restore();
  // the lane's yellow, worn through in places; a hairline crack; an old stain
  x.fillStyle = 'rgba(236,178,66,0.85)';
  for (let q = -14; q < W; q += 58) x.fillRect(q, H * 0.8, 34, 3.4);
  x.globalCompositeOperation = 'multiply';
  const rnd = i => {
    const v = Math.sin(i * 127.1 + 3.7) * 43758.5453;
    return v - Math.floor(v);
  };
  for (let i = 0; i < 150; i++) {
    x.fillStyle = `rgba(92,90,94,${0.35 + rnd(i) * 0.5})`;
    x.fillRect(rnd(i + 200) * W, H * 0.8 + rnd(i + 400) * 3.4, 0.6 + rnd(i + 600) * 2, 0.8);
  }
  x.strokeStyle = 'rgba(30,29,34,0.75)';
  x.lineWidth = 0.6;
  x.lineJoin = 'round';
  x.beginPath();
  x.moveTo(W * 0.06, 0);
  for (let i = 1, u = W * 0.06; i <= 22; i++) x.lineTo((u += (rnd(i) - 0.38) * 7), (i / 22) * H);
  x.stroke();
  const st = x.createRadialGradient(W * 0.8, H * 0.3, 2, W * 0.8, H * 0.3, H * 0.34);
  st.addColorStop(0, 'rgba(40,36,38,0.7)');
  st.addColorStop(0.6, 'rgba(60,56,58,0.4)');
  st.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = st;
  x.fillRect(0, 0, W, H);
  // the night over it, and the lamp's pool
  const g = x.createRadialGradient(W * 0.36, H * 0.2, 4, W * 0.36, H * 0.2, W * 0.78);
  g.addColorStop(0, '#e6b478');
  g.addColorStop(0.45, '#8b7b72');
  g.addColorStop(1, '#3a4052');
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
  return c;
}
export function aimPreview() {
  if (!raf) raf = requestAnimationFrame(frame);
}
function frame() {
  const el = $('chPrev');
  if (!el || $('settings').hidden || !el.offsetWidth) {
    raf = 0;
    return;
  }
  raf = requestAnimationFrame(frame);
  const dpr = Math.min(2, window.devicePixelRatio || 1),
    W = el.offsetWidth,
    H = el.offsetHeight;
  if (el.width !== Math.round(W * dpr) || !street) {
    el.width = Math.round(W * dpr);
    el.height = Math.round(H * dpr);
    street = paintStreet(W, H, dpr);
  }
  const z = clamp(ZOOM, 1.6, 2.2), // as big as in the street
    cell = SPAN * z,
    way = W + cell * 0.7;
  if (!walk) walk = { e: someone(), L: [], n: Math.ceil((way / z / SPEED) * FPS) };
  if (walk.L.length < walk.n) {
    // a few pictures at a time, so opening the page never hitches
    const s = walkSheets(
      walk.e,
      Math.min(256, Math.round(cell * dpr)),
      SPAN,
      Math.min(6, walk.n - walk.L.length),
      1 / FPS,
      drawEnemy
    );
    if (s) for (const q of s) walk.L.push(lit(q));
    if (walk.L.length <= 6) t0 = performance.now(); // (it sets off as soon as there's something to see)
  }
  const c = el.getContext('2d'),
    now = performance.now(),
    t = now / 1000,
    i = Math.floor(((now - t0) / 1000) * FPS) % (walk.n + FPS), // (then a second's empty street)
    pic = walk.L[i],
    x = -cell * 0.35 + (i / FPS) * SPEED * z,
    y = H / 2 + 5 * z, // its feet: the sights are on its chest
    mx = W / 2,
    my = H / 2;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.globalAlpha = 1;
  c.drawImage(street, 0, 0, W, H);
  if (pic) {
    c.save();
    c.translate(x + 3 * z, y + 7 * z);
    c.scale(1, 0.42);
    const g = c.createRadialGradient(0, 0, 1, 0, 0, 9 * z);
    g.addColorStop(0, 'rgba(6,7,10,0.62)');
    g.addColorStop(0.5, 'rgba(6,7,10,0.4)');
    g.addColorStop(1, 'rgba(6,7,10,0)');
    c.fillStyle = g;
    c.fillRect(-9 * z, -9 * z, 18 * z, 18 * z);
    c.restore();
    c.drawImage(pic, x - cell / 2, y - cell * 0.62, cell, cell);
  }
  // hot when they're over it, as in the game
  hot += ((pic && Math.abs(x - mx) < 6 * z ? 1 : 0) - hot) * 0.3;
  const ch = GS.meta.ch,
    k = ch.size * 0.72,
    kick = Math.max(0, 1 - (t % 1.4) / 0.18);
  paintCH(
    c,
    mx,
    my,
    k,
    hot > 0.5 ? '#ffffff' : CH_COLS[ch.col] || CH_COLS.lime,
    (11 + kick * 7) * k - hot * 3 * k,
    hot,
    false
  );
}
