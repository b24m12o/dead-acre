/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What the game asks of you is clear, and what you try on it answers. The lines at the bottom edge wait for each other
// instead of wiping each other off; the generator you're to keep calls you back while the dead are at it, and a round
// into it rings and stops there; whoever you're sent for is marked by name. And the things you'd try a round on say how
// they work: a crate on the ground, a trailer's doors beside its chain and the logs, the truck's garage, the bridge's box.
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
    // ---- the obvious things to shoot, and what they say ----
    const said = () => GS.texts.map(t => t.txt).join(' | ');
    // (a round fired at x, y from d below it, as the gun fires one)
    const fire = (x, y, d = 90, dx = 0) => { const sx = x + dx, sy = y + d, a = Math.atan2(y - sy, x - sx);
      GS.pbullets.length = 0; GS.texts.length = 0;
      const q = { x: sx, y: sy, sx, sy, h0: 9, h1: 9, h: 9, pl: true, D: Math.hypot(x - sx, y - sy), ax: x, ay: y, vx: Math.cos(a) * 1200, vy: Math.sin(a) * 1200, life: 1, dmg: 12, pierce: 0, bounce: 0, hits: [] };
      for (let k = 0; k < 40 && q.life > 0; k++) updatePBullet(q, 1 / 60); return { hit: q.life <= 0, at: Math.round(Math.hypot(q.x - x, q.y - y)), said: said() }; };
    const place = (id, w) => { Object.assign(GS.RUN, { journey: true, layout: id, district: STOPS.find(s => s.id === id).map, stop: STOPS.findIndex(s => s.id === id) }); newRun(); GS.state = 'play'; GS.wave = w; GS.nightLive = true; GS.nightDone = false; GS.enemies.length = 0; GS.later.length = 0; };
    dropCrate(); const c = GS.crates[GS.crates.length - 1]; for (let k = 0; k < 1500 && !c.landed; k++) updateCrates(1 / 60); for (let k = 0; k < 120; k++) updateCrates(1 / 60);
    out.crate = fire(c.x, c.y, 40); GS.crates.length = 0;
    place('gas', 6); parkNight(); const K = GS.park, T = K.cold[1]; T.hp = 30;
    out.door = fire(T.x + 17, T.y + 6); out.doorHp = T.hp; out.chain = fire(T.x, T.y + 6); out.chainHp = T.hp;
    const L = K.logs[0], hp0 = L.hp; { const x = L.x + L.dir * 28, y = L.y + 12, q = { x: x + L.dir * 90, y, sx: x + L.dir * 90, sy: y, h0: 9, h1: 9, h: 9, pl: true, D: 90, ax: x, ay: y, vx: -L.dir * 1200, vy: 0, life: 1, dmg: 12, pierce: 0, bounce: 0, hits: [] };
      GS.texts.length = 0; for (let k = 0; k < 40 && q.life > 0; k++) updatePBullet(q, 1 / 60); out.logs = { hit: q.life <= 0, up: L.st === K.logs[1].st && L.hp > hp0 * 0.6 && L.hp < hp0 }; }
    // a tip steps aside for news, and comes back after it
    hideCallouts(); $('ticker').classList.remove('show'); await sleep(450); GS.state = 'play'; ticker('A tip that can wait its turn.'); ticker('News', 'now'); out.news = $('ticker').textContent; for (let k = 0; k < 40 && !/tip/.test($('ticker').textContent); k++) await sleep(150); out.tip = $('ticker').textContent;
    // a machine that can hardly keep up: a line still goes by the clock (it stayed for ages)
    hideCallouts(); $('ticker').classList.remove('show'); await sleep(450); GS.state = 'play'; ticker('Slow', 'first'); ticker('Then', 'second'); for (let k = 0; k < 4; k++) { const t = Date.now(); while (Date.now() - t < 850); await sleep(30); } out.slow = $('ticker').textContent;
    // a house to hold: a broken board is marked, from inside
    { GS.RUN.jobN = []; GS.wave = 5; GS.RUN.nextSig = { w: 6, s: 'siege' }; startWave(); const O = GS.obj; if (O && O.type === 'siege') { GS.queue = ['skitter']; GS.spawnT = 99; O.sealed = true; O.bars[1].broken = true; O.bars[1].hp = 0; out.board = markerList().filter(m => /BOARD/.test(m.label)).length; } GS.obj = null; }
    place('bridge', 11); { const B = GS.span; out.box = fire(B.x, B.y - 6, 70); out.boxIdle = B.st; }
    return out;
  })()`);
  await pg.close();
  check(/^One/.test(o.first), `the first line should still be up, not wiped by the next: "${o.first}"`);
  check(/^Two/.test(o.second), `then the second, never the challenge: "${o.second}"`);
  check(o.type === 'gen' && !o.cold && o.hot && o.hp < 1, `the generator with the dead at it: ${JSON.stringify(o)}`);
  check(/Generator under attack/.test(o.told) && /hot/.test(o.hud), `you should be called back to it: "${o.told}"`);
  check(o.stop && o.same && o.spark, 'a round into the generator should stop there, spark, and do it no harm');
  check(o.who.includes('PRIYA'), `whoever you go for is marked by name: ${o.who}`);
  const s = JSON.stringify(o);
  check(o.crate.hit && /Walk to it/.test(o.crate.said), `a round into a crate on the ground: ${s}`);
  check(
    o.door.hit && o.doorHp < 30 && o.doorHp > 20,
    `the trailer's doors beside the chain should take some of it: ${s}`
  );
  check(o.chain.hit && o.chainHp < o.doorHp - 10, `and the chain itself all of it: ${s}`);
  check(o.logs.hit && o.logs.up, `the logs stop a round, a little of it goes to their chain, and they stay up: ${s}`);
  check(
    o.box.hit && /Stand beside it/.test(o.box.said) && o.boxIdle === 'down',
    `the bridge's box says how it works: ${s}`
  );
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `lines take turns ("${o.first}", then "${o.second}"); the generator calls you back at ${Math.round(o.hp * 100)}%; ${o.who.join(', ')} marked`;
}
