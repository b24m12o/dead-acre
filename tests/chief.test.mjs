/* Dead Acre · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The Fire Chief's own fight (actors/chief-moves.js): a house is no hiding place from it, it takes the wall down and
// comes through; from its first turn its engine burns and the blaze creeps; and Engine 4 going up beside it throws it
// down. It always comes in Engine 4.
import { openGame, check } from './lib/harness.mjs';

export const name = 'chief: through walls, the blaze, Engine 4';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; GS.meta.bossSeen = { chief: 1 }; begin(); GS.RUN.journey = false; GS.RUN.district = 'town'; newRun(); GS.state = 'play'; __god(); GS.RUN.tut = null;
    const st = n => { for (let i = 0; i < n; i++) { if (GS.state === 'levelup') { GS.luOpenT = 0; choose(0); } if (GS.state === 'cine') cineSkip(); update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); GS.P.hp = S.maxHp; GS.queue = []; } };
    const out = {};
    // it comes in its engine
    GS.wave = 9; GS.queue = []; GS.enemies.length = 0; GS.interT = 99; startWave();
    for (let i = 0; i < 1500 && !GS.boss; i++) st(1);
    out.engine = !!engineOf();
    const q = GS.boss; if (!q || q.btype !== 'chief') return { err: 'no Chief: ' + (q && q.btype) };
    for (const e of GS.enemies) if (e !== q) e.dead = true;
    // you in a house, it outside: through the wall
    const H = houses.find(o => !o.open && o.w >= 5 && o.h >= 5 && o.style !== 'crypt' && o.x > 6 && o.y > 6 && o.x + o.w < MW - 6 && o.y + o.h < MH - 6 &&
      !blockPt((o.x + o.w / 2) * TILE, (o.y + o.h / 2) * TILE) && freeAround((o.x + o.w / 2) * TILE, o.y * TILE - 2.6 * TILE, 30));
    if (!H) return { err: 'no house to hide in' };
    GS.P.x = (H.x + H.w / 2) * TILE; GS.P.y = (H.y + H.h / 2) * TILE;
    q.x = GS.P.x; q.y = H.y * TILE - 2.6 * TILE; q.st = 'move'; q.busyT = q.recT = 0;
    const walls = () => ttype.filter(t => t === 5).length, w0 = walls();
    let t = 0;
    for (; t < 60 * 20 && walls() === w0; t++) { st(1); for (const e of GS.enemies) if (e !== q && !e.dead) e.dead = true; }
    out.broke = w0 - walls(); out.breakT = +(t / 60).toFixed(1);
    // its first turn: the engine burns, the blaze creeps
    q.hp = q.maxHp * 0.6; st(60 * 12);
    const T = engineOf();
    out.burns = !!(T && T.fire); out.blaze = GS.firePools.filter(p => p.chief).length;
    // the engine goes up beside it
    if (T) { q.x = T.x + 30 * GK; q.y = T.y + 50 * GK; q.stunT = 0; const hp = q.hp; T.hp = 1; st(30); out.stun = q.stunT > 0; out.took = +((hp - q.hp) / q.maxHp).toFixed(2); }
    return out; })()`);
  await pg.close();
  check(!o.err, o.err);
  check(o.engine, 'it should come in Engine 4');
  check(o.broke >= 2, `hidden in a house, it should take the wall down: ${o.broke} wall blocks down in ${o.breakT} s`);
  check(
    o.burns && o.blaze >= 3,
    `at its first turn Engine 4 should burn and the blaze spread: burning ${o.burns}, ${o.blaze} patches`
  );
  check(
    o.stun && o.took >= 0.06,
    `Engine 4 going up beside it should throw it down: stunned ${o.stun}, took ${o.took}`
  );
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `in Engine 4; through the wall (${o.broke} blocks) in ${o.breakT} s; ${o.blaze} patches burning; the blast took ${Math.round(o.took * 100)}%`;
}
