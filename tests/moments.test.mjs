/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The first three places' own moments (game/moments.js): the diner's crowd held till noise, fire or the last surge lets
// them out, never more than the night had; the school bell rung and stopped by a round, pulling them to the yard; the
// canopy's light drawing only the ones who haven't found you, and the breaker box putting it out.
import { openGame, check } from './lib/harness.mjs';

export const name = 'moments: the diner, the school bell, the canopy lights';
const setup = (id, w) => `initAudio(); GS.meta.tutDone = true; begin(false); __god(); GS.RUN.journey = true;
  const q = STOPS.findIndex(s => s.id === '${id}'); GS.RUN.stop = q; GS.RUN.layout = '${id}'; GS.RUN.district = STOPS[q].map; newRun(); GS.RUN.tut = null;
  GS.state = 'play'; GS.enemies.length = 0; GS.queue = []; GS.wave = ${w}; GS.nightDone = false; startWave(); GS.obj = null;
  const run = (n, x, y) => { for (let i = 0; i < n; i++) { if (x) { GS.P.x = x * TILE; GS.P.y = y * TILE; } update(1/60); tickWorld(1/60); GS.P.hp = S.maxHp; if (GS.state === 'levelup') { GS.state = 'play'; $('levelup').hidden = true; } } };
  const walkers = (n, spots) => { for (let i = 0; i < n; i++) { const [a, c] = spots[i % spots.length], e = makeEnemy('skitter', (a + Math.random()) * TILE, (c + Math.random()) * TILE); e.emerge = 1; e.aw = 0; } };`;
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const d = await ev(`(() => { const o = {}; const go = () => { ${setup('main', 0)} GS.ev = null; return run; };
    let run = go(); const D = () => GS.diner; o.has = !!D(); o.wins = D().wins.length; o.full = D().st; o.shops = houses.filter(h => h.shop).map(h => h.shop);
    run(60, 34, 32); o.sealed = !!grid[Math.floor(D().y / TILE - 1) * MW + 18]; o.dead0 = GS.enemies.length + GS.queue.length;
    for (let i = 0; i < 40; i++) makeNoise(34 * TILE, 32 * TILE, 620); run(5, 34, 32); o.far = D().st; // out of earshot
    for (let i = 0; i < 12; i++) makeNoise(19 * TILE, 29 * TILE, 620); run(5, 34, 32); o.some = D().st; o.crack = Math.max(...D().wins.map(w => w.crack || 0));
    const was = GS.enemies.length + GS.queue.length + GS.kills; for (let i = 0; i < 12; i++) makeNoise(19 * TILE, 29 * TILE, 620); run(120, 34, 32);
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
  check(s.has && s.on && s.lured >= 8 && s.near >= 6, `the bell should pull them into the yard: ${JSON.stringify(s)}`);
  check(s.off && s.miss, `a round stops it, and only one that hits it: ${JSON.stringify(s)}`);
  const c =
    await ev(`(() => { const o = {}; ${setup('gas', 5)} GS.ev = null; GS.enemies.length = 0; walkers(10, [[12, 28], [30, 27], [38, 24], [8, 22]]); const C = GS.canopy; o.has = !!C; o.dark = canopyK();
    const e0 = GS.enemies[0]; e0.aw = 9; momentsSurge(1, false); run(150, 52, 44); o.k = canopyK(); o.hot = lampHot(C.x, C.y + 60); o.lured = GS.enemies.filter(e => e.lure === C.f).length;
    const box = crystals.find(q => q.tx === 26 && q.ty === 19); o.box = !!box; boxCut(box.x, box.y); run(60, 52, 44); o.k1 = canopyK(); o.still = GS.enemies.filter(e => e.lure === C.f).length; momentsSurge(2, true); run(10, 52, 44); o.k2 = canopyK(); return o; })()`);
  check(c.has && c.dark === 0 && c.k > 0.8 && c.hot > 0.5 && c.lured >= 5, `the canopy should light and draw them: ${JSON.stringify(c)}`); // prettier-ignore
  check(c.box && c.k1 === 0 && c.still === 0 && c.k2 === 0, `the breaker box puts it out for the night: ${JSON.stringify(c)}`); // prettier-ignore
  await pg.close();
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `diner: glass at stage ${d.crack}, out on noise, ${d.killed} burnt in there; bell: ${s.near} of 12 in the yard; canopy: ${c.lured} to the light, cut by the box`;
}
