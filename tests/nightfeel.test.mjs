/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The ordinary night's pressure. Backing off with nothing near (the director's cruising), the next lot comes up out
// of sight where you're heading, not anywhere round you; standing, or with the fight on you, it's anywhere as before.
// And on the ride, only one of the dead hanging on near where you stand can claw at you: the rest hang on along the
// side, there to be shot.
import { openGame, check } from './lib/harness.mjs';

export const name = 'night feel: the next lot where you are heading; climbers only claw within reach';
export async function run(b) {
  const out = {};
  {
    const { pg, errs, ev } = await openGame(b, { noFrames: true });
    Object.assign(
      out,
      JSON.parse(
        await ev(`(() => {
      initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null; GS.RUN.journey = false; GS.RUN.district = 'town'; newRun(); GS.state = 'play'; __god();
      GS.wave = 6; GS.queue = []; GS.enemies.length = 0; GS.interT = 99; GS.RUN.nextSig = { w: 6, s: null }; startWave(); if (GS.RUN.sg) GS.RUN.sg.pair = null; // (a plain night: a random one may have no surges)
      for (let i = 0; i < 30; i++) { update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); }
      const P = GS.P, o = {};
      const cruise = () => { GS.dir.ph = 'build'; GS.dir.low = 10; };
      // moving east at full pace: where do they come from?
      cruise(); P.vx = S.speed; P.vy = 0; let n = 0, ahead = 0, seen = 0;
      for (let i = 0; i < 40; i++) { const s = aheadSpot(); if (!s) continue; n++; const a = Math.atan2(s[1] - P.y, s[0] - P.x); if (Math.abs(a) < 1.25) ahead++; if (s[0] > cam.x && s[0] < cam.x + viewW && s[1] > cam.y && s[1] < cam.y + viewH) seen++; }
      o.moving = { n, ahead, seen };
      P.vx = P.vy = 0; o.standing = aheadSpot();
      P.vx = S.speed; GS.dir.low = 0; o.notCruising = aheadSpot();
      return JSON.stringify({ ahead: o });
    })()`)
      )
    );
    if (errs.length) out.errs = errs;
    await pg.close();
  }
  {
    const { pg, errs, ev } = await openGame(b, { noFrames: true });
    Object.assign(
      out,
      JSON.parse(
        await ev(`(() => {
      initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null;
      const q = STOPS.findIndex(s => s.chase);
      GS.RUN.stop = q - 1; GS.wave = STOPS[q - 1].to; leaveStop('foot'); travelStep(); { const t = performance.now(); while (performance.now() - t < 650); }
      const fr = () => { if (GS.state === 'levelup') { GS.state = 'play'; $('levelup').hidden = true; } if (GS.state === 'cine') cineSkip(); update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); };
      GS.queue = []; GS.enemies.length = 0; GS.wave = STOPS[q].to; GS.nightLive = true; GS.nightDone = false; nightCleared();
      for (let i = 0; i < 60 * 3; i++) { GS.enemies.length = 0; fr(); }
      GS.truck = null; callTruck(true);
      for (let i = 0; i < 60 * 3; i++) { GS.enemies.length = 0; fr(); }
      { const W = wayOut(); GS.P.x = W.x; GS.P.y = W.y; }
      for (let i = 0; i < 60 * 8 && !GS.P.ride; i++) fr();
      if (!GS.P.ride) return JSON.stringify({ err: 'never aboard' });
      const o = { hits: 0, far: 0, maxD: 0, clingerS: 0 }, h0 = hurtPlayer;
      hurtPlayer = function (d, x, y, src) { if (src === 'a climber') { o.hits++; const dd = Math.hypot(x - GS.P.x, y - GS.P.y); o.maxD = Math.max(o.maxD, Math.round(dd)); if (dd > CLING.reach + 12) o.far++; } return h0.apply(this, arguments); };
      for (let i = 0; i < 60 * 30 && GS.P.ride; i++) { GS.P.hp = S.maxHp; fr(); o.clingerS += GS.enemies.filter(z => z.cling && !z.dead).length / 60; }
      o.clingerS = Math.round(o.clingerS); o.perS = +(o.hits / Math.max(1, o.clingerS)).toFixed(2);
      return JSON.stringify({ climb: o });
    })()`)
      )
    );
    if (errs.length) out.errs = (out.errs || []).concat(errs);
    await pg.close();
  }
  if (out.err) return check(false, out.err);
  const a = out.ahead,
    c = out.climb;
  check(
    a.moving.n >= 30 && a.moving.ahead >= a.moving.n * 0.9,
    `backing off, cruising: the next lot should come up ahead of you: ${JSON.stringify(a.moving)}`
  );
  check(a.moving.seen === 0, `out of sight: ${a.moving.seen} in view`);
  check(a.standing === null && a.notCruising === null, 'standing, or with the fight on you: anywhere, as before');
  check(c.hits > 0 && c.far === 0, `on the ride only climbers within reach should claw you: ${JSON.stringify(c)}`);
  check(c.perS < 0.7, `and not every one hanging on: ${c.perS} hits a climber-second`);
  check(!out.errs, 'page errors: ' + (out.errs || []).join(' | '));
  return `${a.moving.ahead}/${a.moving.n} ahead, none in view; climbers ${c.hits} hits in 30 s, all within reach, ${c.perS} a climber-second`;
}
