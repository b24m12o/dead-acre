/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The run for the bridge when the truck is wrecked: you jump down on the side away from Roadkill and fight it on
// foot (it stops running after a truck and fights you as on any street); with it dead the engine coughs back, the
// truck waits, and you climb back on at the back and ride on. And on the road a screaming car pulls it off the truck.
import { openGame, check } from './lib/harness.mjs';

export const name = 'wreck: off the dead truck to fight on foot, back on after; an alarm pulls Roadkill off the road';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null;
    const q = STOPS.findIndex(s => s.chase);
    GS.RUN.stop = q - 1; GS.wave = STOPS[q - 1].to; leaveStop('foot'); travelStep(); { const t = performance.now(); while (performance.now() - t < 650); }
    const fr = () => { GS.P.hp = Math.max(GS.P.hp, S.maxHp * 0.5); if (GS.state === 'levelup') { GS.state = 'play'; $('levelup').hidden = true; } if (GS.state === 'cine') cineSkip(); update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); };
    GS.queue = []; GS.enemies.length = 0; GS.wave = STOPS[q].to; GS.nightLive = true; GS.nightDone = false; nightCleared();
    for (let i = 0; i < 60 * 3; i++) { GS.enemies.length = 0; fr(); }
    GS.truck = null; callTruck(true); // (straight to a truck on the road: the fuel run is the ride test's)
    const T = GS.truck; if (!T) return { err: 'no truck' };
    for (let i = 0; i < 60 * 3; i++) { GS.enemies.length = 0; fr(); }
    { const W = wayOut(); GS.P.x = W.x; GS.P.y = W.y; }
    for (let i = 0; i < 60 * 8 && !GS.P.ride; i++) fr();
    if (!GS.RUN.chase) return { err: 'no chase: ' + JSON.stringify({ ride: GS.P.ride, stop: GS.RUN.stop, parked: T.parked, dry: T.dry, drive: T.drive, board: T.board, climb: !!T.climb, W: wayOut(), P: [GS.P.x, GS.P.y], T: [T.x, T.y], parkT: T.parkT, state: GS.state }) };
    for (let i = 0; i < 60 * 15 && !(GS.boss && !GS.boss.dead && GS.boss.chase); i++) { GS.P.hp = S.maxHp; fr(); }
    const B = GS.boss; if (!B) return { err: 'it never came' };
    const o = {};
    // an alarm beside it on the road: it goes for the car
    { const car = cars.filter(c => !c.dead).sort((a, b) => Math.hypot(a.x - B.x, a.y - B.y) - Math.hypot(b.x - B.x, b.y - B.y))[0];
      o.carD = car && Math.round(Math.hypot(car.x - B.x, car.y - B.y));
      if (car && o.carD < 600) { startAlarm(car); B.baitT = 0; B.busyT = 0; B.st = 'move'; const s0 = T.ride.s; let st = new Set(); for (let i = 0; i < 60 * 4; i++) { fr(); st.add(B.st); if (car.dead || B.stunT > 0) break; } o.bait = [...st].join(','); o.went = st.has('charge') || st.has('rear'); o.carHit = car.dead || car.hp < car.max; o.lead = Math.round(T.ride.s - s0); } }
    // the truck dies: off it, on foot
    truckHit(999, T.x, T.y);
    o.off = !GS.P.ride; o.stall = !!T.stall; o.bossOnFoot = !B.chase; o.pInv = GS.P.inv < 2;
    { const c = Math.cos(T.a), s = Math.sin(T.a), u = (GS.P.x - T.x) * c + (GS.P.y - T.y) * s, v = -(GS.P.x - T.x) * s + (GS.P.y - T.y) * c; o.offTruck = Math.abs(u) > 59 || Math.abs(v) > 22; }
    const x0 = GS.P.x; keys.add('d'); for (let i = 0; i < 30; i++) fr(); keys.delete('d'); o.walks = Math.abs(GS.P.x - x0) > 5;
    o.noMarker = !wayOut();
    // it dies: the engine coughs back, the truck waits, back on at the back
    // (you some way up the road from it: right by its back you'd be on again before it had a chance to wait)
    GS.P.x = T.x + Math.cos(T.a) * 230; GS.P.y = T.y + Math.sin(T.a) * 230;
    B.hp = 0; killEnemy(B, 999, 'bolt'); for (let i = 0; i < 60 * 2; i++) fr();
    o.going = !T.stall; const s1 = T.ride.s; for (let i = 0; i < 60 * 2; i++) fr(); o.waits = Math.abs(T.ride.s - s1) < 1;
    const W = wayOut(); o.marker = W && W.label;
    if (W) { GS.P.x = W.x; GS.P.y = W.y; } for (let i = 0; i < 60 * 2 && !GS.P.ride; i++) fr();
    o.back = GS.P.ride === 'truck';
    if (T.ride.block) T.ride.block.hp = 0; // (not held up at the roadblock for this)
    const s2 = T.ride.s; for (let i = 0; i < 60 * 3; i++) fr(); o.rolls = T.ride.s - s2 > 30;
    return o;
  })()`);
  await pg.close();
  check(!o.err, o.err);
  check(o.went && o.carHit, `a screaming car pulls it off the truck: ${JSON.stringify(o)}`);
  check(
    o.off && o.stall && o.offTruck && o.bossOnFoot && o.pInv && o.walks && o.noMarker,
    `wrecked: down off it, on foot, it fights you: ${JSON.stringify(o)}`
  );
  check(
    o.going && o.waits && o.marker === 'CLIMB IN' && o.back && o.rolls,
    `after: the engine back, it waits, back on and away: ${JSON.stringify(o)}`
  );
  check(!errs.length, errs.join('; '));
  return `bait (${o.bait}), off the wreck on foot, back on and rolling`;
}
