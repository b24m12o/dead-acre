/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The men among the bosses and what they fight with (boss-moves.js): the Fire Chief's axe, the Gravekeeper's spade,
// Patient Zero's pole. Through every attack, and from any one straight into any other: both fists on it and closed the
// way it runs, never through him (but for a brush in passing), never swung round faster than a blow; and as a blow counts its head is before him.
import { openGame, check } from './lib/harness.mjs';

export const name = 'hafts: the bosses hold their weapons, and hit with the right end of them';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  for (let i = 0; i < 80 && !(await ev('fig3dOn() && !!FIG.models')); i++) await pg.waitForTimeout(250);
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null; GS.state = 'play'; __god(); GS.queue = []; GS.enemies.length = 0;
    const deg = 180 / Math.PI, P = GS.P, out = { bad: {}, near: {}, hit: {}, n: 0 }, note = (k, v) => { out.bad[k] = Math.max(out.bad[k] || 0, +v.toFixed(1)); };
    const MV = { chief: ['swing', 'chop', 'brace', 'stun', 'roar', 'toss', 'walk'], grave: ['swing', 'gslam', 'hook', 'shovel', 'rip', 'stun', 'roar', 'spent', 'walk'], pz: ['swing', 'spear', 'pswing', 'inhale', 'stun', 'spent', 'walk'] };
    const LONG = { swing: 0.85, chop: 0.7, gslam: 0.85, hook: 0.55, shovel: 0.5, rip: 0.65, spear: 0.55, brace: 0.55, pswing: 0.65, stun: 0.6, roar: 0.8, inhale: 0.8, spent: 0.7, toss: 0.9, walk: 0.5 };
    const seg = (p, q, a, c) => { let m = 1e9; for (let i = 0; i <= 20; i++) { const x = [0, 1, 2].map(j => p[j] + ((q[j] - p[j]) * i) / 20), d = [0, 1, 2].map(j => c[j] - a[j]), u = Math.max(0, Math.min(1, [0, 1, 2].reduce((s, j) => s + (x[j] - a[j]) * d[j], 0) / d.reduce((s, v) => s + v * v, 0))); m = Math.min(m, Math.hypot(...[0, 1, 2].map(j => x[j] - a[j] - d[j] * u))); } return m; };
    for (const bt of Object.keys(MV)) {
      const e = makeEnemy('queen', P.x + 200, P.y); e.btype = bt; e.giant = true; e.legs = null; e.emerge = 1; e.id = 900; GS.boss = e; e.a = e.face = 0.4;
      const G = GIANT3D[bt], s = FIGK * G.k; let prev = null, thru = 0; out.near[bt] = 1e9;
      const seq = []; for (const a of MV[bt]) for (const c of MV[bt]) seq.push(a, c); // (each after each)
      for (const m of seq) {
        const T = LONG[m], act = ['hook', 'shovel', 'rip', 'spear'].includes(m), st = act ? 'act' : { swing: 'move', stun: 'move', spent: 'move', walk: 'move', toss: 'move' }[m] || m;
        e.act = act ? m : null; e.st = st; e.spin = 0; e.stT = T; e.recT = m === 'spent' ? T + 0.25 : 0; e.stunT = m === 'stun' ? T : 0; e.toss = m === 'toss' ? [GS.time + 0.3, GS.time + 0.65] : null; if (m === 'swing') { e.clawW = e.clawT = 0.85; } else e.clawT = 0;
        const strike = m === 'swing' || m === 'chop' || m === 'gslam' || act || m === 'pswing';
        for (let i = 0, n = Math.round(T * 60) + (strike && m !== 'swing' ? 14 : 0); i < n; i++) {
          const D = (i + 1) / 60; GS.time += 1 / 60; if (e.stT > 0) { e.stT -= 1 / 60; if (e.stT <= 1e-9 && strike && m !== 'swing') { e.st = 'move'; e.stT = 0; e.recT = 0.6; } } for (const q of ['clawT', 'recT', 'stunT']) e[q] = Math.max(0, (e[q] || 0) - 1 / 60);
          if (m === 'pswing' && e.st === 'pswing') e.spin += (e.stT < 0.35 ? 18 : 2) / 60; const v = m === 'walk' ? 50 : 0; e.vx = Math.cos(0.4) * v; e.vy = Math.sin(0.4) * v; e.x += e.vx / 60; e.y += e.vy / 60;
          frame++; rowN = 0; e._f3 = -1; drawGiant3D(e); queue.length = 0; out.n++;
          const A = e._ax, H = A.haft, on = bt + ' ' + m; if (!H) { note(on + ': not posed', 1); continue; }
          if (H.X.some(q => !isFinite(q)) || A.hands.some(h => h.some(q => !isFinite(q)))) { note(on + ': nowhere', 1); continue; }
          if (A.two > 0.95) { const g = Math.hypot(...[0, 1, 2].map(j => A.hands[1][j] - H.butt[j] - H.X[j] * H.u[1])); if (g > 1.5) note(on + ': left hand off it by', g); }
          const t = Math.acos(Math.min(1, H.palm[0][0] * H.X[0] + H.palm[0][1] * H.X[1] + H.palm[0][2] * H.X[2])) * deg; if (t > 45) note(on + ': fist across it by', t);
          if (prev && m !== 'pswing') { const w = Math.acos(Math.min(1, prev[0] * H.X[0] + prev[1] * H.X[1] + prev[2] * H.X[2])) * deg; if (w > 38) note(on + ': snapped round by', w); }
          prev = H.X.slice();
          const o4 = e._r3 * TW * 4, R = e.__MM.rest, at = q => [0, 1, 2].map(j => DATA[o4 + q * 12 + j * 4] * R[q][0] + DATA[o4 + q * 12 + j * 4 + 1] * R[q][1] + DATA[o4 + q * 12 + j * 4 + 2] * R[q][2] + DATA[o4 + q * 12 + j * 4 + 3]), tip = [0, 1, 2].map(j => H.butt[j] + H.X[j] * G.len * s), d = seg(H.butt, tip, at(0), at(5)); out.near[bt] = Math.min(out.near[bt], +d.toFixed(1)); thru = d < 2 ? thru + 1 : 0; if (thru > 4) note(on + ': through him, frames', thru);
          // as it counts, its head is before him
          const hitAt = m === 'swing' ? 0.55 : m === 'pswing' ? 0 : strike ? T : 0; if (hitAt && Math.abs(D - hitAt - 1 / 60) < 1 / 120) { const az = Math.abs(angDiff(0.4, Math.atan2(tip[1] - e.y, tip[0] - e.x))) * deg, far = Math.hypot(tip[0] - e.x, tip[1] - e.y); (out.hit[bt] = out.hit[bt] || {})[m] = Math.round(Math.max(az, (out.hit[bt] || {})[m] || 0)); if (far < 18) note(on + ': its head only this far out', far); }
        }
      }
    }
    return out; })()`);
  await pg.close();
  const bad = Object.entries(o.bad).map(([k, v]) => `${k} ${v}`);
  check(!bad.length, `every attack should be held right: ${bad.slice(0, 12).join('; ')} | ${JSON.stringify(o.near)}`);
  for (const [bt, H] of Object.entries(o.hit))
    for (const [m, az] of Object.entries(H))
      if (m !== 'shovel' && m !== 'rip')
        check(az < 50, `${bt}'s ${m} should reach before him as it counts: its head ${az}° off his front`);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `${o.n} moments; heads off his front as they count: ${JSON.stringify(o.hit).replace(/"/g, '')}; nearest his body ${JSON.stringify(o.near).replace(/"/g, '')}`;
}
