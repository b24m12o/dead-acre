/* Dead Acre · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The HUD holds still: the chain counter coming and going beside the score never moves the map under it.
import { openGame, check } from './lib/harness.mjs';

export const name = 'hud: the map stays put when the chain comes and goes';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null; GS.RUN.jobN = []; GS.state = 'play';
    const at = c => { GS.combo = c; GS.comboT = 2; updateHud(); HUDF.t = 0; hudRects(); const r = radarBox(); return [r.x0, r.y0, Math.round($('scoreTxt').getBoundingClientRect().top)]; };
    return { off: at(0), on: at(14), big: at(123), off2: at(0) };
  })()`);
  await pg.close();
  const same = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
  check(
    same(o.off, o.on) && same(o.on, o.big) && same(o.big, o.off2),
    `the map or the score moved with the chain: ${JSON.stringify(o)}`
  );
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `map at ${o.off[0]}, ${o.off[1]} with and without a chain`;
}
