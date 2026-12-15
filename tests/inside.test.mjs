/* Dead Acre · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// A building's dawn (game/inside.js): the motel and the bridge tender's house stand locked through their nights, with
// nobody in them; their last dawn unlocks them with the dead shut in their rooms. Main Street has none (its pharmacy
// task was cut).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { openGame, check, ROOT } from './lib/harness.mjs';

const BOT = readFileSync(join(ROOT, 'tests/bot/bot.js'), 'utf8') + ';0'; // (its stick: __pad, __kmApply)

export const name = "inside: the motel and the tender's house, their nights shut and their dawns";
export async function run(b) {
  // Main Street: no building of its own
  let { pg, errs, ev } = await openGame(b, { noFrames: true });
  const main = await ev(
    `(() => { initAudio(); GS.meta.tutDone = true; begin(); return { inside: INSIDE && INSIDE.id, due: insideDue() }; })()`
  );
  await pg.close();
  check(!main.inside && !main.due, `Main Street should have no building task now: ${JSON.stringify(main)}`);
  // the Starlite Motel: its office locked through its nights; its dawn, a knocker in one of the eight rooms, the
  // master key on the clerk behind the front desk; found, they follow you, the rescue's done, and they join you
  ({ pg, errs, ev } = await openGame(b, { noFrames: true }));
  await ev(BOT);
  const m = await ev(`(() => { const out = {}; try {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null; GS.RUN.jobN = [];
    GS.RUN.stop = 2; GS.wave = 7; leaveStop('foot'); travelStep(); { const t = performance.now(); while (performance.now() - t < 650); } 
    const I = INSIDE; if (!I || I.id !== 'motel') return { err: 'no motel building: ' + (I && I.id) + ' at ' + GS.RUN.layout };
    const P = GS.P, fr = n => { for (let i = 0; i < n; i++) { update(1 / 60); tickWorld(1 / 60); P.hp = S.maxHp; P.inv = 9; if (GS.state === 'levelup') { GS.state = 'play'; $('levelup').hidden = true; } } };
    const room = id => I.rooms.find(r => r.id === id), mid = id => { const r = room(id); return [(r.x + r.w / 2) * TILE, (r.y + r.h / 2) * TILE]; };
    const go = (x, y, n = 20) => { P.x = x; P.y = y; fr(n); };
    const kill = e => { e.hp = 0; killEnemy(e, 0, 'test'); };
    out.rooms = I.rooms.length; out.furn = I.furn.length;
    out.keyed = GS.doors.filter(d => d.inside && d.key === 'master' && d.locked).length;
    const off = GS.doors.find(d => d.inside && d.locked && !d.key);
    GS.queue = []; for (const e of GS.enemies) e.dead = true; GS.enemies.length = 0;
    if (off) { go(off.x + off.nx * 70, off.y + off.ny * 70, 10); for (let i = 0; i < 60 * 3; i++) { __pad.lx = 0; __pad.ly = -Math.sign(off.ny || 1); __pad.fire = false; __kmApply(); fr(1); } __pad.ly = 0; __kmApply(); out.offShut = off.locked && off.open < 0.05; }
    GS.wave = 8; GS.nightLive = true; GS.nightDone = false; GS.queue = []; nightCleared();
    for (let i = 0; i < 60 * 6 && !GS.inside; i++) { fr(1); GS.queue = []; }
    const G = GS.inside; if (!G) return Object.assign(out, { err: 'the dawn never opened the motel' });
    out.knock = G.knock; out.surv = !!(GS.obj && GS.obj.type === 'rescue' && GS.obj.inside);
    out.offOpen = !off.locked; out.stillKeyed = GS.doors.filter(d => d.inside && d.key === 'master' && d.locked).length;
    out.clerk = GS.enemies.filter(e => !e.dead && e.keys && e.lurk).length;
    out.dead = GS.enemies.filter(e => !e.dead && e.room).length;
    // the knocks: from the knocker's room, now and then
    { let kn = 0, last = G.knT; go(...mid(G.knock).map((v, i) => v + (i ? 160 : 0)), 2); for (let i = 0; i < 60 * 11; i++) { fr(1); if (G.knT > last + 1) kn++; last = G.knT; } out.knocks = kn; }
    // a room's door won't give without the key, and the dead in the rooms stay in them
    const kd = GS.doors.find(d => d.inside && d.room === G.knock);
    go(kd.x + kd.nx * 40 * Math.sign(kd.ny || 1), kd.y + 40 * Math.sign(kd.ny || 1), 30); out.heldShut = kd.open < 0.05;
    // the clerk behind the desk: down, the master key out of his vest
    for (const e of GS.enemies.filter(e => !e.dead && !e.keys)) kill(e);
    const cl = GS.enemies.find(e => !e.dead && e.keys); if (cl) kill(cl);
    const k = G.loose.find(o => o.k === 'master'); if (k) go(k.x, k.y, 6); out.master = !!G.have.master;
    fr(10); out.unlocked = GS.doors.filter(d => d.inside && d.key === 'master' && !d.locked).length;
    // to the knocker's door and in: they get up and follow
    const b0 = GS.buddies.length;
    go(kd.x, kd.y + 40, 30); go(kd.x, kd.y + 10, 30); out.doorOpen = kd.open > 0.5;
    const s = GS.obj.s; go(s.x, s.y + 20, 40);
    out.follow = GS.obj.state === 'follow'; out.done = G.done; out.ok = GS.obj.done && !GS.obj.failed;
    fr(60 * 6); out.road = !!GS.roadOut; out.joined = GS.buddies.length - b0;
    return out; } catch (e) { return { err: String(e.stack).slice(0, 400) }; } })()`);
  check(!m.err, (m.err || '') + ' ' + JSON.stringify(m));
  check(!errs.length, 'page errors: ' + errs.slice(0, 3).join(' | '));
  await pg.close();
  check(
    m.rooms === 9 && m.furn >= 20 && m.keyed === 9,
    `the motel: eight rooms and the office, furnished, the rooms on the master key (room 8 has two doors): ${JSON.stringify(m)}`
  );
  check(m.offShut, `the motel office stays locked through its nights: ${JSON.stringify(m)}`);
  check(
    m.knock && m.surv && m.offOpen && m.stillKeyed === 9 && m.clerk === 1 && m.dead >= 6,
    `its dawn: the office open, the rooms still locked, the knocker, the clerk, the dead in the rooms: ${JSON.stringify(m)}`
  );
  check(m.knocks >= 2, `the knocker should knock, now and then: ${JSON.stringify(m)}`);
  check(
    m.heldShut && m.master && m.unlocked === 9 && m.doorOpen,
    `a room holds without the master key, opens with it: ${JSON.stringify(m)}`
  );
  check(
    m.follow && m.done && m.ok && m.road && m.joined === 1,
    `found, they follow, the rescue is done, they join you, then the road out: ${JSON.stringify(m)}`
  );
  // the bridge tender's house: locked through its nights, its windows walls; its dawn knocks them out and boards them;
  // the tanker's diesel into the generator, which brings them; the call at the radio (kept when you step away to a
  // window); County hears, and the pilot will come straight in
  ({ pg, errs, ev } = await openGame(b, { noFrames: true }));
  await ev(BOT);
  const t = await ev(`(() => { const out = {}; try {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null; GS.RUN.jobN = [];
    GS.RUN.stop = 4; GS.wave = 10; leaveStop('foot'); travelStep(); { const t0 = performance.now(); while (performance.now() - t0 < 650); } 
    const I = INSIDE; if (!I || I.id !== 'tender') return { err: 'no tender house: ' + (I && I.id) + ' at ' + GS.RUN.layout };
    const P = GS.P, fr = n => { for (let i = 0; i < n; i++) { update(1 / 60); tickWorld(1 / 60); P.hp = S.maxHp; P.inv = 9; if (GS.state === 'levelup') { GS.state = 'play'; $('levelup').hidden = true; } } };
    const stand = (x, y, s) => { for (let i = 0; i < 60 * s; i++) { P.x = x; P.y = y; P.vx = P.vy = 0; fr(1); } };
    const kill = e => { e.hp = 0; killEnemy(e, 0, 'test'); };
    out.front = GS.doors.filter(d => d.inside && d.locked && !d.key).length;
    out.winWalls = I.windows.every(([x, y]) => grid[y * MW + x] === 1);
    GS.queue = []; for (const e of GS.enemies) e.dead = true; GS.enemies.length = 0;
    GS.wave = 12; GS.nightLive = true; GS.nightDone = false; GS.queue = []; nightCleared();
    for (let i = 0; i < 60 * 6 && !GS.inside; i++) { fr(1); GS.queue = []; }
    const G = GS.inside; if (!G) return Object.assign(out, { err: 'the dawn never opened the house' });
    out.unlocked = !GS.doors.some(d => d.inside && d.locked);
    out.winGaps = I.windows.every(([x, y]) => grid[y * MW + x] === 0); out.bars = (G.bars || []).length;
    out.dead = GS.enemies.filter(e => !e.dead && e.room).length;
    for (const e of GS.enemies) if (!e.dead) kill(e);
    stand(I.console[0], I.console[1], 2); out.setDead = !!G.told.dead && !G.genOn;
    stand(G.tank[0], G.tank[1], 4.5); out.diesel = !!G.have.diesel;
    const id0 = GS.nid;
    stand(I.gen[0], I.gen[1], 2.4); out.genOn = !!G.genOn;
    stand(I.console[0], I.console[1], 10); out.callA = +G.callF.toFixed(2);
    // a board, battered: stood beside, nailed back
    const bd = G.bars[0]; bd.hp = bd.max * 0.3; const ins = (bd.x - bd.nx * 14), iny = (bd.y - bd.ny * 14);
    for (const e of GS.enemies) if (!e.dead) kill(e);
    stand(ins, iny, 3); out.nailPos = Math.round(Math.hypot(P.x - bd.x, P.y - bd.y)); out.nailed = +(bd.hp / bd.max).toFixed(2); out.callKept = +G.callF.toFixed(2);
    stand(I.console[0], I.console[1], 22); out.done = G.done; out.called = !!GS.RUN.called;
    out.came = GS.nid - id0;
    fr(60 * 4); out.road = !!GS.roadOut;
    return out; } catch (e) { return { err: String(e.stack).slice(0, 400) }; } })()`);
  check(!t.err, (t.err || '') + ' ' + JSON.stringify(t));
  check(!errs.length, 'page errors: ' + errs.slice(0, 3).join(' | '));
  await pg.close();
  check(
    t.front === 1 && t.winWalls,
    `the tender's house: locked, its windows walls, through its nights: ${JSON.stringify(t)}`
  );
  check(
    t.unlocked && t.winGaps && t.bars === 4 && t.dead >= 2,
    `its dawn: open, the windows knocked out and boarded, the dead in it: ${JSON.stringify(t)}`
  );
  check(
    t.setDead && t.diesel && t.genOn,
    `the set dead without power; the tanker's diesel; the generator running: ${JSON.stringify(t)}`
  );
  check(t.came > 0, `the generator should bring them: ${JSON.stringify(t)}`);
  check(
    t.callA > 0.2 && t.callKept === t.callA && t.nailed > 0.6,
    `the call kept while you nail a board back: ${JSON.stringify(t)}`
  );
  check(
    t.done && t.called && t.road,
    `County hears, the pilot will come straight in, the road out: ${JSON.stringify(t)}`
  );
  return `no building on Main Street; bridge: diesel, generator (${t.came} came), the call, a board nailed back. Motel: ${m.dead} dead in the rooms, ${m.knocks} knocks, the clerk's key, ${m.knock}'s knocker found and with you`;
}
