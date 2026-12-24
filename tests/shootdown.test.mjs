/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The run for the bridge: what Roadkill throws at the truck can be shot down on its way. A tyre takes a couple of
// rounds, the sign a few; shot down, it never reaches the truck and the sign doesn't stick in the road. Off the
// chase (on foot), rounds pass them by as before.
import { openGame, check } from './lib/harness.mjs';

export const name = 'shoot-down: in the chase, rounds bring down its thrown tyres and sign before they reach the truck';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = await ev(`(() => {
    initAudio(); begin(); GS.state = 'play';
    const boss = GS.boss = { id: 1, x: -400, y: 0, dead: false, type: 'queen', btype: 'roadkill' };
    GS.truck = { ride: {}, x: 0, y: 0, a: 0, hp: 100, max: 100 };
    const fire = (q, n) => { let k = 0; for (; k < n && !q.shot; k++) chaseShootDown({ x: q.x - 12, y: q.y, vx: 1500, vy: 0, dmg: 65, life: 1 }, 1 / 60); return k; };
    const out = {};
    GS.RUN.chase = { t: 0 };
    const tyre = { owner: boss, k: 'tire', x: 300, y: 0, vx: -330, vy: 0, r: 13 * GK, life: 3 }, sign = { owner: boss, k: 'sign', x: 260, y: 0, vx: -430, vy: 0, r: 22 * GK, life: 1.5, a: 0 };
    GS.ebullets.push(tyre, sign);
    out.tyreRounds = fire(tyre, 10); out.signRounds = fire(sign, 10);
    for (let i = 0; i < 3; i++) { bossProj(sign, 1 / 60, GS.P); bossProj(tyre, 1 / 60, GS.P); }
    out.stuck = !!boss.signAt; out.truck = GS.truck.hp; out.downed = GS.RUN.chase.downed;
    // a round that passes wide is no hit
    const t2 = { owner: boss, k: 'tire', x: 300, y: 0, vx: -330, vy: 0, r: 13 * GK, life: 3 }; GS.ebullets.push(t2);
    out.wide = chaseShootDown({ x: 300, y: 60, vx: 1500, vy: 0, dmg: 65, life: 1 }, 1 / 60);
    // off the chase: nothing of the kind
    GS.RUN.chase = null;
    out.offChase = chaseShootDown({ x: 290, y: 0, vx: 1500, vy: 0, dmg: 65, life: 1 }, 1 / 60);
    return out;
  })()`);
  await pg.close();
  check(
    o.tyreRounds === 2 && o.signRounds === 4,
    `rounds to bring them down: a tyre ${o.tyreRounds}, the sign ${o.signRounds}`
  );
  check(
    !o.stuck && o.truck === 100 && o.downed === 2,
    `shot down: nothing reaches the truck, no sign stuck in the road: ${JSON.stringify(o)}`
  );
  check(!o.wide && !o.offChase, `a wide round, and rounds off the chase, pass them by: ${o.wide} ${o.offChase}`);
  check(!errs.length, errs.join('; '));
  return `a tyre in ${o.tyreRounds} rounds, the sign in ${o.signRounds}`;
}
