/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Your hands and what's in them. A roll goes down into itself and comes up out of it, not upright one frame and upside
// down the next, with both hands on the gun all the way. Changing guns, the one in your hands goes to its place on you
// and the other is drawn from its own: no gun appears, vanishes or jumps, the hand is on it, and it's up in time to
// shoot. The ones you're not using are on you: long ones across your back, the pistol in its holster.
import { openGame, check } from './lib/harness.mjs';

export const name =
  'handling: a roll without a snap, both hands on the gun; guns put away and drawn, never swapped by magic';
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
    return out;
  })()`);
  await pg.close();
  check(!o.err, o.err);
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
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  const m = k => Math.max(...Object.values(o.roll).map(v => v[k]));
  return `a roll tips ≤ ${m('tip')} a frame, left hand within ${m('off')}; guns move ≤ ${Math.max(...Object.values(o.swap).map(v => v.jump))} a frame`;
}
