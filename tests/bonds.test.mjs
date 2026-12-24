/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Your people as people: eight of them, each with their own clothes, voice and words, never two of a job, a voice or a
// name with you at once, and one lost is gone for the run. They see you're badly hurt and close in; one you got back up
// gets one of the dead off you, once a night; when it's quiet each does what they'd do, and drops it when something
// comes; after a night they talk about the night it was; and they stand by the one who died.
import { openGame, check } from './lib/harness.mjs';

export const name = 'bonds: the eight, what they do for you, and what they do when it is quiet';
export async function run(b) {
  const { errs, ev } = await openGame(b, { noFrames: true });
  await ev(`(() => { initAudio(); GS.meta.tutDone = true; begin(); resize(); GS.RUN.tut = null; GS.RUN.jobN = []; GS.state = 'play'; GS.queue = []; GS.nightLive = false; GS.nightDone = true; GS.wave = 6;
    window.go = (n, f) => { for (let i = 0; i < n; i++) { GS.interT = 999; GS.radioT = 0; if (GS.radioQ) GS.radioQ.length = 0; if (GS.state === 'levelup') { GS.state = 'play'; $('levelup').hidden = true; } update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); if (f) f(i); } };
    window.crew = (...L) => { GS.buddies = L.map(nm => { const s = Object.assign(makeSurvivor(...spotNear(GS.P)), { a: 0, cd: 0, aim: 0 }); budSetup(s, { nm, tr: PEOPLE8[nm].tr }); return s; }); };
    window.zed = (x, y, hp = 1e5) => { const e = makeEnemy('skitter', x, y); e.emerge = 1; e.hp = e.maxHp = hp; e.dmg = 0.001; GS.enemies.push(e); return e; };
    go(60); GS.enemies.length = 0; return 1; })()`);
  // every line of theirs has its recording, in their voice
  const miss = await ev(
    `(() => { const has = (c, t) => GS.VOX.some(r => r[4] === c && r[1] === t), m = []; for (const w of Object.values(PEOPLE8)) for (const L of Object.values(w.say)) for (const t of L) if (!has(w.vo, t)) m.push(t); for (const c of ['bM0', 'bM1', 'bF0', 'bF1']) for (const L of Object.values(BARK_LINES).concat(Object.values(THREAD_LINES))) for (const t of L) if (!has(c, t)) m.push(c + ' ' + t); for (const h of ['breacher', 'grenadier']) for (const L of Object.values(HERO_LINES[h])) for (const t of L) if (!has('P' + h, t)) m.push(t); return m.slice(0, 5).join(' | '); })()`
  );
  check(!miss, `lines with no recording: ${miss}`);
  // who turns up
  const roll = JSON.parse(
    await ev(
      `(() => { const o = { bad: 0, lost: 0, n: new Set() }; for (let i = 0; i < 300; i++) { GS.buddies = []; GS.RUN.nextBud = null; GS.RUN.lost = i % 2 ? ['Priya', 'Dale', 'Wes'] : []; const T = []; for (let j = 0; j < 3; j++) { const r = rollBud(), s = makeSurvivor(0, 0); budSetup(s, r); if (GS.RUN.lost.includes(r.nm)) o.lost++; o.n.add(r.nm); GS.buddies.push(s); T.push(s); } const own = T.filter(s => !s.hv); if (new Set(T.map(s => s.nm)).size < 3 || (!(i % 2) && (new Set(T.map(s => s.tr)).size < 3 || new Set(own.map(s => s.vo)).size < own.length))) o.bad++; } GS.buddies = []; GS.RUN.lost = []; o.n = o.n.size; return JSON.stringify(o); })()`
    )
  );
  check(!roll.bad && !roll.lost && roll.n >= 8, `who turns up: ${JSON.stringify(roll)}`);
  // quiet: each to their own; and up at once when something comes
  const q = JSON.parse(
    await ev(
      `(() => { crew('Priya', 'Wes', 'Lou', 'Rhonda'); GS.P.hp = S.maxHp * 0.6; const seen = {}; const c = cars.find(c => !c.gone && !c.dead && !c.tanker && !c.rig); go(60 * 12, () => { GS.P.hp = Math.min(GS.P.hp, S.maxHp * 0.7); for (const s of GS.buddies) if (s.task && s.task.hab && s.task.there) seen[s.task.k] = Math.max(seen[s.task.k] || 0, s.kneel || s.low || s.lean || 0.01); }); const at = GS.buddies.filter(s => s.task).length; GS.nightDone = false; GS.nightLive = true; zed(GS.P.x + 240, GS.P.y); go(30); const after = GS.buddies.filter(s => s.task).length, up = Math.max(...GS.buddies.map(s => Math.max(s.kneel || 0, s.low || 0))); GS.enemies.length = 0; return JSON.stringify({ seen, at, after, up }); })()`
    )
  );
  check(q.seen.tend > 0.3 && q.seen.watch > 0.9 && q.seen.guard, `quiet habits: ${JSON.stringify(q)}`);
  check(q.after === 0 && q.up < 0.2, `they don't get up when something comes: ${JSON.stringify(q)}`);
  // you, badly hurt: round you, close
  const t = JSON.parse(
    await ev(
      `(() => { go(60); const far = () => Math.max(...GS.buddies.map(s => Math.hypot(s.x - GS.P.x, s.y - GS.P.y) / 20)); GS.P.hp = S.maxHp; for (const [i, s] of GS.buddies.entries()) { const q = spotNear(GS.P, 80, 110); s.x = q[0]; s.y = q[1]; } zed(GS.P.x + 110, GS.P.y + 20); GS.P.hp = S.maxHp * 0.2; const d0 = far(); go(100, () => { GS.P.hp = S.maxHp * 0.2; }); const o = { on: GS.P.trouble, d0, d1: far(), aim: GS.buddies.filter(s => s.tgt).length }; GS.enemies.length = 0; GS.P.hp = S.maxHp; go(5); o.off = GS.P.trouble; return JSON.stringify(o); })()`
    )
  );
  check(t.on && !t.off && t.d1 < 2.6 && t.d1 < t.d0, `you in trouble: ${JSON.stringify(t)}`);
  // the debt: once a night, and only who owes it
  const d = JSON.parse(
    await ev(
      `(() => { const hold = () => { GS.enemies.length = 0; GS.P.hp = S.maxHp; GS.P.dashT = 0; const e = zed(GS.P.x + 16, GS.P.y, 5000); e.lurk = 'grab'; e.grip = 1; e.gT = 0; e.tickT = 0.5; e.down = 1; GS.P.held = e; let n = 0; while (GS.P.held && n < 150) { go(1); n++; } GS.P.held = null; return n; }; crew('Marcus', 'Jess'); go(20); GS.nf = null; const o = { none: hold() }; GS.buddies[1].owe = true; GS.nf = null; o.first = hold(); o.paid = GS.nf.paid; o.again = hold(); GS.enemies.length = 0; return JSON.stringify(o); })()`
    )
  );
  check(d.none > 80 && d.first < 60 && d.paid && d.again > 80, `getting it off you: ${JSON.stringify(d)}`);
  // got back up by you, they owe you; and it lives through a save
  const s = JSON.parse(
    await ev(
      `(() => { crew('Nadia'); const s = GS.buddies[0]; s.x = GS.P.x + 20; s.y = GS.P.y; s.hp = 0; s.down = 18; s.downMax = 18; s.rev = 0; go(120); return JSON.stringify({ owe: s.owe, up: GS.nf && GS.nf.up === s, down: s.down }); })()`
    )
  );
  check(s.owe && s.up && !(s.down > 0), `helped up: ${JSON.stringify(s)}`);
  // what they say about it
  const k =
    await ev(`(() => { crew('Lou', 'Wes'); const s = GS.buddies[0], o = [], f = (n, hit, w = 6) => { GS.wave = w; GS.nf = Object.assign({ low: 1, up: null, hurt: false, paid: false }, n); GS.nightHit = hit; const r = dawnKind(s); return r ? r[0].nm + ' ' + r[1] : '-'; };
    return [f({ low: 0.1, up: GS.buddies[1] }, true), f({ up: GS.buddies[1], hurt: true }, true), f({ hurt: true }, true, 5), f({}, false)].join(', '); })()`);
  check(k === 'Lou dawnLow, Wes dawnUp, Lou dawnBoss, Lou dawnClean', `what they say after: ${k}`);
  // and by the one who died
  const v = JSON.parse(
    await ev(
      `(() => { GS.wave = 6; GS.nightLive = false; GS.nightDone = true; GS.enemies.length = 0; crew('Priya', 'Lou', 'Rhonda'); go(200); const d = GS.buddies.pop(), q = spotNear(GS.P, 70, 90); d.hp = 0; d.gone = true; d.down = 0; d.fellW = 6; d.x = q[0]; d.y = q[1]; GS.fallen = [d]; beginVigil(); let n = 0; go(60 * 6, () => { n = Math.max(n, GS.buddies.filter(s => s.task && s.task.k === 'vigil' && s.task.there && s.bow > 0.8).length); }); const on = !!GS.vigil; go(60 * 7); return JSON.stringify({ n, on, off: !GS.vigil, bow: Math.max(...GS.buddies.map(s => s.bow || 0)) }); })()`
    )
  );
  check(v.n === 2 && v.off && v.bow < 0.05, `standing by the dead: ${JSON.stringify(v)}`);
  check(!errs.length, errs.slice(0, 2).join(' | '));
  return `habits ${Object.keys(q.seen).join(', ')}; in close ${t.d1.toFixed(1)} m; free in ${(d.first / 60).toFixed(1)} s; ${k}`;
}
