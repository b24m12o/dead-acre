/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Helping someone up: they sit up from where they lie, take the hand held out to them, and are pulled to their feet on
// the spot, with no jump, slide or spin on the way; you go down on a knee to them, and are up again with them. The same
// from their side, from behind them, with you shooting (no hand then), walking off halfway, and with the medic at it
import { check, openGame } from './lib/harness.mjs';

export const name = 'helping someone up: hand in hand, on the spot, with no jump';
export async function run(b) {
  const { pg, ev, errs } = await openGame(b, { noFrames: true, draw: true });
  for (let i = 0; i < 80 && !(await ev('fig3dOn() && !!FIG.models')); i++) await pg.waitForTimeout(250);
  await ev(`(() => { initAudio(); GS.meta.tutDone = true; begin(false); GS.RUN.tut = null; GS.RUN.jobN = []; GS.state = 'play'; __god();
    const D = new Float32Array(4096), r = FIG.models.hero.rest;
    // (posed as it's drawn, every sixtieth of a second, without drawing it)
    const joints = q => { poseHeroFK(q, D, 0); return r.map((v, b) => [0, 1, 2].map(i => D[b * 12 + i * 4] * v[0] + D[b * 12 + i * 4 + 1] * v[1] + D[b * 12 + i * 4 + 2] * v[2] + D[b * 12 + i * 4 + 3])); };
    const mk = (nm, x, y) => { const s = Object.assign(makeSurvivor(x, y), { a: 0, cd: 0, aim: 0 }); budSetup(s, { nm, tr: PEOPLE8[nm].tr }); return s; };
    const px0 = GS.P.x, py0 = GS.P.y;
    window.revive = (ang, dist, how, who) => {
      GS.wave = 6; GS.queue = ['skitter']; GS.spawnT = 1e9; GS.RUN.sg = null; GS.nightLive = true; GS.interT = 999; GS.fallen = []; GS.later.length = 0;
      const P = GS.P, px = px0, py = py0, c = Math.cos(ang), n = Math.sin(ang), s = mk(who, px, py), med = how === 'medic' ? mk('Marcus', px + c * 60, py + n * 60) : null;
      GS.buddies = med ? [s, med] : [s]; if (med) med.tr = 'medic';
      P.x = px + c * (med ? 170 : dist); P.y = py + n * (med ? 170 : dist); P.vx = P.vy = 0; P.aid = P._aid = null;
      let tt = 0, A = null, B = null;
      const st = () => { tt += 1 / 60; GS.radioT = 0; if (GS.radioQ) GS.radioQ.length = 0; GS.enemies.length = 0; GS.state = 'play'; P.hp = S.maxHp; keys.clear(); if (how === 'leave' && tt > 1.5) keys.add('a'); mouse.seen = true; mouse.x = (px - cam.x) * ZOOM; mouse.y = (py - cam.y) * ZOOM; mouse.down = false; if (how === 'shoot') { P.lastShotT = GS.time; } update(1 / 60); tickWorld(1 / 60); A = joints(s); B = joints(P); if (med) joints(med); };
      for (let i = 0; i < 20; i++) { s.x = px; s.y = py; st(); }
      s.x = px; s.y = py; s.aim = s.aimA = s.bodyA = s._legA = 0.4; s.inv = 0; s.hp = -60; tt = 0;
      const o = { body: 0, arms: 0, low: 99, hands: 99, kneel: 0, up: 0, moved: 0, turned: 0 }, stood = B[0][2];
      let la = null, was = null, yaw = 0, t1 = 0;
      for (let i = 0; i < 420 && !t1; i++) {
        st();
        const sit = s._sit, on = !!sit && tt > 1.3;
        if (la && on) {
          A.forEach((j, k) => { const v = Math.hypot(j[0] - la[k][0], j[1] - la[k][1], j[2] - la[k][2]); if (k < 6 || k > 13) o.body = Math.max(o.body, v); else o.arms = Math.max(o.arms, v); });
          o.low = Math.min(o.low, ...A.map(j => j[2]));
          const by = s.by && s.by._aid;
          if (sit.k > 0.99 && by && s.by === P) o.hands = Math.min(o.hands, Math.hypot(A[13][0] - by.at[0], A[13][1] - by.at[1], A[13][2] - by.at[2]));
          o.kneel = Math.max(o.kneel, 1 - B[0][2] / stood);
          if (sit.g < 1) { was ??= A[0]; yaw = s._legA; o.moved = Math.max(o.moved, Math.hypot(A[0][0] - was[0], A[0][1] - was[1])); o.turned = Math.max(o.turned, Math.abs(angDiff(yaw, 0.4))); }
        }
        if (on && s.upT > 0 && !o.up) o.up = tt;
        if (o.up && !sit) t1 = tt;
        la = A;
      }
      o.stood = t1; o.left = +(B[0][2] / stood).toFixed(2);
      for (const k in o) o[k] = +(+o[k]).toFixed(2);
      return JSON.stringify(o);
    };
    return 1; })()`);
  const says = [];
  for (const [ang, dist, how, who] of [
    [0.4, 30, 'still', 'Priya'],
    [2.0, 26, 'still', 'Rhonda'],
    [3.54, 34, 'still', 'Dale'],
    [3.3, 36, 'still', 'Nadia'],
    [1.2, 28, 'shoot', 'Wes'],
    [3.0, 30, 'leave', 'Jess'],
    [0.4, 30, 'medic', 'Lou'],
  ]) {
    const o = JSON.parse(await ev(`revive(${ang}, ${dist}, '${how}', '${who}')`)),
      is = `${how} ${ang}: ${JSON.stringify(o)}`;
    if (how !== 'leave') check(o.up > 0 && o.stood > o.up && o.stood < o.up + 1.4, `up, and stood: ${is}`);
    check(o.body < 3 && o.arms < 5, `no jump on the way up: ${is}`);
    check(o.low > -0.3 && o.moved < 12 && o.turned < 0.05, `on the spot, on the street: ${is}`);
    if (how === 'still') check(o.hands < 1.5 && o.kneel > 0.3, `hand in hand, you on a knee: ${is}`);
    if (how === 'shoot') check(o.hands === 99 && o.kneel > 0.3, `on a knee, both hands on the gun: ${is}`);
    says.push(`${how} ${o.body}/${o.arms}`);
  }
  check(!errs.length, errs.slice(0, 2).join(' | '));
  return says.join(', ');
}
