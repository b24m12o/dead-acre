/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// How big the screens are. A game's menus are drawn for one size and scaled to the window; so are these: a frame of
// 1280 by 720, scaled so it fills the window, taking what's over in width or height. Words are as big across a
// laptop's screen as across a television's. The level-up cards, and the few plain notices, aren't frames: they're
// scaled to fit whole.
import { clamp } from '../core/util.js';

const FW = 1280,
  FH = 720;
export const frameK = () => clamp(Math.min(innerWidth / FW, innerHeight / FH), 0.6, 3);
function fitFrame(el) {
  const k = frameK(),
    z = k.toFixed(3);
  el.style.zoom = z;
  el.style.width = innerWidth / +z + 'px';
  el.style.height = innerHeight / +z + 'px';
  el.style.setProperty('--fh', innerHeight / +z + 'px');
}
export function fitOverlays() {
  for (const el of document.querySelectorAll('.frame')) fitFrame(el);
  for (const o of document.querySelectorAll('.overlay:not(.sheet)')) {
    const pn = o.firstElementChild;
    if (o.hidden || !pn) continue;
    pn.style.zoom = '';
    const h = pn.scrollHeight,
      w = pn.offsetWidth;
    if (!h || !w) continue;
    const z = clamp(Math.min((innerHeight - 56) / h, (innerWidth - 24) / w, Math.max(1, frameK())), 0.62, 3);
    if (Math.abs(z - 1) > 0.004) pn.style.zoom = z.toFixed(3);
  }
}
