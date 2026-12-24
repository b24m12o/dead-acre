/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The Abomination drawn live in 3D (render/boss3d.js): it draws when the setting is on and the picture stands in when
// it's off; its pose follows the fight (feet on the street where its legs plant them, the body at its height, up in a
// leap, down when it dies), with nothing broken in it.
import { openGame, check } from './lib/harness.mjs';

export const name = 'boss3d: the Abomination in 3D, posed by its fight';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  // its shader builds in the background from load: wait for it (the pictures stand in till then)
  let ready = false;
  for (let i = 0; i < 120 && !ready; i++) {
    ready = await ev('boss3dOn()');
    if (!ready) await pg.waitForTimeout(250);
  }
  check(ready, 'the 3D shader should build in the background within 30 s');
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; GS.meta.bossSeen = {}; __god();
    startPractice('abom');
    const step = n => { for (let i = 0; i < n; i++) { if (GS.state === 'cine') cineSkip(); update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); } };
    for (let i = 0; i < 400 && !GS.boss; i++) step(1);
    const e = GS.boss, out = { boss: !!e };
    if (!e) return out;
    step(30); render();
    const ok = p => p && p.every(v => Number.isFinite(v));
    const P = e.pose3, flat = P && [P.bodyP, P.headP, ...P.neck, ...P.legs.flat(), ...P.arms.flat(), ...P.tail];
    out.drew = !!P;
    out.finite = !!flat && flat.every(ok);
    out.bodyZ = P && Math.round(P.bodyP[2]);
    out.feet = P && P.legs.map(l => Math.round(l[2][2]));
    // going: its feet stay where they come down on the street (as drawn: it's smaller than its rig, about its body), its
    // blades haul it along by turns, its back works
    { const k = figK(e), slide = [], tips = [], zs = []; let prev = null; GS.P.x = e.x + 330; GS.P.y = e.y;
      for (let i = 0; i < 150; i++) { e.leapT = e.vlT = e.lobT = e.tailT = e.chargeT = 99; e.clawT = 0; e.swingCd = GS.time + 9; e.st = 'move'; e.busyT = e.recT = 0; GS.P.hp = S.maxHp; GS.P.inv = 9; step(1); e.p3F = -1; drawBoss3D(e); if (i < 40) continue;
        const p = e.pose3, W = v => [p.bodyP[0] + (v[0] - p.bodyP[0]) * k, p.bodyP[1] + (v[1] - p.bodyP[1]) * k, v[2]], F = p.legs.map(l => W(l[2]));
        if (prev) F.forEach((f, j) => { if (f[2] < 0.1 && prev[j][2] < 0.1) slide.push(Math.hypot(f[0] - prev[j][0], f[1] - prev[j][1])); });
        prev = F; tips.push(p.arms.map(a => a[3][2])); zs.push(p.bodyP[2]); }
      slide.sort((a, b) => a - b); out.slide = +(slide[Math.floor(slide.length * 0.95)] || 0).toFixed(2); out.held = slide.length;
      out.blades = [0, 1].map(j => [Math.min(...tips.map(t => t[j])), Math.max(...tips.map(t => t[j]))].map(x => Math.round(x))); out.bob = +(Math.max(...zs) - Math.min(...zs)).toFixed(1); }
    // hosing: its tail up over its back, the mouth over its shoulders
    { e.st = 'act'; e.act = 'hose'; e.hoseA0 = e.hoseNow = e.a; e.actTick = null; for (let i = 0; i < 40; i++) { e.stT = 0.5; e.busyT = 1; step(1); } e.p3F = -1; drawBoss3D(e); const t = e.pose3.tail[5], p = e.pose3.bodyP; out.hose = [Math.round((t[0] - p[0]) * Math.cos(e.a) + (t[1] - p[1]) * Math.sin(e.a)), Math.round(t[2])]; e.st = 'move'; e.act = null; e.busyT = 0; }
    // a leap: up in the air
    e.st = 'leap'; e.stT = 0.4; e.ldur = 0.8; e.z = 170; e.p3F = -1; render(); out.leapZ = Math.round(e.pose3.bodyP[2]);
    e.st = 'move'; e.z = 0;
    // off: the picture
    opt.b3d = false; out.offDraws = drawBoss3D(e); opt.b3d = true; out.onDraws = drawBoss3D(e);
    // dead: down on the street
    e.hp = 1; hurtEnemy(e, 50, false, 1, 0, 1, 'bolt', e.x, e.y);
    for (let i = 0; i < 90; i++) { tickWorld(1 / 60); GS.time += 1 / 60; }
    e.p3F = -1; render(); out.deadZ = e.pose3 ? Math.round(e.pose3.bodyP[2]) : null;
    return out;
  })()`);
  await pg.close();
  check(o.boss && o.drew, 'the Abomination should be drawn in 3D: ' + JSON.stringify(o));
  check(o.finite, 'nothing in its pose should be broken (NaN or infinite)');
  check(o.bodyZ >= 22 && o.bodyZ <= 40, `standing, its body should be at its height: ${o.bodyZ}`);
  check(
    o.feet.every(z => z >= 0 && z <= 31),
    `its feet on the street, or stepping: ${o.feet}`
  );
  check(o.held > 150 && o.slide < 0.5, `its feet should stay where they come down: ${o.slide} px a frame, ${o.held}`);
  check(
    o.blades.every(b => b[0] < 4 && b[1] > 25) && o.bob > 2,
    `it should haul itself along on its blades, its body working: ${JSON.stringify(o.blades)}, ${o.bob}`
  );
  check(o.hose[0] > 0 && o.hose[1] > 90, `hosing, its tail should be up over its back: ${o.hose}`);
  check(o.leapZ > 150, `in a leap it should be up in the air: ${o.leapZ}`);
  check(!o.offDraws && o.onDraws, `the setting should switch it: off ${o.offDraws}, on ${o.onDraws}`);
  check(o.deadZ !== null && o.deadZ < 16, `dead, it should be down on the street: ${o.deadZ}`);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `body ${o.bodyZ} up, feet planted (${o.slide} px), blades up to ${o.blades[0][1]}, the tail ${o.hose[1]} up to hose, ${o.leapZ} up in a leap, ${o.deadZ} dead; the setting switches it`;
}
