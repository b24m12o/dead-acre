/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// St. Mary's oxygen. Every bottle can be walked up to, whichever way the place comes out, and so can the beds' aisle and
// both spots a night's job is done at. A round you aim at one sends it off, away from you, down the dead in its way; it
// comes back off a wall and never ends up in one; it burns once it's been through a fire; it knocks into you once, not
// more; a round that wasn't meant for one, or one of your people's, leaves it be; a blast sets off what's near. You
// can't walk through one. And what's used is still used over a Continue.
import { openGame, check } from './lib/harness.mjs';

export const name = 'St. Mary’s oxygen: shot, it takes off through them, off the walls and back';
export async function run(b) {
  const { pg, ev, errs } = await openGame(b, { noFrames: true });
  const o = JSON.parse(
    await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(false); GS.RUN.tut = null; __god();
    const q = STOPS.findIndex(s => s.id === 'clinic'), out = { bad: [], n: [] };
    const lay = () => { GS.RUN.stop = q - 1; GS.wave = STOPS[q - 1].to; GS.RUN.oxy = []; leaveStop('foot'); travelStep(); GS.luOpenT = 0; };
    for (let k = 0; k < 5; k++) {
      lay(); update(1 / 60); out.n.push(GS.oxy.length); if (GS.oxy.length < 14) out.lost = OXY.at.map((p, i) => [i, p]).filter(([i]) => !GS.oxy.some(o => o.i === i)).map(([i, p]) => [i, ttype[Math.floor(p[1] / 40) * MW + Math.floor(p[0] / 40)], grid[Math.floor(p[1] / 40) * MW + Math.floor(p[0] / 40)], cars.filter(c => Math.hypot(c.x - p[0], c.y - p[1]) < 80).map(c => [c.x - p[0], c.y - p[1]])]);
      const spot = (n, x, y) => { let ok = false; for (let a = 0; a < 8; a++) { const X = x + Math.cos(a * 0.785) * 22, Y = y + Math.sin(a * 0.785) * 22; if (!blockPt(X, Y) && reachPt(X, Y)) ok = true; } if (!ok) out.bad.push([k, n, Math.round(x / 40), Math.round(y / 40)]); };
      GS.oxy.forEach(o => spot('oxy' + o.i, o.x, o.y)); spot('gen', ...oxySpot('gen')); spot('rescue', ...oxySpot('rescue')); for (const y of [10, 14, 18]) spot('aisle', 38 * 40, y * 40);
    }
    const P = GS.P; let to = null, fire = false;
    const go = (s, each) => { for (let i = 0; i < s * 60; i++) { if (GS.state === 'levelup') { GS.luOpenT = 0; choose(0); } GS.state = 'play'; GS.nightLive = true; GS.nightDone = false; GS.queue = []; GS.crates.length = 0; P.hp = S.maxHp;
      if (to) { mouse.x = (to[0] - cam.x) * ZOOM; mouse.y = (to[1] - cam.y) * ZOOM; } mouse.down = fire; if (each) each(i); update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); } };
    const mk = (x, y) => { const e = makeEnemy('skitter', x, y); e.emerge = 1; e.sp = 0; return e; }, put = (x, y) => { P.x = x; P.y = y; P.vx = P.vy = 0; };
    const arm = () => { P.gun = 'pistol'; P.mag.pistol = 12; P.reload = 0; P.fireCd = 0; P.swap = 0; };
    const fresh = () => { GS.RUN.oxy = []; oxyReset(); GS.enemies.length = 0; GS.firePools.length = 0; GS.buddies.length = 0; };
    GS.wave = 3; GS.horde = null; cars.length = 0; fresh();
    // into it: you go round
    let B = GS.oxy[0]; put(B.x - 60, B.y); keys.add('d'); let near = 99; go(2, () => { near = Math.min(near, ...GS.oxy.map(o => Math.hypot(P.x - o.x, P.y - o.y))); }); keys.delete('d'); out.near = near;
    // shot from the west: off it goes east, through the line of them
    fresh(); B = GS.oxy[0]; put(B.x - 90, B.y + 2); arm(); go(0.4); const x0 = B.x, line = [0, 1, 2, 3, 4].map(i => mk(B.x + 100 + i * 34, B.y + (i % 2 ? 8 : -8)));
    to = [B.x, B.y - 8]; go(0.5); for (let i = 0; i < 120 && GS.oxy.every(o => o.st === 'up'); i++) { fire = i % 30 < 15; arm(); go(1 / 60); } fire = false;
    const J = GS.oxy.find(o => o.st !== 'up'); out.shot = !!J; let far = 0, walls = 0; const near0 = () => { for (const o of GS.oxy) if (o.st === 'jet') { if (J) far = Math.max(far, J.x - x0); if (solidPt(o.x, o.y)) walls++; } };
    go(0.5, near0); out.east = Math.round(far); go(8, near0); out.line = line.filter(e => e.dead).length; out.walls = walls; out.end = GS.oxy.filter(o => o.st === 'jet').length;
    // at a wall: back off it. In the ward, from the aisle at the west wall
    fresh(); GS.oxy = GS.oxy.filter(o => o.i === 12); B = GS.oxy[0]; put(1500, 330); B.x = 1500; B.y = 11.0 * 40; oxyGo(B, Math.PI / 2 * 3); let top = 999, back = 0; go(1.4, () => { top = Math.min(top, B.y); if (B.y > top + 30) back = 1; }); out.back = back; out.inWall = solidPt(B.x, B.y);
    // you, in its way: once a bottle, whatever else it does (they wander: up to six of them, till one finds you)
    __god(false); S.maxHp = 300; out.you = [];
    for (let k = 0; k < 6 && !out.you.some(v => v); k++) {
      fresh(); GS.oxy = GS.oxy.filter(o => o.i === 12); B = GS.oxy[0]; B.x = 1450; B.y = 700; put(1545, 700); const t0 = GS.RUN.metrics.damageTaken;
      oxyGo(B, 0); go(3, () => { P.inv = 0; }); out.you.push(Math.round(GS.RUN.metrics.damageTaken - t0));
    }
    __god();
    // through a fire: it burns, and sets light to who it hits
    fresh(); GS.oxy = GS.oxy.filter(o => o.i === 12); B = GS.oxy[0]; B.x = 1400; B.y = 27.5 * 40; put(1300, 1300); GS.firePools.push({ x: 1425, y: B.y, r: 40, life: 9, max: 9, tick: 0 }); const big = mk(1600, B.y); big.hp = big.max = 9000; B.w = 0; oxyGo(B, 0); let burn = 0; go(1, () => { big.x = B.lit ? B.x + Math.cos(B.a) * 9 : 1700; big.y = B.lit ? B.y + Math.sin(B.a) * 9 : B.y - 200; if (big.burn > 0 || big.fire > 0) burn = 1; }); out.lit = B.lit; out.burn = burn; out.keys = Object.keys(big).filter(k => /burn|fire|ign/i.test(k)).join();
    // not meant for it; one of your people's; and a blast
    fresh(); B = GS.oxy[0]; out.stray = oxyShot({ x: B.x, y: B.y, vx: 900, vy: 0, ax: B.x + 200, ay: B.y }); out.theirs = oxyShot({ x: B.x, y: B.y, vx: 900, vy: 0 });
    explode(B.x + 30, B.y, 90, 10, false); go(0.5); out.blast = GS.oxy.filter(o => o.st !== 'up').length;
    // over a save, and in the save itself
    const used = GS.RUN.oxy.length; oxyReset(); out.save = [GS.oxy.length + used, (runData().RUN.oxy || []).length === used];
    // near one: the radio has said what it's for, the crosshair knows it, and nothing is written over it
    fresh(); B = GS.oxy[0]; put(B.x - 60, B.y + 30); go(0.1); GS.state = 'play'; GS.nightLive = true; GS.nightDone = false; GS.RUN.told = {}; go(0.2); out.cue = [aimedThing(B.x, B.y - 6), aimedThing(B.x + 90, B.y + 60), !!GS.RUN.told.oxy]; out.label = markerList().map(m => m.label).filter(l => /OXYGEN/.test(l));
    return JSON.stringify(out);
  })()`)
  );
  console.log(JSON.stringify(o));
  check(!o.bad.length, 'every bottle, the ward’s aisle and both job spots can be walked to', JSON.stringify(o.bad));
  check(
    o.n.every(n => n === 14),
    'fourteen bottles',
    o.n.join()
  );
  check(o.near > 9 && o.near < 18, 'you go round one, not through it', o.near.toFixed(1));
  check(o.shot && o.east > 100, 'shot, it goes off away from you', o.east);
  check(o.line >= 2, 'and down the dead in its way', o.line);
  check(!o.walls && !o.end && !o.inWall, 'never in a wall, and it runs out', `${o.walls} ${o.end} ${o.inWall}`);
  check(o.back === 1, 'off a wall and back');
  check(o.you.some(v => v) && o.you.every(v => v < 30), 'it hurts you, once a bottle', o.you.join());
  check(o.lit === 1 && o.burn === 1, 'through a fire it burns, and lights who it hits', `${o.lit} ${o.burn} ${o.keys}`);
  check(!o.stray && !o.theirs, 'a round not meant for it leaves it be');
  check(o.blast >= 1, 'a blast beside them sets them off', o.blast);
  check(o.save[0] === 14 && o.save[1], 'what’s used stays used over a Continue', o.save.join());
  check(
    o.label.length === 0 && o.cue.join() === 'true,false,true',
    'near one, how you know: ' + JSON.stringify([o.label, o.cue])
  );
  check(!errs.length, 'no errors', errs.join(' | ').slice(0, 300));
  await pg.close();
}
