/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The quarry's last shot (src/game/quarryshot.js). Walk to the box in the yard and stand there: the handle goes down and
// the rock comes down on the ramp. It kills the walkers under it and nobody beside it, hurts you once if you're there, and
// holds the rest up, less and less, till it's been kicked down. There are three of them, with a wait between; a round into
// a charge from the pit's side sets it off as well; and what's gone is gone after a Continue. The ramp can be walked after.
import { openGame, check } from './lib/harness.mjs';

export const name = 'quarry: the last charges bring the rock down on the ramp, three times';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = JSON.parse(
    await ev(String.raw`(() => {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null;
    const out = {};
    Object.assign(GS.RUN, { journey: true, hm: false, layout: 'quarry', district: 'highway', stop: STOPS.findIndex(s => s.id === 'quarry') });
    const fresh = () => { newRun(); GS.state = 'play'; GS.wave = 9; GS.nightLive = true; GS.nightDone = false; GS.enemies.length = GS.buddies.length = GS.crates.length = 0; GS.queue = Array(60).fill('skitter'); GS.spawnT = 1e9; GS.RUN.sg = null; GS.RUN.told = {}; S.maxHp = GS.P.hp = 1000; };
    const go = (s, each) => { for (let i = 0; i < s * 60; i++) { GS.spawnT = 1e9; each && each(); update(1 / 60); } };
    const at = (x, y) => () => { GS.P.x = x; GS.P.y = y; GS.P.vx = GS.P.vy = 0; };
    const mk = (x, y, t = 'skitter') => { const e = makeEnemy(t, x, y); e.emerge = 1; e.aw = 0; return e; };
    const [bx, by] = SHOT.box, box = at(bx + 4, by + 24), far = at(700, 1300);
    fresh(); let F = GS.face; out.has = !!F && FACE.shots - F.used;
    // the box can be walked to, and you can stand by it; the pit still opens onto the yard
    GS.flowTile = -1; buildFlow(bx, by + 24); const fl = (x, y) => flow[Math.floor(y / TILE) * MW + Math.floor(x / TILE)] < 65535;
    out.way = [!solidPt(bx + 4, by + 24), fl(SHOT.x, SHOT.y + 200), fl(SHOT.x, SHOT.y)];
    // passing by does nothing; standing there does
    go(1.5, () => { GS.P.x = bx + 10; GS.P.y = by + 20; GS.P.vx = 90; GS.P.vy = 0; }); out.pass = F.st;
    out.said = !!GS.RUN.told.shot; out.mark = (faceMark() || {}).label;
    // a crowd on the ramp, one of them in the yard, a brute, and nobody moves
    GS.enemies.length = 0; const on = [], hold = []; for (let i = 0; i < 12; i++) on.push(mk(SHOT.x - 80 + (i % 6) * 32, SHOT.y - 30 + (i > 5 ? 60 : 0)));
    const off = mk(SHOT.x + 20, SHOT.y - 190), big = mk(SHOT.x, SHOT.y + 10, 'beetle'), hp0 = big.hp; for (const e of [...on, off, big]) hold.push([e, e.x, e.y]);
    const hp = GS.P.hp; let t = 0; while (F.used === 0 && t < 3) { t += 1 / 60; go(1 / 60, () => { box(); for (const [e, x, y] of hold) { e.x = x; e.y = y; } }); } out.t = t; go(0.5, box);
    out.dead = on.filter(e => e.dead).length; out.off = !off.dead && off.hp === off.maxHp; out.big = [big.dead, big.hp < hp0]; out.you = hp - GS.P.hp; out.k = F.k;
    // the ones after them: slow over it, and slower than over what's left of it later
    // (how much of the way their legs take them they get: 1 on the open road)
    const pace = () => { GS.enemies.length = 0; const E = [-60, -30, 0, 30, 60].map(d => mk(SHOT.x + d, SHOT.y + 70)); let went = 0, walked = 0; go(1.2, () => { GS.P.x = SHOT.x; GS.P.y = 1100; GS.P.vx = GS.P.vy = 0; for (const e of E) { e.aw = 9; if (e._y !== undefined && !(e.down > 0)) { went += e._y - e.y; walked += -(e.vy || 0) / 60; } e._y = e.y; } }); return went / Math.max(1, walked); };
    out.fresh = pace(); const w8 = F.rest; go(2, box); out.wait = [w8 > 0, F.used]; go(FACE.lies + FACE.worn, far); out.worn = pace(); out.low = F.k;
    // you under it: once
    GS.enemies.length = 0; pushHandle(); GS.P.hp = 1000; GS.P.inv = 0; go(1.2, () => { GS.enemies.length = 0; at(SHOT.x, SHOT.y)(); }); out.under = 1000 - GS.P.hp;
    // a round into the last one, from the pit
    out.none = faceShot({ pl: true, x: SHOT.caps[2][0], y: SHOT.caps[2][1] + 6, vx: 0, vy: -900 }); go(FACE.rest + 0.5, far);
    const c = SHOT.caps[2]; at(c[0] + 30, c[1] + 130)(); out.aim = aimedThing(c[0], c[1] - 8); GS.RUN.noise = 0;
    for (let i = 0; i < 12 && F.used < 3; i++) { const a = Math.atan2(c[1] - GS.P.y, c[0] - GS.P.x); GS.pbullets.push({ pl: true, x: GS.P.x, y: GS.P.y, sx: GS.P.x, sy: GS.P.y, vx: Math.cos(a) * 1500, vy: Math.sin(a) * 1500, h0: 20, h1: 20, h: 20, D: 200, dmg: 12, life: 1, r: 3, hits: [], pierce: 0, bounce: 0 }); go(0.4, at(c[0] + 30, c[1] + 130)); }
    out.shot = [F.used, F.st]; go(3, box); out.over = [F.used, faceMark()];
    out.kept = GS.RUN.shots; faceReset(); out.again = [GS.face.used, GS.face.st];
    return JSON.stringify(out);
  })()`)
  );
  await pg.close();
  const s = JSON.stringify(o);
  check(o.has === 3 && o.way.every(Boolean), `three charges, a box you can stand at and a ramp to walk: ${s}`);
  check(
    o.pass === 'up' && o.said && o.t < 1.6,
    `walking past it does nothing, standing at it does, and the radio says so: ${s}`
  );
  check(
    o.dead >= 10 && o.off && !o.big[0] && o.big[1] && o.you === 0,
    `it should kill the walkers on the ramp and nobody else, and hurt a brute: ${s}`
  );
  check(o.fresh < 0.6 && o.worn > 0.7 && o.low < 0.3, `fresh, the rock holds them up; worn down, much less: ${s}`);
  check(o.wait[0] && o.wait[1] === 1 && o.none === false, `there's a wait before the next: ${s}`);
  check(o.under >= 20 && o.under <= 60, `it hurts you under it, once: ${s}`);
  check(
    o.aim && o.shot[0] === 3 && o.over[0] === 3 && o.over[1] === null,
    `a round into a charge sets it off, and after three there are none: ${s}`
  );
  check(o.kept === 3 && o.again[0] === 3, `what's gone stays gone: ${s}`);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `${o.dead} of 12 under it; over the rock at ${o.fresh.toFixed(2)} of their pace, ${o.worn.toFixed(2)} once it's worn down`;
}
