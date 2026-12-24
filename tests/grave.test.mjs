/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The Gravekeeper's own fight (actors/grave-pits.js): open graves dug as his night falls, out of sight. Seeing, he goes
// round them; blind (the lantern smashed) he walks at the gunfire and into one, is hit harder down there, keeps to
// it through a turn of the fight, and hauls himself out; the grave caves in behind him.
import { openGame, check } from './lib/harness.mjs';

export const name = 'grave: the open graves, round them seeing, into one blind';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; GS.meta.bossSeen = { grave: 1 }; begin(); GS.RUN.district = 'cemetery'; newRun(); GS.state = 'play'; __god(); GS.RUN.tut = null;
    const P = GS.P, st = n => { for (let i = 0; i < n; i++) { if (GS.state === 'levelup') { GS.luOpenT = 0; choose(0); } if (GS.state === 'cine') cineSkip(); update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); P.hp = S.maxHp; if (GS.boss) { GS.queue = []; for (const e of GS.enemies) if (e !== GS.boss) e.dead = true; } } };
    const out = {};
    GS.wave = 12; GS.queue = []; GS.enemies.length = 0; GS.interT = 99; startWave();
    out.pits = GS.pits.length;
    out.solid = GS.pits.every(p => p.tiles.every(i => grid[i] === 1 && ttype[i] === 11));
    for (let i = 0; i < 1500 && (!GS.boss || GS.state === 'cine'); i++) st(1);
    const q = GS.boss; if (!q || q.btype !== 'grave') return { err: 'no Gravekeeper: ' + (q && q.btype) };
    for (let i = 0; i < 600 && (q.emerge < 1 || q.st !== 'move'); i++) st(1);
    const p = GS.pits[0];
    const quiet = () => { q.mortT = q.hkT = q.k2T = q.tailT = q.knT = 99; q.busyT = 0; };
    const inside = () => Math.abs(q.x - p.x) < TILE / 2 && Math.abs(q.y - p.y) < TILE;
    // seeing: you across the grave from it, it comes for you, and round
    P.x = p.x; P.y = p.y + 3 * TILE; q.x = p.x + 4; q.y = p.y - 4 * TILE; q.st = 'move'; q.recT = 0; quiet();
    let was = 0;
    for (let i = 0; i < 60 * 6; i++) { st(1); quiet(); P.x = p.x; P.y = p.y + 3 * TILE; if (inside()) was++; if (q.st === 'pit') break; }
    out.seeing = q.st; out.wasIn = was;
    // blind: it walks at your gunfire, into the grave
    q.x = p.x + 4; q.y = p.y - 4 * TILE; q.st = 'move'; quiet();
    breakLantern(q); q.stunT = 0; q.burn = 0; q.blindT = 30;
    let t = 0;
    for (; t < 60 * 8 && q.st !== 'pit'; t++) { st(1); quiet(); q.burn = 0; P.x = p.x; P.y = p.y + 3 * TILE; makeNoise(P.x, P.y, 900, true); }
    out.fell = q.st === 'pit'; out.fellT = +(t / 60).toFixed(1);
    st(30);
    out.sunk = q.z < -10;
    // hit harder down there
    { const hp = q.hp; hurtEnemy(q, 40, false, 0, 0, 0, 'bolt', q.x, q.y + 30); out.pitHit = hp - q.hp; }
    // a turn of the fight while in it: still in it
    q.hp = q.maxHp * 0.6; st(10); out.turn = q.st;
    for (let i = 0; i < 60 * 8 && q.st === 'pit'; i++) st(1);
    out.out = q.st !== 'pit'; out.z = q.z; out.filled = p.filled; out.free = p.tiles.every(i => grid[i] === 0);
    // and on its feet, the same hit, not at an opening
    q.recT = q.stunT = 0; q.st = 'move'; q.face = q.a = Math.atan2(P.y - q.y, P.x - q.x);
    { const hp = q.hp; hurtEnemy(q, 40, false, 0, 0, 0, 'bolt', q.x + Math.cos(q.a) * 20, q.y + Math.sin(q.a) * 20); out.footHit = hp - q.hp; }
    // the headstone on his back: it takes your rounds until it breaks, and then his back is the weak side
    { const back = d => { const hp = q.hp; q.recT = q.stunT = 0; q.st = 'move'; hurtEnemy(q, d, false, 0, 0, 0, 'bolt', q.x - Math.cos(q.a) * 20, q.y - Math.sin(q.a) * 20); return hp - q.hp; };
      q.hp = q.maxHp * 0.6; q.slabGone = false; q.slab = undefined; out.slab1 = back(20); let n = 1; while (!q.slabGone && n < 400) { back(20); n++; } out.slabN = n; out.slabStun = q.stunT; out.slab2 = back(20); }
    // kept off, seeing: he goes under the hill and comes up by a grave near you; nothing hits him down there, and he's open after
    { q.hp = q.maxHp; q.blindT = 0; q.recT = q.stunT = 0; q.st = 'move'; q.z = 0; let g = null;
      for (let k = 0; k < 6000 && !g; k++) { const x = rand(300, WW - 300), y = rand(300, WH - 300); if (blockPt(x, y) || !reachPt(x, y)) continue; P.x = x; P.y = y; const h = graveBy({ x: 0, y: 0 }); if (h && Math.hypot(h[0] - x, h[1] - y) > 40) g = h; }
      const px = P.x, py = P.y; for (let k = 0; k < 6000; k++) { const x = px + rand(-600, 600), y = py + rand(-600, 600); if (Math.hypot(x - px, y - py) > 420 && !blockPt(x, y) && reachPt(x, y)) { q.x = x; q.y = y; break; } }
      quiet(); q.dvT = 0; q.dvF = 0; let from = null, under = 0, hurt = 0, warned = false, t0 = 0;
      for (let i = 0; i < 60 * 12; i++) { st(1); q.mortT = q.hkT = q.k2T = q.tailT = q.knT = 99; if (q.st !== 'delve') { q.busyT = Math.min(q.busyT, 0); } P.x = px; P.y = py; if (q.st === 'delve' && !from) from = [q.x, q.y];
        if (q.under) { under++; const hp = q.hp; hurtEnemy(q, 500, false, 1, 0); hurt += hp - q.hp; if (GS.warns.length) warned = true; } if (from && q.st !== 'delve') { t0 = i; break; } }
      out.delve = !!from; out.under = +(under / 60).toFixed(1); out.uHurt = hurt; out.warned = warned; out.by = Math.round(Math.hypot(q.x - px, q.y - py)); out.dz = q.z; out.openT = q.recT; const hp = q.hp; hurtEnemy(q, 40, false, 1, 0); out.after = hp - q.hp; }
    return out; })()`);
  await pg.close();
  check(
    o.slabN > 3 && o.slabN < 200 && o.slabStun > 1 && o.slab2 > o.slab1 * 2,
    `the headstone should guard his back till it breaks: ${o.slab1} a round, ${o.slabN} rounds, then ${o.slab2} (stun ${o.slabStun})`
  );
  check(!o.err, o.err);
  check(
    o.delve && o.under > 0.6 && !o.uHurt && o.warned && o.by < 170 && o.dz === 0 && o.openT > 0.6 && o.after > 0,
    'kept off, he should go under the hill and come up by you: ' + JSON.stringify(o)
  );
  check(
    o.pits === 3 && o.solid,
    `three open graves should be dug as its night falls, and not walkable: ${o.pits}, solid ${o.solid}`
  );
  check(
    o.seeing !== 'pit' && o.wasIn === 0,
    `seeing, it should go round an open grave: ${o.seeing}, ${o.wasIn} frames in it`
  );
  check(
    o.fell && o.sunk,
    `blind, it should walk at the gunfire into the grave: fell ${o.fell} (${o.fellT} s), sunk ${o.sunk}`
  );
  check(o.turn === 'pit', `a turn of the fight should leave it in the grave: ${o.turn}`);
  check(
    o.pitHit > o.footHit * 1.4,
    `down in the grave it should be hit harder: ${o.pitHit?.toFixed(1)} against ${o.footHit?.toFixed(1)} on its feet`
  );
  check(
    o.out && o.z === 0 && o.filled && o.free,
    `it should haul itself out and the grave cave in: ${JSON.stringify(o)}`
  );
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `3 graves; went round it seeing; blind, in after ${o.fellT} s; hit ${(o.pitHit / o.footHit).toFixed(1)}× down there; out, and it caved in`;
}
