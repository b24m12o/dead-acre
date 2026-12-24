/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What the game asks of you is clear, and what you try on it answers. The lines at the bottom edge wait for each other
// instead of wiping each other off; the generator you're to keep calls you back while the dead are at it, and a round
// into it rings and stops there; whoever you're sent for is marked by name.
import { openGame, check } from './lib/harness.mjs';

export const name = 'clear: lines you can read, a generator that calls for help, survivors by name';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = await ev(`(async () => {
    const out = {}, sleep = ms => new Promise(r => setTimeout(r, ms)), line = () => $('ticker').textContent;
    const night = job => { GS.meta.tutDone = true; begin(false); GS.RUN.tut = null; GS.state = 'play'; GS.RUN.jobN = [3]; GS.wave = 2; GS.nightDone = false; GS.RUN.nextSig = null; GS.RUN.job = job;
      startWave(); GS.queue = ['skitter']; GS.enemies.length = 0; GS.radioQ.length = 0; hideCallouts(); GS.later.length = 0; };
    const step = n => { for (let i = 0; i < n; i++) { GS.queue = ['skitter']; GS.spawnT = 9; GS.P.inv = 9; GS.P.hp = S.maxHp; update(1 / 60); tickWorld(1 / 60); } updateHud(); };
    initAudio(); GS.meta.stats.maxNight = 9;
    night({ t: 'gen', rw: 'scrap' });
    // two things worth knowing at once, and a pat on the back
    $('ticker').classList.remove('show'); ticker('One', 'first'); ticker('Challenge complete', 'x'); ticker('Two', 'second');
    out.first = line(); for (let k = 0; k < 40 && /One/.test(line()); k++) await sleep(150); out.second = line();
    // the generator: nothing at it, then something, with you far off
    const O = GS.obj; step(5); out.cold = genHot(); out.type = O.type;
    let far = [O.x, O.y]; for (let y = 200; y < MH * TILE - 200; y += 50) for (let x = 200; x < MW * TILE - 200; x += 50) if (!blockPt(x, y) && Math.hypot(x - O.x, y - O.y) > Math.hypot(far[0] - O.x, far[1] - O.y)) far = [x, y]; // the far end of the map
    GS.P.x = far[0]; GS.P.y = far[1]; cam.x = GS.P.x - viewW / 2; cam.y = GS.P.y - viewH / 2;
    for (let k = 0; k < 4; k++) { const e = makeEnemy('skitter', O.x + 20, O.y + (k - 2) * 8); e.emerge = 1; }
    step(60); out.hot = genHot(); out.hp = O.hp / O.max; out.told = (GS.streakCur || [''])[0]; out.hud = $('objTxt').className;
    // your round into it
    GS.enemies.length = 0; GS.P.x = O.x - 70; GS.P.y = O.y; const hp = O.hp, n0 = GS.parts.length;
    GS.pbullets.length = 0; const q = { x: O.x - 50, y: O.y - 4, sx: O.x - 50, sy: O.y - 4, h0: 1e3, h1: 1e3, vx: 900, vy: 0, life: 1, dmg: 20, pierce: 0, bounce: 0, hits: [] }; let x = 0;
    for (let k = 0; k < 20 && q.life > 0; k++) { updatePBullet(q, 1 / 60); x = q.x; } out.stop = q.life <= 0 && Math.abs(x - O.x) < 30; out.same = O.hp === hp; out.spark = GS.parts.length > n0;
    // someone to fetch
    night({ t: 'rescue', rw: { nm: 'Priya', tr: 'medic' } }); step(3); out.who = markerList().map(m => m.label);
    return out;
  })()`);
  await pg.close();
  check(/^One/.test(o.first), `the first line should still be up, not wiped by the next: "${o.first}"`);
  check(/^Two/.test(o.second), `then the second, never the challenge: "${o.second}"`);
  check(o.type === 'gen' && !o.cold && o.hot && o.hp < 1, `the generator with the dead at it: ${JSON.stringify(o)}`);
  check(/Generator under attack/.test(o.told) && /hot/.test(o.hud), `you should be called back to it: "${o.told}"`);
  check(o.stop && o.same && o.spark, 'a round into the generator should stop there, spark, and do it no harm');
  check(o.who.includes('PRIYA'), `whoever you go for is marked by name: ${o.who}`);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `lines take turns ("${o.first}", then "${o.second}"); the generator calls you back at ${Math.round(o.hp * 100)}%; ${o.who.join(', ')} marked`;
}
