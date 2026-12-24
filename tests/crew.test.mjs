/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What your people do while there's a job on (actors/posts.js): one pours the fuel while the others hold the garage
// door, a can near is fetched, they guard the cab and get in as you climb up, the medic goes to whoever is down, the
// rest make a ring round you as you help someone up. A full team is never offered one more; every can and the garage
// can be walked to; nothing on the screen is a ring that fills
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { openGame, check, ROOT } from './lib/harness.mjs';
import { LADDER, climbAt } from '../src/render/ladder.js';

export const name = 'crew: your people share out the work, and a full team is offered no one new';
export async function run(b) {
  // up the ladder: every foot within a leg's length of his hips once he's on it, nothing he holds on by moving while he
  // holds it, and no part of him going from one place to another at a jump
  {
    let far = 0,
      jump = 0,
      was = null;
    for (let t = 0; t <= LADDER.time; t += 1 / 120) {
      const A = climbAt(t),
        d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      for (const i of [0, 1])
        if (A.footK[i] === 1 && t < 2.4)
          far = Math.max(far, d(A.feet[i], [A.hip[0], A.hip[1] + (i ? -3.7 : 3.7), A.hip[2] - 0.5]));
      if (was)
        for (const [a, b] of [
          [A.hip, was.hip],
          ...[0, 1].flatMap(i => [
            [A.feet[i], was.feet[i]],
            [A.hands[i], was.hands[i]],
          ]),
        ])
          jump = Math.max(jump, d(a, b));
      was = A;
    }
    check(far < 23, `his feet are in reach of the rungs all the way up (${far.toFixed(1)})`);
    check(jump < 2, `nothing of him jumps on the way up (${jump.toFixed(2)} a frame)`);
  }
  const { errs, ev } = await openGame(b, { noFrames: true });
  const o = JSON.parse(
    await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(false); GS.RUN.tut = null; __god();
    const wait = () => { const t = performance.now(); while (performance.now() - t < 650); };
    const q = STOPS.findIndex(s => s.id === 'clinic');
    GS.RUN.stop = q - 1; GS.wave = STOPS[q - 1].to; leaveStop('foot'); travelStep(); wait();
    const P = GS.P, out = {}; let quiet = true;
    const fr = (n = 1) => { for (let i = 0; i < n; i++) { P.hp = S.maxHp; for (const s of GS.buddies) if (!(s.down > 0)) s.hp = s.max; if (quiet) GS.enemies.length = 0; if (GS.state === 'levelup') { GS.luOpenT = 0; choose(0); } update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); } };
    const add = (tr, nm) => { const s = Object.assign(makeSurvivor(P.x, P.y), { a: 0, cd: 0, aim: 0, look: 1, tint: [1, 0.9, 0.85] }); budSetup(s, { nm, tr }); GS.buddies.push(s); return s; };
    const near = () => { for (const s of GS.buddies) { [s.x, s.y] = spotNear(P); s.slot = null; } };
    GS.queue = []; GS.nightLive = false; GS.nightDone = true; GS.interT = 999;
    const N = add('medic', 'Nadia'), R = add('cop', 'Ruiz'), C = add('marksman', 'Colm'); near(); fr(20);
    callTruck(); const T = GS.truck, G = T.garage, door = [(G.x + G.w / 2) * TILE, (G.y + G.h) * TILE + 30];
    out.reach = T.cans.every(c => reachPt(c.x, c.y)) && reachPt(...door);
    // a can lying near you, one of them brings it in
    { const c = T.cans[0]; [P.x, P.y] = spotNear(c, 130, 150); near(); fr(240); out.fetched = c.got; out.youWent = Math.round(Math.hypot(P.x - c.x, P.y - c.y)); }
    for (const c of T.cans) c.got = true; T.fuel = T.cans.length; P.cans = 2; R.cans = T.cans.length - 2;
    // you at the garage door: one pours, the others hold the door, and you can still shoot
    P.x = door[0] - 6; P.y = door[1] + 4; near(); fr(150);
    let w0 = 0; while (!(T.pourer && T.pourer.pour) && w0++ < 300) fr(); // (the cans to take first, from you and from Ruiz)
    const at = s => [Math.round(s.x - door[0]), Math.round(s.y - door[1])];
    out.jobs = GS.buddies.map(s => s.task && s.task.k + (s.task.there ? '' : '?')).sort(); out.pourer = T.pourer && T.pourer.nm; out.can = !!(T.pourer && T.pourer.pour); out.you = !!P.pour;
    const door2 = GS.buddies.filter(s => s.task && s.task.k === 'post'); out.posts = door2.map(at);
    out.facing = door2.every(s => Math.sin(s.task.face) >= -0.01);
    out.you2 = P.cans || 0;
    let k = 0; out.set = 0; while (T.dry && k++ < 900) { fr(); if (T.row && !out.set) { out.set = T.row.cans.length; out.after = [P, ...GS.buddies].reduce((n, s) => n + (s.cans || 0), 0); const S = T.row.cans.flatMap(q => [q.full, q.out]); out.apartC = Math.min(...S.flatMap((a, i) => S.slice(i + 1).map(b => Math.hypot(a[0] - b[0], a[1] - b[1])))); } } out.fuelled = !T.dry; out.took = k + 150 + w0; out.n = T.cans.length;
    // the height he stands at on the ride: the roof's, all along it, not what's under it
    { const c = { veh3d: 'v_truck' }; out.roof = 1e9; for (let u = -56; u <= 0; u += 4) for (let v = -16; v <= 16; v += 4) out.roof = Math.min(out.roof, carTop(c, u, v)); }
    // and it comes out past you, not with you on its nose
    k = 0; while (!T.parked && k++ < 900) fr(); { const c = Math.cos(T.a), s = Math.sin(T.a); out.nose = Math.abs(-(P.x - T.x) * s + (P.y - T.y) * c) > 24; }
    // climbing up the back: they get in the cab
    { const w = wayOut(); P.x = w.x; P.y = w.y; near(); k = 0; let at0 = null; out.doors = 0; while (!(T.ride) && k++ < 900) { at0 = [P.x, P.y, GS.buddies.length + (T.getting || []).length]; fr(); if (T.climb && k % 6 === 0) { render(); out.away = (out.away || '') + (P._slg > 0.99 ? 'a' : P._slg > 0 ? '~' : 'h'); } if (T.door) out.doors = Math.max(out.doors, T.door[1], T.door[0]); if (T.climb && out.left === undefined && T.climb.t > 2.2) out.left = GS.buddies.length; } out.aboard = (T.bud || []).length; fr(); out.jump = +Math.hypot(P.x - at0[0], P.y - at0[1]).toFixed(1); out.outside = at0[2]; out.stale = (T.bud || []).some(s => s.task); }
    // on foot again: someone down, the medic goes to them by himself, down beside them; with you there, the rest ring you
    GS.truck = null; P.ride = false; P.inv = 0; GS.buddies = [N, R, C]; for (const s of GS.buddies) s.task = null; P.x = door[0] - 100; P.y = door[1] + 200; [P.x, P.y] = spotNear(P, 10, 60); near(); fr(60);
    R.hp = 0; R.down = 18; R.downMax = 18; R.rev = 0; [P.x, P.y] = spotNear(R, 80, 110); let kn = 0, r0 = 0; for (let i = 0; i < 360 && R.down > 0; i++) { fr(); kn = Math.max(kn, N.kneel || 0); r0 = Math.max(r0, R.rev); }
    out.medic = [+kn.toFixed(2), R.down > 0 ? +r0.toFixed(2) : 'up']; fr(40); out.kneelAfter = +(N.kneel || 0).toFixed(2);
    C.hp = 0; C.down = 18; C.downMax = 18; C.rev = -3; P.x = C.x - 14; P.y = C.y; fr(100); { const g = [N, R].filter(s => s.task && s.task.k === 'post'); out.ring = g.length; out.apart = g.length === 2 ? +Math.abs(angDiff(g[0].task.face, g[1].task.face)).toFixed(2) : 0; } C.down = 0; C.hp = C.max; C.rev = 0;
    // one of the dead on them: the hands' job waits, the gun comes up
    // who's offered: a full team, no rescue and no Backup card; one short, both
    const menu = () => { GS.state = 'play'; GS.RUN.job = null; GS.RUN.jobN = [7, 12, 3, 9]; GS.wave = 8; GS.RUN.jobPend = true; openJobs(); const p = GS.picks.map(u => u.job); GS.state = 'play'; $('levelup').hidden = true; return p; };
    fr(5); GS.obj = null; out.full = menu(); LV.buddy = 1; out.cardFull = upgradePool().some(u => u.id === 'buddy'); GS.buddies.pop(); GS.RUN.job = null; out.short = menu(); const lk = GS.meta.chal; void lk;
    GS.RUN.job = { t: 'rescue' }; out.cardComing = upgradePool().some(u => u.id === 'buddy'); GS.RUN.job = null;
    return JSON.stringify(out);
  })()`)
  );
  check(o.reach, 'every can and the garage can be walked to');
  check(o.fetched && o.youWent > 60, `one of them fetches a can near you (${o.youWent})`);
  check(o.pourer && o.can && !o.you, `one of them pours, not you (${o.pourer})`);
  check(o.jobs.join() === 'post,post,pour', `the others hold the door (${o.jobs})`);
  check(
    o.posts.every(([x, y]) => Math.abs(x) > 40 && y > -20) && o.facing,
    `outside it, facing out, clear of the truck's way (${JSON.stringify(o.posts)})`
  );
  check(o.fuelled && o.took < 700, `the tank is full in ${(o.took / 60).toFixed(1)} s`);
  check(
    o.you2 === 0 && o.set === o.n && o.after === 0,
    `the pourer takes the cans from you and the others, and sets all ${o.n} down (${o.set})`
  );
  check(o.apartC > 11, `the cans stand clear of each other (${o.apartC.toFixed(1)} apart, 10 long)`);
  check(/^h*~*a+$/.test(o.away), `his own gun is put away once on the climb, and stays there (${o.away})`);
  check(o.roof > 50, `the truck's roof is one height all along (${o.roof.toFixed(1)} at its lowest)`);
  check(o.nose, 'the truck comes out past you, not with you on its nose');
  check(
    o.left <= 1 && o.aboard === 3 && !o.stale,
    `they get in the cab as you climb (${o.left} left outside, ${o.aboard} aboard)`
  );
  check(
    o.outside === 0 && o.doors > 0.8,
    `it waits till the last of them is in and its door shut (${o.outside} outside)`
  );
  check(o.jump < 6, `you walk to the gun up there, not jump to it (${o.jump} px as it sets off)`);
  check(
    o.medic[0] > 0.8 && o.medic[1] === 'up' && o.kneelAfter < 0.2,
    `the medic goes to whoever is down, and gets them up (${o.medic})`
  );
  check(o.ring === 2 && o.apart > 1.4, `the rest ring you while you help someone up (${o.ring}, ${o.apart} rad apart)`);
  check(
    !o.full.includes('rescue') && o.full.includes('gen') && !o.cardFull,
    `a full team: no rescue, no Backup card (${o.full})`
  );
  check(o.short.includes('rescue') && !o.cardComing, `one short: a rescue again (${o.short})`);
  const mk =
    readFileSync(join(ROOT, 'src/ui/markers.js'), 'utf8') +
    readFileSync(join(ROOT, 'src/ui/draw-ui.js'), 'utf8') +
    readFileSync(join(ROOT, 'src/ui/crosshair.js'), 'utf8');
  check(!/arc\([^)]*TAU \* /.test(mk), 'nothing on the screen is a ring that fills');
  check(!errs.length, `no errors (${errs.slice(0, 2)})`);
}
