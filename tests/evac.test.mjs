/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The ride out, with two of your people aboard: they fire from the cabin's other door, the chopper flies straight out
// over the survivors in the open (it never stops for them), and the run ends won with all of it on the end screen.
import { openGame, check } from './lib/harness.mjs';

export const name = 'evac: crew in the cabin, cover on the way out';
const fr = `update(1/60); tickWorld(1/60); updateCamera(1/60); if (GS.state==='levelup') { GS.state='play'; $('levelup').hidden=true; } GS.P.hp = S.maxHp;`;
const aim = `{ let best=null, bd=1e12; for (const z of GS.enemies) { if (z.dead) continue; const dd=d2(z.x,z.y,GS.P.x,GS.P.y); if (dd<bd) {bd=dd;best=z;} } if (best) { mouse.x=(best.x-cam.x)*ZOOM; mouse.y=(best.y-cam.y)*ZOOM; } mouse.down = !!best; }`;
export async function run(b) {
  // a hot landing zone: coming down into a crowd the pilot pulls up and goes round, twice at most, then lands anyway
  {
    const { pg, errs, ev } = await openGame(b, { noFrames: true });
    const h = await ev(`(() => { initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null;
      GS.state = 'play'; GS.queue = []; GS.enemies.length = 0; GS.wave = 15; GS.nightLive = true; GS.nightDone = false; for (let i = 0; i < 30; i++) { ${fr} }
      startEvac(); GS.horde = null; const e = GS.evac; e.land = 10; const o = { gas: [], zUp: 0 };
      for (let i = 0; i < 60 * 70 && !e.down; i++) {
        GS.P.x = e.x - 200 * GK; GS.P.y = e.y; GS.queue = [];
        GS.enemies = GS.enemies.filter(z => z.lz);
        if (GS.enemies.length < 12) { const z = makeEnemy('skitter', e.x + rand(-40, 40) * GK, e.y + rand(-40, 40) * GK); z.emerge = 1; z.lz = [z.x, z.y]; z.hp = z.max = 1e6; }
        for (const z of GS.enemies) [z.x, z.y] = z.lz; // (held where they stand, in the ring)
        const n0 = e.ga?.n || 0;
        ${fr}
        if ((e.ga?.n || 0) > n0) o.gas.push(+e.t.toFixed(1));
        if (e.ga && e.t > e.ga.t + 4.5 && e.t < e.ga.t + 5) o.zUp = Math.max(o.zUp, e.z);
      }
      return Object.assign(o, { down: !!e.down, t: +e.t.toFixed(1) }); })()`);
    await pg.close();
    check(h.gas.length === 2, `wave-offs into a crowded landing zone: ${h.gas.length} (at ${h.gas.join(', ')} s)`);
    check(h.zUp > 180, `after waving off it didn't climb back out (${Math.round(h.zUp)} up 4.5 s on)`);
    check(h.down && h.t < 60, `it never set down after its two go-arounds (${h.t} s)`);
    check(!errs.length, 'page errors: ' + errs.join(' | '));
  }
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = await ev(`(() => { initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null;
    const u = UP.find(u => u.id === 'buddy'); u.apply(); u.apply();
    GS.state = 'play'; GS.queue = []; GS.enemies.length = 0; GS.wave = 15; GS.nightLive = true; GS.nightDone = false; for (let i = 0; i < 60; i++) { ${fr} }
    startEvac(); const e = GS.evac; e.land = 1;
    for (let i = 0; i < 60 * 60 && !e.ride; i++) { GS.P.x = e.x; GS.P.y = e.y; if (i < 30) for (const q of GS.buddies) { q.x = e.x + 40 * GK; q.y = e.y + 30 * GK; } GS.enemies.length = 0; GS.queue = []; ${fr} } // your people start at the landing zone with you: it's the cabin under test, not their run to it
    if (!e.ride) return { err: 'never took off' };
    const r = e.ride, o = { aboard: GS.RUN.aboard.length, minV: 1e9, lowest: 999 };
    let ps = r.s; // how far along its route: the straight line between two frames cuts the route's corners short
    for (let i = 0; i < 60 * 120 && GS.state === 'play'; i++) { ${aim} ${fr} if (r.t > 6 && !r.done) { o.minV = Math.min(o.minV, (r.s - ps) * 60); o.lowest = Math.min(o.lowest, e.z); } ps = r.s; }
    mouse.down = false;
    return Object.assign(o, { state: GS.state, kills: r.kills, crew: r.crewKills, saved: r.saved, lost: r.lost, groups: r.groups.length, txt: $('wCrew').textContent });
  })()`);
  await pg.close();
  check(!o.err, o.err);
  check(o.state === 'won', `the ride ended in ${o.state}`);
  check(o.aboard === 2 && o.crew > 0, `your people in the cabin got ${o.crew} kills (${o.aboard} aboard)`);
  check(
    o.minV > 100 && o.lowest > 200,
    `the chopper slowed or came down on the way out (min ${Math.round(o.minV)} px/s, lowest ${Math.round(o.lowest)})`
  );
  check(!o.groups || /survivors saved/.test(o.txt), 'the end screen says nothing about the survivors: ' + o.txt);
  check(!/pulled aboard/.test(o.txt), 'the end screen still talks of a pickup: ' + o.txt);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `door gun ${o.kills}, cabin ${o.crew}, ${o.saved} of ${o.saved + o.lost} saved, never slower than ${Math.round(o.minV)} px/s`;
}
