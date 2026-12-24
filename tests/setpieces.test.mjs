/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Each place's own moment has to happen where and when it should: the quarry's dead come up out of the pit, the
// bridge's horde comes from both ends of Route 9, the Fire Chief pulls up at the motel's fire station in Engine 4, and on the
// last night the hospital's wards empty and Patient Zero comes out of the front door. From their second rush on, some of
// the quarry's climb over the pit's edge by you, and Hollow Hill's get up out of the graves on every side: each shown at
// least a second before, never right on top of you, and no more of them than the night had (game/ways-up.js).
import { openGame, check } from './lib/harness.mjs';

export const name = 'set pieces: each place does its own thing';
const fr = `update(1/60); tickWorld(1/60); updateCamera(1/60); if (GS.state==='levelup') { GS.state='play'; $('levelup').hidden=true; } GS.P.hp = S.maxHp;`;
const at = (id, d, stop, night, px, py) => `initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null;
  GS.RUN.journey = true; GS.RUN.layout = '${id}'; GS.RUN.district = '${d}'; GS.RUN.stop = ${stop}; newRun(); GS.state = 'play'; GS.enemies.length = 0; GS.queue = [];
  GS.P.x = ${px} * TILE; GS.P.y = ${py} * TILE; GS.wave = ${night} - 1; GS.nightDone = false; GS.interT = 99; startWave();`;
