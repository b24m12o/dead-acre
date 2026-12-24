/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The run for the bridge, at the roadblock: the ride takes the wrecks that stood there all day (not a second pair
// while those vanish and stay solid); rammed apart, they block where they're drawn and the gap between is open, the
// fuel drum shoved off with them; it's well before the end of the road; nobody new off the side streets while the
// truck stands there; on foot, after, "climb back on". And Roadkill: a new sign pulled out of the road or off the
// verge, not out of nowhere; in front of the stopped truck at the end, slams it slower and lighter.
import { openGame, check } from './lib/harness.mjs';

export const name = 'rideblock: the wrecks block where drawn, the gap open, room before the end, a sign pulled out';
const SETUP = `
  initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null;
  const q = STOPS.findIndex(s => s.chase);
  GS.RUN.stop = q - 1; GS.wave = STOPS[q - 1].to; leaveStop('foot'); travelStep(); { GS.luOpenT = 0; }
  const fr = () => { GS.P.hp = S.maxHp; if (GS.state === 'levelup') { GS.state = 'play'; $('levelup').hidden = true; } if (GS.state === 'cine') cineSkip(); update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); };
  GS.queue = []; GS.enemies.length = 0; GS.wave = STOPS[q].to; GS.nightLive = true; GS.nightDone = false; nightCleared();
  for (let i = 0; i < 60 * 3; i++) { GS.enemies.length = 0; fr(); }
  const planned = GS.blockade && GS.blockade.cars ? GS.blockade : null;
  GS.truck = null; callTruck(true);
  const T = GS.truck;
  for (let i = 0; i < 60 * 3; i++) { GS.enemies.length = 0; fr(); }
  { const W = wayOut(); GS.P.x = W.x; GS.P.y = W.y; }
  for (let i = 0; i < 60 * 8 && !GS.P.ride; i++) fr();
  const r = T.ride, C = GS.RUN.chase;`;
export async function run(b) {
  // the roadblock: up to four quarries for one with room for it (a road too short has none)
  let o = null;
  const seen = [];
  for (let k = 0; k < 4 && !(o && o.has); k++) {
    const { pg, errs, ev } = await openGame(b, { noFrames: true });
    o = JSON.parse(
      await ev(`(() => {${SETUP}
      const o = { len: Math.round(r.path.len), has: !!r.block, planned: !!planned };
      if (!r.block) { o.noneOk = r.path.len < 480 + CHASE.hold + CHASE.afterBlock + 30; return JSON.stringify(o); }
      const B = r.block;
      o.same = !planned || B === planned; o.room = Math.round(r.path.len - CHASE.hold - B.s);
      C.comeT = 1e9; // (no Roadkill for this part)
      const seen0 = new Set(GS.enemies.map(z => z.id));
      for (let i = 0; i < 60 * 80 && !B.on; i++) { T.hp = T.max; fr(); }
      o.on = B.on;
      // stood at the wrecks: once the horn's rush is out, nobody new off the side streets
      let fresh = 0, ids = new Set(GS.enemies.map(z => z.id)), outT = 0;
      for (let i = 0; i < 60 * 30 && B.hp > 0; i++) { T.hp = T.max; fr(); outT = r.rush > 0 ? 0 : outT + 1 / 60; for (const z of GS.enemies) if (!ids.has(z.id)) { ids.add(z.id); if (outT > 1 && r.v < 8) fresh++; } } // (a second after the horn's rush is out)
      o.fresh = fresh; o.rushN = Math.round(26 + 3 * Math.min(6, GS.wave >> 1)) * 0.25;
      for (let i = 0; i < 60 * 3; i++) { T.hp = T.max; fr(); }
      o.push = Math.round(B.push);
      // rammed apart: solid where drawn, open between, the drum off the truck's way
      const P = B.cars.map(c => { const w = wreckPose(c, B); return [w.x, w.y]; });
      o.drawnSolid = P.every(([x, y]) => solidPt(x, y));
      const mx = (P[0][0] + P[1][0]) / 2, my = (P[0][1] + P[1][1]) / 2, px = -B.dy, py = B.dx;
      o.gapOpen = [-30, -15, 0, 15, 30].every(w => [-40, -20, 0, 20, 40].every(u => !solidPt(mx + px * w + B.dx * u, my + py * w + B.dy * u)));
      o.firstOpen = [-30, 0, 30].every(w => !solidPt(B.cx + px * w, B.cy + py * w)); // (where they stood before the rams)
      o.drumOff = B.drum && Math.round(Math.abs((B.drum.x - mx) * px + (B.drum.y - my) * py));
      // off the truck: on foot, back through the gap the way it came
      for (let i = 0; i < MW * MH; i++) if (grid[i] && ttype[i] !== 6 && ttype[i] !== 1 && Math.hypot((i % MW + 0.5) * TILE - mx, (Math.floor(i / MW) + 0.5) * TILE - my) < 160) breakTile(i, true); // (whatever else the place has by the road there: not what's asked here)
      truckHit(999, T.x, T.y); GS.enemies.length = 0;
      GS.P.x = mx + B.dx * 80; GS.P.y = my + B.dy * 80; GS.P.vx = GS.P.vy = 0;
      const back = [...(B.dx > 0.38 ? 'a' : B.dx < -0.38 ? 'd' : ''), ...(B.dy > 0.38 ? 'w' : B.dy < -0.38 ? 's' : '')]; // (a road on the slant: both keys, or you walk into a wreck)
      for (const k of back) keys.add(k); for (let i = 0; i < 60 * 2.5; i++) { GS.enemies.length = 0; fr(); } for (const k of back) keys.delete(k);
      o.walked = Math.round(-((GS.P.x - mx) * B.dx + (GS.P.y - my) * B.dy)); // (past the gap's middle, back the way it came)
      // it's dead: the engine back, and the line says climb back on
      C.came = true; C.pend = false; C.bid = -1; for (let i = 0; i < 30; i++) fr();
      o.obj = objText();
      return JSON.stringify(o);
    })()`)
    );
    if (errs.length) o.errs = errs;
    seen.push(o.len);
    await pg.close();
  }
  check(o && !o.errs, `errors: ${o && o.errs}`);
  if (o.has) {
    check(o.same, `the ride takes the roadblock that stood there all day: ${JSON.stringify(o)}`);
    check(o.room >= 450, `room after it before the end of the road: ${o.room} px`);
    check(o.on && o.push > 40, `the truck reaches it and rams it apart: ${JSON.stringify(o)}`);
    check(o.fresh <= 2, `nobody new off the side streets while it stands there: ${o.fresh}`);
    check(
      o.drawnSolid && o.gapOpen && o.firstOpen,
      `solid where drawn, open between and where they stood: ${JSON.stringify(o)}`
    );
    check(o.drumOff > 30, `the drum shoved off the truck's way: ${o.drumOff} px off the middle`);
    check(o.walked > 40, `on foot, back through the gap: ${o.walked} px past it`);
    check(o.obj === 'Climb back on · the truck is waiting', `the line after: ${o.obj}`);
  } else check(o.noneOk, `no roadblock only on a road too short for one: ${JSON.stringify(o)}`);
  // Roadkill: a new sign from somewhere you can see; slower, lighter slams in front of the stopped truck
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const k = JSON.parse(
    await ev(`(() => {${SETUP}
    if (r.block) r.block.hp = 0;
    for (let i = 0; i < 60 * 15 && !(GS.boss && !GS.boss.dead && GS.boss.chase); i++) fr();
    const B = GS.boss; if (!B) return JSON.stringify({ err: 'it never came' });
    B.hp = B.maxHp = 1e7;
    const o = {};
    const pull = (place) => { B.sign = false; B.signAt = null; C.signBack = GS.time - 0.01; place(); let pulled = false;
      for (let i = 0; i < 60 * 6 && !B.sign; i++) { T.hp = T.max; fr(); if (B.st === 'act' && B.act === 'pull') pulled = true; }
      return pulled && B.sign; };
    // its own sign, stuck in the road ahead of it
    o.stuck = pull(() => { const a = Math.atan2(T.y - B.y, T.x - B.x); B.signAt = { x: B.x + Math.cos(a) * 90, y: B.y + Math.sin(a) * 90, a: 0, t: GS.time, hp: 1, max: 1 }; });
    o.stuckGone = !B.signAt;
    // a stop sign on the verge by it
    let post = null;
    o.post = pull(() => { post = { kind: 'stop', x: B.x + 60, y: B.y + 40, a: 0, tx: 0, ty: 0 }; GS.decor.push(post); });
    o.postTaken = !!(post && post.taken);
    // nothing about: still from the road's edge, a little later
    { B.sign = false; B.signAt = null; const t0 = GS.time; C.signBack = t0; GS.decor = GS.decor.filter(d => d.kind !== 'stop'); let pulled = false;
      for (let i = 0; i < 60 * 8 && !B.sign; i++) { T.hp = T.max; fr(); if (B.st === 'act' && B.act === 'pull') pulled = true; }
      o.edge = pulled && B.sign; o.edgeT = +(GS.time - t0).toFixed(1); }
    // the end of the road: in front of it, slams every 3 s for 12
    T.ride.s = Math.max(T.ride.s, T.ride.path.len - CHASE.hold + 5);
    const hits = []; let hp0 = T.hp = T.max;
    for (let i = 0; i < 60 * 14; i++) { fr(); if (T.hp < hp0) { hits.push([+GS.time.toFixed(2), +(hp0 - T.hp).toFixed(1)]); } hp0 = T.hp; if (T.stall) break; }
    o.hits = hits;
    return JSON.stringify(o);
  })()`)
  );
  await pg.close();
  check(!k.err && !errs.length, `${k.err || ''} ${errs.join('; ')}`);
  check(k.stuck && k.stuckGone, `it pulls its own sign back out of the road: ${JSON.stringify(k)}`);
  check(k.post && k.postTaken, `it wrenches a stop sign off the verge: ${JSON.stringify(k)}`);
  check(k.edge && k.edgeT >= 3.5, `with none about, from the road's edge, after a while: ${JSON.stringify(k)}`);
  const slams = k.hits.filter(h => h[1] === 12);
  const gaps = slams.slice(1).map((h, i) => h[0] - slams[i][0]);
  check(slams.length >= 2 && gaps.every(g => g >= 2.9), `in front: slams of 12 every 3 s: ${JSON.stringify(k.hits)}`);
  return o.has
    ? `the old roadblock, ${o.room} px before the end; solid where drawn, the gap open, drum ${o.drumOff} px off; signs pulled from the road, the verge, the edge (${k.edgeT} s); slams ${slams.length} of 12`
    : `no roadblock on a ${o.len} px road (tried ${seen.join(', ')}); signs pulled; slams ${slams.length} of 12`;
}
