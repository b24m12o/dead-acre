/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Hollow Hill's headstones (src/game/headstones.js). One that hasn't shaken stands whatever is fired at it. One that has
// goes over: to real rounds aimed at it, to a shove, to a blast. Whoever is climbing out is under it, the grave is shut,
// the ground where the stone stood is open, no pack is given that grave again, and those who were still to come out of
// it come out of the dark instead: the night is as big as it was.
import { openGame, check } from './lib/harness.mjs';

export const name = 'Hollow Hill: a loose headstone goes over and shuts the grave under it';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = JSON.parse(
    await ev(String.raw`(() => {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null; const out = {};
    Object.assign(GS.RUN, { journey: true, hm: false, layout: 'hill', district: 'cemetery', stop: STOPS.findIndex(s => s.id === 'hill') });
    newRun(); GS.state = 'play'; GS.wave = 14; GS.nightLive = true; GS.nightDone = false; GS.RUN.sg = null; S.maxHp = GS.P.hp = 1e6; GS.buddies.length = 0; GS.enemies.length = 0;
    const P = GS.P, go = (n, each) => { for (let i = 0; i < n; i++) { GS.spawnT = 1e9; if (!GS.queue.length) GS.queue = ['skitter']; P.hp = 1e6; each && each(); update(1 / 60); } };
    const stand = (x, y) => () => { P.x = x; P.y = y; P.vx = P.vy = 0; };
    P.x = 1200; P.y = 1240; go(5);
    // stones with open ground below them to stand on, and nothing between
    const ok = []; for (let i = MW * 5; i < MW * (MH - 6); i++) if (ttype[i] === 8) { const g = stoneAt(i); if (!blockPt(g.x, g.y + 34) && !blockPt(g.x, g.y + 70) && !blockPt(g.x + 24, g.y + 14) && reachPt(g.x, g.y + 70) && los(g.x, g.y + 75, g.x, g.y + 26)) ok.push(i); }
    out.stones = ok.length;
    const fire = (i, n) => { const g = stoneAt(i); let k = 0; const st = stand(g.x, g.y + 75); st(); const [ax, ay] = aimPoint(P, g.x, g.y - 8);
      while (k < n) { k++; const a = Math.atan2(g.y - P.y, g.x - P.x); GS.pbullets.push({ x: P.x, y: P.y, vx: Math.cos(a) * 1500, vy: Math.sin(a) * 1500, dmg: 24, life: 1, r: 3, hits: [], pierce: 0, ax, ay }); go(8, st); if (ttype[i] !== 8 || (GS.tombs && GS.tombs.get(i) && GS.tombs.get(i).going)) break; }
      return k; };
    const shake1 = i => (GS.shook = GS.shook || new Map()).set(i, GS.time);
    const [a, c, d, e2] = ok;
    fire(a, 12); go(60); out.firm = [ttype[a], !!GS.shook, stoneOver(a)]; out.seen0 = aimedThing(stoneAt(a).x, stoneAt(a).y - 8);
    shake1(a); const g = stoneAt(a); out.seen1 = aimedThing(g.x, g.y - 8);
    // someone half out of it as it goes
    const mk = (i, dy = 26) => { const q = stoneAt(i), e = makeEnemy('skitter', q.x, q.y + dy); return e; };
    out.shots = fire(a, 20); const under = mk(a), beside = mk(a); under.emerge = 0.5; beside.x += 70; beside.emerge = 1; let t = 0; while (!graveShut(a) && t++ < 90) go(1, () => { stand(g.x, g.y + 120)(); if (!under.dead) { under.x = g.x; under.y = g.y + 26; } });
    out.shut = [graveShut(a), ttype[a], blockPt(g.x, g.y), under.dead, beside.dead, GS.lying.some(l => l.stone && l.x === g.x)]; GS.enemies.length = 0;
    // a shove, and a blast
    shake1(c); { const q = stoneAt(c); stand(q.x + 24, q.y + 14)(); P.kickA = Math.atan2(-14, -24); landShove(true); go(40, stand(q.x + 24, q.y + 14)); out.shove = graveShut(c); }
    shake1(d); { const q = stoneAt(d); stand(q.x, q.y + 400)(); explode(q.x + 20, q.y, 60, 40, false); go(60); out.blast = graveShut(d); }
    // that grave isn't one a pack is given again
    { const q = stoneAt(a); stand(q.x, q.y + 110)(); GS.risen = null; go(2, stand(q.x, q.y + 110)); let hit = 0; for (let k = 0; k < 6; k++) { const s = graveSpots(12) || []; hit += s.filter(z => z.i === a || z.i === c || z.i === d).length; GS.risen = null; } out.again = hit; }
    // a pack on its way up when its graves are shut: as many of them, from somewhere else
    { GS.enemies.length = 0; GS.later.length = 0; GS.sewerPend = 0; GS.queue = Array(40).fill('skitter'); let got = null; const g0 = Math.random;
      GS.RUN.sg = { i: 2, cuts: [30, 10], told: 'grave', lull: 0, horde: false }; const q = stoneAt(e2); stand(q.x, q.y + 110)(); for (let k = 0; k < 60 && !got; k++) got = wayUp(GS.RUN.sg, 6, false); GS.RUN.sg = null;
      const is = [...new Set((got || []).map(z => z.s.i))]; for (const i of is) (GS.tombs = GS.tombs || new Map()).set(i, { i, down: true, going: true }); out.way = [is.length, (got || []).length, is.every(graveShut)]; }
    return JSON.stringify(out); })()`)
  );
  await pg.close();
  const s = JSON.stringify(o);
  check(o.stones > 20, 'few stones to try: ' + s);
  check(o.firm[0] === 8 && !o.firm[2] && !o.seen0, 'a stone nobody has loosened: ' + s);
  check(o.seen1 && o.shots >= 2 && o.shots <= 4, 'shot at: ' + s);
  check(o.shut.join() === 'true,0,false,true,false,true', 'the grave shut: ' + s);
  check(o.shove && o.blast, 'a shove, a blast: ' + s);
  check(o.again === 0 && o.way[0] >= 1 && o.way[1] === 6 && o.way[2], 'the next pack: ' + s);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `${o.shots} rounds, a shove or a blast; ${o.stones} stones`;
}
