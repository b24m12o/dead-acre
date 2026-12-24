/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The truck's cab on the ride (game/cab.js): one of the dead with a hold on the side works along to the cab door and
// wrenches at it. Shot off, the door is pulled shut and nobody's hurt. Left there, it hurts one of your people and is
// kicked off: they're never lost, they get back half their health and no more until the next dawn, and a save keeps
// that. With nobody else in there it's the driver, twice at most, and the truck is slower for it but gets there.
import { openGame, check } from './lib/harness.mjs';

export const name = 'cab: shoot them off the door, or one of your people is hurt';
export async function run(b) {
  const { pg, ev, errs } = await openGame(b, { noFrames: true });
  const o = JSON.parse(
    await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(false); GS.RUN.tut = null;
    const wait = () => { const t = performance.now(); while (performance.now() - t < 650); };
    GS.RUN.stop = 0; GS.wave = 2; leaveStop('foot'); travelStep(); wait();
    const out = {}, quiet = () => { GS.enemies.length = 0; };
    const fr = () => { if (GS.state === 'levelup') { GS.state = 'play'; $('levelup').hidden = true; } update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); };
    const add = (tr, nm) => { const s = Object.assign(makeSurvivor(GS.P.x, GS.P.y), { a: 0, cd: 0, aim: 0, look: 1, tint: [1, 0.9, 0.85] }); budSetup(s, { nm, tr }); [s.x, s.y] = spotNear(GS.P); GS.buddies.push(s); return s; };
    GS.queue = []; quiet(); GS.wave = 5; GS.nightLive = true; GS.nightDone = false; nightCleared(); GS.buddies.length = 0;
    const N = add('cop', 'Ruiz'), M = add('marksman', 'Colm');
    callTruck(true); for (let i = 0; i < 180; i++) { quiet(); fr(); }
    { const W = wayOut(); GS.P.x = W.x; GS.P.y = W.y; for (const s of GS.buddies) [s.x, s.y] = spotNear(GS.P); }
    for (let i = 0; i < 900 && !GS.P.ride; i++) { quiet(); fr(); }
    if (!GS.P.ride) return JSON.stringify({ err: 'never aboard' });
    const T = GS.truck, C = T.ride.cab; mouse.down = false;
    out.aboard = T.bud.length;
    // one of them on a side, near enough to be at the door before the truck can shake it loose; the road else empty, and
    // the truck kept from getting anywhere, so there's time
    const hang = w => { quiet(); const z = makeEnemy('skitter', T.x, T.y); z.emerge = 1; z.hp = z.maxHp = 1e4; if (!GS.enemies.includes(z)) GS.enemies.push(z); z.cling = { u: 10, w: w * (CLING.w + 6), t: 0, hitT: 99 }; return z; };
    const s0 = T.ride.s, step = z => { T.ride.s = Math.min(T.ride.s, s0 + 60); T.ride.spawnT = 9; T.ride.surgeT = 9; for (const e of GS.enemies.slice()) if (e !== z) e.dead = true; fr(); };
    // shot off it with the door half gone: shut again, nobody hurt
    { const z = hang(1); let k = 0; while (C.k[1] < 0.5 && k++ < 900) step(z); out.reached = +(k / 60).toFixed(1); out.open = +T.door[1].toFixed(2); out.shown = cabDoors().length;
      hurtEnemy(z, 1e5, false, 1, 0, 1, 'gun'); for (let i = 0; i < 150; i++) step(null); out.shut = T.door[1]; out.shot = C.hurt.length; }
    // the warning held up by other news till that one's gone isn't said late: it's told at the next one
    GS.RUN.cabTold = false; GS.streakQ = []; GS.bannerT = 99; const said = () => $('streak').classList.contains('show') && /at the cab door/.test($('streak').textContent);
    { const z = hang(1); let k = 0; while (!C.k[1] && k++ < 900) step(z); out.held = GS.streakQ.filter(q => /at the cab door/.test(q[0])).length; hurtEnemy(z, 1e5, false, 1, 0, 1, 'gun'); out.late = 0;
      GS.bannerT = -1; GS.streakT = 0; for (let i = 0; i < 300; i++) { step(null); if (said()) out.late++; } out.told = !!GS.RUN.cabTold; GS.streakQ = []; GS.streakT = 0; }
    { const z = hang(1); let k = 0; while (!C.k[1] && k++ < 900) step(z); out.next = said(); hurtEnemy(z, 1e5, false, 1, 0, 1, 'gun'); for (let i = 0; i < 150; i++) step(null); }
    // left there: one hurt, and it's off the truck
    const two = w => { const z = hang(w); let k = 0; const n = C.hurt.length + C.drv; while (C.hurt.length + C.drv === n && k++ < 900) step(z); out.off = z.dead || z.dying !== undefined || !z.cling; C.rest = [0, 0]; C.k = [0, 0]; return k; };
    two(1); out.one = [N, M].filter(s => s.wound).length; out.low = Math.max(...[N, M].filter(s => s.wound).map(s => s.hp / s.max));
    two(-1); out.both = [N, M].filter(s => s.wound).length; out.drv0 = C.drv; out.v0 = cabSpeedK(T);
    two(1); two(-1); out.drv = C.drv; out.v = cabSpeedK(T);
    { const z = hang(1); for (let i = 0; i < 420; i++) step(z); out.more = C.drv + C.hurt.length; }
    quiet(); T.ride.block = null; T.ride.s = T.ride.path.len - 40; for (let i = 0; i < 600 && GS.state === 'play'; i++) { T.ride.spawnT = 9; fr(); }
    out.end = GS.state; travelStep(); wait();
    out.there = GS.buddies.map(s => [s.nm, !!s.wound]);
    GS.buddies[0].hp = GS.buddies[0].max * 0.3; GS.buddies[1].hp = GS.buddies[1].max * 0.5;
    for (let i = 0; i < 60 * 30; i++) { quiet(); GS.interT = 99; GS.queue = []; fr(); }
    out.back = GS.buddies.map(s => +(s.hp / s.max).toFixed(2));
    GS.wave = 6; GS.nightLive = true; GS.nightDone = false; nightCleared(); out.after = GS.buddies.some(s => s.wound);
    return JSON.stringify(out);
  })()`)
  );
  await pg.close();
  check(!o.err, o.err);
  check(o.aboard === 2, `both of them in the cab (${o.aboard})`);
  check(
    o.reached > 2 && o.reached < 9 && o.open > 0.1 && o.shown === 1,
    `it gets to the door, which gives, and it's shown: ${JSON.stringify(o)}`
  );
  check(o.shut === 0 && o.shot === 0, `shot off, the door shuts and nobody's hurt (${o.shut}, ${o.shot})`);
  check(
    o.held === 1 && !o.late && !o.told && o.next,
    `the warning's never late, and comes with the next one: ${JSON.stringify(o)}`
  );
  check(o.one === 1 && o.low <= 0.31 && o.off, `left at it, one is hurt and it's kicked off: ${JSON.stringify(o)}`);
  check(o.both === 2 && o.drv0 === 0 && o.v0 === 1, `then the other, and the driver last (${o.both}, ${o.drv0})`);
  check(o.drv === 2 && o.v < 0.8 && o.v > 0.5, `the driver hurt, the truck slower (${o.drv}, ${o.v})`);
  check(o.more === 4, `and nobody hurt twice over (${o.more})`);
  check(o.end === 'travel', `the truck gets there (${o.end})`);
  check(
    o.there.length === 2 && o.there.every(q => q[1]),
    `nobody is lost, and they're still hurt there: ${JSON.stringify(o.there)}`
  );
  check(o.back[0] > 0.3 && o.back.every(h => h <= 0.51), `they get back half their health and no more (${o.back})`);
  check(!o.after, 'the next dawn they are over it');
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `at the door and it half gone in ${o.reached} s; both hurt, then the driver twice (pace ${o.v}); back to ${o.back} there`;
}
