/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Your hands and what's in them. A roll goes down into itself and comes up out of it, not upright one frame and upside
// down the next, with both hands on the gun all the way. Changing guns, the one in your hands goes to its place on you
// and the other is drawn from its own: no gun appears, vanishes or jumps, the hand is on it, and it's up in time to
// shoot. The ones you're not using are on you: long ones across your back, the pistol in its holster. Hit, you're
// knocked away from whoever did it, whichever side they're on, and catch yourself; and a throw's wind-up takes the arm
// back by a way an elbow goes. Someone who needs both hands for a job puts their gun on their back first.
import { openGame, check } from './lib/harness.mjs';

export const name =
  'handling: a roll without a snap, both hands on the gun; guns put away and drawn, never swapped by magic; a blow knocks him away from it';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  for (let i = 0; i < 120 && !(await ev('fig3dOn() && !!FIG.models && !!FIG.models.hero')); i++)
    await pg.waitForTimeout(500);
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; GS.meta.hero = 'ranger'; begin(); GS.RUN.tut = null; GS.RUN.jobN = []; GS.state = 'play';
    const P = GS.P, MM = FIG.models.hero, r = MM.rest, TWn = NB * 3 + 8, out = {};
    let spot = null;
    for (let t = 0; t < 40000 && !spot; t++) { const x = 600 + Math.random() * (WW - 1200), y = 600 + Math.random() * (WH - 1200); let ok = true;
      for (let dx = -160; dx <= 160 && ok; dx += 20) for (let dy = -120; dy <= 120 && ok; dy += 20) if (blockPt(x + dx, y + dy)) ok = false; if (ok) spot = [x, y]; }
    if (!spot) return { err: 'no open ground' };
    // (every gun drawn this frame: which, and where)
    let drawn = [];
    const frame = () => { GS.queue = []; GS.enemies.length = 0; GS.nightLive = false; GS.interT = 999; P.hp = S.maxHp; P.inv = 9; cam.x = P.x - viewW / 2; cam.y = P.y - viewH / 2; mouse.x = VW / 2 + 300; mouse.y = VH / 2;
      update(1 / 60); tickWorld(1 / 60); fig3dFrame(); drawRanger(P); drawn = queue.filter(e => e.holder && !e.gm.startsWith('mag_')).map(e => ({ gm: e.gm, at: e.holder._grip.map((v, i) => v - [P.x, P.y, 0][i]), x: [0, 3, 6].map(i => e.holder._gunR[i]) })); queue.length = qRow.length = 0; };
    const at = (b, v) => { const q = P._r3 * TWn * 4 + b * 12, D = DATA; return [0, 4, 8].map(i => D[q + i] * v[0] + D[q + i + 1] * v[1] + D[q + i + 2] * v[2] + D[q + i + 3]); };
    const wrist = b => at(b, r[b].map((v, i) => v + (MM.ends[b][i] - v) * WRIST)), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const up = () => { const q = P._r3 * TWn * 4 + 3 * 12, D = DATA, v = [D[q + 2], D[q + 6], D[q + 10]], n = Math.hypot(...v); return v.map(x => x / n); };
    P.owned = ['pistol', 'rifle', 'shotgun']; for (const g of P.owned) P.mag[g] = magSize(g); for (const k in P.ammo) P.ammo[k] = 90;
    const home = g => { keys.clear(); P.x = spot[0]; P.y = spot[1]; P.vx = P.vy = 0; equip(g, true); for (let i = 0; i < 40; i++) frame(); };
    // each gun held: how far his left elbow is open (straight: 180), and how far that hand is short of the gun
    out.held = {}; { const own0 = P.owned; for (const g of ['pistol', 'smg', 'rifle', 'shotgun', 'auto', 'hunter', 'lever', 'lmg', 'launcher']) { P.owned = ['pistol', g]; P.mag[g] = magSize(g); home(g);
      const s = at(11, r[11]), e = at(12, r[12]), w = wrist(12), a = s.map((v, i) => v - e[i]), c = w.map((v, i) => v - e[i]), l = P._lhv.w, G = P._grip, R = P._gunR, to = [0, 1, 2].map(i => G[i] + R[i * 3] * l[0] + R[i * 3 + 1] * l[1] + R[i * 3 + 2] * l[2]);
      out.held[g] = { bend: Math.round(Math.acos((a[0] * c[0] + a[1] * c[1] + a[2] * c[2]) / Math.hypot(...a) / Math.hypot(...c)) * 57.3), short: +dist(w, to).toFixed(1) }; } P.owned = own0; }
    // the roll, to a side and ahead
    out.roll = {};
    for (const k of ['w', 'd']) {
      home('rifle'); keys.add(k); for (let i = 0; i < 12; i++) frame();
      P.dashCd = 0; tryDash(); let tip = 0, off = 0, over = 1, low = 9, was = up();
      for (let i = 0; i < 40; i++) { frame(); const u = up(); tip = Math.max(tip, Math.acos(Math.max(-1, Math.min(1, u[0] * was[0] + u[1] * was[1] + u[2] * was[2])))); was = u; over = Math.min(over, u[2]);
        const g = P._gunR, G = P._grip, w = wrist(12), l = [0, 1, 2].map(j => g[j] * (w[0] - G[0]) + g[3 + j] * (w[1] - G[1]) + g[6 + j] * (w[2] - G[2]));
        off = Math.max(off, Math.hypot(l[1], l[2])); low = Math.min(low, at(5, r[5])[2]); }
      out.roll[k] = { tip: +tip.toFixed(2), over: +over.toFixed(2), off: +off.toFixed(1), low: +low.toFixed(1) };
    }
    // changing guns: each pair
    out.swap = {};
    for (const [a, c] of [['rifle', 'pistol'], ['pistol', 'shotgun'], ['rifle', 'shotgun']]) {
      home(a); const n0 = drawn.length; let last = drawn, jump = 0, what = '', lost = false, reach = 0; equip(c);
      for (let i = 0; i < 30; i++) { frame(); if (drawn.length !== n0 || new Set(drawn.map(d => d.gm)).size !== n0) lost = true;
        for (const d of drawn) { const p = last.find(q => q.gm === d.gm); if (!p) continue; const j = Math.max(dist(d.at, p.at), 8 * dist(d.x, p.x)); if (j > jump) { jump = j; what = d.gm + ' at frame ' + i; } }
        last = drawn; }
      const h = wrist(8), G = P._grip; reach = dist(h, G);
      out.swap[a + ' to ' + c] = { n: n0, jump: +jump.toFixed(1), what, lost, reach: +reach.toFixed(1), up: drawn.find(d => d.gm === gunModel(c)).x[0] };
    }
    // changed twice in a hurry, and a gun lost: still the right ones on him
    home('rifle'); equip('pistol'); for (let i = 0; i < 5; i++) frame(); equip('shotgun'); for (let i = 0; i < 4; i++) frame(); equip('rifle'); for (let i = 0; i < 30; i++) frame();
    out.hurry = drawn.map(d => d.gm).sort().join();
    P.owned = ['pistol', 'rifle']; for (let i = 0; i < 3; i++) frame(); out.left = drawn.map(d => d.gm).sort().join();
    // struck, from each side: how far his head goes away from it (over his feet), the worst change of pace, and where he ends up
    out.blow = {};
    for (const [k, a] of [['the front', 0], ['behind', Math.PI], ['his right', Math.PI / 2], ['his left', -Math.PI / 2]]) {
      home('rifle'); const hd = () => at(5, r[5]).map((v, i) => v - [P.x, P.y, 0][i]), h0 = hd(), q = P.aimA + a; let far = 0, acc = 0, l1 = h0, l2 = h0;
      P.inv = 0; hurtPlayer(10, P.x + 30 * Math.cos(q), P.y + 30 * Math.sin(q), 'the dead'); GS.hitstop = 0;
      for (let i = 0; i < 45; i++) { frame(); const h = hd(); far = Math.max(far, -(h[0] - h0[0]) * Math.cos(q) - (h[1] - h0[1]) * Math.sin(q)); if (i > 1) acc = Math.max(acc, dist(h, l1.map((v, j) => 2 * v - l2[j]))); l2 = l1; l1 = h; }
      out.blow[k] = { far: +far.toFixed(1), acc: +acc.toFixed(2), end: +dist(l1, h0).toFixed(1) };
    }
    // the throw's wind-up: how far the elbow goes in a frame
    home('rifle'); lob(P.aimA, 200, 460, { fuse: 0, flare: true }); out.elbow = 0; let e1 = at(8, r[8]);
    for (let i = 0; i < 8; i++) { frame(); const e = at(8, r[8]); out.elbow = Math.max(out.elbow, dist(e, e1)); e1 = e; }
    out.elbow = +out.elbow.toFixed(1);
    // one of your people down on a knee to someone and up again: their gun goes on their back and comes off it
    { home('rifle'); const s = Object.assign(makeSurvivor(P.x + 60, P.y), { a: 0, cd: 0, aim: 0, aimA: 0, bodyA: 0, look: 1, tint: NPC_TINTS[0] }); budSetup(s, { nm: 'Priya', tr: 'medic' }); s.npc = true;
      let last = null, gone = 0, jump = 0; const E = GS.enemies;
      for (let i = 0; i < 110; i++) { GS.time += 1 / 60; s.kneel = Math.max(0, Math.min(1, i < 60 ? (i - 10) / 14 : (76 - i) / 14)); GS.queue = []; tickWorld(1 / 60); fig3dFrame(); drawRanger(s);
        const d = queue.filter(e => e.holder && !e.gm.startsWith('mag_')).map(e => [...e.holder._grip])[0]; queue.length = qRow.length = 0; if (!d) gone++; else if (last && i > 2) jump = Math.max(jump, dist(d, last)); last = d; }
      out.aid = { gone, jump: +jump.toFixed(1) }; }
    return out;
  })()`);
  await pg.close();
  check(!o.err, o.err);
  // (it was dead straight on the longest three, and short of them)
  for (const [g, v] of Object.entries(o.held))
    check(
      v.bend > 60 && v.bend < 140 && v.short < 1,
      `holding the ${g}, his left arm should be bent and on it: elbow at ${v.bend} degrees, the hand ${v.short} off`
    );
  for (const [k, v] of Object.entries(o.roll)) {
    const way = k === 'w' ? 'to a side' : 'ahead';
    check(v.over < -0.8, `a roll ${way} should take him right over: his chest only got to ${v.over}`);
    check(v.tip < 0.75, `a roll ${way} should turn him over smoothly: ${v.tip} rad in one frame`);
    check(v.off < 6, `rolling ${way}, his left hand should stay on the gun: it was ${v.off} off it`);
    check(v.low > 0, `rolling ${way}, his head should stay above the street: ${v.low}`);
  }
  for (const [k, v] of Object.entries(o.swap)) {
    check(v.n === 3 && !v.lost, `${k}: all three of his guns should be on him all the way: ${JSON.stringify(v)}`);
    check(v.jump < 9, `${k}: no gun should jump: the ${v.what} moved ${v.jump}`);
    check(v.reach < 5 && v.up > 0.95, `${k}: at the end it should be up, his hand on it: ${JSON.stringify(v)}`);
  }
  check(o.hurry === 'pistol,rifle,shotgun', `changed in a hurry, he should still have each gun once: ${o.hurry}`);
  check(o.left === 'pistol,rifle', `a gun he no longer has should be gone from his back: ${o.left}`);
  for (const [k, v] of Object.entries(o.blow)) {
    check(v.far > 3, `hit from ${k}, he should be knocked away from it: his head only went ${v.far}`);
    check(v.acc < 2.5 && v.end < 1, `hit from ${k}, he should go with it and catch himself: ${JSON.stringify(v)}`);
  }
  check(o.elbow < 8, `winding up a throw, his elbow shouldn't flick round: ${o.elbow} in a frame`);
  check(
    !o.aid.gone && o.aid.jump < 6,
    `helping someone, their gun should be put away and drawn, not vanish: ${JSON.stringify(o.aid)}`
  );
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  const m = k => Math.max(...Object.values(o.roll).map(v => v[k]));
  return `a roll tips ≤ ${m('tip')} a frame, left hand within ${m('off')}; guns move ≤ ${Math.max(...Object.values(o.swap).map(v => v.jump))} a frame; a blow knocks his head ${Object.values(
    o.blow
  )
    .map(v => v.far)
    .join('/')} away; the elbow ≤ ${o.elbow} a frame winding up`;
}
