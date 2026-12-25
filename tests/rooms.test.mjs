/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What's inside the buildings (src/world/furnish.js): every place has all of its furniture, however its map falls out,
// and none of it is in the way: no square of any of those rooms is cut off, every doorway is open on both sides, and
// the row inside the diner's front windows, where the ones shut in there stand, is clear.
import { openGame, check } from './lib/harness.mjs';

export const name = 'Inside the buildings: shelves, counters, beds and pews, every room and doorway open';
const WANT = { main: 25, clinic: 16, gas: 11, motel: 10, quarry: 10, bridge: 5, hill: 4, hospital: 6 }; // pieces at each
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = JSON.parse(
    await ev(String.raw`(() => {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null; const out = {};
    const D = { main: 'town', clinic: 'town', gas: 'highway', motel: 'highway', quarry: 'highway', bridge: 'highway', hill: 'cemetery', hospital: 'cemetery' };
    for (const id in D) {
      const q = (out[id] = { least: 99, shut: [], drawn: 99 });
      for (let n = 0; n < 5; n++) {
        Object.assign(GS.RUN, { journey: true, hm: false, layout: id, district: D[id], stop: STOPS.findIndex(s => s.id === id) });
        newRun();
        const full = (x, y) => grid[y * MW + x];
        q.least = Math.min(q.least, ROOM.props.length);
        q.drawn = Math.min(q.drawn, GS.decor.filter(d => d.fixed && ROOM.props.some(p => p.kind === d.kind && p.x === d.x && p.y === d.y)).length);
        for (const h of houses) {
          if (!ROOM.props.some(p => p.x > h.x * TILE && p.x < (h.x + h.w) * TILE && p.y > h.y * TILE && p.y < (h.y + h.h) * TILE)) continue;
          // (a square nobody could get to was filled in as rubble: map.js)
          for (let y = h.y + 1; y < h.y + h.h - 1; y++) for (let x = h.x + 1; x < h.x + h.w - 1; x++) if (full(x, y) && ttype[y * MW + x] === 2) q.shut.push([x, y]);
          if (h.style === 'chapel' || (id === 'quarry' && h.x === 34)) continue; // (ruins: a hole in their walls is not a doorway)
          for (let x = h.x + 1; x < h.x + h.w - 1; x++) { if (!full(x, h.y) && full(x, h.y + 1)) q.shut.push(['door', x, h.y]); if (!full(x, h.y + h.h - 1) && full(x, h.y + h.h - 2)) q.shut.push(['door', x, h.y + h.h - 1]); }
          for (let y = h.y + 1; y < h.y + h.h - 1; y++) { if (!full(h.x, y) && full(h.x + 1, y)) q.shut.push(['door', h.x, y]); if (!full(h.x + h.w - 1, y) && full(h.x + h.w - 2, y)) q.shut.push(['door', h.x + h.w - 1, y]); }
          if (h.shop === 'diner') for (let x = h.x + 1; x < h.x + h.w - 1; x++) if (full(x, h.y + h.h - 2)) q.shut.push(['window', x]);
        }
      }
    }
    // a map with no layout of its own has none of it left over
    Object.assign(GS.RUN, { journey: false, layout: null, district: 'town' }); newRun(); out.none = ROOM.props.length;
    return JSON.stringify(out); })()`)
  );
  await pg.close();
  for (const id in WANT) {
    const q = o[id],
      s = `${id}: ${JSON.stringify(q)}`;
    check(q.least >= WANT[id] && q.drawn >= WANT[id], 'furniture missing, ' + s);
    check(!q.shut.length, 'something in the way, ' + s);
  }
  check(o.none === 0, `left over on the next map: ${o.none}`);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return Object.keys(WANT)
    .map(id => `${id} ${o[id].least}`)
    .join(', ');
}
