/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The street answers a blast: a window near it goes and leaves its glass on the pavement (one further off, or behind
// the wall, doesn't); it digs a hole, one, however many times the same spot is hit; what it threw out stays; a door is
// taken off its hinges but not a locked one; a parked car's alarm goes off; a hydrant bursts; the lamps stutter and
// come back; a car going up throws its bonnet and a wheel. And a run of blasts costs next to nothing.
import { openGame, check } from './lib/harness.mjs';

export const name = 'shock: a blast breaks glass, digs a hole, takes doors and sets off alarms, and it stays';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = await ev(`(() => {
    const out = {};
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null; GS.RUN.jobN = []; GS.state = 'play'; GLASS.bell = 0;
    const hold = () => { GS.queue.length = 0; GS.queue.push('skitter'); GS.spawnT = 1e9; GS.enemies.length = 0; GS.P.hp = S.maxHp; };
    const run = s => { for (let i = 0; i < s * 60; i++) { hold(); update(1 / 60); tickWorld(1 / 60); } };
    GS.nightLive = false; GS.interT = 999; GS.P.x = 200; GS.P.y = 200; run(0.1);
    const R0 = 120, Rg = R0 * GK, boom = (x, y) => explode(x, y, R0, 60, false);
    // windows
    const W = windows.filter(w => !w.broke && WHT[w.i] && !blockPt(w.x, w.y + 40) && !(GS.diner && GS.diner.wins.includes(w))); // (the diner’s all go at once: diner.test.mjs)
    const far = W[0]; boom(far.x, far.y + Rg * SHOCK.glass + 30); run(0.4); out.far = !!far.broke;
    const back = W.find(w => w !== far && !w.broke); boom(back.x, back.y - 90); run(0.4); out.back = !!back.broke;
    const near = W.find(w => w !== far && w !== back && !w.broke); boom(near.x, near.y + 40); out.nearAtOnce = !!near.broke; run(0.4); out.near = !!near.broke;
    out.glass = GS.decals.filter(d => d.reg === R.glassfall && Math.hypot(d.x - near.x, d.y - near.y) < 30).length;
    // the hole
    let q = null; for (let t = 0; t < 9000 && !q; t++) { const x = rand(500, WW - 500), y = rand(500, WH - 500); if (ROAD[Math.floor(y / TILE) * MW + Math.floor(x / TILE)] === 1 && !blockPt(x, y) && !inCarPt(x, y, 60) && !GS.barrels.some(b => Math.hypot(b.x - x, b.y - y) < 120)) q = [x, y]; }
    const holes = () => GS.decals.filter(d => (d.reg === R.crater_a || d.reg === R.crater_c || d.reg === R.crater_d) && Math.hypot(d.x - q[0], d.y - q[1]) < 60);
    boom(...q); boom(q[0] + 4, q[1]); run(0.1); boom(q[0], q[1] + 5); out.holes = holes().length; out.kind = holes()[0].reg === R.crater_a; out.kept = markStays(holes()[0]);
    run(2.6); out.bits = GS.decals.filter(d => d.reg === R.rockchip && Math.hypot(d.x - q[0], d.y - q[1]) < 260).length;
    // a door, and a locked one
    const D = GS.doors.filter(d => !d.broken && !d.steel && !d.locked); out.doors = D.length;
    if (D.length > 1) { D[1].locked = true; for (const d of D.slice(0, 2)) boom(d.x + d.nx * 30, d.y + d.ny * 30); out.door = !!D[0].broken; out.locked = !!D[1].broken; D[1].locked = false; }
    // a car's alarm
    const C = cars.find(c => !c.dead && !c.burnt && !c.police && !c.tanker && !c.truck && !c.alarmUsed && !c.shocked);
    for (const c of cars) c.hasAlarm = c === C; const hp = C.hp; let a = 0; for (; a < 6.28 && blockPt(C.x + Math.cos(a) * 125, C.y + Math.sin(a) * 125); a += 0.3);
    boom(C.x + Math.cos(a) * 125, C.y + Math.sin(a) * 125); run(0.5); out.alarm = C.alarm > 0; out.hurt = hp - C.hp;
    // a hydrant
    const H = GS.decor.find(d => d.kind === 'hydrant'); if (H) { boom(H.x + 20, H.y); out.jet = H.jet > 0; }
    // the lamps
    const L = lamps.find(l => !l.off && !l.broken && !l.shot && !l.down); GS.ev = null; boom(L.bx + 60, L.by + 60);
    let lo = 1; for (let i = 0; i < 40; i++) { run(1 / 60); lo = Math.min(lo, lampK(L)); } run(1); out.lampLow = lo; out.lampBack = lampK(L);
    // a car going up
    const C2 = cars.find(c => !c.dead && !c.burnt && !c.tanker && !c.truck && c !== C), t0 = GS.decor.filter(d => d.kind === 'tire').length;
    damageCar(C2, 1e6); out.bonnet = GS.parts.some(p => p.reg === R.bonnet); out.tyre = GS.decor.filter(d => d.kind === 'tire').length - t0; run(2.6); out.lies = GS.decals.some(d => d.reg === R.bonnet);
    // what a run of them costs
    const T = __now(); for (let i = 0; i < 40; i++) shockStreet(q[0] + (i % 8) * 30, q[1] + (i >> 3) * 30, Rg, true); out.ms = (__now() - T) / 40;
    out.parts = GS.parts.length; out.marks = GS.decals.length;
    return out;
  })()`);
  await pg.close();
  const s = JSON.stringify(o);
  check(
    o.near && !o.nearAtOnce && o.glass >= 1,
    `a window by the blast should go a moment after it, its glass under it: ${s}`
  );
  check(!o.far && !o.back, `a window out of reach, or behind its wall, should stand: ${s}`);
  check(o.holes === 1 && o.kind && o.kept, `one spot blown three times is one hole in the road, and it stays: ${s}`);
  check(o.bits >= 5, `pieces of the road should lie round it: ${s}`);
  check(o.doors < 2 || (o.door && !o.locked), `a blast should take a door, never a locked one: ${s}`);
  check(o.alarm && o.hurt === 0, `a blast near a car should set off its alarm without harming it: ${s}`);
  check(o.jet !== false, `a hydrant by a blast should burst: ${s}`);
  check(o.lampLow < 0.5 && o.lampBack === 1, `a lamp near should stutter and come back: ${s}`);
  check(o.bonnet && o.tyre === 1 && o.lies, `a car going up should throw its bonnet and a wheel: ${s}`);
  check(o.ms < 3, `a blast's work on the street should be cheap: ${s}`);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `${o.bits} pieces round the hole; ${o.ms.toFixed(2)} ms a blast`;
}
