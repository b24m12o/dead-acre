/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The Gravekeeper's own fight (actors/grave-pits.js): open graves dug as his night falls, out of sight. Seeing, he goes
// round them; blind (the lantern smashed) he walks at the gunfire and into one, is hit harder down there, keeps to
// it through a turn of the fight, and hauls himself out; the grave caves in behind him. Kept off, he hunts you under the
// hill; led across an open grave, he breaks out into it. The stones on the hill are all there in 3D, stand where they
// block, and the one he throws stays where it lands.
import { openGame, check } from './lib/harness.mjs';

export const name = 'grave: the open graves, round them seeing, into one blind';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  for (let i = 0; i < 200 && !(await ev('fig3dOn() && !!FIG.models')); i++) await pg.waitForTimeout(250);
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; GS.meta.bossSeen = { grave: 1 }; begin(); GS.RUN.district = 'cemetery'; newRun(); GS.state = 'play'; __god(); GS.RUN.tut = null;
    const P = GS.P, st = n => { for (let i = 0; i < n; i++) { if (GS.state === 'levelup') { GS.luOpenT = 0; choose(0); } if (GS.state === 'cine') cineSkip(); update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); P.hp = S.maxHp; if (GS.boss) { GS.queue = []; for (const e of GS.enemies) if (e !== GS.boss) e.dead = true; } } };
    const out = {};
    GS.wave = 12; GS.queue = []; GS.enemies.length = 0; GS.interT = 99; startWave();
    out.pits = GS.pits.length;
    out.solid = GS.pits.every(p => p.tiles.every(i => grid[i] === 1 && ttype[i] === 11));
    // the stones: each kind has its mesh and its shadow's, no kerb is left round a plot dug open
    out.stones = [0, 1, 2, 3, 4, 5, 6, 7, 'kerb'].filter(k => FIG.models['st_grave' + k] && FIG.models['st_grave' + k + '@1']).length;
    out.kerbs = GS.pits.filter(p => stoneAt(p.tiles[0] - MW).kerb).length;
    { const i = ttype.findIndex(t => t === 8); P.x = ((i % MW) + 0.5) * TILE; P.y = (((i / MW) | 0) + 1.6) * TILE; updateCamera(9); out.blocks = grid[i]; render(); out.gl = gl.getError(); }
    { const L = GS.lying.length; stoneDown({ gk: 1, tx: P.x + 60, ty: P.y, x0: P.x - 60, y0: P.y }); render(); out.lies = GS.lying.length - L; out.gl2 = gl.getError(); }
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
    // kept off, seeing: he goes under the hill and hunts you by your feet, wherever you walk; nothing hits him down
    // there, the ground cracks before he's out of it, close by you, and he's open after
    const hunt = (walk, n) => {
      q.hp = q.maxHp; q.blindT = 0; q.recT = q.stunT = 0; q.st = 'move'; q.z = 0; q.dvN = 0; quiet(); q.dvT = 0; q.dvF = 9;
      const r = { went: false, under: 0, hurt: 0, warn: 0, by: 1e9, open: 0, end: '' }; let up = 0;
      for (let i = 0; i < 60 * n; i++) { st(1); q.mortT = q.hkT = q.k2T = q.tailT = q.knT = 99; walk(i); if (q.st === 'delve') { r.went = true; if (q.dv.up && !up) { up = GS.time; r.by = Math.round(Math.hypot(q.dv.x - P.x, q.dv.y - P.y)); r.warned = GS.warns.some(w => w.k === 'dead'); } }
        if (q.under) { r.under += 1 / 60; const hp = q.hp; hurtEnemy(q, 500, false, 1, 0); r.hurt += hp - q.hp; } if (r.went && q.st !== 'delve') { r.warn = up ? GS.time - up : 0; r.open = q.recT; r.end = q.st; r.z = q.z; break; } }
      const hp = q.hp; hurtEnemy(q, 40, false, 1, 0); r.after = hp - q.hp; return r; };
    { let L = null; // open ground to walk down, him a way off behind
      for (let k = 0; k < 40000 && !L; k++) { const x = rand(400, WW - 1000), y = rand(400, WH - 400); let ok = true; for (let d = -360; d <= 420 && ok; d += 20) if (!freeAround(x + d, y, 22) || GS.pits.some(p => !p.filled && Math.hypot(p.x - x - d, p.y - y) < 130)) ok = false; if (ok) L = [x, y]; }
      if (!L) return { err: 'no open ground' };
      P.x = L[0]; P.y = L[1]; q.x = L[0] - 330; q.y = L[1]; out.hunt = hunt(i => { P.x = Math.min(L[0] + 400, P.x + 80 / 60); P.y = L[1]; }, 12); }
    // led across an open grave, he breaks out into it, stuck
    { const g = GS.pits.find(p => !p.filled); P.x = g.x + 110; P.y = g.y; q.x = g.x - 200; q.y = g.y; out.led = hunt(() => { P.x = g.x + 110; P.y = g.y; }, 8); }
    return out; })()`);
  await pg.close();
  check(
    o.slabN > 3 && o.slabN < 200 && o.slabStun > 1 && o.slab2 > o.slab1 * 2,
    `the headstone should guard his back till it breaks: ${o.slab1} a round, ${o.slabN} rounds, then ${o.slab2} (stun ${o.slabStun})`
  );
  check(!o.err, o.err);
  check(o.stones === 9, `all eight stones and the kerb should have their meshes: ${o.stones}`);
  check(o.kerbs === 0, `no kerb should be left round an open grave: ${o.kerbs}`);
  check(o.blocks === 1 && !o.gl && !o.gl2, `a stone should block, and draw cleanly: ${o.blocks}, ${o.gl}, ${o.gl2}`);
  check(o.lies === 1, `a thrown stone should lie where it came down: ${o.lies}`);
  check(
    o.hunt.went &&
      o.hunt.under > 0.6 &&
      !o.hunt.hurt &&
      o.hunt.warned &&
      o.hunt.warn > 0.6 &&
      o.hunt.by < 70 &&
      o.hunt.z === 0 &&
      o.hunt.open > 0.6 &&
      o.hunt.after > 0,
    'kept off, he should go under the hill, follow you and come up by your feet: ' + JSON.stringify(o.hunt)
  );
  check(
    o.led.went && o.led.end === 'pit',
    'under the hill, led across an open grave, he should break out into it: ' + JSON.stringify(o.led)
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
