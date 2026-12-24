/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// How they carry themselves: you stand (posed) before you've taken a step; stopping, your feet come in under you; a
// roll keeps you and your pack above the street; a flashbang leaves the hand that throws it, after the wind-up. A
// crawler's elbows stay out of the ground. The giants put their backs into a blow, and what they swing stays in
// their hands.
import { openGame, check } from './lib/harness.mjs';

export const name = 'moves: stops, rolls and throws; crawlers above ground; the giants’ whole-body blows';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  for (let i = 0; i < 80 && !(await ev('fig3dOn() && !!FIG.models')); i++) await pg.waitForTimeout(250);
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null; __god(); GS.queue = [];
    const P = GS.P, out = {}, TWn = FIG.tw;
    const J = (e, b, MM = e.__MM || FIG.models.hero, end) => { const q = e._r3 * TWn * 4 + b * 12, v = end ? MM.ends[b] : MM.rest[b], D = DATA;
      return [0, 1, 2].map(i => D[q + i * 4] * v[0] + D[q + i * 4 + 1] * v[1] + D[q + i * 4 + 2] * v[2] + D[q + i * 4 + 3]); };
    let spot = null;
    for (let t = 0; t < 40000 && !spot; t++) { const x = 600 + Math.random() * (WW - 1200), y = 600 + Math.random() * (WH - 1200); let ok = true;
      for (let dx = -300; dx <= 300 && ok; dx += 20) for (let dy = -90; dy <= 90 && ok; dy += 20) if (blockPt(x + dx, y + dy)) ok = false; if (ok) spot = [x, y]; }
    if (!spot) return { err: 'no open ground' };
    P.x = spot[0]; P.y = spot[1];
    const fr = () => { GS.enemies.length = 0; P.hp = S.maxHp; cam.x = P.x - viewW / 2; cam.y = P.y - viewH / 2; mouse.x = viewW * ZOOM / 2 + 300; mouse.y = viewH * ZOOM / 2; mouse.seen = true;
      update(1 / 60); tickWorld(1 / 60); fig3dFrame(); drawHero3D(P); };
    fr(); out.stands = J(P, 5).every(Number.isFinite) && J(P, 5)[2] > 25;
    for (let i = 0; i < 30; i++) fr();
    // running, then stopped: how far his feet (their middle) are from under his hips, a third of a second on
    keys.add('d'); for (let i = 0; i < 40; i++) fr(); keys.clear(); for (let i = 0; i < 24; i++) fr();
    { const h = J(P, 0), a = J(P, 16), c = J(P, 20); out.feet = +Math.hypot((a[0] + c[0]) / 2 - h[0], (a[1] + c[1]) / 2 - h[1]).toFixed(1); }
    // a roll: the lowest any joint of him, or his pack, goes
    keys.add('d'); for (let i = 0; i < 20; i++) fr(); P.dashCd = 0; tryDash(); let low = 99;
    for (let i = 0; i < 40; i++) { fr(); for (let b = 0; b < 22; b++) low = Math.min(low, J(P, b)[2]);
      const q = P._r3 * TWn * 4 + 3 * 12, r = FIG.models.hero.rest[3]; low = Math.min(low, DATA[q + 8] * (r[0] - 9) + DATA[q + 9] * r[1] + DATA[q + 10] * (r[2] + 2) + DATA[q + 11]); }
    out.rollLow = +low.toFixed(1); keys.clear(); for (let i = 0; i < 60; i++) fr();
    // a throw: it's in the hand through the wind-up, and goes from there
    P.abT = 0; GS.RUN.ab = 'flash'; GS.bangs.length = 0; useAbility(); let held = 0, off = 0, back = 99, from = null, late = 0, air = 0, side = 0, gunL = false;
    for (let i = 0; i < 30; i++) { const g = GS.bangs[0], h = P.__th.slice(); fr(); if (!g) break; if (P.__th[0] - P.x < back) { back = P.__th[0] - P.x; side = P.__th[1] - P.y; gunL = P._grip[1] < P.y; } if (g.t < 0) { held++; off = Math.max(off, Math.hypot(g.x - h[0], g.y - h[1])); } else { if (!from) from = [g.x0 - P.x, g.z0]; if (g.t > 0 && air++ < 8) late = Math.max(late, P.__th[0] - g.x); } }
    out.thr = { side: +side.toFixed(1), gunL, late: +late.toFixed(1), held, off: +off.toFixed(1), back: +back.toFixed(1), from: from && from.map(x => +x.toFixed(1)) };
    // a crawler: its elbows and hands
    const c = makeEnemy('skitter', P.x + 150, P.y); c.emerge = 1; c.trait = null; c.elite = false; c.crawl = true; c.cfall = 0; c.lyG = 1; let el = 99;
    for (let i = 0; i < 120; i++) { GS.enemies = [c]; P.hp = S.maxHp; update(1 / 60); tickWorld(1 / 60); if (GS.enemies[0] !== c) break; fig3dFrame(); drawFig3D(c); if (i > 20 && c._r3 !== undefined) el = Math.min(el, J(c, 8)[2], J(c, 12)[2]); }
    out.elbow = +el.toFixed(1);
    // the Gravekeeper's slam: his spade in his hands from its raise to the ground, and his back bent over it
    const e = makeEnemy('queen', P.x + 140, P.y); e.btype = 'grave'; e.emerge = 1; e.face = Math.PI; e.st = 'gslam'; e.vx = e.vy = 0; e.stride = 0; let gap = 0, hi = 0, lo = 99;
    const st = (stT, n) => { for (let i = 0; i < n; i++) { e.stT = stT; GS.time += 1 / 60; fig3dFrame(); drawGiant3D(e); const A = e._ax; if (!A.X) continue; const h = J(e, 9, e.__MM, true), k = J(e, 9), m = [0, 1, 2].map(j => (h[j] + k[j]) / 2), d = m.map((x, j) => x - A.foot[j]), al = d[0] * A.X[0] + d[1] * A.X[1] + d[2] * A.X[2]; gap = Math.max(gap, Math.hypot(...d.map((x, j) => x - A.X[j] * al))); const z = J(e, 5)[2]; hi = Math.max(hi, z); lo = Math.min(lo, z); } };
    st(0.6, 50); st(0, 12);
    out.slam = { gap: +gap.toFixed(1), hi: +hi.toFixed(1), lo: +lo.toFixed(1) };
    return out;
  })()`);
  await pg.close();
  check(!o.err, o.err);
  check(o.stands, 'before you have taken a step you should stand there, posed');
  check(o.feet < 7, `stopped, your feet should come in under you: their middle ${o.feet} from your hips`);
  check(o.rollLow > -1, `rolling, nothing of you should go through the street: down to ${o.rollLow}`);
  check(
    o.thr.held >= 8 && o.thr.off < 6 && o.thr.back < -4 && o.thr.from && o.thr.from[0] > 2 && o.thr.from[1] > 9,
    `a flashbang should be in the hand through the wind-up, and go from it: ${JSON.stringify(o.thr)}`
  );
  // (facing east on the screen, his right is down it)
  check(
    o.thr.side > 4 && o.thr.gunL,
    `right-handed: thrown with the right, the gun in his left: ${JSON.stringify(o.thr)}`
  );
  check(o.thr.late < 6, `and get away ahead of the hand, not trail after it: ${o.thr.late} behind`);
  check(o.elbow > 0, `a crawler's elbows shouldn't go through the street: ${o.elbow}`);
  check(
    o.slam.gap < 6 && o.slam.hi - o.slam.lo > 12,
    `the spade should stay in his hands and his whole body come down with it: ${JSON.stringify(o.slam)}`
  );
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `feet ${o.feet} from under him; roll ${o.rollLow} up; flashbang held ${o.thr.held} frames, let go ${o.thr.from[0]} ahead; elbows ${o.elbow} up; slam: head ${o.slam.hi} → ${o.slam.lo}, spade ${o.slam.gap} from his fist`;
}
