/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What each boss does when you keep your distance, and its moves making sense:
// - the Gravekeeper kept away rings for the dead: the ground cracks over the graves round you, then they open
// - the Fire Chief carries four road flares, thrown two at a time; out, he goes back to Engine 4's locker for more,
//   and with the engine gone there are no more
// - Patient Zero throws only one of the dead it can reach: none near, nothing thrown
// - Roadkill in front of the truck at the end of the road comes up to it and brings the sign down, not stood off
import { openGame, check } from './lib/harness.mjs';

export const name = 'boss moves: the knell, the Chief’s flares, Patient Zero’s bodies, Roadkill at the end of the road';
const STEP = `const st = (n, keep) => { for (let i = 0; i < n; i++) { if (GS.state === 'levelup') { GS.luOpenT = 0; choose(0); } if (GS.state === 'cine') cineSkip(); update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); GS.P.hp = S.maxHp; GS.queue = []; if (!keep && GS.boss) for (const e of GS.enemies) if (e !== GS.boss) e.dead = true; } };`;
export async function run(b) {
  const out = {};
  {
    const { pg, errs, ev } = await openGame(b, { noFrames: true });
    Object.assign(
      out,
      JSON.parse(
        await ev(`(() => {
      initAudio(); GS.meta.tutDone = true; GS.meta.bossSeen = { grave: 1 }; begin(); GS.RUN.district = 'cemetery'; newRun(); GS.state = 'play'; __god(); GS.RUN.tut = null;
      ${STEP}
      GS.wave = 12; GS.queue = []; GS.enemies.length = 0; GS.interT = 99; startWave();
      for (let i = 0; i < 1500 && (!GS.boss || GS.state === 'cine'); i++) st(1);
      const q = GS.boss; if (!q || q.btype !== 'grave') return JSON.stringify({ err: 'no Gravekeeper' });
      for (let i = 0; i < 600 && (q.emerge < 1 || q.st !== 'move'); i++) st(1);
      // you, standing among graves 500 away
      let spot = null;
      for (let ty = 4; ty < MH - 4 && !spot; ty++) for (let tx = 4; tx < MW - 4 && !spot; tx++) {
        if (ttype[ty * MW + tx] !== 8) continue; const x = (tx + 0.5) * TILE + 160 * GK, y = (ty + 0.5) * TILE + 40;
        if (freeAround(x, y, 20) && Math.hypot(x - q.x, y - q.y) > 300 * GK) spot = [x, y];
      }
      if (!spot) return JSON.stringify({ err: 'no graves' });
      const P = GS.P, place = () => { P.x = spot[0]; P.y = spot[1]; }, quiet = () => { q.mortT = q.hkT = q.k2T = q.tailT = 99; };
      { const a = Math.atan2(q.y - spot[1], q.x - spot[0]); place(); q.x = spot[0] + Math.cos(a) * 520 * GK; q.y = spot[1] + Math.sin(a) * 520 * GK; }
      q.st = 'move'; q.busyT = q.recT = 0; q.knT = 0; quiet();
      const o = { knell: false, warned: 0, warnD: 0, risen: 0 };
      for (let i = 0; i < 60 * 3 && !o.warned; i++) { place(); quiet(); st(1); if (q.st === 'act' && q.act === 'knell') o.knell = true; const W = GS.warns.filter(w => w.k === 'dead' && !w.lane); if (W.length) { o.warned = W.length; o.warnD = Math.round(Math.max(...W.map(w => Math.hypot(w.x - P.x, w.y - P.y))) / GK); } }
      const n0 = GS.enemies.filter(e => !e.dead && e !== q).length;
      for (let i = 0; i < 80; i++) { place(); quiet(); st(1, true); }
      o.risen = GS.enemies.filter(e => !e.dead && e !== q && Math.hypot(e.x - P.x, e.y - P.y) < 400 * GK).length - n0;
      // close in, no knell
      for (const e of GS.enemies) if (e !== q) e.dead = true;
      P.x = q.x + 200 * GK; P.y = q.y; q.knT = 0; let rang = false;
      for (let i = 0; i < 60 * 3; i++) { P.x = q.x + 200 * GK; P.y = q.y; quiet(); st(1); if (q.act === 'knell' && q.st === 'act') rang = true; }
      o.closeKnell = rang;
      return JSON.stringify({ grave: o });
    })()`)
      )
    );
    if (errs.length) out.errs = (out.errs || []).concat(errs);
    await pg.close();
  }
  {
    const { pg, errs, ev } = await openGame(b, { noFrames: true });
    Object.assign(
      out,
      JSON.parse(
        await ev(`(() => {
      initAudio(); GS.meta.tutDone = true; GS.meta.bossSeen = { chief: 1 }; begin(); GS.RUN.journey = false; GS.RUN.district = 'town'; newRun(); GS.state = 'play'; __god(); GS.RUN.tut = null;
      ${STEP}
      GS.wave = 9; GS.queue = []; GS.enemies.length = 0; GS.interT = 99; startWave();
      for (let i = 0; i < 1500 && (!GS.boss || GS.state === 'cine'); i++) st(1);
      const q = GS.boss; if (!q || q.btype !== 'chief') return JSON.stringify({ err: 'no Chief' });
      const T = engineOf(); if (!T) return JSON.stringify({ err: 'no engine' });
      const P = GS.P, quiet = () => { q.rushT = q.mortT = q.summonT = q.extT = q.lnT = 99; q.br = null; q.brLook = 99; };
      const far = () => { const a = Math.atan2(P.y - q.y, P.x - q.x); if (Math.hypot(P.x - q.x, P.y - q.y) < 380 * GK || Math.hypot(P.x - q.x, P.y - q.y) > 520 * GK) { P.x = q.x + Math.cos(a) * 450 * GK; P.y = q.y + Math.sin(a) * 450 * GK; } };
      const seen = new Set(); let thrown = 0;
      const count = () => { for (const m of GS.mortars) if (m.flare && m.chief && !seen.has(m)) { seen.add(m); thrown++; } };
      const o = {};
      q.tailT = 0; quiet();
      for (let i = 0; i < 60 * 24; i++) { far(); quiet(); st(1); count(); if (q.st === 'act' && q.act === 'restock') { o.restockAt = Math.round(Math.hypot(q.x - T.x, q.y - T.y) / GK); break; } }
      o.beforeRestock = thrown; o.flaresThen = q.flares;
      for (let i = 0; i < 60 * 4 && q.flares <= 0; i++) { far(); quiet(); st(1); count(); }
      o.flaresAfter = q.flares;
      // the engine goes: no more
      T.hp = 0; T.dead = true; q.flares = 0; thrown = 0; let went = false;
      for (let i = 0; i < 60 * 10; i++) { far(); quiet(); st(1); count(); if (q.act === 'restock' && q.st === 'act') went = true; }
      o.afterEngine = thrown; o.restockNoEngine = went;
      return JSON.stringify({ chief: o });
    })()`)
      )
    );
    if (errs.length) out.errs = (out.errs || []).concat(errs);
    await pg.close();
  }
  {
    const { pg, errs, ev } = await openGame(b, { noFrames: true });
    Object.assign(
      out,
      JSON.parse(
        await ev(`(() => {
      initAudio(); GS.meta.tutDone = true; GS.meta.bossSeen = { pz: 1 }; begin(); GS.RUN.tut = null;
      GS.RUN.journey = true; GS.RUN.layout = 'hospital'; GS.RUN.district = 'cemetery'; GS.RUN.stop = 7; newRun(); GS.state = 'play'; __god();
      ${STEP}
      GS.wave = 14; GS.queue = []; GS.enemies.length = 0; GS.interT = 99; startWave();
      for (let i = 0; i < 2000 && (!GS.boss || GS.state === 'cine'); i++) st(1);
      const q = GS.boss; if (!q || q.btype !== 'pz') return JSON.stringify({ err: 'no Patient Zero' });
      const P = GS.P, quiet = () => { q.scrT = q.pnT = q.swT = q.spT = q.k2T = 99; };
      const hold = () => { const a = Math.atan2(P.y - q.y, P.x - q.x); P.x = q.x + Math.cos(a) * 420 * GK; P.y = q.y + Math.sin(a) * 420 * GK; };
      const thrown = () => GS.mortars.filter(m => m.walker).length;
      const o = {};
      q.tailT = 0; let n = 0;
      for (let i = 0; i < 60 * 5; i++) { hold(); quiet(); st(1); n = Math.max(n, thrown()); }
      o.noneNear = n;
      const z = makeEnemy('skitter', q.x + 60 * GK, q.y); z.emerge = 1;
      q.tailT = 0; n = 0;
      for (let i = 0; i < 60 * 3; i++) { hold(); quiet(); st(1, true); n = Math.max(n, thrown()); }
      o.oneNear = n; o.itsBody = z.dead;
      return JSON.stringify({ pz: o });
    })()`)
      )
    );
    if (errs.length) out.errs = (out.errs || []).concat(errs);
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
      const fr = () => { GS.P.hp = S.maxHp; if (GS.state === 'levelup') { GS.state = 'play'; $('levelup').hidden = true; } if (GS.state === 'cine') cineSkip(); update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); };
      GS.queue = []; GS.enemies.length = 0; GS.wave = STOPS[q].to; GS.nightLive = true; GS.nightDone = false; nightCleared();
      for (let i = 0; i < 60 * 3; i++) { GS.enemies.length = 0; fr(); }
      GS.truck = null; callTruck(true);
      const T = GS.truck; if (!T) return JSON.stringify({ err: 'no truck' });
      for (let i = 0; i < 60 * 3; i++) { GS.enemies.length = 0; fr(); }
      { const W = wayOut(); GS.P.x = W.x; GS.P.y = W.y; }
      for (let i = 0; i < 60 * 8 && !GS.P.ride; i++) fr();
      for (let i = 0; i < 60 * 15 && !(GS.boss && !GS.boss.dead && GS.boss.chase); i++) fr();
      const B = GS.boss; if (!B) return JSON.stringify({ err: 'it never came' });
      // to the end of the road: it gets in front, then it should come at the truck
      T.ride.s = Math.max(T.ride.s, T.ride.path.len - CHASE.hold + 5);
      const o = { stomps: 0, hold: false, minD: 1e9 }; let was = '';
      for (let i = 0; i < 60 * 10; i++) { T.hp = T.max; fr(); if (GS.RUN.chase && GS.RUN.chase.hold) o.hold = true; const k = B.st === 'act' ? B.act : B.st; if (k === 'stomp' && was !== 'stomp') o.stomps++; was = k; if (o.hold) o.minD = Math.min(o.minD, Math.round(Math.hypot(B.x - T.x, B.y - T.y))); if (B.dead) break; }
      return JSON.stringify({ rk: o });
    })()`)
      )
    );
    if (errs.length) out.errs = (out.errs || []).concat(errs);
    await pg.close();
  }
  if (out.err) return check(false, out.err);
  const g = out.grave,
    c = out.chief,
    p = out.pz,
    r = out.rk;
  check(
    g && g.knell && g.warned >= 2,
    `the Gravekeeper kept away should ring for the dead, the ground cracking over the graves first: ${JSON.stringify(g)}`
  );
  check(g.warnD <= 360, `over the graves round you, not his: ${g.warnD} away`);
  check(g.risen >= 2, `and the dead should climb out of them: ${g.risen}`);
  check(!g.closeKnell, 'close in, he fights, he doesn\u2019t ring');
  check(
    c && c.beforeRestock === 4 && c.flaresThen === 0,
    `the Chief should throw his four flares, then be out: ${JSON.stringify(c)}`
  );
  check(
    c.restockAt !== undefined && c.restockAt < 200,
    `and go back to Engine 4's locker for more: ${c.restockAt} from it`
  );
  check(c.flaresAfter === 4, `four more: ${c.flaresAfter}`);
  check(c.afterEngine === 0 && !c.restockNoEngine, `with the engine gone, no more: ${c.afterEngine} thrown`);
  check(p && p.noneNear === 0, `Patient Zero should throw no body when none is near it: ${JSON.stringify(p)}`);
  check(p.oneNear >= 1 && p.itsBody, 'but one beside it, it picks up and throws');
  check(
    r && r.hold && r.stomps >= 2,
    `Roadkill in front of the truck should come up and bring the sign down on it: ${JSON.stringify(r)}`
  );
  check(!out.errs, 'page errors: ' + (out.errs || []).join(' | '));
  return `knell ${g.warned} graves, ${g.risen} up; Chief ${c.beforeRestock} flares, restocked ${c.restockAt} from the engine; PZ ${p.noneNear}/${p.oneNear}; Roadkill ${r.stomps} slams in front`;
}
