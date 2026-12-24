/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The truck stop at the gas station (src/game/truckpark.js). A real round takes a trailer's chain off, and its dead come
// out frozen, slow, and thaw; they come on top of the night's own. Left alone, two trailers a night
// open by themselves at the last surge, warm; opened on the way there, their dead are half as frozen. The first time you
// come near, one chain gives by itself. One of them frozen breaks: more hurt by a round, dead in pieces, and it cracks
// the next. The logs, shot at long enough, go too. A load of logs let go kills what stands in the yard, hurts you once, comes
// to rest in heaps nobody is stuck in and that can be walked round, and all of it is still so after a Continue.
import { openGame, check } from './lib/harness.mjs';

export const name = 'truck stop: frozen trailers, logs across the yard, and a Continue';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = JSON.parse(
    await ev(String.raw`(() => {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null;
    const out = {};
    Object.assign(GS.RUN, { journey: true, hm: false, layout: 'gas', district: 'highway', stop: STOPS.findIndex(s => s.id === 'gas') });
    const fresh = wave => { newRun(); GS.state = 'play'; GS.wave = wave; GS.nightLive = true; GS.nightDone = false; GS.enemies.length = 0; GS.queue = Array(60).fill('skitter'); GS.spawnT = 1e9; GS.RUN.sg = null; GS.RUN.told = { show: 1 }; S.maxHp = GS.P.hp = 1e6; };
    const go = (s, each) => { for (let i = 0; i < s * 60; i++) { GS.spawnT = 1e9; each && each(); update(1 / 60); } };
    const at = (x, y) => () => { GS.P.x = x; GS.P.y = y; GS.P.vx = GS.P.vy = 0; };
    const mk = (x, y, t = 'skitter') => { const e = makeEnemy(t, x, y); e.emerge = 1; e.aw = 0; return e; };
    fresh(6); parkNight();
    let K = GS.park; out.has = [K.cold.length, K.logs.length];
    // the night's job, here: both spots clear and within reach, on foot, and whoever waits there in sight as you come up
    GS.flowTile = -1; buildFlow(1000, 2060); out.jobs = ['gen', 'rescue'].map(j => { const q2 = parkSpot(j); return !!q2 && flow[Math.floor(q2[1] / TILE) * MW + Math.floor(q2[0] / TILE)] < 65535 && los(q2[0], q2[1] + 100, q2[0], q2[1]); });
    // a round fired at a chain, through the real aim and the real gun
    const c = K.cold[1]; at(c.x + 30, c.y + 130)(); let shots = 0;
    const [ax, ay] = aimPoint(GS.P, c.x, c.y - 12);
    out.aim = Math.round(Math.hypot(ax - c.x, ay - c.y));
    for (; shots < 12 && c.st === 'cold'; shots++) { const a = Math.atan2(c.y - GS.P.y, c.x - GS.P.x); GS.pbullets.push({ x: GS.P.x, y: GS.P.y, vx: Math.cos(a) * 1500, vy: Math.sin(a) * 1500, dmg: 12, life: 1, r: 3, hits: [], pierce: 0 }); go(0.15, at(c.x + 30, c.y + 130)); }
    out.shots = shots; out.st = c.st;
    go(4, at(1000, 2050));
    const n = GS.enemies.length; out.n = n; out.kept = n + GS.queue.length;
    out.cold = GS.enemies.filter(e => e.cold > 0).length; out.floor = GS.enemies.every(e => e.z === 0);
    // their pace: frozen, and thawed
    GS.enemies.length = 0; const f = mk(700, 1900), w = mk(700, 1900); f.cold = COLD.stiff; out.pace = [thaw(f, 0), 0]; f.cold = 0.01; out.pace[1] = thaw(f, 0.02); out.thawed = f.cold;
    // the others, left: at the last surge two of them, in a while, warm
    GS.enemies.length = 0; const was = GS.queue.length; parkSurge(false); go(0.1); out.early = K.cold.filter(q => q.st === 'dry').length;
    parkSurge(true); const dry = K.cold.filter(q => q.st === 'dry').length; out.dry = dry; go(COLD.warn + 4, at(1000, 2050));
    out.left = K.cold.filter(q => q.st === 'cold').length; out.warm = GS.enemies.length; out.none = GS.enemies.every(e => !(e.cold > 0)); out.sum = GS.queue.length === was;
    // one that is halfway there; one of them frozen, and what a round does to it
    const kept0 = JSON.parse(JSON.stringify(GS.RUN.park)); GS.RUN.park = null;
    { fresh(6); parkNight(); const h = GS.park.cold[2]; h.st = 'dry'; h.t = COLD.warn / 2; at(1000, 2050)(); parkShot({ x: h.x, y: h.y + 4, vx: 0, vy: -1, dmg: 99 }); go(3.4, at(1000, 2050));
      out.half = GS.enemies.map(e => +frost(e).toFixed(2)); GS.enemies.length = 0; GS.corpses.length = 0;
      const a = mk(700, 1900), b = mk(730, 1900), c2 = mk(700, 2000); a.cold = b.cold = COLD.stiff; const h2 = c2.hp, h1 = b.hp; hurtEnemy(c2, 5, false, 1, 0); hurtEnemy(b, 5, false, 1, 0); out.ice = [h1 - b.hp, h2 - c2.hp];
      const b0 = b.hp; hurtEnemy(a, 999, false, 1, 0); go(0.3); out.broke = [a.dead, GS.corpses.includes(a), b0 - b.hp > 0]; GS.enemies.length = 0; }
    // the first time, nobody told: stood where you see its doors, the chain goes by itself, once
    GS.RUN.park = null;
    { fresh(6); parkNight(); GS.RUN.told = {}; const c3 = GS.park.cold[1], stand = at(c3.x, c3.y + 110); go(4, () => { stand(); updateCamera(1 / 60); }); out.wait = GS.park.cold.filter(q2 => q2.st === 'open').length; go(9, () => { stand(); updateCamera(1 / 60); }); out.shown = GS.park.cold.filter(q2 => q2.st === 'open').length; go(9, () => { stand(); updateCamera(1 / 60); }); out.shown2 = GS.park.cold.filter(q2 => q2.st === 'open').length; }
    // shot at, the logs go in the end
    GS.RUN.park = null;
    { fresh(6); parkNight(); const L2 = GS.park.logs[0]; let k = 0; while (L2.st === 'up' && k++ < 60) parkShot({ x: L2.x + L2.dir * 24, y: L2.y, vx: -1, vy: 0, dmg: 12 }); out.logShots = k; }
    GS.RUN.park = kept0; fresh(6); parkNight(); K = GS.park;
    // a load of logs, blown loose, over a crowd; you in its way
    GS.enemies.length = 0; for (let i = 0; i < 30; i++) mk(560 + (i % 10) * 34, 1870 + Math.floor(i / 10) * 40); const q = mk(700, 1930, 'queen'); q.maxHp = q.hp = 1e5;
    const L = K.logs[0], hp = GS.P.hp; let hurt = 0; const h0 = hurtPlayer; hurtPlayer = (d, x, y, why) => { if (/log/.test(why)) hurt++; return false; };
    explode(L.x + 40, L.y + 60, 60, 80, false); let t = 0; const hold = GS.enemies.map(e => [e, e.x, e.y]);
    go(2.4, () => { at(760, 1960)(); }); hurtPlayer = h0; out.hurt = hurt;
    while (L.st === 'roll' && t++ < 900) { at(760, 2060)(); update(1 / 60); } out.secs = t / 60; out.logs = L.st;
    go(2, at(1000, 2060));
    out.crushed = hold.slice(0, 30).filter(([e]) => e.dead).length; out.boss = q.maxHp - q.hp;
    const inPile = o2 => { const i = Math.floor(o2.y / TILE) * MW + Math.floor(o2.x / TILE); return grid[i] && ttype[i] === 14; };
    out.piles = ttype.reduce((s, t2, i) => s + (grid[i] && t2 === 14 ? 1 : 0), 0); out.stuck = GS.enemies.filter(e => !e.dead && inPile(e)).length + (inPile(GS.P) ? 1 : 0);
    // someone standing where a heap comes to rest gets out of it
    GS.flowTile = -1; buildFlow(1000, 2060); out.walk = [[620, 1900], [740, 1900], [860, 1900], [1250, 1900]].map(([x, y]) => flow[Math.floor(y / TILE) * MW + Math.floor(x / TILE)] < 65535);
    // and a Continue
    const kept = JSON.parse(JSON.stringify(GS.RUN.park)); GS.RUN.park = kept; fresh(7); parkNight();
    out.again = [GS.park.cold.filter(q2 => q2.st === 'open').length, GS.park.logs.map(l => l.st).join(), GS.park.night, ttype.reduce((s, t2, i) => s + (grid[i] && t2 === 14 ? 1 : 0), 0)];
    parkSurge(true); out.second = GS.park.cold.filter(q2 => q2.st === 'dry').length;
    return JSON.stringify(out); })()`)
  );
  await pg.close();
  const s = JSON.stringify(o);
  check(o.has[0] === 4 && o.has[1] === 2, 'not all there: ' + s);
  check(o.jobs.every(Boolean), 'the jobs: ' + s);
  check(o.st === 'open' && o.shots >= 2 && o.aim < 12, 'the chain on the doors: ' + s);
  check(o.n === 7 && o.kept === 67 && o.cold === 7 && o.floor, 'who falls out: ' + s);
  check(o.pace[0] < 0.45 && o.pace[1] > 0.9 && o.thawed === 0, 'the cold on them: ' + s);
  check(
    o.early === 0 && o.dry >= 1 && o.dry <= 2 && o.left >= 1 && o.warm === 7 * o.dry && o.none && o.sum,
    'the motors running dry: ' + s
  );
  check(o.half.length === 7 && o.half.every(f => f > 0.2 && f < 0.75), 'halfway thawed: ' + s);
  check(o.ice[0] > o.ice[1] * 1.4 && o.broke[0] && !o.broke[1] && o.broke[2], 'ice: ' + s);
  check(o.wait === 0 && o.shown === 1 && o.shown2 === 1, 'the first one, by itself: ' + s);
  check(o.logShots > 3 && o.logShots < 15, 'the logs, shot at: ' + s);
  check(o.logs === 'done' && o.crushed >= 12 && o.boss > 0 && o.boss < 5000 && o.hurt === 1, 'the logs: ' + s);
  check(o.piles === 12 && o.stuck === 0 && o.walk.every(Boolean), 'where they stop: ' + s);
  check(
    o.again[0] === 1 + o.dry &&
      o.again[1] === 'done,up' &&
      o.again[2] === 1 &&
      o.again[3] === 12 &&
      o.second === 4 - o.again[0],
    'after a Continue: ' + s
  );
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `7 out of each, ${o.crushed}/30 under the logs in ${o.secs.toFixed(1)} s, dry ${o.dry} then ${o.second}`;
}
