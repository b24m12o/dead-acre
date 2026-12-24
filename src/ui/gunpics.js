/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Pictures of the guns for the weapon wheel and the panel: the very models you carry (fig3d.js gunSheet), side on, lit
// here as on a workbench: a warm lamp up to the left, a cold light behind. Each made once, when it's first wanted.
import { gunModel, gunSheet } from '../render/fig3d.js';

const PICS = {},
  W = 640;
const cv = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const nrm = v => {
  const l = Math.hypot(...v);
  return v.map(x => x / l);
};
const KEY = nrm([-0.5, -0.72, 0.62]),
  HALF = nrm([KEY[0], KEY[1], KEY[2] + 1]),
  BACK = nrm([0.55, 0.62, 0.2]);
// of the gun with that id, or of a model by its own name (the Guard's heavy gun): { img, dark (its outline alone), w, h,
// len (its length, in the models' units) }, or null until the models are in
export const gunPic = id => modelPic(gunModel(id));
export function modelPic(gm) {
  if (PICS[gm]) return PICS[gm];
  const s = gunSheet(gm, W);
  if (!s) return null;
  const c = cv(s.w, s.h),
    x = c.getContext('2d'),
    im = x.createImageData(s.w, s.h),
    o = im.data,
    tone = v => 255 * Math.pow(1 - Math.exp(-v * 2), 0.72);
  for (let j = 0; j < s.h; j++)
    for (let i = 0; i < s.w; i++) {
      const q = ((s.h - 1 - j) * s.w + i) * 4, // (read from the bottom up)
        p = (j * s.w + i) * 4,
        a = s.nrm[q + 3] / 255;
      if (a < 0.02) continue;
      const nx = (s.nrm[q] / 255 / a) * 2 - 1,
        ny = (s.nrm[q + 1] / 255 / a) * 2 - 1,
        nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)),
        sp = s.nrm[q + 2] / 255 / a,
        d = Math.max(0, nx * KEY[0] + ny * KEY[1] + nz * KEY[2]),
        hl = Math.pow(Math.max(0, nx * HALF[0] + ny * HALF[1] + nz * HALF[2]), 10 + sp * 50) * sp * 0.75,
        bk = Math.pow(Math.max(0, nx * BACK[0] + ny * BACK[1] + nz * BACK[2]), 2) * 0.16;
      const lt = 0.62 + 1.7 * d;
      o[p] = tone((s.alb[q] / 255) * lt * 1.06 + hl * 1.05 + bk * 0.55 + 0.012);
      o[p + 1] = tone((s.alb[q + 1] / 255) * lt + hl * 0.98 + bk * 0.75 + 0.012);
      o[p + 2] = tone((s.alb[q + 2] / 255) * lt * 0.92 + hl * 0.9 + bk + 0.014);
      o[p + 3] = 255 * Math.min(1, a);
    }
  x.putImageData(im, 0, 0);
  const k = cv(s.w, s.h),
    kx = k.getContext('2d');
  kx.drawImage(c, 0, 0);
  kx.globalCompositeOperation = 'source-in';
  kx.fillStyle = '#8b8f96';
  kx.fillRect(0, 0, s.w, s.h);
  return (PICS[gm] = { img: c, dark: k, w: s.w, h: s.h, len: s.len });
}
// how wide to draw it when a long gun is this wide: a short one smaller, though not as small as it is (a pistol would
// be a crumb beside a rifle)
export const picWidth = (P, full) => full * Math.min(1, Math.pow(P.len / 36, 0.5));
