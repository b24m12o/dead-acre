/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The fire station's hose. However the motel comes out, its nozzle can be walked to. Stand at it and it's in your
// hands (in the middle of shooting it isn't); shoot it and it says so. It shoves the dead back and off their feet and
// kills nobody; it puts out a patch of fire, a burning body, a car, a drum for a while; it puts out the Fire Chief,
// who has no fire to throw till he's alight again. It reaches so far and no further, its pressure runs down and comes
// back, and a roll or another gun drops it, where it stays.
import { openGame, check } from './lib/harness.mjs';

export const name = 'The fire hose: pushes the dead back, puts out fire, and the Fire Chief';
export async function run(b) {
  const { pg, ev, errs } = await openGame(b, { noFrames: true });
  const o = JSON.parse(
    await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(false); GS.RUN.tut = null; __god();
    const q = STOPS.findIndex(s => s.id === 'motel'), out = { bad: 0 };
    const lay = () => { GS.RUN.stop = q - 1; GS.wave = STOPS[q - 1].to; leaveStop('foot'); travelStep(); GS.luOpenT = 0; };
    for (let k = 0; k < 6; k++) { lay(); update(1 / 60); const H = GS.hose; if (blockPt(H.nx, H.ny) || !reachPt(H.nx, H.ny) || !H.pts.every((p, i) => !i || Math.hypot(p.x - H.pts[i - 1].x, p.y - H.pts[i - 1].y) <= 17.5)) out.bad++; }
    const P = GS.P; let to = null, fire = false;
    const go = (s, each) => { for (let i = 0; i < s * 60; i++) { if (GS.state === 'cine') cineSkip(); if (GS.state === 'levelup') { GS.luOpenT = 0; choose(0); } GS.state = 'play'; GS.nightLive = true; GS.nightDone = false; GS.bossDue = false; GS.queue = []; GS.spawnT = 999; GS.crates.length = 0; P.hp = S.maxHp;
      if (to) { mouse.x = (to[0] - cam.x) * ZOOM; mouse.y = (to[1] - cam.y) * ZOOM; } mouse.down = fire; if (each) each(i); update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); } };
    const put = (x, y) => { P.x = x; P.y = y; P.vx = P.vy = 0; }, mk = (x, y) => { const e = makeEnemy('skitter', x, y); e.emerge = 1; e.aw = 9; return e; };
    const fresh = () => { hoseReset(); GS.enemies.length = 0; GS.firePools.length = 0; GS.buddies.length = 0; GS.later.length = 0; fire = false; P.dashT = 0; P.lastShotT = -9; };
    const take = () => { fresh(); put(GS.hose.nx, GS.hose.ny); to = [P.x + 200, P.y]; go(0.7); return GS.hose.on; };
    GS.wave = 8; GS.horde = null; cars.length = 0; ttype.forEach((t, i) => { const x = i % MW, y = (i / MW) | 0; if (x > 27 && x < 56 && y > 26 && y < 37) { ttype[i] = 1; grid[i] = 0; } });
    // shot at where it lies
    fresh(); put(GS.hose.nx - 90, GS.hose.ny); P.gun = 'pistol'; P.mag.pistol = 12; to = [GS.hose.nx, GS.hose.ny]; go(0.4); fire = true; go(0.6); fire = false; out.said = GS.hose.said !== undefined; out.offHand = !GS.hose.on;
    // in the middle of shooting; and not
    put(GS.hose.nx, GS.hose.ny); P.lastShotT = GS.time; go(0.4); out.busy = GS.hose.on; out.taken = take();
    // the dead, coming: the same walk with the water off, and on
    const walk = on => { take(); const L = [0, 1, 2, 3].map(i => mk(P.x + 210 + i * 12, P.y + (i - 1.5) * 12)), hp = L.reduce((s, e) => s + e.hp, 0); fire = on; let down = 0; go(2.4, () => { const n = L.reduce((a, e) => (Math.hypot(e.x - P.x, e.y - P.y) < Math.hypot(a.x - P.x, a.y - P.y) ? e : a)); to = [n.x, n.y]; for (const e of L) if (e.down > 0) down = 1; }); fire = false; return { d: Math.round(L.reduce((s, e) => s + Math.hypot(e.x - P.x, e.y - P.y), 0) / 4), down, hurt: Math.round(hp - L.reduce((s, e) => s + e.hp, 0)), press: GS.hose.press }; };
    out.dry = walk(false); out.wet = walk(true);
    // fire: on the street, on a body, in a drum, in a car
    take(); firePool(P.x + 150, P.y, 42, 30); const n0 = GS.firePools.length; to = [P.x + 150, P.y]; fire = true; go(2.2); out.pool = [n0, GS.firePools.length];
    const B = mk(P.x + 120, P.y); B.hp = B.max = 9000; B.sp = 0; ignite(B, 20); to = [B.x, B.y]; go(0.6); out.body = !(B.burn > 0);
    take(); const dr = { x: P.x + 120, y: P.y, tx: 0, ty: 0, ph: 0 }; fires.push(dr); to = [dr.x, dr.y]; fire = true; go(1); out.drum = drumLit(dr); fire = false; go(27); out.drumBack = drumLit(dr); fires.pop();
    // its pressure
    take(); to = [P.x + 200, P.y]; fire = true; go(9.5); out.low = +GS.hose.press.toFixed(2); fire = false; go(7.5); out.back = +GS.hose.press.toFixed(2);
    // the hydrant shot open: next to nothing comes out of the hose, and it says why
    take(); burstHydrant(GS.hose.tap); fire = true; go(0.5); GS.state = 'play'; GS.nightLive = true; GS.nightDone = false; out.tap = [GS.hose.jet.length ? GS.hose.jet[0].k : 1, markerList().some(m => /NO WATER/.test(m.label || ''))]; fire = false; GS.hose.tap.jet = 0;
    // the Chief: out, and no fire of his while he is; then alight again
    take(); const E = makeEnemy('queen', P.x + 220, P.y - 10); E.btype = 'chief'; E.emerge = 1; E.hp = E.maxHp * 0.3; E.ph = 2; const hp0 = E.hp; let t = 0;
    fire = true; go(6, () => { to = [E.x, E.y - 6]; E.x += (P.x + 220 - E.x) * 0.2; E.y += (P.y - 10 - E.y) * 0.2; if (!chiefOut(E)) t += 1 / 60; else fire = false; }); out.soak = +t.toFixed(1); out.out = chiefOut(E); out.took = hp0 - E.hp > 0; out.knelt = E.stunT !== undefined;
    GS.firePools.length = 0; let lit = 0; go(5, () => { put(E.x + 420, 1400); lit += GS.mortars.filter(m => m.flare).length + GS.firePools.filter(f => f.chief || f.line).length; E.hp = hp0; }); out.lit = lit; GS.time += 12; out.again = !chiefOut(E);
    // as far as it goes; dropped by a roll, and by another gun; and it lies there
    take(); keys.add('d'); to = [P.x + 900, P.y]; let far = 0; go(7, () => { to = [P.x + 200, P.y]; far = Math.max(far, Math.hypot(P.x - GS.hose.x, P.y - GS.hose.y)); }); keys.clear(); out.far = Math.round(far); out.still = GS.hose.on; out.str = Math.max(...GS.hose.pts.map((p, i, a) => (i ? Math.hypot(p.x - a[i - 1].x, p.y - a[i - 1].y) : 0)));
    P.dashT = 0.2; go(0.1); out.rolled = GS.hose.on; const at = [GS.hose.nx, GS.hose.ny]; keys.add('a'); go(1); keys.clear(); out.lies = Math.hypot(GS.hose.nx - at[0], GS.hose.ny - at[1]);
    take(); P.owned = ['pistol', 'rifle']; P.ammo.rifle = 90; P.mag.rifle = 30; switchGun('rifle'); go(0.1); out.swapped = GS.hose.on;
    fresh(); put(GS.hose.nx - 80, GS.hose.ny); go(0.1); GS.state = 'play'; GS.nightLive = true; GS.nightDone = false; out.label = markerList().map(m => m.label).filter(l => /HOSE/.test(l));
    return JSON.stringify(out);
  })()`)
  );
  console.log(JSON.stringify(o));
  check(!o.bad, 'the nozzle can be walked to, and the hose lies in one piece', o.bad);
  check(o.said && o.offHand, 'shot at, it says to stand at it');
  check(!o.busy && o.taken, 'stand at it and you take it, but not in the middle of shooting', `${o.busy} ${o.taken}`);
  check(o.wet.d > o.dry.d + 60 && o.wet.down, 'it holds them off', JSON.stringify([o.dry, o.wet]));
  check(o.wet.hurt === 0, 'and kills nobody', o.wet.hurt);
  check(o.pool[0] > 0 && !o.pool[1] && o.body, 'fire goes out', `${o.pool} ${o.body}`);
  check(o.drum === 0 && o.drumBack === 1, 'a drum too, for a while', `${o.drum} ${o.drumBack}`);
  check(o.low < 0.05 && o.back > 0.95, 'its pressure runs down and comes back', `${o.low} ${o.back}`);
  check(o.tap[0] < 0.2 && o.tap[1], 'nothing in it with its hydrant shot open', o.tap.join());
  check(o.out && o.soak < 4 && o.took, 'it puts the Fire Chief out', `${o.soak} s`);
  check(!o.lit && o.again, 'who has no fire till he’s alight again', o.lit);
  check(o.far > 500 && o.far < 630 && o.still && o.str < 26, 'it reaches so far', `${o.far} ${o.str}`);
  check(
    !o.rolled && !o.swapped && o.lies < 1,
    'a roll or another gun drops it, and it lies there',
    `${o.rolled} ${o.swapped}`
  );
  check(o.label.length === 1, 'near it, it says what to do', o.label.join());
  check(!errs.length, 'no errors', errs.join(' | ').slice(0, 300));
  await pg.close();
}
