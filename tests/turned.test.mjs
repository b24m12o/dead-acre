/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Save your people, or fight them later (actors/turned.js): one who bleeds out lies there, then gets up as one of the
// dead in their own clothes and comes for you; a round of yours into the body stops it, by night or at dawn; one left
// lying, dragged off or left with the place is at the hospital on the last night; the rest of your people hold their
// fire on one of their own; somebody comes in to join you on the first night; and nobody dead is ever sent to join you.
import { openGame, check } from './lib/harness.mjs';

export const name = 'turned: those you lose get up, and those you leave are at the hospital';
export async function run(b) {
  const { errs, ev } = await openGame(b, { noFrames: true });
  await ev(`(() => { initAudio(); GS.meta.tutDone = true; begin(false); resize(); GS.RUN.tut = null; GS.RUN.jobN = []; GS.state = 'play';
    window.go = (n, f) => { for (let i = 0; i < n; i++) { GS.radioT = 0; if (GS.radioQ) GS.radioQ.length = 0; if (GS.state === 'levelup') { GS.state = 'play'; $('levelup').hidden = true; } GS.P.hp = S.maxHp; update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); if (f && f(i)) return i; } return n; };
    window.crew = (...L) => { GS.buddies = L.map(nm => { const s = Object.assign(makeSurvivor(...spotNear(GS.P)), { a: 0, cd: 0, aim: 0 }); budSetup(s, { nm, tr: PEOPLE8[nm].tr }); return s; }); return GS.buddies; };
    window.nightOn = w => { GS.wave = w; GS.queue = ['skitter']; GS.spawnT = 1e9; GS.RUN.sg = null; GS.enemies.length = 0; GS.later.length = 0; GS.nightLive = true; GS.nightDone = false; GS.interT = 999; GS.fallen = []; GS.RUN.lost = []; GS.RUN.turned = []; GS.RUN.rest = []; };
    window.dies = s => { const q = spotNear(GS.P, 90, 120); s.x = q[0]; s.y = q[1]; s.hp = 0; s.down = 0.01; s.downMax = 18; s.rev = -9; go(2); };
    window.aimAt = o => { mouse.seen = true; mouse.x = (o.x - cam.x) * ZOOM; mouse.y = (o.y - cam.y) * ZOOM; };
    window.roundAt = o => { const a = Math.atan2(o.y - GS.P.y, o.x - GS.P.x); GS.pbullets.push({ x: GS.P.x, y: GS.P.y, vx: Math.cos(a) * 700, vy: Math.sin(a) * 700, life: 1, dmg: 5, pierce: 0, bounce: 0, hits: [] }); };
    return 1; })()`);
  // left to it: up, as themselves, and at you; the others hold their fire till it's on them
  const a = JSON.parse(
    await ev(
      `(() => { nightOn(6); const [p, w] = crew('Priya', 'Wes'); go(5); dies(p); const o = { body: GS.fallen.length, out: GS.RUN.turned.map(q => q.nm).join() }; o.up = +(go(60 * 25, () => GS.enemies.some(e => e.was)) / 60).toFixed(1); const e = GS.enemies.find(e => e.was); o.who = e && e.was.nm; o.lk = e && e.was.lk === PEOPLE8.Priya.look; o.left = GS.fallen.length; o.kind = e && e.type + (e.kind || '') + (e.elite ? ' elite' : ''); go(200); o.stood = !(e.down > 0); e.x = GS.P.x + 200; e.y = GS.P.y; w.x = GS.P.x; w.y = GS.P.y + 30; const h0 = e.hp; const d0 = Math.hypot(e.x - GS.P.x, e.y - GS.P.y); go(110, () => { w.x = GS.P.x; w.y = GS.P.y + 30; }); o.tgt = w.tgt === e; o.hit = e.hp < h0; o.near = Math.hypot(e.x - GS.P.x, e.y - GS.P.y) < d0; hurtEnemy(e, 1e6, false, 1, 0, 1, 'bolt'); go(5); o.rest = GS.RUN.rest.join(); o.out2 = GS.RUN.turned.length; o.med = GS.pickups.some(k => k.k === 'hp'); return JSON.stringify(o); })()`
    )
  );
  check(a.body === 1 && a.out === 'Priya' && a.up > 13 && a.up < 17, `lies there, then up: ${JSON.stringify(a)}`);
  check(
    a.who === 'Priya' && a.lk && a.left === 0 && a.kind === 'skitter' && a.stood,
    `up as herself: ${JSON.stringify(a)}`
  );
  check(a.near && !a.tgt && !a.hit, `at you, and Wes holds his fire: ${JSON.stringify(a)}`);
  check(a.rest === 'Priya' && a.out2 === 0 && a.med, `put down: ${JSON.stringify(a)}`);
  // a round into the body, meant for it; one over it at something else isn't
  const s = JSON.parse(
    await ev(
      `(() => { nightOn(6); const [l] = crew('Lou'); go(5); dies(l); const o = {}; aimAt({ x: l.x + 300, y: l.y }); roundAt(l); go(20, () => aimAt({ x: l.x + 300, y: l.y })); o.over = GS.RUN.rest.length; aimAt(l); roundAt(l); go(30, () => aimAt(l)); o.rest = GS.RUN.rest.join(); o.body = GS.fallen.length; go(60 * 20); o.up = GS.enemies.some(e => e.was); return JSON.stringify(o); })()`
    )
  );
  check(s.over === 0 && s.rest === 'Lou' && s.body === 1 && !s.up, `shot where he lay: ${JSON.stringify(s)}`);
  // by day the body lies still, and can be shot then; left, it's up soon after dark
  const d = JSON.parse(
    await ev(
      `(() => { nightOn(6); const [m, j] = crew('Marcus', 'Jess'); go(5); dies(m); GS.nightDone = true; GS.nightLive = false; GS.queue = []; GS.enemies.length = 0; const o = {}; go(60 * 20, () => { GS.interT = 9; }); o.day = GS.fallen.length === 1 && !GS.enemies.some(e => e.was); o.busy = dawnBusy(); GS.wave = 7; GS.nightDone = false; GS.nightLive = true; GS.queue = ['skitter']; GS.spawnT = 1e9; o.dusk = +(go(60 * 20, () => GS.enemies.some(e => e.was)) / 60).toFixed(1); return JSON.stringify(o); })()`
    )
  );
  check(d.day && d.busy && d.dusk < 6, `left at a dawn: ${JSON.stringify(d)}`);
  // dragged off: no body, still out there; it goes with the save, and the last night brings them in
  const l = JSON.parse(
    await ev(
      `(() => { nightOn(9); const [n, r] = crew('Nadia', 'Rhonda'); go(5); n.taken = true; dies(n); const o = { body: GS.fallen.length }; dies(r); const save = JSON.parse(JSON.stringify(runData())); o.saved = save.RUN.turned.map(q => q.nm).join(); GS.RUN.turned = save.RUN.turned; GS.fallen = []; GS.enemies.length = 0; const roll = new Set(); GS.buddies = []; for (let i = 0; i < 200; i++) roll.add(rollBud().nm); o.back = roll.has('Nadia') || roll.has('Rhonda'); GS.wave = 15; GS.nightLive = true; GS.nightDone = false; GS.queue = ['skitter']; GS.spawnT = 1e9; GS.boss = null; GS.later.length = 0; turnedNight(); const seen = new Set(); go(60 * 45, () => { for (const e of GS.enemies) if (e.was) seen.add(e.was.nm); }); o.seen = [...seen].join(); return JSON.stringify(o); })()`
    )
  );
  check(l.body === 0 && l.saved === 'Nadia,Rhonda' && !l.back, `dragged off, and left: ${JSON.stringify(l)}`);
  check(l.seen === 'Nadia,Rhonda', `at the hospital: ${JSON.stringify(l)}`);
  // the first night: somebody comes in, from out of sight, once
  const f = JSON.parse(
    await ev(
      `(() => { GS.meta.stats = { maxNight: 6 }; begin(false); GS.state = 'play'; GS.RUN.tut = null; const o = {}; let first = null; go(60 * 40, () => { for (const s of GS.buddies) s.hp = s.max; if (GS.buddies.length && !first) { const s = GS.buddies[0]; first = 1; o.wave = GS.wave; o.off = Math.abs(s.x - cam.x - viewW / 2) > viewW / 2 || Math.abs(s.y - cam.y - viewH / 2) > viewH / 2; } }); o.n = GS.buddies.length; o.lv = LV.buddy; o.near = Math.hypot(GS.buddies[0].x - GS.P.x, GS.buddies[0].y - GS.P.y) < 200; return JSON.stringify(o); })()`
    )
  );
  check(f.wave === 1 && f.off && f.n === 1 && f.lv === 1 && f.near, `the first to join: ${JSON.stringify(f)}`);
  check(!errs.length, errs.slice(0, 2).join(' | '));
  // drawn all the way through: standing, down, lying, helped up and at arms again, and one who turned getting up
  const d3 = await openGame(b, { noFrames: true, draw: true });
  for (let i = 0; i < 80 && !(await d3.ev('fig3dOn() && !!FIG.models')); i++) await d3.pg.waitForTimeout(250);
  const g = JSON.parse(
    await d3.ev(
      `(() => { initAudio(); GS.meta.tutDone = true; begin(false); GS.RUN.tut = null; GS.state = 'play'; const o = { n: 0 }; const go = n => { for (let i = 0; i < n; i++) { GS.state = 'play'; GS.P.hp = S.maxHp; update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); if (i % 4 === 3) { render(); o.n++; } } }; GS.wave = 6; GS.queue = ['skitter']; GS.spawnT = 1e9; GS.enemies.length = 0; GS.nightLive = true; const L = ['Priya', 'Wes'].map((nm, i) => { const [x, y] = spotNear(GS.P, 40, 60), s = Object.assign(makeSurvivor(x, y), { a: 0, cd: 0, aim: 0 }); budSetup(s, { nm, tr: PEOPLE8[nm].tr }); return s; }); GS.buddies = L; go(16); const [p, w] = L; p.hp = -50; go(32); o.down = p.down > 0; p.x = GS.P.x + 20; p.y = GS.P.y; go(90); o.up = !(p.down > 0) && GS.buddies.includes(p); go(16); w.hp = -50; go(16); w.x = GS.P.x + 150; w.down = 0.01; w.rev = -9; go(48); w.turnT = 0.01; go(120); o.rose = GS.enemies.some(e => e.was); return JSON.stringify(o); })()`
    )
  );
  check(g.up && g.rose && g.n > 30, `drawn, down and up: ${JSON.stringify(g)}`);
  check(!d3.errs.length, d3.errs.slice(0, 2).join(' | '));
  return `up after ${a.up} s; at dusk after ${d.dusk} s; at the hospital: ${l.seen}`;
}
