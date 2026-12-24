/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Every place has a road out of it at each end (world/edge.js): no wall across it, a checkpoint with a gap wide enough
// for the truck, the road painted on past it. The truck leaves through the gap and the barricades go with it; on foot
// they're pulled aside. And nothing stands across the way in or out
import { openGame, check } from './lib/harness.mjs';

export const name = 'edge: the road runs on out of every place, and the truck leaves by it';
export async function run(b) {
  const { errs, ev } = await openGame(b, { noFrames: true });
  const o = JSON.parse(
    await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(false); GS.RUN.tut = null; __god(); const out = { places: [] };
    const wait = () => { const t = performance.now(); while (performance.now() - t < 650); };
    for (let q = 0; q < STOPS.length; q++) {
      if (q) { GS.RUN.stop = q - 1; GS.wave = STOPS[q - 1].to; leaveStop('foot'); travelStep(); wait(); }
      const p = { id: STOPS[q].id }; out.places.push(p);
      for (const side of ['w', 'e']) {
        const m = roadMouth(side); if (!m) { p[side] = 'no road'; continue; }
        const x = side === 'w' ? 80 : WW - 80, D = GS.decor.filter(d => d.edge === side && Math.abs(d.y - m.c) < 170);
        // the gap: nothing but the barricades within a truck's half width of the road's middle
        const jam = D.filter(d => d.kind === 'jersey' && Math.abs(d.y - m.c) < 24 + 26);
        p[side] = [D.filter(d => d.kind === 'horse').length, jam.length, D.every(d => Number.isFinite(d.x) && Math.abs(d.x - x) < 60), !!ROAD[Math.floor(m.c / TILE) * MW + (side === 'w' ? 0 : MW - 1)]];
      }
    }
    // the truck, out through it
    GS.queue = []; GS.enemies.length = 0; GS.wave = 7; const P = GS.P;
    const q = STOPS.findIndex(s => s.id === 'clinic'); GS.RUN.stop = q - 1; GS.wave = STOPS[q - 1].to; leaveStop('foot'); travelStep(); wait(); GS.queue = []; GS.enemies.length = 0; GS.nightLive = false; GS.nightDone = true; GS.interT = 999;
    const fr = () => { P2().hp = S.maxHp; GS.enemies.length = 0; if (GS.state === 'levelup') { GS.luOpenT = 0; choose(0); } update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); }, P2 = () => GS.P;
    fr(); callTruck(); const T = GS.truck; T.dry = false; T.driver.in = true; T.crank = 0.05; let k = 0; while (!T.parked && k++ < 900) fr();
    const w = wayOut(); GS.P.x = w.x; GS.P.y = w.y; k = 0; while (!T.ride && k++ < 900) fr();
    const side = T.ride.path.pts ? 0 : 0; void side; k = 0; let last = 0; const m = [roadMouth('w'), roadMouth('e')];
    while (GS.state === 'play' && k++ < 60 * 90) { fr(); last = [T.x, T.y]; }
    const e = last[0] > WW / 2 ? 'e' : 'w', M = roadMouth(e);
    out.truck = { state: GS.state, x: Math.round(e === 'e' ? WW - last[0] : last[0]), off: Math.round(Math.abs(last[1] - M.c)), gone: GS.decor.filter(d => d.kind === 'horse' && d.edge === e && d.gone).length }; void m;
    travelStep(); wait();
    // on foot: the barricades pulled aside
    GS.queue = []; GS.enemies.length = 0; markRoadOut(); GS.nightLive = false; GS.nightDone = true; for (let i = 0; i < 90; i++) fr();
    { const M = roadMouth('e'), H = GS.decor.filter(d => d.kind === 'horse' && d.edge === 'e' && Math.abs(d.c - M.c) < 90); out.foot = H.map(d => Math.round(Math.abs(d.y - M.c))); }
    return JSON.stringify(out);
  })()`)
  );
  for (const p of o.places)
    for (const s of ['w', 'e'])
      check(
        Array.isArray(p[s]) && p[s][0] === 2 && p[s][1] === 0 && p[s][2] && p[s][3],
        `${p.id}, ${s === 'w' ? 'west' : 'east'}: a checkpoint with a way through, the road on past it (${JSON.stringify(p[s])})`
      );
  check(o.truck.x < 40 && o.truck.off < 26, `the truck leaves down the road (${JSON.stringify(o.truck)})`);
  check(o.truck.gone === 2, `through the barricades (${o.truck.gone})`);
  check(
    o.foot.length === 2 && o.foot.every(d => d > 40),
    `on foot they are pulled out of the middle of the road (${o.foot})`
  );
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `${o.places.length} places, a road out at both ends; the truck out at ${o.truck.x} px from the end, ${o.truck.off} px off its middle`;
}
