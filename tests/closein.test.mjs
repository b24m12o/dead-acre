/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The dead up against you. A walker, a runner or a brute that has reached you stays there and strikes, again and again:
// it doesn't run through you, circle you or bounce off you like a ball. A brute's blow is one you can see, a great arm up
// over its head and down. And held at a door they beat on it, the door jolting with each blow, not shaking by itself.
// A boss is as solid: run at one and you slide off round it, never stood inside it; a roll still takes you past it.
import { openGame, check } from './lib/harness.mjs';

export const name =
  'close in: the dead that reach you stay and strike; a brute swings its arm over; doors are beaten on; a boss is solid';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  for (let i = 0; i < 120 && !(await ev('fig3dOn() && !!FIG.models && !!FIG.models.hero')); i++)
    await pg.waitForTimeout(500);
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null; GS.RUN.jobN = [];
    // (the motel: its houses stand whole, with doors)
    GS.RUN.journey = true; GS.RUN.layout = 'motel'; GS.RUN.district = 'highway'; GS.RUN.stop = STOPS.findIndex(s => s.id === 'motel');
    newRun(); GS.state = 'play';
    const P = GS.P, out = { by: {} };
    const quiet = () => { GS.queue = []; for (const e of GS.enemies) e.dead = true; GS.enemies.length = 0; GS.nightLive = false; GS.interT = 999; GS.obj = null; };
    let at = [0, 0];
    const step = e => { P.x = at[0]; P.y = at[1]; P.vx = P.vy = P.kx = P.ky = 0; GS.subN = 1; GS.subI = 0; cam.x = P.x - viewW / 2; cam.y = P.y - viewH / 2;
      update(1 / 60); tickWorld(1 / 60); P.hp = S.maxHp; if (GS.state === 'levelup') { GS.state = 'play'; $('levelup').hidden = true; } fig3dFrame(); drawFig3D(e); queue.length = qRow.length = 0; };
    const put = (type, x, y, v = {}) => { quiet(); const e = makeEnemy(type, x, y); e.emerge = 1; e.aw = 9; e.hp = e.maxHp = 1e6; Object.assign(e, v); return e; };
    let spot = null;
    for (let t = 0; t < 40000 && !spot; t++) { const x = 600 + Math.random() * (WW - 1200), y = 600 + Math.random() * (WH - 1200); let ok = true;
      for (let dx = -160; dx <= 160 && ok; dx += 20) for (let dy = -120; dy <= 120 && ok; dy += 20) if (blockPt(x + dx, y + dy)) ok = false; if (ok) spot = [x, y]; }
    if (!spot) return { err: 'no open ground' };
    at = spot;
    // each comes for you from a few strides off; from when it reaches you, four seconds of it
    for (const [k, type, v] of [['walker', 'skitter', {}], ['runner', 'skitter', { run: true }], ['brute', 'beetle', { stT: 99 }]]) {
      const e = put(type, at[0] + 60, at[1] + 6, v), rr = e.r + P.r, R = { near: 9, far: 0, turn: 0, blows: 0, up: -99, down: 0 };
      let n = 0;
      while (n++ < 600 && Math.hypot(e.x - P.x, e.y - P.y) > rr * 1.02) step(e);
      let a = Math.atan2(e.y - P.y, e.x - P.x), l0 = e.lunge, raised = false;
      const head = [];
      for (let f = 0; f < 240; f++) {
        step(e);
        const d = Math.hypot(e.x - P.x, e.y - P.y) / rr, b = Math.atan2(e.y - P.y, e.x - P.x);
        R.near = Math.min(R.near, d); R.far = Math.max(R.far, d); R.turn += Math.abs(angDiff(a, b)); a = b;
        if (e.lunge > l0) { R.blows++; raised = false; }
        l0 = e.lunge;
        // (its hands against its chest, up or down: over it as it draws back, below it as it comes through)
        const D = e._lv.m, hi = Math.max(handAt(D, 0, 9)[2], handAt(D, 0, 13)[2]) - handAt(D, 0, 3)[2];
        R.up = Math.max(R.up, hi);
        if (hi > 5) raised = true;
        if (raised && e.lunge > 0 && hi < 0) { R.down++; raised = false; }
      }
      for (const q in R) R[q] = +R[q].toFixed(2);
      out.by[k] = { reached: n < 600, ...R };
    }
    // a brute's charge, run into you: it stops against you, on the side it came from
    out.charge = 9;
    for (const inv of [0, 9]) {
      // (hit by it, or hit by something else a moment before)
      const e = put('beetle', at[0] + 150, at[1] + 6, { st: 'rear', stT: 0.1 });
      let n = 0, most = 9;
      while (n++ < 200 && e.st !== 'charge') step(e);
      P.inv = inv;
      for (let f = 0; f < 120; f++) { step(e); most = Math.min(most, Math.hypot(e.x - P.x, e.y - P.y) / (e.r + P.r)); }
      out.charge = Math.min(out.charge, +most.toFixed(2));
    }
    // you, running straight at each boss, and rolling at it
    out.boss = {};
    for (const bt of ['chief', 'roadkill', 'abom', 'grave', 'pz']) {
      const e = put('queen', at[0], at[1], { btype: bt, giant: true, legs: null }), R = { near: 9 };
      GS.boss = e;
      const go = () => { e.x = at[0]; e.y = at[1]; e.vx = e.vy = 0; e.st = 'move'; e.stT = e.busyT = 9; GS.subN = 1; GS.subI = 0; update(1 / 60); P.hp = S.maxHp; P.inv = 9; if (GS.state === 'levelup') { GS.state = 'play'; $('levelup').hidden = true; } };
      P.x = at[0] + 70; P.y = at[1] + 3; P.vx = P.vy = P.kx = P.ky = P.dashT = 0; keys.clear(); keys.add('a');
      for (let f = 0; f < 150; f++) { go(); R.near = Math.min(R.near, Math.hypot(P.x - e.x, P.y - e.y) / P.r); }
      P.x = at[0] + 45; P.y = at[1] + 3; P.vx = P.vy = 0; P.dashCd = 0; tryDash();
      for (let f = 0; f < 14; f++) go();
      R.past = Math.round(at[0] - P.x); R.near = +R.near.toFixed(1);
      keys.clear(); out.boss[bt] = R;
    }
    GS.boss = null;
    // at a door
    const wallAt = (x, y) => !!grid[Math.floor(y / TILE) * MW + Math.floor(x / TILE)];
    const d = GS.doors.find(d => d.w === 1 && [60, 100].every(k => !wallAt(d.x - d.nx * k, d.y - d.ny * k) && !wallAt(d.x + d.nx * k, d.y + d.ny * k)));
    if (d) {
      d.hp = d.max = 1e6; at = [d.x - d.nx * 75, d.y - d.ny * 75];
      const e = put('skitter', d.x + d.nx * 50, d.y + d.ny * 50);
      let l0 = 0, k0 = d.knT; const R = { blows: 0, jolts: 0, still: 0, shook: 0 };
      for (let f = 0; f < 420; f++) { step(e); if (e.lunge > l0) R.blows++; l0 = e.lunge; if (d.knT !== k0) { R.jolts++; k0 = d.knT; }
        if (Math.abs(boardShake(d, 1.5)) > 0.1) { R.shook++; if (!(GS.time - d.knT < 0.3)) R.still++; } }
      out.door = R;
    }
    return out;
  })()`);
  check(!o.err, o.err);
  for (const [k, v] of Object.entries(o.by)) {
    check(v.reached, `${k}: it should reach you`);
    check(
      v.near > 0.7 && v.far < 2,
      `${k}: up against you it should stay there, not pass through or fly off: ${JSON.stringify(v)}`
    );
    check(v.turn < 1.6, `${k}: it shouldn't go round and round you: ${JSON.stringify(v)}`);
    check(
      v.blows >= 3 && v.blows <= 8,
      `${k}: it should strike again and again, with a breath between: ${JSON.stringify(v)}`
    );
  }
  check(
    o.by.brute.up > 8 && o.by.brute.down >= 3,
    `a brute's arm should come up over it and down: ${JSON.stringify(o.by.brute)}`
  );
  check(o.charge > 0.75, `a brute's charge should stop against you, not go through: ${o.charge} of touching`);
  for (const [k, v] of Object.entries(o.boss)) {
    check(v.near > 2.8, `${k}: running at it should stop you against it, not put you inside: ${JSON.stringify(v)}`);
    check(v.past > 8, `${k}: a roll should still take you past it: ${JSON.stringify(v)}`);
  }
  check(o.door, 'the motel should have a door to try');
  check(
    o.door.blows >= 4 && Math.abs(o.door.jolts - o.door.blows) <= 1,
    `it should beat on the door, a jolt with each blow: ${JSON.stringify(o.door)}`
  );
  check(!o.door.still, `the door shouldn't shake by itself: ${JSON.stringify(o.door)}`);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return Object.entries(o.by)
    .map(([k, v]) => `${k} ${v.near} to ${v.far} of touching, ${v.blows} blows`)
    .concat(
      `a charge stops at ${o.charge}`,
      `a boss at ${Math.min(...Object.values(o.boss).map(v => v.near))} of you`,
      `${o.door.jolts} on the door`
    )
    .join('; ');
}
