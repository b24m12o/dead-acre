/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// How far along something you're doing is (pouring the fuel, getting someone up, holding at the chopper, a reload): what
// it is in a word or two, and a straight bar under it, by the thing itself. One look for all of them, the menus' own:
// a dark plate, square ends. seg: in so many parts (one a can of fuel)
import { clamp } from '../core/util.js';
import { TS } from '../core/settings.js';
import { ui } from '../render/gl.js';

const DARK = 'rgba(16,19,23,0.82)',
  TRACK = 'rgba(226,232,220,0.2)';
export function jobBar(x, y, f, { label = '', col = '#d8e4a8', seg = 1, w = 0, h = 4, text = col } = {}) {
  const k = TS();
  ui.save();
  ui.font = `600 ${11 * k}px "JetBrains Mono", monospace`;
  ui.textAlign = 'center';
  ui.textBaseline = 'alphabetic';
  const pad = 7 * k,
    W = Math.max(w * k, label ? ui.measureText(label).width : 0),
    H = h * k,
    top = label ? 15 * k : 4 * k;
  ui.fillStyle = DARK;
  ui.fillRect(x - W / 2 - pad, y - top, W + pad * 2, top + H + 6 * k);
  if (label) {
    ui.fillStyle = text;
    ui.fillText(label, x, y - 4 * k);
  }
  const gap = seg > 1 ? 3 * k : 0,
    one = (W - gap * (seg - 1)) / seg,
    n = clamp(f, 0, 1) * seg;
  for (let i = 0; i < seg; i++) {
    const x0 = x - W / 2 + i * (one + gap),
      q = clamp(n - i, 0, 1);
    ui.fillStyle = TRACK;
    ui.fillRect(x0, y + 1 * k, one, H);
    if (q > 0) {
      ui.fillStyle = col;
      ui.fillRect(x0, y + 1 * k, one * q, H);
    }
  }
  ui.restore();
}
