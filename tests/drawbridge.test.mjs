/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Mill River's bridge opens: standing still at the box on the tender's house raises it. What's near the middle goes in the
// river, the rest slide back to their own bank; you, caught on it, too. While it stands open nothing gets across, the dead
// on the far bank come to the water's edge, and more of them still come to it; then it comes down, the road is whole
// again, and it needs a while before it can go again. Walking past the box doesn't raise it.
import { openGame, check } from './lib/harness.mjs';

export const name = 'drawbridge: what is on it goes in the river, and nothing crosses while it is up';
export async function run(b) {
  const { pg, ev, errs } = await openGame(b, { noFrames: true });
  const o = JSON.parse(
    await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(false); GS.RUN.tut = null; __god();
    const q = STOPS.findIndex(s => s.id === 'bridge'); GS.RUN.stop = q - 1; GS.wave = STOPS[q - 1].to; leaveStop('foot'); travelStep();
    const t = performance.now(); while (performance.now() - t < 650);
    const out = {}, B = GS.span, P = GS.P, hold = () => { P.x = B.x; P.y = B.y; P.vx = P.vy = 0; };
    const go = (s, at = hold) => { for (let i = 0; i < s * 60; i++) { if (GS.state === 'levelup') { GS.luOpenT = 0; choose(0); } GS.state = 'play'; GS.nightLive = true; GS.nightDone = false; GS.queue = []; P.hp = S.maxHp; at(); update(1 / 60); tickWorld(1 / 60); } };
    const solid = () => { let n = 0; for (let y = 26; y < 35; y++) for (let x = 27; x < 33; x++) if (grid[y * MW + x]) n++; return n; };
    GS.wave = 11; GS.horde = null; GS.enemies.length = 0; go(0.1);
    out.free = solid(); out.boxFree = !blockPt(B.x, B.y) && reachPt(B.x, B.y);
    // walking past it
    for (let k = 0; k < 90; k++) { P.x = B.x - 90 + k * 2; P.y = B.y; P.vx = 120; P.vy = 0; tickSpan(1 / 60); }
    out.past = B.st;
    const mk = (x, y) => { const e = makeEnemy('skitter', x, y); e.emerge = 1; return e; };
    raiseSpan(); go(BRIDGE.warn - 0.1);
    out.warn = B.st + solid();
    GS.enemies.length = 0;
    const mid = [0, 1, 2, 3, 4].map(i => mk(SPAN.cx - 30 + i * 15, 1100 + i * 50)), west = [0, 1].map(i => mk(SPAN.cx - 112, 1120 + i * 90)), east = [0, 1].map(i => mk(SPAN.cx + 112, 1120 + i * 90)), k0 = GS.kills;
    go(0.2, () => { P.x = SPAN.cx - 60; P.y = 1300; });
    go(2.2, () => {});
    out.you = [Math.round(P.x), blockPt(P.x, P.y)]; out.drowned = mid.filter(e => e.dead).length; out.kills = GS.kills - k0;
    out.kept = west.concat(east).map(e => [e.dead, Math.round(e.x - SPAN.cx)]); out.bodies = GS.corpses.filter(e => mid.includes(e)).length;
    // open: far-bank dead come to the water, none over it
    GS.enemies.length = 0; const far = [0, 1, 2, 3, 4, 5].map(i => { const e = mk(1700 + i * 30, 1120 + i * 40); e.aw = 99; return e; });
    out.open = B.st + solid(); let over = 0, spawnFar = 0;
    go(11); over = far.filter(e => e.x < SPAN.cx + 100).length; out.over = over; out.edge = far.filter(e => e.x < SPAN.cx + 330).length; out.st1 = B.st;
    for (let i = 0; i < 40; i++) { const [x] = spawnRing(); if (riverBetween(x, P.x)) spawnFar++; } out.spawnFar = spawnFar;
    go(14); out.down = B.st + solid(); out.rest = Math.round(B.rest); go(2); out.st2 = B.st; out.again = raiseSpan();
    go(9, () => { P.x = B.x - 60; P.y = B.y + 60; }); out.crossed = far.filter(e => e.dead || e.x < SPAN.cx).length;
    B.rest = 0; go(1.6); out.byStanding = B.st;
    return JSON.stringify(out); })()`)
  );
  await pg.close();
  const s = JSON.stringify(o);
  check(o.free === 0 && o.boxFree, 'the span or the box is blocked: ' + s);
  check(o.past === 'down', 'walking past the box raised it: ' + s);
  check(o.warn === 'warn0', 'it went up without its warning: ' + s);
  check(o.drowned === 5 && o.kills === 5 && !o.bodies, 'the ones in the middle: ' + s);
  check(
    o.kept.every(([d, x], i) => !d && (i < 2 ? x < -115 : x > 115)),
    'the ones at its ends: ' + s
  );
  check(o.you[0] < 1085 && !o.you[1], 'you, caught on it: ' + s);
  check(/^(rise|open)54$/.test(o.open) && o.st1 === 'open', 'open: ' + s);
  check(o.over === 0 && o.edge >= 2, 'the far bank: ' + s);
  check(o.spawnFar > 0, 'nothing comes up to the far bank while it is open: ' + s);
  check(o.down === 'down0' && o.rest > 30 && o.st2 === 'down' && o.again === false, 'down again: ' + s);
  check(o.crossed >= 3, 'they never came over once it was down: ' + s);
  check(o.byStanding === 'warn' || o.byStanding === 'rise', 'standing at the box: ' + s);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `5 drowned, 4 slid back, ${o.edge} of 6 at the water, ${o.crossed} over once it was down`;
}
