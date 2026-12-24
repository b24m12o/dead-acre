/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// A position that stops being a number (world/mend.js) doesn't stop the game: whoever it is stands where they last were
import { openGame, check } from './lib/harness.mjs';

export const name = 'mend: a body with a bad position is put back, and the game goes on';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.district = 'town'; newRun(); GS.state = 'play'; GS.RUN.tut = null;
    const P = GS.P, fr = n => { for (let i = 0; i < n; i++) { update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); P.hp = S.maxHp; } };
    const ok = Number.isFinite, out = {};
    const setups = {
      enemyX: e => { e.x = NaN; }, enemyGone: e => { e.x = undefined; }, enemyV: e => { e.vx = NaN; }, enemyKnock: e => { e.ky = NaN; },
      playerX: () => { P.x = NaN; }, playerV: () => { P.vy = NaN; }, view: () => { cam.x = NaN; },
    };
    for (const k in setups) {
      GS.enemies.length = 0; GS.queue = [];
      const spots = [spawnRing(300, 500), spawnRing(300, 500), spawnRing(300, 500)], L = spots.map(q => Object.assign(makeEnemy('skitter', q[0], q[1]), { emerge: 1, aw: 9 }));
      fr(5);
      const at = [L[0].x, L[0].y], you = [P.x, P.y];
      setups[k](L[0]);
      try { fr(30); } catch (x) { out[k] = String(x.message); continue; }
      const fine = [P, cam, ...L].every(q => ok(q.x) && ok(q.y));
      out[k] = !fine ? 'still bad' : Math.hypot(L[0].x - at[0], L[0].y - at[1]) > 120 || Math.hypot(P.x - you[0], P.y - you[1]) > 120 ? 'thrown across the map' : L.some(e => e.dead) ? 'gone' : 'ok';
    }
    return out; })()`);
  await pg.close();
  const wrong = Object.keys(o).filter(k => o[k] !== 'ok');
  check(Object.keys(o).length === 7 && !wrong.length, 'the game should carry on: ' + JSON.stringify(o));
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return Object.keys(o).length + ' kinds of bad position, all put right';
}
