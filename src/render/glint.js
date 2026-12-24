/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// A glint of light on a thing you can shoot to set something off (a chain, a valve): now and then, while you're near,
// a small star that opens and shuts. It says "this" and nothing more; no words over it. And the crosshair's part in it:
// over one of them it closes up and turns amber (ui/crosshair.js), as it turns white over one of the dead.
import { GS } from '../core/gs.js';
import { lineQ, quad } from './sprites.js';
import { R } from './atlas.js';
const EVERY = 2.8,
  LASTS = 0.55;
export function glint(x, y, seed = 0, near = 340) {
  const P = GS.P;
  if (!P || GS.SHMODE || GS.state !== 'play' || !GS.nightLive || Math.hypot(P.x - x, P.y - y) > near) return;
  const t = (GS.time + ((seed * 0.73) % 1) * EVERY) % EVERY;
  if (t > LASTS) return;
  const k = Math.sin((t / LASTS) * Math.PI) ** 1.5,
    l = 9 * k,
    c = [2.1 * k, 1.9 * k, 1.45 * k];
  for (const [dx, dy, m] of [
    [1, 0, 1],
    [0, 1, 0.72],
  ])
    lineQ(x - dx * l * m, y - dy * l * m, x + dx * l * m, y + dy * l * m, 1.1, 0, 0, 0, 0, ...c, 0, R.glow);
  quad(R.glow, x, y, 0, 0.1 * k + 0.02, 0.1 * k + 0.02, 0, 0, 0, 0, ...c, 0);
}