const born = test => `const seen = new Set(); let n = 0, hit = 0;
  const look = () => { for (const e of GS.enemies) if (!seen.has(e.id)) { seen.add(e.id); n++; const tx = e.x / TILE, ty = e.y / TILE; if (${test}) hit++; } };`;
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  // the quarry: where each lot comes out is settled one at a time (pitSpot), and near half of them come up out of the pit,
  // up the ramp or from its floor. (Five nights of it: a dozen or so lots a night is too few to tell)
  const q = { lots: 0, pit: 0, off: 0, came: 0 };
  for (let k = 0; k < 5; k++) {
    const r =
      await ev(`(() => { ${at('quarry', 'highway', 4, 9, 30, 30)} const r = { lots: 0, pit: 0, off: 0, came: 0 }, p0 = pitSpot, spots = [], met = new Set();
      pitSpot = function (d) { const s = p0(d); r.lots++; if (s) { r.pit++; spots.push(s); const tx = s[0] / TILE, ty = s[1] / TILE; if (!(tx > 9 && tx < 51 && ty > 32.9)) r.off++; } return s; };
      for (let i = 0; i < 60 * 40; i++) { ${fr} for (const s of spots) if (!met.has(s) && GS.enemies.some(e => Math.hypot(e.x - s[0], e.y - s[1]) < 60)) met.add(s); }
      pitSpot = p0; r.came = met.size; return r; })()`);
    for (const m in q) q[m] += r[m];
  }
  check(
    q.lots > 30 && q.pit / q.lots > 0.25 && !q.off && q.came >= q.pit * 0.9,
    `quarry: they should come up out of the pit, up the ramp or from its floor: ${JSON.stringify(q)}`
  );
  const br = await ev(`(() => { ${at('bridge', 'highway', 5, 11, 30, 30)}
    for (let i = 0; i < 60 * 30 && !(GS.horde && GS.horde.ents); i++) { ${fr} }
    const H = GS.horde; return H && { bridge: !!H.bridge, ents: (H.ents || []).map(e => Math.round(e[0] / TILE)) }; })()`);
  check(
    br && br.bridge && br.ents.length === 2 && br.ents[0] < 8 && br.ents[1] > 52,
    `bridge: horde from ${JSON.stringify(br)}`
  );
  const mo = await ev(`(() => { ${at('motel', 'highway', 3, 8, 30, 22)}
    for (let i = 0; i < 60 * 12 && !GS.boss; i++) { ${fr} } const e = GS.boss; return e && { bt: e.btype, x: e.x / TILE, y: e.y / TILE }; })()`);
  // (his engine pulls up within two tiles of the station's door, and he climbs down out of its cab, 47 px from its middle)
  check(
    mo && mo.bt === 'chief' && Math.abs(mo.x - 36.5) < 3.2 && Math.abs(mo.y - 35.4) < 3.2,
    `motel: the Chief came from ${JSON.stringify(mo)}`
  );
  const ho =
    await ev(`(() => { ${at('hospital', 'cemetery', 7, 15, 30, 33)} ${born('tx > 12 && tx < 47 && ty > 8 && ty < 22')}
    let boss = null;
    for (let i = 0; i < 60 * 14; i++) { ${fr} look(); if (GS.boss && !boss) boss = { bt: GS.boss.btype, x: GS.boss.x / TILE, y: GS.boss.y / TILE }; } return { n, hit, boss }; })()`);
  check(ho.hit >= 10, `hospital: only ${ho.hit} came out of the wards`);
  check(
    ho.boss && ho.boss.bt === 'pz' && Math.abs(ho.boss.x - 29.5) < 3 && Math.abs(ho.boss.y - 22.8) < 3,
    `hospital: Patient Zero came from ${JSON.stringify(ho.boss)}`
  );
  await pg.close();
  const ways = {};
  for (const [id, d, stop, night, px, py] of [
    ['quarry', 'highway', 4, 9, 20, 30],
    ['hill', 'cemetery', 6, 14, 22, 24],
  ]) {
    const g = await openGame(b, { noFrames: true }); // (a game of its own: what the last night left to come would land in this one)
    ways[id] = await g.ev(`(() => { ${at(id, d, stop, night, px, py)} let X0 = ${px} * TILE, Y0 = ${py} * TILE;
      // (Hollow Hill's graves are dug anew each time, and that spot can be in the chapel, with none near: stand where there are some round you)
      if ('${id}' === 'hill') { const gr = []; for (let i = 0; i < MW * MH; i++) if (ttype[i] === 8) gr.push([(i % MW + 0.5) * TILE, (Math.floor(i / MW) + 1) * TILE + 6]);
        let best = 1e9; for (let y = 6; y < MH - 6; y++) for (let x = 6; x < MW - 6; x++) { const X = (x + 0.5) * TILE, Y = (y + 0.5) * TILE, D = Math.hypot(x - ${px}, y - ${py});
          if (D < best && !blockPt(X, Y) && reachPt(X, Y) && gr.filter(q => { const d = Math.hypot(q[0] - X, q[1] - Y); return d > WAY.far[0] * GK && d < WAY.wide * GK; }).length >= 8) { best = D; X0 = X; Y0 = Y; } } }
      const c0 = cameUp, w0 = wayUp, o = { n: 0, near: 1e9, soon: 1e9, first: 1e9, sides: [0, 0, 0, 0], off: 0, before: 0, open: 0 };
      if (!GS.RUN.sg || !ownWay()) return { none: GS.RUN.sig };
      wayUp = function (SG, n, r) { const u = w0(SG, n, r); if (u) { if (u.length !== n) o.off += 99; for (const q of u) { q.t0 = GS.time; if (SG.i < 1) o.before++; } } return u; };
      cameUp = function (e, q) { o.n++; o.near = Math.min(o.near, Math.hypot(q.x - o.px, q.y - o.py)); o.soon = Math.min(o.soon, GS.time - q.t0); const ty = q.y / TILE; if (q.way === 'rim' ? !(ty > 35 && ty < 39.5) : ttype[q.s.i] !== 8) o.off++; o.sides[Math.floor(((Math.atan2(q.y - GS.P.y, q.x - GS.P.x) + Math.PI) / (Math.PI * 2)) * 4) % 4]++; return c0(e, q); };
      for (let i = 0; i < 60 * 130 && !GS.nightDone && o.n < 40; i++) { o.px = GS.P.x; o.py = GS.P.y; GS.P.x = X0; GS.P.y = Y0; ${fr} if (i % 90 === 0) for (const e of GS.enemies.slice()) if (Math.hypot(e.x - GS.P.x, e.y - GS.P.y) < 90) killEnemy(e, 999, 'bolt'); if (i % 600 === 599) for (const e of GS.enemies.slice()) killEnemy(e, 999, 'bolt'); }
      o.open = (GS.burst || []).length; cameUp = c0; wayUp = w0; return o; })()`);
    await g.pg.close();
    check(!g.errs.length, 'page errors: ' + g.errs.join(' | '));
  }
  for (const [id, o] of Object.entries(ways)) {
    check(!(o.none && id === 'hill'), `hill: a ${o.none} drawn on the graves' own night`);
    if (o.none) continue; // (a siege drawn that night: no rushes)
    check(o.n >= 4, `${id}: only ${o.n} came up its own way ${JSON.stringify(o)}`);
    check(!o.off, `${id}: ${o.off} came up somewhere else`);
    check(!o.before, `${id}: ${o.before} came before their rush`);
    check(o.soon >= 1, `${id}: one came ${o.soon.toFixed(2)} s after its warning`);
    check(o.near > 60, `${id}: one came up ${Math.round(o.near)} px from you`);
  }
  if (!ways.hill.none) {
    check(ways.hill.sides.filter(Boolean).length >= 2, `hill: from one side only (${ways.hill.sides})`);
    check(ways.hill.open > 2, 'hill: the graves should stay open');
  }
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `out of the pit ${q.pit} lots of ${q.lots}, bridge both ends, Chief from the station, ${ho.hit} out of the wards, PZ out the front door; over the quarry's edge ${ways.quarry.n}, out of the graves ${ways.hill.n} (${ways.hill.sides})`;
}
