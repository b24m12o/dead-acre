/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The Guard's post at Mill River. The heavy gun: stop by it and you're on it, walk and you're off it; it goes through a
// line of them, over its own sandbags; it runs dry, and a belt picked up on the bank and brought to it goes in. The mines:
// one of the dead, you (after a click), or a round aimed at it sets one off, and never the whole strip. Everything there
// can be walked to, whichever way the place comes out, and what's gone is still gone over a Continue.
import { openGame, check } from './lib/harness.mjs';

export const name = 'the Guard’s post: the heavy gun, its belts, and the mines';
export async function run(b) {
  const { pg, ev, errs } = await openGame(b, { noFrames: true });
  const o = JSON.parse(
    await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(false); GS.RUN.tut = null; __god();
    const q = STOPS.findIndex(s => s.id === 'bridge'), out = { bad: [] };
    const lay = () => { GS.RUN.stop = q - 1; GS.wave = STOPS[q - 1].to; leaveStop('foot'); travelStep(); GS.luOpenT = 0; };
    for (let k = 0; k < 5; k++) {
      lay();
      const K = GS.guard; update(1 / 60);
      const spot = (n, x, y) => { if (blockPt(x, y) || !reachPt(x, y)) out.bad.push([k, n, Math.round(x / 40), Math.round(y / 40)]); };
      spot('gun', K.x - 25, K.y); K.belts.forEach((b, i) => spot('belt' + i, b.x, b.y)); spot('gen', ...POST.gen);
      const stuck = K.mines.filter(m => blockPt(m.x, m.y)).length; if (stuck > 4) out.bad.push([k, 'mines', stuck]);
    }
    const K = GS.guard, P = GS.P;
    let to = [0, 0], fire = false;
    const go = (s, each) => { for (let i = 0; i < s * 60; i++) { if (GS.state === 'levelup') { GS.luOpenT = 0; choose(0); } GS.state = 'play'; GS.nightLive = true; GS.nightDone = false; GS.queue = []; GS.crates.length = 0; P.hp = S.maxHp;
      mouse.x = (K.x + to[0] - cam.x) * ZOOM; mouse.y = (K.y + to[1] - cam.y) * ZOOM; mouse.down = fire; if (each) each(i); update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); } };
    const mk = (x, y) => { const e = makeEnemy('skitter', x, y); e.emerge = 1; e.sp = 0; return e; }, put = (x, y) => { P.x = x; P.y = y; P.vx = P.vy = 0; };
    GS.wave = 11; GS.horde = null; GS.enemies.length = 0; GS.buddies.length = 0; to = [220, 0];
    // walking past it doesn't take hold; stopping does; a step and you're off
    put(K.x - 90, K.y - 100); keys.add('d'); go(1.2); out.past = K.on; keys.delete('d');
    put(K.x - 50, K.y); go(0.5); out.on = K.on; out.at = Math.round(Math.hypot(P.x - K.x, P.y - K.y));
    out.wall = POST.walls.every(i => grid[i]) && los(K.x, K.y, K.x + 200, K.y);
    // a line of them, out over the bags
    const line = [0, 1, 2, 3].map(i => mk(K.x + Math.cos(-0.6) * (150 + i * 26), K.y + Math.sin(-0.6) * (150 + i * 26))), r0 = K.rounds, a0 = { ...P.mag };
    to = [Math.cos(-0.6) * 176, Math.sin(-0.6) * 176 - 9]; go(0.6); fire = true; go(1); fire = false; go(0.4); out.line = line.filter(e => e.dead).length; out.used = r0 - K.rounds; out.own = JSON.stringify(a0) === JSON.stringify(P.mag);
    // it comes round slower than a hand gun
    to = [220, 0]; go(0.6); to = [-220, 1]; go(0.4); out.a1 = Math.abs(K.a); go(1.2); out.a2 = Math.abs(K.a); out.still = K.on;
    keys.add('a'); go(0.3); keys.delete('a'); out.off = K.on;
    // dry, and a belt fetched
    K.rounds = 3; to = [220, 0]; put(K.x - 30, K.y); go(0.5); fire = true; go(2); fire = false; out.dry = K.rounds; if (GS.state === 'levelup') { GS.luOpenT = 0; choose(0); } GS.state = 'play'; GS.nightLive = true; GS.nightDone = false; out.label = markerList().filter(m => /BELT/.test(m.label)).map(m => m.label);
    put(K.belts[0].x + 4, K.belts[0].y); go(0.1); out.carry = K.carry; out.took = K.belts[0].on;
    put(K.x - 30, K.y); go(1.4); out.mid = K.rounds; go(1.8); out.full = K.rounds; out.carry2 = K.carry;
    // shot at from the road: it rings, and says what it's for
    put(K.x - 60, K.y - 130); K.told = undefined; P.gun = 'pistol'; P.mag.pistol = 12; P.reload = 0; P.fireCd = 0; P.swap = 0; to = [0, -8]; go(0.4); fire = true; go(0.5); fire = false; out.rang = K.told > 0; to = [220, 0];
    // the mines: one of the dead
    const set = () => K.mines.filter(m => m.st === 'set').length, free = K.mines.filter(m => !blockPt(m.x, m.y)); put(K.x - 90, K.y - 250);
    const m0 = free[0], n0 = set(), e = mk(m0.x, m0.y); go(0.6); out.dead = [e.dead, n0 - set()];
    // you, with a click first; and out of the way in time, none the worse
    P.inv = 0; const m1 = free.find(m => m.st === 'set' && m.x > 1400 && m.y > 1300), hurt = [];
    GS.enemies.length = 0; put(m1.x, m1.y); P.inv = 0; go(0.1); out.lit = m1.st; const h0 = S.maxHp; let low = h0; go(0.7, () => { }); 
    out.gone = m1.st; out.took1 = GS.RUN.metrics.damageTaken;
    const m2 = free.find(m => m.st === 'set' && m.x > 1400 && m.y > 1300 && Math.hypot(m.x - m1.x, m.y - m1.y) > 60); P.inv = 0; put(m2.x, m2.y); go(0.08); put(m2.x + 40, m2.y - 130); P.inv = 0; const t1 = GS.RUN.metrics.damageTaken; go(0.8); out.clear = [m2.st, GS.RUN.metrics.damageTaken - t1];
    __god();
    // a round of yours, aimed at it from the road
    const m3 = free.find(m => m.st === 'set' && m.x < 700), n3 = set(); put(m3.x, m3.y - 110); P.gun = 'pistol'; P.mag.pistol = 12; P.reload = 0; P.fireCd = 0; P.swap = 0;
    for (let i = 0; i < 150 && m3.st === 'set'; i++) { to = [m3.x - K.x, m3.y - K.y]; fire = i > 20 && i % 30 < 15; go(1 / 60); } fire = false; go(0.5); out.shot = [m3.st, n3 - set()];
    // over a save
    const gone = K.mines.filter(m => m.st === 'gone').length; K.rounds = 17; keys.add('a'); put(K.x - 30, K.y); keys.delete('a'); go(0.3); fire = false; keys.add('a'); go(0.2); keys.delete('a'); guardReset();
    out.save = [GS.guard.mines.filter(m => m.st === 'gone').length - gone, GS.guard.rounds];
    // what's dropped for you never lands among them, or on the gun
    out.drop = 0; { const F = POST.fields[0]; for (let i = 0; i < 150; i++) { put(i % 2 ? (F[0] + F[2]) / 2 : K.x - 60, i % 2 ? F[3] + 90 : K.y); GS.crates.length = 0; dropCrate(); const c = GS.crates[0], f = freeSpot(60, 200); if (c && guardKeep(c.x, c.y)) out.drop++; if (guardKeep(f[0], f[1])) out.drop++; } GS.crates.length = 0; }
    return JSON.stringify(out); })()`)
  );
  await pg.close();
  const s = JSON.stringify(o);
  check(!o.bad.length, 'something there can’t be reached: ' + s);
  check(
    !o.past && o.on && o.at >= 20 && o.at <= 32 && !o.off && o.still,
    'taking hold of the gun, and letting go: ' + s
  );
  check(o.wall, 'its sandbags: solid, and seen over: ' + s);
  check(o.line === 4 && o.used >= 6 && o.used <= 9 && o.own, 'a line of them: ' + s);
  check(o.a1 < 2.2 && o.a2 > 3, 'how fast it comes round: ' + s);
  check(o.dry === 0 && o.label.length === 2, 'dry, and where the belts are: ' + s);
  check(o.carry === 1 && !o.took && o.mid === 0 && o.full === 80 && o.carry2 === 0, 'a belt fetched and laid in: ' + s);
  check(o.rang, 'shot at, it does nothing: ' + s);
  check(o.dead[0] && o.dead[1] === 1, 'one of the dead on a mine: ' + s);
  check(o.lit === 'lit' && o.gone === 'gone' && o.took1 > 5, 'you on a mine: ' + s);
  check(o.clear[0] === 'gone' && o.clear[1] === 0, 'clear of it in time: ' + s);
  check(o.shot[0] === 'gone' && o.shot[1] === 1, 'a round at a mine: ' + s);
  check(o.save[0] === 0 && o.save[1] === 17, 'over a Continue: ' + s);
  check(!o.drop, 'a crate or a spot to go to, among the mines: ' + s);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `4 in a line with ${o.used} rounds; belt in; mines set off by the dead, by you and by a round`;
}
