/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// County Hospital from the inside (src/world/layouts.js wards): beds in all four wards, a desk, seats and lanterns, and
// none of it in anyone's way. Every open square in there can be walked to, every doorway is open on both sides, the way
// from the desk to the front doors is clear, and Patient Zero's place outside them too.
import { openGame, check } from './lib/harness.mjs';

export const name = 'County Hospital: furnished wards, every room and doorway open';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = JSON.parse(
    await ev(String.raw`(() => {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null; const out = [];
    for (let n = 0; n < 4; n++) {
      Object.assign(GS.RUN, { journey: true, hm: false, layout: 'hospital', district: 'cemetery', stop: STOPS.findIndex(s => s.id === 'hospital') });
      newRun(); GS.state = 'play'; GS.wave = 15; GS.P.x = 29.5 * TILE; GS.P.y = 26.5 * TILE; GS.flowTile = -1; buildFlow(GS.P.x, GS.P.y);
      const open = (x, y) => !grid[y * MW + x], way = (x, y) => flow[y * MW + x] < 65535, q = { beds: (PIT.props ? PIT : PIT2).props.filter(p => /^wbed/.test(p.kind)).length, lamps: WARD.lamps.length, shut: [], doors: 0, mid: 0 };
      for (const [x0, y0, w, h] of [[12, 8, 13, 14], [24, 12, 11, 10], [34, 8, 13, 14]]) {
        for (let y = y0 + 1; y < y0 + h - 1; y++) for (let x = x0 + 1; x < x0 + w - 1; x++) if (open(x, y) && !way(x, y)) q.shut.push([x, y]);
        // a doorway: an open square in the outside wall
        for (let x = x0; x < x0 + w; x++) for (const [y, d] of [[y0, 1], [y0 + h - 1, 1]]) if (x > x0 && x < x0 + w - 1 && open(x, y)) { q.doors++; if (!open(x, y - 1) || !open(x, y + 1)) q.shut.push(['door', x, y]); }
        for (let y = y0 + 1; y < y0 + h - 1; y++) for (const x of [x0, x0 + w - 1]) if (open(x, y)) { q.doors++; if (!open(x - 1, y) || !open(x + 1, y)) q.shut.push(['door', x, y]); }
      }
      for (let y = 15; y <= 22; y++) if (!open(29, y)) q.mid++;
      out.push(q);
    }
    // and nowhere else
    Object.assign(GS.RUN, { layout: 'hill', stop: 6 }); newRun(); out.push(WARD.lamps.length);
    return JSON.stringify(out); })()`)
  );
  await pg.close();
  const s = JSON.stringify(o);
  for (const q of o.slice(0, 4)) {
    check(q.beds >= 35 && q.lamps === 3, 'the wards: ' + s);
    check(!q.shut.length && !q.mid, 'something in the way: ' + s);
    check(q.doors >= 8, 'the doorways: ' + s);
  }
  check(o[4] === 0, 'lanterns left on the next map: ' + s);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `${o[0].beds} beds, ${o[0].doors} doorway squares`;
}
