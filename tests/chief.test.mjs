/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The Fire Chief's own fight (actors/chief-moves.js): a house is no hiding place from it, it takes the wall down and
// comes through; kept off, it burns a line of fire down each side of you and comes between
// them; from its first turn its engine burns and the blaze creeps; and Engine 4 going up beside it throws it down. It always comes in Engine 4, out of its cab's open door.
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
    // (stepped by hand till it's out of the cab: it must start beside the engine, not in it or on top of it)
    let q0 = null;
    for (let i = 0; i < 1500 && !q0; i++) {
      if (GS.state === 'cine') { update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); } else st(1);
      q0 = GS.enemies.find(e => e.type === 'queen');
    }
    { const T = (GS.vehIn && GS.vehIn[0]) || engineOf(); if (T && q0) { out.side = Math.round(Math.abs(-(q0.x - T.x) * Math.sin(T.a) + (q0.y - T.y) * Math.cos(T.a))); out.along = Math.round((q0.x - T.x) * Math.cos(T.a) + (q0.y - T.y) * Math.sin(T.a)); out.cabDoor = +Math.max(...(T.door || [0])).toFixed(2); } }
    for (let i = 0; i < 1500 && (!GS.boss || GS.state === 'cine'); i++) st(1);
    out.engine = !!engineOf();
    const q = GS.boss; if (!q || q.btype !== 'chief') return { err: 'no Chief: ' + (q && q.btype) };
    for (const e of GS.enemies) if (e !== q) e.dead = true;
    // you in a house, it outside: through the wall
    // a closed house, and open street 2.6 blocks out from one of its sides for it to stand in
    let H = null, at = null;
    for (const o of houses) {
      if (o.open || o.w < 4 || o.h < 4 || o.style === 'crypt' || o.x < 6 || o.y < 6 || o.x + o.w > MW - 6 || o.y + o.h > MH - 6) continue;
      const cx = (o.x + o.w / 2) * TILE, cy = (o.y + o.h / 2) * TILE;
      if (blockPt(cx, cy)) continue;
      at = [[cx, o.y * TILE - 2.6 * TILE], [cx, (o.y + o.h) * TILE + 2.6 * TILE], [o.x * TILE - 2.6 * TILE, cy], [(o.x + o.w) * TILE + 2.6 * TILE, cy]].find(([x, y]) => freeAround(x, y, 30));
      if (at) { H = o; break; }
    }
    if (!H) return { err: 'no house to hide in' };
    GS.P.x = (H.x + H.w / 2) * TILE; GS.P.y = (H.y + H.h / 2) * TILE;
    q.x = at[0]; q.y = at[1]; q.st = 'move'; q.busyT = q.recT = 0;
    const walls = () => ttype.filter(t => t === 5).length, w0 = walls();
    let t = 0;
    const inside = () => q.x > H.x * TILE && q.x < (H.x + H.w) * TILE && q.y > H.y * TILE && q.y < (H.y + H.h) * TILE;
    for (; t < 60 * 20 && walls() === w0 && !inside(); t++) { st(1); for (const e of GS.enemies) if (e !== q && !e.dead) e.dead = true; }
    out.broke = w0 - walls(); out.breakT = +(t / 60).toFixed(1); out.door = out.broke === 0 && inside(); // (or in at the door: it doesn't stop for a door)
    out.at = [Math.round(q.x / TILE), Math.round(q.y / TILE), H.x, H.y, H.w, H.h, q.st, !!q.br, Math.round(GS.P.x / TILE), Math.round(GS.P.y / TILE)].join(',');
    // kept off in the open: a line of fire down each side of you, and it comes between them
    {
      let ok = null;
      for (let k = 0; k < 20000 && !ok; k++) {
        const x = rand(10, MW - 10) * TILE, y = rand(10, MH - 10) * TILE, a = rand(0, TAU), c = Math.cos(a), s = Math.sin(a);
        ok = [x, y, c, s];
        for (let d = 0; d <= 760 * GK && ok; d += 12) for (const v of [-165, 0, 165]) if (!freeAround(x + c * d - s * v * GK, y + s * d + c * v * GK, 26)) { ok = null; break; }
      }
      if (!ok) return { err: 'no open street' };
      const [x, y, c, s] = ok, P = GS.P;
      GS.firePools.length = 0; q.x = x; q.y = y; q.st = 'move'; q.busyT = q.recT = q.stunT = 0; q.br = null; q.hp = q.maxHp; q.lnT = 0;
      P.x = x + c * 600 * GK; P.y = y + s * 600 * GK; P.vx = P.vy = 0; q.los = true;
      const px = P.x, py = P.y; let lined = false, near = 1e9, L = 0, R = 0;
      for (let i = 0; i < 60 * 9 && !(lined && q.st === 'move' && near < 260); i++) {
        q.mortT = q.extT = q.tailT = 99; if (!lined) q.rushT = 99;
        st(1); P.x = px; P.y = py; if (q.act === 'line' && q.st === 'act') lined = true;
        for (const e of GS.enemies) if (e !== q) e.dead = true;
        near = Math.min(near, Math.hypot(q.x - px, q.y - py) / GK);
        for (const f of GS.firePools) if (f.line && !f.seen) { f.seen = 1; const v = -(f.x - x) * s + (f.y - y) * c, u = (f.x - x) * c + (f.y - y) * s; if (u > 400 * GK) v < -60 * GK ? L++ : v > 60 * GK ? R++ : 0; }
      }
      out.line = lined; out.lineL = L; out.lineR = R; out.lineNear = Math.round(near); GS.firePools.length = 0;
    }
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
  check(
    o.side >= 20 && o.along >= 34 && o.along <= 56 && o.cabDoor > 0.5,
    `it should be first seen in the cab's open doorway (out past the cab's side, 20, between 34 and 56 along it), not in or on top of the engine: ${o.side} px out, ${o.along} along, the door ${o.cabDoor} open`
  );
  check(
    o.broke >= 1 || o.door, // (one block is a way in for him too: where his swing lands on the end of a wall)
    `hidden in a house, it should take the wall down: ${o.broke} wall blocks down in ${o.breakT} s (it at, the house, you: ${o.at})`
  );
  check(
    o.line && o.lineL >= 3 && o.lineR >= 3 && o.lineNear < 260,
    `kept off, it should burn a line down each side of you and come to you between them: ${o.line}, ${o.lineL} and ${o.lineR} patches, as near as ${o.lineNear}`
  );
  check(
    o.burns && o.blaze >= 3,
    `at its first turn Engine 4 should burn and the blaze spread: burning ${o.burns}, ${o.blaze} patches`
  );
  check(
    o.stun && o.took >= 0.06,
    `Engine 4 going up beside it should throw it down: stunned ${o.stun}, took ${o.took}`
  );
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `in Engine 4; ${o.door ? 'in at the door' : `through the wall (${o.broke} blocks)`} in ${o.breakT} s; ${o.blaze} patches burning; the blast took ${Math.round(o.took * 100)}%`;
}
