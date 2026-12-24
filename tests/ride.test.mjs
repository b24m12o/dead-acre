/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The truck ride, at its worst: you climb aboard hurt, with levels banked, and don't fire a shot. The dead must
// climb on and claw you, the roadblock must give way, and you must never die or get a level-up card on the truck.
// At the other end you climb down alive, mortal again, with nobody still hanging on, and the cards come then.
// Before that, the way it starts: the truck is shut in a garage on the west side with a dry tank; three cans of fuel
// brought to the door open it, it pulls out, and it drives straight east (no going round in circles), its bumper
// right up against the roadblock when it rams.
import { openGame, check } from './lib/harness.mjs';

export const name = 'ride: fuel the garage truck, then hurt, idle and levelled up on it';
const RIDE = String.raw`(() => {
  const fr = () => { update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); };
  const fr0 = () => { fr(); if (GS.state === 'levelup') { GS.state = 'play'; $('levelup').hidden = true; } GS.P.hp = S.maxHp; }; // getting there: no cards, no harm
  initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null;
  GS.RUN.stop = 0; GS.wave = 2; leaveStop('foot'); travelStep(); { GS.luOpenT = 0; }  // walk into St. Mary's, the first place left by truck
  GS.RUN.viaLater = []; // whichever way was on offer, nothing rides along from it (the tanker's jerrycan would make it two cans)
  GS.queue = []; GS.enemies.length = 0; GS.wave = 5; GS.nightLive = true; GS.nightDone = false; nightCleared();
  for (let i = 0; i < 60 * 8 && !GS.truck; i++) fr0();
  const T = GS.truck;
  if (!T) return { err: 'no truck' };
  if (!T.dry || !T.garage || T.cans.length !== 3) return { err: 'not a dry truck in a garage with three cans to find: ' + JSON.stringify({ dry: T.dry, g: !!T.garage, n: T.cans && T.cans.length }) };
  const G = T.garage, g = { gx: G.x, shut: G.door.every(i => grid[i]) };
  for (let i = 0; i < 60 * 3; i++) fr0();
  if (!T.dry) return { err: 'it started with no fuel' };
  for (const c of T.cans) { GS.P.x = c.x; GS.P.y = c.y; for (let i = 0; i < 3; i++) fr0(); }
  if (T.fuel !== 3) return { err: 'walking onto the cans picked up ' + T.fuel };
  { const W = wayOut(); GS.P.x = W.x; GS.P.y = W.y; g.label = W.label; }
  for (let i = 0; i < 10; i++) fr0();
  g.open = G.open && G.door.every(i => !grid[i]); // at the door, it goes up
  g.still = T.dry; // and the truck is still dry: the fuel goes in at its side, not at the door
  { const D = T.driver; g.drv = !!D && !D.in && !!(D.said.door || D.said.doorFull) && !!D.say && Object.values(DRIVER.lines).flat().includes(D.say.txt) && Math.hypot(D.x - T.x, D.y - T.y) < 90; g.drvVoiced = Object.values(DRIVER.lines).flat().every(t => GS.VOX.some(r => r[4] === 'Pdriver' && r[1] === t)); } // whoever is in there raised it, and says what the truck needs
  { const W = wayOut(); GS.P.x = W.x; GS.P.y = W.y; g.label2 = W.label; }
  for (let i = 0; i < 60 * 7 && T.dry; i++) { GS.enemies.length = 0; fr0(); }
  g.fuelled = !T.dry;
  g.block = !!(GS.blockade && GS.blockade.cars); // the roadblock has stood on its road since the place was laid out
  g.drvIn = true;
  for (let i = 0; i < 60 * 8 && !T.parked; i++) { GS.enemies.length = 0; fr0(); if (T.drive && !T.driver.in) g.drvIn = false; }
  g.drvGo = !!T.driver.said.go && T.driver.in; // he said so, and was in the cab before it moved
  if (!T.parked) return { err: 'it never pulled out', g };
  GS.P.x = T.x - Math.cos(T.a) * 90; GS.P.y = T.y - Math.sin(T.a) * 90; GS.enemies.length = 0;
  for (let i = 0; i < 480 && !GS.P.ride; i++) fr(); // (the climb up the ladder at its back takes a few seconds)
  if (GS.P.ride !== 'truck') return { err: 'never climbed aboard' };
  // on the roof's gun: his hands on it, and it comes round with him to the aim, turning, not in a frame
  for (let i = 0; i < 90; i++) fr();
  { const K = T.gun, a0 = K.a; mouse.x = VW - mouse.x; mouse.y = VH - mouse.y; let step = 0, a = K.a; for (let i = 0; i < 40; i++) { fr(); fig3dFrame(); drawHero3D(GS.P); queue.length = qRow.length = 0; step = Math.max(step, Math.abs(angDiff(a, K.a))); a = K.a; }
    g.gun = { on: GS.P.hmg === K && K.k === 1, off: Math.abs(angDiff(K.a, GS.P.aimA)), step, turned: Math.abs(angDiff(a0, K.a)) > 0.5 };
    // (and neither arm pulled out straight: how far each elbow is open, 180 straight)
    if (GS.P._r3 !== undefined) { const M = FIG.models.hero, q0 = GS.P._r3 * (NB * 3 + 8) * 4, at = b => { const q = q0 + b * 12, v = M.rest[b], D = DATA; return [0, 4, 8].map(i => D[q + i] * v[0] + D[q + i + 1] * v[1] + D[q + i + 2] * v[2] + D[q + i + 3]); };
      g.gun.arms = [6, 10].map(b => { const e = at(b + 2), u = at(b + 1).map((v, i) => v - e[i]), w = at(b + 3).map((v, i) => v - e[i]); return Math.round(Math.acos((u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) / Math.hypot(...u) / Math.hypot(...w)) * 57.3); }); } }
  GS.P.hp = 70; GS.xp = GS.xpNeed * 3; mouse.down = false;
  const o = { minHp: GS.P.hp, maxCl: 0, cards: false, over: false, block: !!T.ride.block, t: 0, g, gap: -99, far: -99, into: 99 };
  { const P0 = T.ride.path.pts, P2 = [P0[0]]; for (const q of P0) if (Math.hypot(q[0] - P2[P2.length - 1][0], q[1] - P2[P2.length - 1][1]) >= 100) P2.push(q); let turn = 0; for (let k = 1; k < P2.length - 1; k++) turn += Math.abs(angDiff(Math.atan2(P2[k][1] - P2[k - 1][1], P2[k][0] - P2[k - 1][0]), Math.atan2(P2[k + 1][1] - P2[k][1], P2[k + 1][0] - P2[k][0]))); o.turn = Math.round(turn * 180 / Math.PI); let west = 0, tot = 0; for (let k = 1; k < P2.length; k++) { const dx = P2[k][0] - P2[k - 1][0]; tot += Math.hypot(dx, P2[k][1] - P2[k - 1][1]); west += Math.max(0, -dx); } o.west = Math.round((100 * west) / tot); o.len = Math.round(T.ride.path.len / TILE); o.endX = Math.round(P0[P0.length - 1][0] / TILE); } // the turning, sampled every 100 px: the corners it takes, not the wobble of the smoothing
  let hits = T.ride.block ? T.ride.block.hp : 0;
  for (let i = 0; i < 60 * 90 && GS.state === 'play'; i++) {
    fr(); o.t++;
    const B = T.ride.block;
    if (B && B.on && B.hp > 0) {
      const room = ramRoom(T, B); // (from the ram's plates to the wrecks' boxes, as drawn; below nothing: into them)
      o.far = Math.max(o.far, Math.round(room)); o.into = Math.min(o.into, Math.round(room));
      if (B.hp < hits) { hits = B.hp; o.gap = Math.max(o.gap, Math.round(room)); }
    }
    o.minHp = Math.min(o.minHp, GS.P.hp);
    o.maxCl = Math.max(o.maxCl, GS.enemies.filter(e => e.cling && !e.dead).length);
  }
  o.cards = o.cards || GS.state === 'levelup'; o.over = GS.state === 'over'; o.stateEnd = GS.state;
  o.blockLeft = T.ride.block ? T.ride.block.hp : 0;
  if (GS.state !== 'travel') return o;
  travelStep(); { GS.luOpenT = 0; } 
  o.arrived = GS.state; o.inv = GS.P.inv; o.ride = GS.P.ride; o.cling = GS.enemies.filter(e => e.cling).length;
  for (let i = 0; i < 60 * 8 && GS.state === 'play'; i++) fr();
  o.cardsAfter = GS.state === 'levelup';
  return o;
})()`;
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  for (let i = 0; i < 120 && !(await ev('fig3dOn() && !!FIG.models && !!FIG.models.hero')); i++)
    await pg.waitForTimeout(500);
  const o = await ev(RIDE);
  await pg.close();
  check(!o.err, o.err);
  check(
    o.g.drv && o.g.drvVoiced && o.g.drvGo && o.g.drvIn,
    `the driver should be there when the door goes up, say what the truck needs in his own voice, and be in the cab before it moves: ${JSON.stringify(o.g)}`
  );
  check(o.g.gx < 26 && o.g.shut, `the garage should stand shut on the west side: ${JSON.stringify(o.g)}`);
  check(
    o.g.label === 'GARAGE' && o.g.open && o.g.still,
    `at the garage door the door should go up, the truck still dry: ${JSON.stringify(o.g)}`
  );
  check(
    o.g.label2 === 'POUR FUEL' && o.g.fuelled,
    `pouring at the truck's side never fuelled it: ${JSON.stringify(o.g)}`
  );
  check(
    o.endX > 50 && o.west < 20 && o.turn < 720 && o.len < 120,
    `the drive out wanders: ${o.len} tiles, ${o.turn}° of turning, ${o.west}% of it back west, ends at x ${o.endX}`
  );
  check(
    o.g.block && o.block,
    `the roadblock should stand on the road from arrival and be the one rammed: ${JSON.stringify(o.g)}`
  );
  check(
    o.g.gun.arms && o.g.gun.arms.every(v => v > 60 && v < 150),
    `on the truck's gun, both his arms should be bent, not pulled out straight: elbows at ${o.g.gun.arms} degrees`
  );
  check(
    o.g.gun.on && o.g.gun.off < 0.02 && o.g.gun.turned && o.g.gun.step < 0.2,
    `on the truck's gun, his hands should be on it and it should turn with him: ${JSON.stringify(o.g.gun)}`
  );
  check(
    !o.block || (o.gap <= 1 && o.far <= 12 && o.into >= -8),
    `the ram on the wrecks at each push (${o.gap} px off), half a metre back between (${o.far}), not in them (${o.into})`
  );
  check(o.stateEnd === 'travel', `the ride ended in state ${o.stateEnd}`);
  check(
    !o.over && o.minHp >= 30,
    `bled too far on the truck (hp ${o.minHp}): it should never take you under about a third`
  );
  check(o.minHp < 70, 'nothing on the truck ever hurt you');
  check(o.maxCl > 0, 'nothing ever climbed onto the truck');
  check(!o.block || o.blockLeft === 0, 'the roadblock never gave way');
  check(o.arrived === 'play' && !o.ride && o.inv < 5 && !o.cling, `climbed down wrong: ${JSON.stringify(o)}`);
  check(o.cardsAfter, 'the banked level-up cards never came after the ride');
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `${Math.round(o.t / 60)} s ride over ${o.len} tiles (${o.turn}° of turning, ${o.west}% back west, bumper gap ${o.gap} px), down to ${Math.round(o.minHp)} hp, up to ${o.maxCl} climbing on, cards after`;
}
