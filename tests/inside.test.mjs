/* Dead Acre · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// A building's dawn (game/inside.js): Main Street's pharmacy stands locked through its nights, with nobody in it.
// Its last dawn unlocks it with the dead shut in its rooms, who keep to them and don't see you through a shut door.
// The insulin is behind the stockroom's shutter, which runs on the power; the breaker needs the fuse in the locked
// office, and the pharmacist has the office keys. Played the quiet way (her keys, the fuse, the alarm's wire cut, the
// power on: no alarm) and the loud way (the office door shot in, the shutter shoved up: the alarm rings and calls the
// street's dead). Either way the insulin ends it, and the road out is marked.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { openGame, check, ROOT } from './lib/harness.mjs';

const BOT = readFileSync(join(ROOT, 'tests/bot/bot.js'), 'utf8') + ';0'; // (its stick: __pad, __kmApply)

export const name = 'inside: the pharmacy, its keys, fuse, power and the hold while the shutter goes up';
const SETUP = String.raw`
  initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null; GS.RUN.jobN = [];
  const I = INSIDE; if (!I) return { err: 'no pharmacy on Main Street' };
  const P = GS.P, fr = n => { for (let i = 0; i < n; i++) { update(1 / 60); tickWorld(1 / 60); P.hp = S.maxHp; P.inv = 9; if (GS.state === 'levelup') { GS.state = 'play'; $('levelup').hidden = true; } } };
  const room = id => I.rooms.find(r => r.id === id), mid = id => { const r = room(id); return [(r.x + r.w / 2) * TILE, (r.y + r.h / 2) * TILE]; };
  const inR = (id, x, y) => { const r = room(id); return x > r.x * TILE && x < (r.x + r.w) * TILE && y > r.y * TILE && y < (r.y + r.h) * TILE; };
  const dead = () => GS.enemies.filter(e => !e.dead && e.room);
  const kill = e => { e.hp = 0; killEnemy(e, 0, 'test'); };
  const go = (x, y, n = 20) => { P.x = x; P.y = y; fr(n); };
  const grab = k => { const o = GS.inside.loose.find(o => o.k === k); if (o) go(o.x, o.y, 6); return !!GS.inside.have[k] || GS.inside.done; };
  const stand = (x, y, s) => { for (let i = 0; i < 60 * s; i++) { P.x = x; P.y = y; P.vx = P.vy = 0; fr(1); } };
  out.doors = GS.doors.filter(d => d.inside).length;
  // through its nights: its street door and its alley door locked, nothing breaks them, and walking into either one
  // (as long as you like) doesn't get you in
  const outer = GS.doors.filter(d => d.inside && d.locked && !d.key && !d.steel);
  GS.queue = []; for (const e of GS.enemies) e.dead = true; GS.enemies.length = 0;
  out.outer = outer.length; out.walkedIn = 0; out.stayedShut = true;
  for (const d of outer) {
    const s0 = inBuilding(d.x + d.nx * 70, d.y + d.ny * 70) ? -1 : 1; // which side is out
    go(d.x + s0 * d.nx * 70, d.y + s0 * d.ny * 70, 10);
    for (let i = 0; i < 60 * 4; i++) { __pad.lx = -s0 * d.nx; __pad.ly = -s0 * d.ny; __pad.fire = false; __kmApply(); fr(1); }
    __pad.lx = __pad.ly = 0; __kmApply();
    if (!(d.open < 0.05 && !d.broken && d.locked)) out.stayedShut = false;
    if (((P.x - d.x) * d.nx + (P.y - d.y) * d.ny) * s0 < -24) out.walkedIn++; // past the doorway, inside
  }
  GS.wave = 2; GS.nightLive = true; GS.nightDone = false; GS.queue = []; nightCleared();
  for (let i = 0; i < 60 * 6 && !GS.inside; i++) { fr(1); GS.queue = []; }
  if (!GS.inside) return Object.assign(out, { err: 'the dawn never opened the pharmacy' });
  const G = GS.inside, sh = G.shutter, od = GS.doors.find(d => d.inside && d.key);
  out.n = dead().length;
  out.inRooms = dead().every(e => inR(e.room, e.x, e.y));
  out.pharm = dead().filter(e => e.keys).length;
  out.shut = !!sh && sh.lift === 0 && !!od && od.locked;
  // furnished: solid, and the tall things block a line through them
  out.furn = I.furn.length;
  { let t13 = 0, t14 = 0; for (let j = I.y; j < I.y + I.h; j++) for (let i = I.x; i < I.x + I.w; i++) { const t = ttype[j * MW + i]; if (grid[j * MW + i] && t === 13) t13++; if (grid[j * MW + i] && t === 14) t14++; } out.tall = t13; out.low = t14; }
  { const f = I.furn.find(o => o.m === 'shelf'); out.shelfStops = !!f && !!firstSolid(f.x - 60, f.y, f.x + 60, f.y); }
  const sgn = od ? (inR('office', od.x + od.nx * 60, od.y + od.ny * 60) ? -1 : 1) : 1; // the way out of the office
`;
export async function run(b) {
  // the quiet way
  let { pg, errs, ev } = await openGame(b, { noFrames: true });
  await ev(BOT);
  const q = await ev(`(() => { const out = {}; try { ${SETUP}
    // one in the office, you on the shop floor past its locked door: it doesn't see you
    const z = dead().find(e => e.room === 'office');
    if (z) { z.x = od.x - sgn * od.nx * 60; z.y = od.y - sgn * od.ny * 60; z.vx = z.vy = 0; z.aw = 0; P.x = od.x + sgn * od.nx * 140; P.y = od.y + sgn * od.ny * 140; z.losT = 0; fr(2); out.seesThrough = !!z.los || z.aw > 0; }
    // the staff shut in the stockroom hit the shutter now and then
    { let hits = 0; for (let i = 0; i < 60 * 8; i++) { P.x = sh.x + 40; P.y = sh.y + 60; fr(1); if (sh.hitT > 0.2) hits++; } out.thumps = hits; }
    // the glass inside the street door crunches as you walk over it
    { const gl = G.glass[0]; let cr = 0; go(gl.x, gl.y - 40, 4);
      for (let i = 0; i < 60 * 1.2; i++) { __pad.lx = 0; __pad.ly = 1; __pad.fire = false; __kmApply(); fr(1); if (G.crT > 0.28) cr++; }
      __pad.ly = 0; __kmApply(); out.crunch = cr; }
    // the locked office door stays shut for you without the keys
    go(od.x + sgn * od.nx * 30, od.y + sgn * od.ny * 30, 30); out.officeHeld = od.open < 0.05;
    for (const e of dead()) if (!e.keys && e.room !== 'stock') kill(e);
    // each step marked, and named on the objective line
    const mk = () => { const W = wayOut(); return W && !W.hide ? W.label : '-'; }, steps = [];
    go(...mid('shop'), 4); steps.push(mk());
    const ph = dead().find(e => e.keys); if (ph) { go(ph.x + 30, ph.y); kill(ph); }
    { const kk = G.loose.find(o => o.k === 'key'), dx = kk && !solidPt(kk.x + 70, kk.y) ? 70 : -70; if (kk) go(kk.x + dx, kk.y, 2); } steps.push(mk()); out.text1 = objText(); // (off the keys: not picked up yet)
    out.key = grab('key'); steps.push(mk());
    go(od.x + sgn * od.nx * 30, od.y + sgn * od.ny * 30, 40); out.officeOpen = od.open > 0.5;
    go(...mid('office')); out.fuse = grab('fuse'); steps.push(mk()); out.text2 = objText();
    out.cutters = G.loose.some(o => o.k === 'cutters');
    stand(G.box[0], G.box[1] + 24, 2); out.power = G.power; steps.push(mk()); out.text3 = objText();
    const id0 = GS.nid;
    fr(60 * 3); out.lift3 = +sh.lift.toFixed(2); out.ring = G.ring > 0; out.raising = !!(G.act && G.act.k === 'raise');
    { let t = 3; while (sh.lift < 0.45 && t < 40) { fr(30); t += 0.5; if (sh.lift > 0.2 && out.pourOut === undefined) { const st = dead().filter(e => e.room === 'stock'); out.pourOut = st.length > 0 && st.every(e => e.aw > 0); } } out.under = t; } // (the staff in there come straight at it once it's moving)
    out.came = GS.enemies.filter(e => e.id >= id0 && !e.dead).length; // (off the street, to the alarm)
    steps.push(mk()); out.steps = steps.join(' > ');
    go(...mid('stock')); for (const e of dead()) kill(e); out.insulin = grab('insulin');
    fr(60 * 4); out.done = G.done; out.road = !!GS.roadOut;
    return out; } catch (e) { return { err: String(e.stack).slice(0, 400) }; } })()`);
  check(!q.err, (q.err || '') + ' ' + JSON.stringify(q));
  check(!errs.length, 'page errors: ' + errs.slice(0, 3).join(' | '));
  await pg.close();
  // the loud way
  ({ pg, errs, ev } = await openGame(b, { noFrames: true }));
  await ev(BOT);
  const l = await ev(`(() => { const out = {}; ${SETUP}
    for (const e of dead()) if (e.room !== 'stock') kill(e);
    // the office door shot in: round after round into it from the shop floor
    let shots = 0; while (!od.broken && shots < 40) { shots++; shotDoor(od.x + sgn * od.nx * 50, od.y + sgn * od.ny * 50, od.x - sgn * od.nx * 20, od.y - sgn * od.ny * 20, 12); }
    out.shots = shots; out.broken = od.broken;
    // shoving the shutter does nothing: it goes up on its power
    const sy = sh.y + (inR('stock', sh.x, sh.y - 60) ? 34 : -34);
    const shove = () => { P.x = sh.x; P.y = sy; P.kickPend = 1; P.kickA = Math.atan2(sh.y - sy, sh.x - P.x); landShove(); fr(30); };
    for (let i = 0; i < 6; i++) shove(); out.shoved = sh.lift;
    go(...mid('office')); out.fuse = grab('fuse'); stand(G.box[0], G.box[1] + 24, 2); out.power = G.power;
    { let t = 0; while (sh.lift < 0.45 && t < 40) { fr(30); t += 0.5; } }
    for (const e of dead()) kill(e);
    go(...mid('stock')); out.insulin = grab('insulin'); fr(60 * 4); out.done = G.done; out.road = !!GS.roadOut;
    return out; })()`);
  check(!l.err, (l.err || '') + ' ' + JSON.stringify(l));
  check(!errs.length, 'page errors: ' + errs.slice(0, 3).join(' | '));
  await pg.close();
  check(q.doors >= 5, `the pharmacy's doors: ${q.doors}`);
  check(
    q.outer === 2 && q.stayedShut && q.walkedIn === 0,
    `its street and alley doors should stay locked through its nights, and you can't walk in: ${JSON.stringify(q)}`
  );
  check(
    q.n >= 7 && q.inRooms && q.pharm === 1,
    `the dead shut in its rooms, the pharmacist among them: ${JSON.stringify(q)}`
  );
  check(q.shut, 'the shutter should be down and the office locked at its dawn');
  check(
    q.furn >= 10 && q.tall >= 6 && q.low >= 5 && q.shelfStops,
    `furnished, solid, the shelves block a line through: ${JSON.stringify(q)}`
  );
  check(q.thumps > 0, `the staff shut in the stockroom should hit the shutter: ${JSON.stringify(q)}`);
  check(q.crunch > 0, `the glass inside the door should crunch underfoot: ${JSON.stringify(q)}`);
  check(q.pourOut, `when the shutter goes up the staff in the stockroom come out: ${JSON.stringify(q)}`);
  check(q.seesThrough === undefined || !q.seesThrough, `one of them saw you through a shut door: ${JSON.stringify(q)}`);
  check(
    q.officeHeld && q.key && q.officeOpen,
    `the office: held without the keys, open with them: ${JSON.stringify(q)}`
  );
  check(q.fuse && !q.cutters && q.power, `the fuse, then the power on (no cutters now): ${JSON.stringify(q)}`);
  check(
    q.steps === 'PHARMACIST > KEYS > FUSE > BREAKER BOX > HOLD THE SHOP > INSULIN',
    `each step should be marked in turn: ${q.steps}`
  );
  check(
    /keys/.test(q.text1) && /breaker box/.test(q.text2) && /hold the shop/.test(q.text3) && /alarm/.test(q.text3),
    `the objective line should name each step: ${q.text1} / ${q.text2} / ${q.text3}`
  );
  check(
    q.lift3 < 0.2 && q.raising && q.ring && q.under >= 10 && q.under <= 18,
    `on the power the alarm rings and the shutter grinds up slowly, under it in 10-18 s: ${JSON.stringify(q)}`
  );
  check(q.came >= 4, `the alarm should call the street's dead in while you wait: ${q.came}`);
  check(q.insulin && q.done && q.road, `the insulin ends it, and the road out is marked: ${JSON.stringify(q)}`);
  check(l.broken && l.shots > 1, `the office door shot in: ${JSON.stringify(l)}`);
  check(l.shoved === 0, `shoving the shutter shouldn't move it: ${JSON.stringify(l)}`);
  check(l.insulin && l.done && l.road, `the loud way ends the same: ${JSON.stringify(l)}`);
  // the Starlite Motel: its office locked through its nights; its dawn, a knocker in one of the eight rooms, the
  // master key on the clerk behind the front desk; found, they follow you, the rescue's done, and they join you
  ({ pg, errs, ev } = await openGame(b, { noFrames: true }));
  await ev(BOT);
  const m = await ev(`(() => { const out = {}; try {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null; GS.RUN.jobN = [];
    GS.RUN.stop = 2; GS.wave = 7; leaveStop('foot'); travelStep(); { const t = performance.now(); while (performance.now() - t < 650); } (document.querySelector('#route .way[data-i="0"]') || $('routeGo')).click();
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
    GS.RUN.stop = 4; GS.wave = 10; leaveStop('foot'); travelStep(); { const t0 = performance.now(); while (performance.now() - t0 < 650); } (document.querySelector('#route .way[data-i="0"]') || $('routeGo')).click();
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
  return `bridge: diesel, generator (${t.came} came), the call, a board nailed back. pharmacy: ${q.steps}, under the shutter in ${q.under} s with ${q.came} come to the alarm; the office door shot in in ${l.shots} rounds. Motel: ${m.dead} dead in the rooms, ${m.knocks} knocks, the clerk's key, ${m.knock}'s knocker found and with you`;
}
