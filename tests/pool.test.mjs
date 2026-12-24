/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The Starlite's pool: whoever goes in wades, and fire goes out in it. The box at the sign's foot shorts once it has
// taken enough, the sign comes down in the water, and the current kills the dead standing in it and hurts you if you are
// too; nobody on the deck feels it. It holds the Fire Chief a moment, once, for a twentieth of his health. Then the
// breaker needs its rest before the box works again; with the mains out it never does.
import { openGame, check } from './lib/harness.mjs';

export const name = 'pool: the sign falls in and the water is live, for them and for you';
export async function run(b) {
  const { pg, ev, errs } = await openGame(b, { noFrames: true });
  const o = JSON.parse(
    await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(false); GS.RUN.tut = null; __god();
    const q = STOPS.findIndex(s => s.id === 'motel'); GS.RUN.stop = q - 1; GS.wave = STOPS[q - 1].to; leaveStop('foot'); travelStep();
    GS.luOpenT = 0;
    const out = {}, B = GS.pool, P = GS.P, at = (x, y) => () => { P.x = x; P.y = y; P.vx = P.vy = 0; }, deck = at(1090, 1010);
    const go = (s, f = deck) => { for (let i = 0; i < s * 60; i++) { if (GS.state === 'levelup') { GS.luOpenT = 0; choose(0); } GS.state = 'play'; GS.nightLive = true; GS.nightDone = false; GS.queue = []; f(); update(1 / 60); tickWorld(1 / 60); } };
    const mk = (x, y, k = 'skitter') => { const e = makeEnemy(k, x, y); e.emerge = 1; e.aw = 0; return e; };
    GS.wave = 8; GS.horde = null; GS.ev = null; GS.enemies.length = 0; go(0.1);
    let n = 0; for (let y = POOL.y0; y < POOL.y1; y++) for (let x = POOL.x0; x < POOL.x1; x++) if (grid[y * MW + x]) n++;
    out.solid = n; out.box = !!blockPt(B.box.x, B.box.y); out.near = B.near;
    // wading, and what says so over the box
    go(0.3, at(840, 840)); out.you = [P.wade > 5, poolSlow(P)]; GS.nightLive = true; GS.nightDone = false; { const k = crystals.find(q => q.pool); out.mark = [aimedThing(k.x, k.y - 8), poolMark()]; } go(0.3); out.dry = [P.wade, poolSlow(P)]; out.told = !!GS.RUN.told.pool;
    // fire
    GS.firePools.length = 0; firePool(800, 850, 40, 9); firePool(1500, 1000, 40, 9); go(0.1); out.fires = GS.firePools.map(f => Math.round(f.x));
    const lit = mk(860, 840); lit.burn = 9; go(0.2); out.lit = lit.burn;
    // the box: a stray round isn't enough, and with the mains out nothing is
    GS.enemies.length = 0; poolBox(B.box, 20); out.stray = B.st; GS.ev = 'blackout'; poolBox(B.box, 999); out.blackout = B.st; GS.ev = null;
    poolBox(B.box, 30); out.shot = B.st;
    const hold = f => () => { f(); for (const [e, x, y] of put) if (!e.dead) { e.x = x; e.y = y; } };
    const put = [0, 1, 2, 3].map(i => [mk(720 + i * 80, 880), 720 + i * 80, 880]), dry = [0, 1, 2].map(i => [mk(760 + i * 60, 1010), 760 + i * 60, 1010]), k0 = GS.kills; put.push(...dry);
    const hp = dry.map(([e]) => e.hp);
    go(WATER.fall + 0.1, hold(deck)); out.live = B.st; out.fell = B.fell; go(WATER.live - 0.4, hold(deck));
    out.dead = put.slice(0, 4).filter(([e]) => e.dead).length; out.kept = dry.every(([e], i) => !e.dead && e.hp === hp[i]);
    let hurt = 0; const hp0 = hurtPlayer; hurtPlayer = (d, x, y, why) => { if (/current/.test(why)) hurt++; };
    go(0.1); out.hurtDry = hurt; go(0.1, at(840, 900)); out.hurtWet = hurt > 0; hurtPlayer = hp0;
    go(0.5); out.down = B.st; out.rest = Math.round(B.rest); poolBox(B.box, 999); out.early = B.st;
    go(12); out.bodies = GS.corpses.filter(e => inPool(e.x, e.y)).length;
    // the breaker back in: it goes straight to the water, and a boss in it is held once
    B.rest = 0; GS.enemies.length = 0; const c = mk(840, 840, 'queen'); c.btype = 'chief'; c.maxHp = c.hp = 10000; put.length = 0; put.push([c, 840, 840]);
    go(0.1, hold(deck)); poolBox(B.box, 999); out.again = B.st; go(0.1, hold(deck)); out.stun = c.stunT > 1; go(2, hold(deck)); out.boss = c.maxHp - c.hp;
    return JSON.stringify(out); })()`)
  );
  await pg.close();
  const s = JSON.stringify(o);
  check(o.solid === 0 && o.box && o.near > 0, 'the water is blocked, or the box is not there: ' + s);
  check(o.you[0] && o.you[1] < 1 && o.dry[0] === 0 && o.dry[1] === 1, 'wading: ' + s);
  check(o.mark[0] === true && o.mark[1] === null && o.told, 'nothing tells you about it: ' + s);
  check(o.fires.length === 1 && o.fires[0] === 1500 && !(o.lit > 0), 'fire in the water: ' + s);
  check(o.stray === 'up' && o.blackout === 'up' && o.shot === 'fall', 'the box: ' + s);
  check(o.live === 'live' && o.fell >= 1, 'the sign: ' + s);
  check(o.dead === 4 && o.kept, 'who the current gets: ' + s);
  check(o.hurtDry === 0 && o.hurtWet, 'you and the current: ' + s);
  check(o.down === 'down' && o.rest > 30 && o.early === 'down', 'the breaker: ' + s);
  check(o.bodies === 0, 'bodies left in the water: ' + s);
  check(o.again === 'live' && o.stun && o.boss === 500, 'the boss in it: ' + s);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
}
