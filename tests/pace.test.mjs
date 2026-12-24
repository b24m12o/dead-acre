/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The night's pace: the dead come in just out of sight (not from the far side of the map), the last few hanging back
// out of sight come round, and no two runs open the same way (the first nights' trouble drawn at random, Hale on
// either night at the gas station).
import { openGame, check } from './lib/harness.mjs';
import { GK } from '../src/core/scale.js';

export const name = 'pace: they come in just out of sight, and no two runs open the same';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null; GS.state = 'play';
    const P = GS.P, out = {};
    updateCamera(1);
    // where the night's dead come from
    let seen = 0, near = 0, far = 0, stuck = 0;
    for (let i = 0; i < 200; i++) {
      const [x, y] = spawnRing(), d = Math.hypot(x - P.x, y - P.y);
      if (x > cam.x && x < cam.x + viewW && y > cam.y && y < cam.y + viewH) seen++;
      if (d < 540 * GK) near++;
      if (d > 1000 * GK) far++;
      if (!reachPt(x, y)) stuck++;
    }
    Object.assign(out, { seen, near, far, stuck });
    // the first nights: drawn, not fixed
    const sigs = new Set();
    for (let i = 0; i < 40; i++) { GS.RUN.sigUsed = []; sigs.add(planSig(2) + ' ' + smallTwist()); }
    out.sigs = [...sigs];
    // Hale: either night at the gas station
    const hale = new Set();
    for (let i = 0; i < 24; i++) { begin(); hale.add(GS.RUN.jobN[0]); }
    out.hale = [...hale].sort();
    // one of the last few, out of sight and hanging back: it comes round within a few seconds
    GS.RUN.tut = null; GS.state = 'play'; GS.wave = 6; GS.RUN.nextSig = { w: 6, s: null }; // a plain night (a random one may be a horde)
    startWave();
    for (const e of GS.enemies) e.dead = true; GS.enemies.length = 0; GS.queue.length = 0; GS.dir = null;
    const [sx, sy] = spawnRing(1250, 1450);
    const e = makeEnemy('hopper', sx, sy); e.emerge = 1; e.hp = e.maxHp = 1e6; e.dmg = 0; e.sg = null; // (makeEnemy puts it on the list; not one of a siege's: those stay at the house on purpose)
    let at = -1, nearT = -1;
    for (let i = 0; i < 60 * 12 && nearT < 0; i++) {
      if (e.roundT == null) { e.x = sx; e.y = sy; e.vx = e.vy = 0; e.lastPD = 1e9; } // hanging back, not stuck, just not coming: until it's brought round, then it comes
      update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60);
      if (GS.state === 'cine') cineSkip();
      if (GS.state === 'levelup') { GS.state = 'play'; $('levelup').hidden = true; } GS.P.hp = S.maxHp; GS.P.inv = 9;
      if (at < 0 && e.roundT != null) at = i / 60; // brought round
      if (Math.hypot(e.x - GS.P.x, e.y - GS.P.y) < 700 * GK) nearT = i / 60; // and with you (GS.P: each begin() above made a new you)
    }
    out.st = GS.state + ' ' + e.st + ' ' + (e.dead ? 'dead' : 'alive'); out.back = at; out.withT = nearT; out.backD = Math.round(Math.hypot(e.x - GS.P.x, e.y - GS.P.y));
    // the surges: two on the second night, three after, the last the biggest; each builds, slow to quick
    out.cuts2 = surgeCuts(100, 2).length; const c6 = surgeCuts(100, 6); out.cuts6 = c6.length; out.lastSz = 100 - c6[1];
    { const SG = { m: 100, i: 0, cuts: [22, 50], horde: null }; GS.queue = Array(100).fill('skitter'); out.r0 = surgeRate(SG);
      GS.queue.length = 89; out.r1 = surgeRate(SG); SG.i = 2; GS.queue.length = 1; out.rEnd = surgeRate(SG); GS.queue.length = 0; }
    // one of the last few playing dead far off gets up: the night doesn't wait on a body nobody can see
    for (const o of GS.enemies) o.dead = true; GS.enemies.length = 0; GS.queue.length = 0;
    const [lx, ly] = spawnRing(1150, 1300), lk = makeLurker(lx, ly); lk.emerge = 1;
    for (let k = 0; k < 2; k++) { const z = makeEnemy('skitter', P.x + 300 + k * 30, P.y); z.emerge = 1; z.hp = z.maxHp = 1e6; z.dmg = 0; GS.enemies.push(z); }
    if (!GS.enemies.includes(lk)) GS.enemies.push(lk);
    out.lie0 = lk.lurk; let up = -1;
    for (let i = 0; i < 60 * 4 && up < 0; i++) { update(1 / 60); tickWorld(1 / 60); if (GS.state === 'levelup') { GS.state = 'play'; $('levelup').hidden = true; } P.hp = S.maxHp; P.inv = 9; if (lk.lurk !== 'lie') up = i / 60; }
    out.up = up;
    return out;
  })()`);
  await pg.close();
  check(!o.seen, `a spawn came up in sight of you: ${o.seen} of 200`);
  check(
    !o.near && !o.far,
    `spawns should be ${Math.round(560 * GK)}-${Math.round(980 * GK)} px from you: ${o.near} nearer, ${o.far} farther`
  );
  check(!o.stuck, `a spawn where it can't walk out: ${o.stuck}`);
  check(o.sigs.length >= 3, 'night 2 should not always bring the same trouble: ' + o.sigs.join(', '));
  check(
    o.hale.length === 2 && o.hale[0] === 6 && o.hale[1] === 7,
    'Hale should be found on night 6 or 7: ' + o.hale.join(', ')
  );
  check(
    o.back > 0 && o.back < 6,
    `one of the last few hanging back out of sight should come round soon: ${o.back} s (${o.st})`
  );
  check(o.withT >= 0 && o.backD <= Math.ceil(700 * GK), `and then come to you: ${o.backD} px off at the end`);
  check(o.cuts2 === 1 && o.cuts6 === 2, `two surges on night 2, three after: ${o.cuts2 + 1}, ${o.cuts6 + 1}`);
  check(o.lastSz >= 40, `the last surge should be the biggest, near half the night: ${o.lastSz}%`);
  check(
    o.r0 > 1 && o.r0 > o.r1 && o.r1 > o.rEnd && o.rEnd < 0.5,
    `a surge should build, slow to quick: ${o.r0} → ${o.r1}, the last ends at ${o.rEnd}`
  );
  check(
    o.lie0 === 'lie' && o.up >= 0 && o.up < 2,
    `a far lurker playing dead should get up once only a few are left: ${o.lie0}, ${o.up} s`
  );
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `spawns ${Math.round(560 * GK)}-${Math.round(980 * GK)} px off, none in sight; night 2: ${o.sigs.join(', ')}; Hale on 6 or 7; a straggler brought round after ${o.back.toFixed(1)} s, with you at ${o.withT.toFixed(1)} s; three surges, the last ${o.lastSz}%; a far lurker up in ${o.up.toFixed(1)} s`;
}
