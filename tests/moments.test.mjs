/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The first three places' own moments (game/moments.js): the diner's crowd held till noise, fire or the last surge lets
// them out, never more than the night had; the school bell rung and stopped by a round, pulling them to the yard; the
// canopy's light drawing only the ones who haven't found you, and the breaker box putting it out. And each of them shot
// at as a player does, with the mouse and the pistol: every one has to answer, and say what it is before you do.
import { openGame, check } from './lib/harness.mjs';

export const name = 'moments: the diner, the school bell, the canopy lights';
const setup = (id, w) => `initAudio(); GS.meta.tutDone = true; begin(false); __god(); GS.RUN.journey = true;
  const q = STOPS.findIndex(s => s.id === '${id}'); GS.RUN.stop = q; GS.RUN.layout = '${id}'; GS.RUN.district = STOPS[q].map; newRun(); GS.RUN.tut = null;
  GS.state = 'play'; GS.enemies.length = 0; GS.queue = []; GS.wave = ${w}; GS.nightDone = false; startWave(); GS.obj = null;
  const run = (n, x, y) => { for (let i = 0; i < n; i++) { if (x) { GS.P.x = x * TILE; GS.P.y = y * TILE; } update(1/60); tickWorld(1/60); GS.P.hp = S.maxHp; if (GS.state === 'levelup') { GS.state = 'play'; $('levelup').hidden = true; } } };
  const walkers = (n, spots) => { for (let i = 0; i < n; i++) { const [a, c] = spots[i % spots.length]; let x, y, k = 0; do { const w = 1 + k / 10; x = (a + 0.5 + (Math.random() - 0.5) * w) * TILE; y = (c + 0.5 + (Math.random() - 0.5) * w) * TILE; } while (k++ < 60 && (houses.some(h => x > h.x * TILE - 12 && x < (h.x + h.w) * TILE + 12 && y > h.y * TILE - 12 && y < (h.y + h.h) * TILE + 12) || [[0, 0], [9, 0], [-9, 0], [0, 9], [0, -9]].some(([i, j]) => solidPt(x + i, y + j)))); /* (out in the open: some nights a house or a wreck stands there) */ const e = makeEnemy('skitter', x, y); e.emerge = 1; e.aw = 0; } };`;
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const d = await ev(`(() => { const o = {}; const go = () => { ${setup('main', 0)} GS.ev = null; return run; };
    let run = go(); const D = () => GS.diner; o.has = !!D(); o.wins = D().wins.length; o.full = D().st; o.shops = houses.filter(h => h.shop).map(h => h.shop);
    run(60, 34, 32); o.sealed = !!grid[Math.floor(D().y / TILE - 1) * MW + 18]; o.dead0 = GS.enemies.length + GS.queue.length;
    for (let i = 0; i < 40; i++) makeNoise(34 * TILE, 32 * TILE, 620); run(5, 34, 32); o.far = D().st; // out of earshot
    for (let i = 0; i < 12; i++) makeNoise(19 * TILE, 29 * TILE, 620); run(5, 34, 32); o.some = D().st; o.crack = Math.max(...D().wins.map(w => w.crack || 0));
    const was = GS.enemies.length + GS.queue.length + GS.kills; for (let i = 0; i < 24; i++) makeNoise(19 * TILE, 29 * TILE, 620); run(120, 34, 32);
    o.out = D().st; o.more = GS.enemies.length + GS.queue.length + GS.kills - was; o.open = !grid[Math.floor(D().y / TILE - 1) * MW + 18]; o.kept = GS.RUN.diner;
    run = go(); GS.RUN.diner = undefined; momentsReset(); run(30, 34, 32); const k0 = GS.kills; explode(17 * TILE, 29.5 * TILE, 200, 300); run(400, 34, 32); o.burnt = D().st; o.killed = GS.kills - k0; o.burning = D().h.burning;
    run = go(); GS.RUN.diner = undefined; momentsReset(); GS.wave = 2; run(10, 34, 32); momentsSurge(1, true); run(30, 34, 32); o.last = D().st;
    return o; })()`);
  check(d.has && d.wins >= 4 && d.full === 'full' && d.sealed, `the diner should be shut with a crowd in it: ${JSON.stringify(d)}`); // prettier-ignore
  check(
    ['diner', 'hardware', 'bank'].every(s => d.shops.includes(s)),
    `Main Street should have its shops: ${d.shops}`
  );
  check(d.far === 'full' && d.some === 'full' && d.crack >= 1, `far shots leave it be, near ones crack the glass: ${JSON.stringify(d)}`); // prettier-ignore
  check(d.out === 'out' && d.open && d.kept === 'out', `enough noise lets them out: ${JSON.stringify(d)}`);
  check(d.more <= 4, `no more of them than the night had: ${d.more} more`);
  check(d.burnt === 'burnt' && d.burning && d.killed >= 4, `a blast at its front burns them in there: ${d.killed} killed`); // prettier-ignore
  check(d.last === 'out', 'on the last night there they come with the last surge');
  const s =
    await ev(`(() => { const o = {}; ${setup('clinic', 2)} GS.ev = null; GS.enemies.length = 0; walkers(12, [[24, 31], [18, 45], [24, 50], [40, 31]]); o.has = !!GS.bell;
    const B = GS.bell, near = () => GS.enemies.filter(e => Math.hypot(e.x - B.x, e.y - B.y - 60) < 160).length;
    wallHit(B.i, B.x + 2, B.y - 4); o.on = !!(B.f && B.f.alarm > 0); run(60, 56, 28); o.lured = GS.enemies.filter(e => e.lure === B.f).length; run(700, 56, 28); o.near = near();
    wallHit(B.i, B.x + 2, B.y - 4); run(5, 56, 28); o.off = !(B.f.alarm > 0); GS.time += 2; wallHit(B.i, B.x + 18, B.y - 4); o.miss = !(B.f.alarm > 0); return o; })()`);
  check(s.has && s.on && s.lured >= 8 && s.near >= 4, `the bell should pull them into the yard: ${JSON.stringify(s)}`);
  check(s.off && s.miss, `a round stops it, and only one that hits it: ${JSON.stringify(s)}`);
  const c =
    await ev(`(() => { const o = {}; ${setup('gas', 5)} GS.ev = null; GS.enemies.length = 0; walkers(10, [[12, 28], [30, 27], [38, 24], [8, 22]]); const C = GS.canopy; o.has = !!C; o.dark = canopyK();
    const e0 = GS.enemies[0]; e0.aw = 9; momentsSurge(1, false); run(150, 52, 44); o.k = canopyK(); o.hot = lampHot(C.x, C.y + 60); o.lured = GS.enemies.filter(e => e.lure === C.f).length;
    const box = crystals.find(q => q.tx === 26 && q.ty === 19); o.box = !!box; boxCut(box.x, box.y); run(60, 52, 44); o.k1 = canopyK(); o.still = GS.enemies.filter(e => e.lure === C.f).length; momentsSurge(2, true); run(10, 52, 44); o.k2 = canopyK(); return o; })()`);
  check(c.has && c.dark === 0 && c.k > 0.8 && c.hot > 0.5 && c.lured >= 5, `the canopy should light and draw them: ${JSON.stringify(c)}`); // prettier-ignore
  check(c.box && c.k1 === 0 && c.still === 0 && c.k2 === 0, `the breaker box puts it out for the night: ${JSON.stringify(c)}`); // prettier-ignore
  // the mouse on a spot (x, y: where it is on the street, h up from it), held down till done() or n rounds are gone
  const g = await ev(`(() => { const o = {}; const go = (id, w, px, py) => { ${setup('ID', 'W')
    .replace(/'ID'/g, 'id')
    .replace(
      /GS\.wave = W/,
      'GS.wave = w'
    )} GS.ev = null; GS.RUN.diner = undefined; GS.queue = Array(20).fill('skitter'); GS.spawnT = 1e9; GS.P.x = px * TILE; GS.P.y = py * TILE; GS.streakQ = []; momentsReset(); return run; };
    const shoot = (x, y, n, done) => { let r = 0, t = 0; const P = GS.P, [px, py] = [P.x, P.y]; while (r < n && !done() && t++ < 60 * 40) { P.x = px; P.y = py; GS.spawnT = 1e9; cam.x = P.x - viewW / 2; cam.y = P.y - viewH / 2; GS.camX = cam.x; GS.camY = cam.y; mouse.seen = true; mouse.x = (x - cam.x) * ZOOM; mouse.y = (y - cam.y) * ZOOM; mouse.down = true; const m0 = P.mag[P.gun]; update(1/60); tickWorld(1/60); P.hp = S.maxHp; if (GS.state === 'levelup') { GS.state = 'play'; $('levelup').hidden = true; } if (P.mag[P.gun] < m0) r++; } mouse.down = false; for (let i = 0; i < 40; i++) { update(1/60); tickWorld(1/60); } return r; };
    // the nearest place to (x, y) with a clear shot at (tx, ty): some nights a tree or a wreck stands in between.
    // (slant: how far to the side of it, against how far in front: what hangs on a wall isn't shot from behind it)
    const stand = (x, y, tx, ty, gap, slant) => { for (let d = 0; d <= 240; d += 10) for (let a = 0; a < 6.28; a += d ? 0.52 : 7) { const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d, l = Math.hypot(tx - px, ty - py), c = (tx - px) / l, s = (ty - py) / l; let ok = l > 36 && Math.abs(tx - px) <= slant * Math.max(1, py - ty); for (const [i, j] of [[0, 0], [11, 0], [-11, 0], [0, 11], [0, -11]]) if (solidPt(px + i, py + j)) ok = false; for (let k = 0; ok && k < l - gap; k += 4) for (const w of [-4, 4]) if (blockPt(px + c * k - s * w, py + s * k + c * w)) ok = false; if (ok) { GS.P.x = px; GS.P.y = py; return; } } throw Error('nowhere to shoot it from'); };
    const said = () => $('ticker').textContent, marks = () => markerList().map(m => m.label);
    // the door
    let run = go('main', 0, 19, 31); stand(GS.P.x, GS.P.y, GS.diner.x, GS.diner.y - 8, 30, 2); run(20); o.inside = GS.enemies.length; o.shapes = GS.diner.wins.map(w => w.crowd.length); o.marks = marks(); shoot(GS.diner.x, GS.diner.y - 8, 4, () => GS.diner.chain < 90); /* (the first that hits: the pistol can miss) */ o.one = { st: GS.diner.st, chain: GS.diner.chain, shook: GS.time - GS.diner.door.chainT < 2, said: said() };
    o.door = 1 + shoot(GS.diner.x, GS.diner.y - 8, 40, () => GS.diner.st !== 'full'); o.doorSt = GS.diner.st; run(120); o.came = GS.enemies.length;
    // its window
    run = go('main', 0, 19, 31); const w = GS.diner.wins[2]; stand(GS.P.x, GS.P.y, w.x, GS.diner.y - 18, 30, 2); run(20); GS.decor = []; GS.barrels = []; o.win = shoot(w.x, GS.diner.y - 18, 12, () => GS.diner.st !== 'full'); o.winSt = GS.diner.st;
    // the car, from across the road
    run = go('main', 0, 21, 33); const c = cars.find(c => Math.hypot(c.x - 17 * TILE, c.y - 29.5 * TILE) < 40); stand(GS.P.x, GS.P.y, c.x, c.y, 50, 1e9); run(20); const q0 = GS.queue.length, k0 = GS.kills; o.car = shoot(c.x, c.y, 60, () => c.dead); run(600); o.carSt = GS.diner.st; o.burnt = GS.kills - k0; o.fewer = q0 - GS.queue.length; o.hurt = GS.enemies.filter(e => !e.dead).length; o.gone = marks().filter(l => /CAR|CHAIN/.test(l)).length;
    // and from right beside the diner, every round of it heard in there
    run = go('main', 0, 20, 29); { const c = cars.find(c => c.kerb); stand(GS.P.x, GS.P.y, c.x, c.y, 50, 1e9); run(20); shoot(c.x, c.y, 60, () => c.fire || c.dead); GS.P.x = 24 * TILE; GS.P.y = 32 * TILE; run(400); } o.nearSt = GS.diner.st;
    // in the training, and by day: the door answers and holds; the car burns them
    run = go('main', 0, 19, 31); GS.RUN.tut = { i: 0, q: GS.queue, list: [], t: 0 }; GS.queue = []; const T = GS.RUN.tut; T.t = -1e9; stand(GS.P.x, GS.P.y, GS.diner.x, GS.diner.y - 8, 30, 2); const n0 = GS.enemies.length; shoot(GS.diner.x, GS.diner.y - 8, 3, () => false); o.tut = { chain: GS.diner.chain, shook: GS.time - GS.diner.door.chainT < 2, marks: marks().length }; explode(17 * TILE, 29.5 * TILE, 200, 300); run(5); o.tutSt = GS.diner.st; GS.RUN.tut = null;
    run = go('main', 0, 19, 31); GS.nightDone = true; GS.interT = 999; explode(17 * TILE, 29.5 * TILE, 200, 300); run(60); o.daySt = GS.diner.st; o.dayOut = GS.enemies.length;
    // the bell
    run = go('clinic', 2, 31, 36); const B = GS.bell;
    stand(B.x, B.y + 70, B.x, B.y - 12, 30, 0.8); run(5); o.bellMark = marks(); o.bell = shoot(B.x, B.y - 12, 12, () => B.f && B.f.alarm > 0); o.bellOn = !!(B.f && B.f.alarm > 0); o.bellMark2 = marks(); run(60); o.bell2 = shoot(B.x, B.y - 12, 12, () => !(B.f.alarm > 0)); o.bellOff = !(B.f.alarm > 0);
    // the gas station: its box, and a pump
    run = go('gas', 5, 26, 24); o.gas0 = marks().filter(l => /SHOOT/.test(l) && !/CHAIN/.test(l)).length; momentsSurge(1, false); run(5); const box = crystals.find(q => q.tx === 26 && q.ty === 19); stand(box.x, box.y + 150, box.x, box.y, 30, 1e9); run(5); o.gas = marks(); o.box = shoot(box.x, box.y, 12, () => !box.alive); o.lights = GS.canopy.cut; o.gas2 = marks().filter(l => /BOX|PUMP/.test(l)).length;
    return o; })()`);
  const G = JSON.stringify(g);
  check(g.inside === 0 && g.shapes.every(n => n === 2), `eight shapes behind the glass, none of them in the street: ${G}`); // prettier-ignore
  check(g.marks.some(l => /CAR/.test(l)) && g.one.st === 'full' && g.one.chain < 90 && g.one.shook && /chain/i.test(g.one.said), `one round in the door: it rattles and says what it does: ${G}`); // prettier-ignore
  check(
    g.door >= 4 && g.door <= 9 && g.doorSt === 'out' && g.came >= 6,
    `a few more break the chain and they come: ${G}`
  );
  check(g.win <= 3 && g.winSt === 'out', `a round through its window lets them out: ${G}`);
  check(
    g.car < 40 && g.carSt === 'burnt' && g.nearSt === 'burnt' && g.fewer === 8 && g.burnt >= 6 && !g.gone,
    `the car, shot, burns them: ${G}`
  );
  check(
    g.tut.chain === 90 && g.tut.shook && !g.tut.marks && g.tutSt === 'burnt',
    `in the training the chain holds: ${G}`
  );
  check(g.daySt === 'burnt' && g.dayOut === 0, `by day they burn in there and none come out: ${G}`);
  check(g.bellMark.some(l => /CALL/.test(l)) && g.bellOn && g.bellMark2.some(l => /STOP/.test(l)) && g.bellOff, `the bell, shot: ${G}`); // prettier-ignore
  check(!g.gas0 && g.gas.some(l => /BOX/.test(l)) && g.gas.some(l => /PUMP/.test(l)) && g.lights && !g.gas2, `the station's box, shot: ${G}`); // prettier-ignore
  await pg.close();
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `diner: glass at stage ${d.crack}, out on noise, ${d.killed} burnt in there; bell: ${s.near} of 12 in the yard; canopy: ${c.lured} to the light, cut by the box`;
}
