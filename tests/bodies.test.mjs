/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The two bosses that aren't men: Roadkill on four legs, Patient Zero's last form on six arms. Each is drawn from its
// own mesh, in every state its fight puts it in, with nothing broken in its pose and its feet on the road; a round
// fired at Roadkill's head or its haunches strikes it, not only one at the middle of it; its antlers reach you first.
import { openGame, check } from './lib/harness.mjs';

export const name = 'bodies: Roadkill on four legs, Patient Zero on six arms, struck where you see them';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  for (let i = 0; i < 80 && !(await ev('fig3dOn() && !!FIG.models')); i++) await pg.waitForTimeout(250);
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null; GS.state = 'play'; __god(); GS.queue = []; GS.enemies.length = 0;
    const out = { bad: [], models: !!FIG.models.beast && !!FIG.models.pz3 }, P = GS.P;
    const ST = { roadkill: [['move', 55], ['move', 280], ['rear', 0], ['charge', 310], ['roar', 0], ['stun', 0], ['claw', 0], ['act:stomp', 0], ['act:signthrow', 0], ['act:pull', 0], ['act:tyre', 0], ['dead', 0]],
      pz: [['move', 60], ['sprint', 220], ['crouch', 0], ['leap', 100], ['inhale', 0], ['roar', 0], ['stun', 0], ['claw', 0], ['act:retch', 0], ['act:bolt', 0], ['act:grab', 0], ['dead', 0]] };
    for (const bt of ['roadkill', 'pz']) for (const [s, v] of ST[bt]) {
      const e = makeEnemy('queen', P.x + 200, P.y); e.btype = bt; e.giant = true; e.legs = null; e.emerge = 1; e.sign = true; e.mut = bt === 'pz'; e.a = e.face = 0.4;
      const D = new Float32Array(400), X = e.x, Y = e.y; e._ax = { t: GS.time, yaw: 0.4 };
      if (s === 'stun') e.stunT = 2; else if (s === 'claw') e.clawT = 0.85; else if (s === 'dead') e.dying = 0; else if (s.startsWith('act:')) { e.st = 'act'; e.act = s.slice(4); e.stT = 0.6; if (e.act === 'tyre') { e.tyreT0 = GS.time; e.tyreN = 2; } } else { e.st = s; e.stT = 0.6; }
      let low = 1e9, far = 0, nan = false;
      for (let i = 0; i < 60; i++) { GS.time += 1 / 60; e.vx = Math.cos(0.4) * v; e.vy = Math.sin(0.4) * v; e.x += e.vx / 60; e.y += e.vy / 60; if (e.stT > 0) e.stT -= 1 / 60; if (e.clawT > 0) e.clawT -= 1 / 60; if (e.dying !== undefined) e.dying += 1 / 60;
        (bt === 'pz' ? poseMany : poseBeast)(e, D, 0);
        const M = FIG.models[bt === 'pz' ? 'pz3' : 'beast'];
        for (let k = 0; k < M.rest.length; k++) { const m = D.subarray(k * 12, k * 12 + 12); if (m.some(q => !isFinite(q))) nan = true; const E = M.ends[k], z = m[8] * E[0] + m[9] * E[1] + m[10] * E[2] + m[11], x = m[0] * E[0] + m[1] * E[1] + m[2] * E[2] + m[3], y = m[4] * E[0] + m[5] * E[1] + m[6] * E[2] + m[7]; low = Math.min(low, z); far = Math.max(far, Math.hypot(x - e.x, y - e.y)); } }
      if (nan) out.bad.push(bt + ' ' + s + ': a bone nowhere'); if (low < -9) out.bad.push(bt + ' ' + s + ': into the road ' + low.toFixed(1)); if (far > 120) out.bad.push(bt + ' ' + s + ': a limb ' + far.toFixed(0) + ' off');
    }
    // a round across it at its head, at its haunches, and past its nose
    GS.enemies.length = 0; for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) { const k = (Math.floor(P.y / TILE) + j) * MW + Math.floor(P.x / TILE) + i; if (grid[k] !== undefined) { grid[k] = 0; ttype[k] = 0; } }
    const q = makeEnemy('queen', P.x + 160, P.y); q.btype = 'roadkill'; q.giant = true; q.legs = null; q.emerge = 1; q.sign = false; q.st = 'move'; q.a = q.face = Math.PI / 2; GS.boss = q;
    const shot = dy => { const hp = q.hp; q.x = P.x + 160; q.y = P.y; rebuildHash(); const r = { x: P.x, y: P.y + dy, sx: P.x, sy: P.y + dy, vx: 900, vy: 0, life: 1, dmg: 30, hits: [], r: 4, kb: 1, h: 30 }; for (let i = 0; i < 20 && r.life > 0; i++) updatePBullet(r, 1 / 60); return q.hp < hp; };
    out.head = shot(50); out.mid = shot(0); out.rump = shot(-42); out.past = shot(80);
    return out; })()`);
  await pg.close();
  check(o.models, 'both should have their own mesh in the pack');
  check(!o.bad.length, 'every state should pose cleanly: ' + o.bad.join('; '));
  check(o.head && o.mid && o.rump && !o.past, `rounds should strike its head and haunches too: ${JSON.stringify(o)}`);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return 'each state posed; struck at the head, the middle and the haunches';
}
