/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The Abomination in 3D (render/abom.js poses it, fig3d.js draws it): it draws when the figures are in 3D and its
// picture stands in when they aren't; its pose follows the fight (its hands flat on the street and held where they come
// down, none of it under the street, its body at its height, up in a leap, its tail over its back to hose, down when
// it dies), with nothing broken in it.
import { openGame, check } from './lib/harness.mjs';

export const name = 'boss3d: the Abomination in 3D, posed by its fight';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  // the figures' shaders build in the background from load: wait for them (the pictures stand in till then)
  let ready = false;
  for (let i = 0; i < 120 && !ready; i++) {
    ready = await ev('abom3dOn()');
    if (!ready) await pg.waitForTimeout(250);
  }
  check(ready, 'the 3D figures should be ready within 30 s');
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; GS.meta.bossSeen = {}; __god();
    startPractice('abom');
    const step = n => { for (let i = 0; i < n; i++) { if (GS.state === 'cine') cineSkip(); update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); } };
    for (let i = 0; i < 400 && !GS.boss; i++) step(1);
    const e = GS.boss, out = { boss: !!e };
    if (!e) return out;
    // the lowest any joint of it has been (its hands' middles, wrists, knees, blades' points, tail, mouth)
    let low = 99, low1 = '';
    const D = new Float32Array(4096), pose = () => poseAbom(e, D, 0); // (posed as it is to be drawn, without a picture each time)
    const quiet = () => { e.leapT = e.vlT = e.lobT = e.tailT = e.chargeT = e.k2T = 99; e.clawT = 0; e.swingCd = GS.time + 9; GS.P.hp = S.maxHp; GS.P.inv = 9; },
      look = (n, what) => { for (let i = 0; i < n; i++) { step(1); pose(); const a = e._ab;
        for (const [w, l] of [['hand', a.hands], ['joint', a.joints], ['tail', a.tail], ['mouth', [a.mouth]]]) for (const p of l) if (p[2] < low) { low = p[2]; low1 = what + ' ' + w; } } };
    quiet(); step(30); render();
    const a = e._ab, all = a && [a.mid, a.head, a.mouth, ...a.hands, ...a.joints, ...a.tips, ...a.tail];
    out.drew = !!a;
    out.finite = !!all && all.every(p => p.every(Number.isFinite));
    out.bodyZ = a && Math.round(a.mid[2]);
    out.hands = a && a.hands.map(p => +p[2].toFixed(1));
    // going: its hands stay where they come down on the street, and come up off it by turns; its body works
    { const slide = [], zs = [], up = [0, 0, 0, 0]; let prev = null; GS.P.x = e.x + 330; GS.P.y = e.y;
      const down = a.hands.length ? Math.min(...a.hands.map(p => p[2])) + 0.2 : 0;
      for (let i = 0; i < 150; i++) { quiet(); e.st = 'move'; e.busyT = e.recT = 0; look(1, 'walk'); if (i < 40) continue;
        const F = e._ab.hands;
        if (prev) F.forEach((f, j) => { if (f[2] < down && prev[j][2] < down) slide.push(Math.hypot(f[0] - prev[j][0], f[1] - prev[j][1])); else up[j] = Math.max(up[j], f[2]); });
        prev = F; zs.push(e._ab.mid[2]); }
      slide.sort((p, q) => p - q); out.slide = +(slide[Math.floor(slide.length * 0.95)] || 0).toFixed(2); out.held = slide.length;
      out.steps = up.map(z => Math.round(z)); out.bob = +(Math.max(...zs) - Math.min(...zs)).toFixed(1); }
    // hosing: its tail up over its back, the mouth of it ahead of its shoulders
    { e.st = 'act'; e.act = 'hose'; e.hoseA0 = e.hoseNow = e.a; e.actTick = null; for (let i = 0; i < 40; i++) { quiet(); e.stT = 0.5; e.busyT = 1; look(1, 'hose'); }
      const t = e._ab.tail[6], p = e._ab.mid; out.hose = [Math.round((t[0] - p[0]) * Math.cos(e.a) + (t[1] - p[1]) * Math.sin(e.a)), Math.round(t[2])]; e.st = 'move'; e.act = null; e.busyT = 0; }
    // reeling, and its tail shot limp: still over the street
    e.stunT = 1; look(50, 'reel'); e.tailLimp = 1; look(50, 'limp'); e.tailLimp = 0;
    // a leap: up in the air
    e.st = 'leap'; e.stT = 0.4; e.ldur = 0.8; e.z = 170; e.p3F = -1; pose(); out.leapZ = Math.round(e._ab.mid[2]);
    e.st = 'move'; e.z = 0;
    // off: the picture
    opt.b3d = false; out.offDraws = drawAbom3D(e); opt.b3d = true; out.onDraws = drawAbom3D(e);
    // dead: down on the street, and not through it
    e.hp = 1; hurtEnemy(e, 50, false, 1, 0, 1, 'bolt', e.x, e.y);
    for (let i = 0; i < 90; i++) { tickWorld(1 / 60); GS.time += 1 / 60; pose(); for (const p of [...e._ab.hands, ...e._ab.joints, ...e._ab.tail]) if (p[2] < low) { low = p[2]; low1 = 'dying'; } }
    out.deadZ = Math.round(e._ab.mid[2]); out.low = +low.toFixed(1); out.low1 = low1;
    return out;
  })()`);
  await pg.close();
  check(o.boss && o.drew, 'the Abomination should be drawn in 3D: ' + JSON.stringify(o));
  check(o.finite, 'nothing in its pose should be broken (NaN or infinite)');
  check(o.bodyZ >= 20 && o.bodyZ <= 36, `standing, its body should be at its height: ${o.bodyZ}`);
  check(
    o.hands.every(z => z > 3 && z < 18),
    `its hands flat on the street (its wrists just over it), or stepping: ${o.hands}`
  );
  check(o.held > 150 && o.slide < 0.5, `its hands should stay where they come down: ${o.slide} px a frame, ${o.held}`);
  check(
    o.steps.every(z => z > 9) && o.bob > 1,
    `it should lift each of its hands as it goes, its body working: ${o.steps}, ${o.bob}`
  );
  check(o.low > 1.5, `none of it should go into the street: ${o.low} (${o.low1})`);
  check(o.hose[0] > 0 && o.hose[1] > 32, `hosing, its tail should be up over its back: ${o.hose}`);
  check(o.leapZ > 150, `in a leap it should be up in the air: ${o.leapZ}`);
  check(!o.offDraws && o.onDraws, `the setting should switch it: off ${o.offDraws}, on ${o.onDraws}`);
  check(o.deadZ < 18, `dead, it should be down on the street: ${o.deadZ}`);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `body ${o.bodyZ} up, hands planted (${o.slide} px), lowest ${o.low} over the street (${o.low1}), the tail ${o.hose[1]} up to hose, ${o.leapZ} up in a leap, ${o.deadZ} dead; the setting switches it`;
}
