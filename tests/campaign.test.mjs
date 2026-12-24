/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The long one (about 30 minutes): the bot plays the campaign's fifteen nights, unkillable, walking out of each
// place on foot or to its truck, and must make the evac. It catches anything that stalls a night, breaks the evac, or throws during a whole run.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { openGame, check, ROOT } from './lib/harness.mjs';

export const name = 'campaign: the bot plays all 15 nights';
export const long = true;
export const RUN = String.raw`(()=>{
  const GOD = %s, PICK = %s, seenPk = new WeakSet();
  let N = null; const nights = {}; const mk0 = makeEnemy;
  if (GOD) { const go0 = gameOver; gameOver = function () { if (GS.P && GS.P.hp <= 0 && GS.state === 'play') { window.__saved = (window.__saved || 0) + 1; GS.P.hp = S.maxHp; return; } return go0.apply(this, arguments); }; } /* unkillable means unkillable: one blast bigger than full health doesn't end the run either */
  makeEnemy = function(t, x, y) { const e = mk0.apply(this, arguments); if (N && e) { N.spawned++; N.hpSpawned += e.maxHp; N.types[t] = (N.types[t] || 0) + 1; } return e; };
  const aa0 = addAmmoType; addAmmoType = function(t, k) { const b = GS.P.ammo[t]; const r = aa0.apply(this, arguments); if (N) N.ammoGot[t] = (N.ammoGot[t] || 0) + (GS.P.ammo[t] - b); return r; };
  const choosePick = () => { if (GS.pickSource === 'job') { const j = Math.random() * GS.picks.length | 0; if (N) { N.picks.push(GS.picks[j].id); N.job = GS.picks[j].id; } choose(j); return; } if (GS.pickSource === 'weapon') { if (N) N.picks.push(GS.picks[0].id); choose(0); return; } let i = 0;
    if (PICK !== 'random') { const want = PICK.split(','); const j = GS.picks.findIndex(u => want.includes(u.id)); if (j >= 0) i = j; }
    if (N) N.picks.push(GS.picks[i].id); choose(i); };
  let T = 0, lastHp = GS.P.hp, curW = -1; const cap = 3600;
  const close = () => { N.t = Math.round(T - N.t0); N.kills = GS.kills - N.kills0; N.lvl = GS.level; N.ammoEnd = {}; for (const g of GS.P.owned) { const a = GUNS[g].ammo; if (a) N.ammoEnd[a] = +(GS.P.ammo[a] / ammoMax(a)).toFixed(2); } N.owned = GS.P.owned.join(' '); nights[N.w] = N; };
  const startN = () => { N = { w: GS.wave, t0: T, dmg: 0, minHp: 9, spawned: 0, hpSpawned: 0, types: {}, ammoGot: {}, picks: [], dry: 0, hpDrops: 0, ammoDrops: 0, healed: 0, kills0: GS.kills, obj: GS.obj ? (GS.obj.job || GS.obj.type) : GS.RUN.low ? 'low' : null }; };
  startN();
  while (T < cap && GS.state !== 'over' && GS.state !== 'won' && GS.wave <= FINAL_NIGHT) {
    if (GS.state === 'levelup') { GS.luOpenT = 0; choosePick(); continue; }
    if (GS.state === 'cine') { cineSkip(); continue; } /* a boss's entrance: skipped, as a player may */
    if (GS.state === 'travel') { travelStep(); { const t = performance.now(); while (performance.now() - t < 650); } continue; } /* on the truck to the next place: straight off at the other end */
    if (GS.state !== 'play') { window.__brk = GS.state + ' on night ' + GS.wave; break; }
    if (GS.wave !== curW) { if (curW >= 0) close(); curW = GS.wave; startN(); }
    __bot2(); let goal = GS.evac || wayOut(); /* the landing zone, or the way on: a fuel can, the garage door, the truck, the road out */ if (GS.P.pour && goal) goal = { x: GS.P.x, y: GS.P.y, label: goal.label }; /* at the filler, cans in hand: it stands and lets him pour */
      { const T = GS.truck; if (!GS.evac && T && !T.gone && goal && !GS.P.pour && ((T.parked && goal.label === 'TRUCK') || goal.label === 'POUR FUEL')) { const c = Math.cos(T.a), s = Math.sin(T.a), u = (GS.P.x - T.x) * c + (GS.P.y - T.y) * s, v = -(GS.P.x - T.x) * s + (GS.P.y - T.y) * c; if (u > -20) { const sd = v < 0 ? -1 : 1, gu = -45, gv = sd * 50; goal = { x: T.x + gu * c - gv * s, y: T.y + gu * s + gv * c, label: goal.label }; } } if (!GS.evac && T && !T.gone && !T.drive && goal) { const c = Math.cos(T.a), s = Math.sin(T.a), at = (gu, gv) => ({ x: T.x + gu * c - gv * s, y: T.y + gu * s + gv * c }), u = (GS.P.x - T.x) * c + (GS.P.y - T.y) * s, v = -(GS.P.x - T.x) * s + (GS.P.y - T.y) * c, gu0 = (goal.x - T.x) * c + (goal.y - T.y) * s; let R = window.__round; if (R && (R.T !== T || R.a !== T.a || T.drive || R.t++ > 600)) R = window.__round = null; const K = (window.__stk = window.__stk || { x: GS.P.x, y: GS.P.y, t: 0 }); if (Math.hypot(GS.P.x - K.x, GS.P.y - K.y) > 12) { K.x = GS.P.x; K.y = GS.P.y; K.t = 0; } else K.t++; /* how long it has been getting nowhere */ if (!R && K.t > 90 && u > 29 && u < 129 && Math.abs(v) < 40 && gu0 < u - 40) { const room = sd => [75, 0, -75].filter(k => { const q = at(k, sd * 42); return !solidPt(q.x, q.y); }).length; const sd = room(1) > room(-1) ? 1 : room(-1) > room(1) ? -1 : v < 0 ? -1 : 1; R = window.__round = { T, a: T.a, sd, k: 0, t: 0, pts: [[75, 42], [0, 42], [-75, 42]] }; } /* blocked by the nose with the goal beyond the truck: walk round it, the roomier side, corner to tail */ if (R) { const [gu, gv] = R.pts[R.k], q = at(gu, gv * R.sd); if (Math.hypot(q.x - GS.P.x, q.y - GS.P.y) < 8) R.k++; if (R.k >= R.pts.length || gu0 > u - 20) window.__round = null; else { const [hu, hv] = R.pts[R.k], h = at(hu, hv * R.sd); goal = { x: h.x, y: h.y, label: goal.label, round: true }; } } }} /* a person walks round the truck to its back or its filler cap, and round its nose to anything beyond it: the bot's paths don't see the truck */ if (goal) { let gx = goal.x, gy = goal.y; { /* walk the flow field backwards from the landing zone: the path to it from here */ let cx = Math.floor(goal.x / TILE), cy = Math.floor(goal.y / TILE); const path = []; for (let k = 0; k < 400; k++) { path.push([cx, cy]); let best = flow[cy * MW + cx], bx = cx, by = cy; for (const [ox, oy] of N8) { const nx = cx + ox, ny = cy + oy; if (isWall(nx, ny) || (ox && oy && (isWall(cx + ox, cy) || isWall(cx, cy + oy)))) continue; const v = flow[ny * MW + nx]; if (v < best) { best = v; bx = nx; by = ny; } } if (bx === cx && by === cy) break; cx = bx; cy = by; } if (path.length > 3) { const w = path[Math.max(0, path.length - 3)]; gx = (w[0] + 0.5) * TILE; gy = (w[1] + 0.5) * TILE; } } /* up against a railing (it is thin: you stand in its square), the paths, which start from your square, go through it: the way round, worked out from the side you're on */ { const px = Math.floor(GS.P.x / TILE), py = Math.floor(GS.P.y / TILE); if (isWall(px, py)) { const fx = GS.P.x / TILE - px - 0.5, fy = GS.P.y / TILE - py - 0.5, c4 = [[fx < 0 ? -1 : 1, 0, Math.abs(fx)], [0, fy < 0 ? -1 : 1, Math.abs(fy)]].filter(q => !isWall(px + q[0], py + q[1])).sort((p, q) => q[2] - p[2])[0]; if (c4) { const s0 = (py + c4[1]) * MW + px + c4[0], g0 = Math.floor(goal.y / TILE) * MW + Math.floor(goal.x / TILE), from = new Map([[g0, -1]]), Q = [g0]; for (let h = 0; h < Q.length && !from.has(s0); h++) { const i = Q[h], x = i % MW, y = (i / MW) | 0; for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = i + oy * MW + ox; if (!isWall(x + ox, y + oy) && !from.has(j)) { from.set(j, i); Q.push(j); } } } const nx = from.get(s0), far = window.__rail && window.__rail.s === s0 && Math.hypot((s0 % MW + 0.5) * TILE - GS.P.x, (((s0 / MW) | 0) + 0.5) * TILE - GS.P.y) < 24, w = far && nx > 0 ? nx : s0; window.__rail = { s: s0 }; if (from.has(s0)) { gx = (w % MW + 0.5) * TILE; gy = (((w / MW) | 0) + 0.5) * TILE; } } } }
      const dx = gx - GS.P.x, dy = gy - GS.P.y, dl = Math.hypot(dx, dy), de = Math.hypot(goal.x - GS.P.x, goal.y - GS.P.y); if (de > (goal.stop ?? (goal.round ? 4 : goal.label === 'TRUCK' || goal.label === 'POUR FUEL' || goal.label === 'FUEL' ? 10 : 30))) { __pad.lx = dx / (dl || 1); __pad.ly = dy / (dl || 1); const U = (window.__unst = window.__unst || { x: GS.P.x, y: GS.P.y, t: 0, side: 0, k: 0 }); if (U.k > 0) { U.k--; __pad.lx = __pad.lx * 0.3 - __pad.ly * U.side; __pad.ly = __pad.ly * 0.3 + (dx / (dl || 1)) * U.side; } else if (Math.hypot(GS.P.x - U.x, GS.P.y - U.y) > 6) { U.x = GS.P.x; U.y = GS.P.y; U.t = 0; } else if (++U.t > 45) { U.t = 0; U.side = U.side ? -U.side : 1; U.k = 40; } /* walking into a fence or a gravestone the paths don't see: sidestep along it a moment, the other way next time, as a person would */ } else __pad.lx = __pad.ly = 0; __kmApply(); } update(1/60); tickWorld(1/60); updateCamera(1/60); T += 1/60;
    if (window.__hook && window.__hook(N) === 'stop') break;
    for (const k of GS.pickups) if (!seenPk.has(k)) { seenPk.add(k); if (k.k === 'hp') N.hpDrops++; else N.ammoDrops++; }
    if (GS.P.owned.some(g => g !== 'pistol' && g !== 'launcher') && GS.P.gun === 'pistol') N.dry += 1/60;
    if (GS.P.hp < lastHp) N.dmg += lastHp - GS.P.hp; else if (GS.P.hp > lastHp) N.healed += GS.P.hp - lastHp;
    N.minHp = Math.min(N.minHp, GS.P.hp / S.maxHp);
    { const ts = ammoTypes(); if (ts.length) { const av = ts.reduce((q, t) => q + ammoFill(t), 0) / ts.length; N.ammoMin = Math.min(N.ammoMin ?? 9, av); N.ammoAvgS = (N.ammoAvgS || 0) + av / 60; } }
    if (GS.nightDone && N.obj && N.obj !== 'low' && N.objOk === undefined) N.objOk = !!(GS.obj && GS.obj.done && !GS.obj.failed);
    if (GOD) GS.P.hp = S.maxHp; lastHp = GS.P.hp;
    if (GS.evac && GS.evac.down) { const inn = Math.hypot(GS.P.x - GS.evac.x, GS.P.y - GS.evac.y) < 80; N.evIn = (N.evIn || 0) + (inn ? 1 : 0); N.evOut = (N.evOut || 0) + (inn ? 0 : 1); N.holdMax = Math.max(N.holdMax || 0, GS.evac.hold || 0); N.near = Math.max(N.near || 0, GS.enemies.filter(z => !z.dead && Math.hypot(z.x - GS.P.x, z.y - GS.P.y) < 90).length); N.waiting = GS.evac.waiting || N.waiting; }
    if (GS.evac && GS.evac.t > 200) { N.evacStuck = { P: [Math.round(GS.P.x), Math.round(GS.P.y)], E: [Math.round(GS.evac.x), Math.round(GS.evac.y)], d: Math.round(Math.hypot(GS.P.x - GS.evac.x, GS.P.y - GS.evac.y)), hold: +(GS.evac.hold || 0).toFixed(2), down: !!GS.evac.down, leave: GS.evac.leave, held: !!GS.P.held, st: GS.state, inv: GS.P.inv, daze: GS.P.daze, solidP: solidPt(GS.P.x, GS.P.y), flowP: flow[Math.floor(GS.P.y / TILE) * MW + Math.floor(GS.P.x / TILE)], flowE: flow[Math.floor(GS.evac.y / TILE) * MW + Math.floor(GS.evac.x / TILE)], vx: Math.round(GS.P.vx), vy: Math.round(GS.P.vy), pad: [__pad.lx, __pad.ly], keys: [...(typeof keys !== 'undefined' ? keys : [])] }; break; }
    if (Math.floor(T / 10) !== Math.floor((T - 1 / 60) / 10)) { N.trail = N.trail || []; N.trail.push([Math.round(GS.P.x), Math.round(GS.P.y), GS.boss && !GS.boss.dead ? Math.round(GS.boss.hp) : -1, GS.RUN.metrics ? GS.RUN.metrics.triggers : -1]); if (N.trail.length > 12) N.trail.shift(); } // where it's been, every 10 s, for a stall's report
    if (GS.nightDone && N.d0 === undefined) N.d0 = T; if ((GS.nightDone ? T - N.d0 > 300 : T - N.t0 > 420) && !GS.evac) { /* the night, or its dawn (a fuel run and the climb aboard take a couple of minutes), on its own clock */ N.stuck = { en: GS.enemies.map(e => ({ t: e.type, x: Math.round(e.x), y: Math.round(e.y), hp: Math.round(e.hp), bt: e.btype || '', mut: e.mut ? 1 : 0, ph: e.phase || 0, st: e.st, dorm: !!e.dormant, em: e.emerge, d: Math.round(Math.hypot(e.x - GS.P.x, e.y - GS.P.y)), solid: solidPt(e.x, e.y), noProg: e.noProg, aw: +(e.aw || 0).toFixed(1), sg: e.sg ? 1 : 0, kind: e.kind || '', lurk: e.lurk ? 1 : 0, hz: e.horde ? 1 : 0, bT: e.boardT ? +(GS.time - e.boardT).toFixed(1) : -1, los: e.los ? 1 : 0, z: e.z, fly: !!e.fly, dying: e.dying })), q: GS.queue.length, live: GS.nightLive, ev: GS.ev, sig: GS.RUN.sig || '', doors: (GS.doors || []).filter(d => !d.broken && !d.off).length, obj: GS.obj && { type: GS.obj.type, done: GS.obj.done, grace: GS.obj.grace, hold: GS.obj.hold }, bossDue: GS.bossDue, nightDone: GS.nightDone, P: [Math.round(GS.P.x), Math.round(GS.P.y)], state: GS.state, ride: !!GS.P.ride, gun: GS.P.gun, mag: GS.P.mag, rel: +(GS.P.reload || 0).toFixed(1), down: mouse.down, W: (W => W && { label: W.label, why: W.why, d: Math.round(Math.hypot(W.x - GS.P.x, W.y - GS.P.y)), reach: reachPt(W.x, W.y), round: !!W.round })(wayOut()), road: GS.roadOut ? { live: roadOutLive(), d: Math.round(Math.hypot(GS.roadOut.x - GS.P.x, GS.roadOut.y - GS.P.y)) } : null, truck: GS.truck && (T => ({ dry: !!T.dry, parked: !!T.parked, drive: !!T.drive, crank: +(T.crank || 0).toFixed(1), cans: T.cans ? T.cans.filter(c => !c.got).length : -1, climb: T.climb ? T.climb.stage : '', fdN: T.fdN, at: [Math.round(T.x), Math.round(T.y), +(T.a || 0).toFixed(2)], left: T.cans ? T.cans.filter(c => !c.got).map(c => [Math.round(c.x), Math.round(c.y), Math.round(Math.hypot(c.x - GS.P.x, c.y - GS.P.y))]) : [] }))(GS.truck), around: (() => { const tx = Math.floor(GS.P.x / TILE), ty = Math.floor(GS.P.y / TILE), rows = []; for (let j = -3; j <= 3; j++) { let r = ''; for (let i = -3; i <= 3; i++) { const q = (ty + j) * MW + tx + i; r += isWall(tx + i, ty + j) ? String.fromCharCode(97 + (ttype[q] % 26)) : flow[q] < 65535 ? '.' : '?'; } rows.push(r); } return rows; })(), pad: [+(__pad.lx || 0).toFixed(2), +(__pad.ly || 0).toFixed(2)], stk: window.__stk && window.__stk.t, round: window.__round && { k: window.__round.k, sd: window.__round.sd }, unst: window.__unst && { t: window.__unst.t, k: window.__unst.k }, trail: N.trail }; break; }
  }
  close(); N.partial = true;
  for (const k in nights) { const n = nights[k]; n.dmg = Math.round(n.dmg); n.hpSpawned = Math.round(n.hpSpawned); n.dry = Math.round(n.dry); n.minHp = +n.minHp.toFixed(2); n.healed = Math.round(n.healed); if (n.ammoMin !== undefined) { n.ammoMin = +n.ammoMin.toFixed(2); n.ammoAvg = +(n.ammoAvgS / Math.max(1, n.t)).toFixed(2); delete n.ammoAvgS; } delete n.t0; delete n.kills0; }
  return JSON.stringify({ district: GS.RUN.district, hero: GS.RUN.hero, abUsed: window.__abUsed || 0, aboard: (GS.RUN.aboard || []).map(b => b.nm + ":" + b.tr), left: GS.buddies.map(b => b.nm), lost: GS.RUN.lost, end: GS.state, wave: GS.wave, T: Math.round(T), kills: GS.kills, level: GS.level, maxHp: S.maxHp, LV, nights });
})()`;
// the bot's whole campaign; setup runs before begin(), hook (a function's source) is called every step with the night
export async function campaign(b, { setup = '', hook = '', skills = false } = {}) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  await ev(
    `(() => { initAudio(); GS.meta.chal = Object.assign(GS.meta.chal || {}, { night10: true, evac1: true }); GS.meta.district = 'town'; GS.meta.hero = 'ranger'; ${setup}; begin(false); ${hook ? `window.__hook = ${hook};` : ''} return 1; })()`
  );
  await ev(readFileSync(join(ROOT, 'tests/bot/bot.js'), 'utf8') + ';0');
  if (skills) await ev('window.__skills = true; 1'); // the shove and the traps
  const r = JSON.parse(await ev(RUN.replace('%s', 'true').replace('%s', '"random"')));
  r.extra = await ev('JSON.stringify(window.__extra || null)');
  r.sk = JSON.parse(await ev('JSON.stringify(window.__sk || null)'));
  r.saved = await ev('window.__saved || 0');
  r.brk = await ev('window.__brk || null'); // what stopped the bot early, if anything did
  await pg.close();
  return { r, errs };
}
export async function run(b) {
  const { r, errs } = await campaign(b);
  const stuck = Object.values(r.nights)
    .filter(n => n.stuck || n.evacStuck)
    .map(n => n.w);
  const detail = Object.values(r.nights)
    .filter(n => n.stuck || n.evacStuck)
    .map(n =>
      JSON.stringify({
        evIn: n.evIn,
        evOut: n.evOut,
        holdMax: n.holdMax,
        near: n.near,
        waiting: n.waiting,
        ...(({ en, ...rest }) => ({ ...rest, en: en && en.slice(0, 8) }))(n.evacStuck || n.stuck), // what the night was, then the first few of whoever is left
      }).slice(0, 2600)
    );
  check(!stuck.length, 'stalled on night(s) ' + stuck.join(', ') + ': ' + detail.join(' | '));
  check(r.end === 'won', `run ended "${r.end}" on night ${r.wave}`);
  check(
    r.district === 'cemetery',
    `the evac was made in ${r.district}, not Hollow Hill: the truck never took the bot on`
  );
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `won on night ${r.wave} at ${r.district} in ${Math.round(r.T / 60)} game minutes, ${r.kills} kills`;
}
// the checks every whole run must pass
export function wonRun(r, errs, what) {
  const stuck = Object.values(r.nights)
    .filter(n => n.stuck || n.evacStuck)
    .map(n => n.w);
  check(
    !stuck.length,
    `${what}: stalled on night(s) ${stuck.join(', ')}: ` +
      Object.values(r.nights)
        .filter(n => n.stuck || n.evacStuck)
        .map(n => JSON.stringify(n.stuck || n.evacStuck).slice(0, 3000))
        .join(' | ')
  );
  check(r.end === 'won', `${what}: run ended "${r.end}" on night ${r.wave}`);
  check(r.district === 'cemetery', `${what}: the evac was made in ${r.district}, not Hollow Hill`);
  check(!errs.length, `${what}: page errors: ` + errs.join(' | '));
}
