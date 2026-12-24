/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The fuel tanker (src/world/fuel.js), which has nothing written over it: a round through the tank lets fuel out and the
// pool under it grows, one through the cab doesn't; it catches, its pool with it, and goes up; the crosshair knows it
// for something to shoot, and bare street for nothing. On a horde's night the radio says what it's good for, once.
import { openGame, check } from './lib/harness.mjs';

export const name = 'the fuel tanker: it leaks, it burns, and the crosshair knows it';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = JSON.parse(
    await ev(String.raw`(() => {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null;
    const out = {};
    Object.assign(GS.RUN, { journey: true, hm: false, layout: 'gas', district: 'highway', stop: STOPS.findIndex(s => s.id === 'gas') });
    newRun(); GS.state = 'play'; GS.wave = 6; GS.nightLive = true; GS.nightDone = false; GS.enemies.length = 0; GS.queue = Array(60).fill('skitter'); GS.RUN.sg = null; S.maxHp = GS.P.hp = 1e6;
    const c = tanker(); out.is = !!c && c.tanker;
    const go = s => { for (let i = 0; i < s * 60; i++) { GS.spawnT = 1e9; GS.P.x = c.x + 200; GS.P.y = c.y + 160; GS.P.vx = GS.P.vy = 0; update(1 / 60); tickWorld(1 / 60); } };
    const at = (u, v) => [c.x + u * Math.cos(c.a) - v * Math.sin(c.a), c.y + u * Math.sin(c.a) + v * Math.cos(c.a)];
    const shoot = (u, v, d) => { const [x, y] = at(u, v); hitCar(Math.floor(c.x / TILE), Math.floor(c.y / TILE), d, x, y); };
    go(0.5); const f0 = c.fuel; shoot(44, 4, 5); go(2); out.cab = c.fuel - f0; shoot(-20, 8, 5); shoot(-5, 8, 5); go(4); out.leak = c.fuel - f0;
    out.aim = [aimedThing(c.x, c.y - 6), aimedThing(c.x + 160, c.y + 130)];
    GS.firePools.length = 0; damageCar(c, c.hp - c.max * 0.29); go(0.2); out.pools = GS.firePools.length; go(6); out.dead = c.dead; out.gone = aimedThing(c.x, c.y - 6);
    return JSON.stringify(out); })()`)
  );
  await pg.close();
  const s = JSON.stringify(o);
  check(o.is && o.cab === 0 && o.leak > 0.05, 'what runs out: ' + s);
  check(o.aim[0] === true && o.aim[1] === false && o.gone === false, 'the crosshair: ' + s);
  check(o.pools >= 1 && o.dead, 'and up it goes: ' + s);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `the pool ${(o.leak * 100).toFixed(0)}% in 4 s from two holes`;
}
