/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Horde Mode's ground is fought on wave after wave (src/game/restock.js): at the truck stop the log loads and the frozen
// trailers, on the bridge the mines, at the clinic the oxygen are made good on every third wave, once out of view and
// not before, with the ground under the old heaps open again. Not on the waves between, and not in the campaign.
import { openGame, check } from './lib/harness.mjs';

export const name = 'Horde Mode: what a place has to use comes back every third wave, out of view';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = JSON.parse(
    await ev(String.raw`(() => {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null;
    const out = {};
    const fresh = (layout, district, hm) => { Object.assign(GS.RUN, { journey: !hm, hm, endless: hm, layout, district, stop: STOPS.findIndex(s => s.id === layout), park: null, post: null, oxy: null });
      newRun(); GS.state = 'play'; GS.wave = 1; GS.nightLive = true; GS.nightDone = false; GS.enemies.length = 0; GS.queue = []; GS.horde = null; GS.RUN.sg = null; GS.RUN.told = { show: 1 }; S.maxHp = GS.P.hp = 1e6; };
    const look = (x, y) => { cam.x = x - viewW / 2; cam.y = y - viewH / 2; };
    const later = () => { for (const l of GS.later.splice(0)) l.fn(); };
    const steps = (f, n) => { for (let i = 0; i < n; i++) f(1 / 60); };
    const solids = () => { let n = 0; for (let ty = PARK.rows[0]; ty <= PARK.rows[1]; ty++) for (let tx = PARK.yard[0]; tx <= PARK.yard[2]; tx++) n += grid[ty * MW + tx] ? 1 : 0; return n; };
    // the truck stop
    const park = hm => {
      fresh('gas', 'highway', hm); GS.P.x = 200; GS.P.y = 200; const r = {}, night = w => { GS.wave = w; parkNight(); GS.later.length = 0; };
      night(1); const s0 = solids(), K = GS.park, L = K.logs[0], c = K.cold[1]; look(L.x + 150, L.y);
      explode(L.x + 40, L.y + 60, 60, 80, false); later(); for (let i = 0; i < 1500 && L.st !== 'done'; i++) tickPark(1 / 60);
      parkShot({ x: c.x, y: c.y + 4, vx: 0, vy: -1, dmg: 99 }); steps(tickPark, 90); GS.enemies.length = 0;
      const st = () => K.logs.map(l => l.st).join() + ' ' + K.cold.filter(q => q.st === 'cold').length + ' ' + (solids() - s0);
      r.used = st(); look(2300, 200); night(2); steps(tickPark, 5); r.next = st();
      look(L.x + 150, L.y); night(4); steps(tickPark, 5); r.seen = st(); look(2300, 200); steps(tickPark, 5); r.away = st(); r.kept = GS.RUN.park.logs.join() + ' ' + GS.RUN.park.cold.join();
      const L2 = K.logs[0]; explode(L2.x + 40, L2.y + 60, 60, 80, false); later(); steps(tickPark, 5); r.again = L2.st; r.dry = K.cold[1].dry >= K.night; return r; };
    out.park = park(true); out.road = park(false);
    // the mines
    { fresh('bridge', 'highway', true); const K = GS.guard, m = K.mines[0]; GS.P.x = K.x; GS.P.y = K.y; look(m.x, m.y);
      const n = () => K.mines.filter(q => q.st === 'gone').length; m.st = 'gone'; GS.wave = 3; guardNight(); steps(tickGuard, 3); const a = [n()];
      GS.wave = 4; guardNight(); steps(tickGuard, 3); a.push(n()); look(m.x + (m.x > 1200 ? -1900 : 1900), m.y); steps(tickGuard, 3); a.push(n(), GS.RUN.post.gone.length, !!K.again); out.mines = a; }
    // the oxygen
    { fresh('clinic', 'town', true); const all = GS.oxy.length, q = GS.oxy[0], x0 = q.x, y0 = q.y; GS.P.x = GS.P.y = 100; look(x0, y0);
      oxyGo(q, 0); steps(tickOxygen, 900); const up = () => GS.oxy.filter(z => z.st === 'up').length, a = [all - up()];
      GS.wave = 4; oxyNight(); steps(tickOxygen, 3); a.push(all - up()); look(x0 + (x0 > 1200 ? -1900 : 1900), y0 + (y0 > 1200 ? -1500 : 1500)); steps(tickOxygen, 3); a.push(all - up(), GS.oxy.length - all, GS.RUN.oxy.length); out.oxy = a; }
    return JSON.stringify(out); })()`)
  );
  await pg.close();
  const s = JSON.stringify(o),
    p = o.park;
  check(p.used === 'done,up 3 12' && p.next === p.used && p.seen === p.used, 'the truck stop, before: ' + s);
  check(p.away === 'up,up 4 0' && !p.kept.includes('true') && p.again === 'roll' && p.dry, 'and made good: ' + s);
  check(o.road.away === o.road.used && o.road.used === p.used, 'the campaign: ' + s);
  check(o.mines.join() === '1,1,0,0,false', 'the mines: ' + s);
  check(o.oxy[0] >= 1 && o.oxy[1] === o.oxy[0] && o.oxy[2] === 0 && !o.oxy[3] && !o.oxy[4], 'the oxygen: ' + s);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `logs, trailers, mines and ${o.oxy[0]} oxygen back on wave 4`;
}
