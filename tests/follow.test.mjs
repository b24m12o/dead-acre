/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Your people follow you through a gap the map's tiles call shut. The quarry's roadblock: two wrecks across the
// road, solid on the map by whole tiles, though there's room to squeeze past a wreck's end as drawn. Squeeze through
// and your people come after you the way you went (your footsteps), not back the way you came and the long way round
// to turn up beside you later. Here the road is walled off either side of the wrecks (posts on the map, the far end
// left open), so on the map's tiles the only way is a long way round, and past the wreck's end is the short one.
import { openGame, check } from './lib/harness.mjs';

export const name = 'follow: your people come through the gap you squeezed through, not the long way round';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = JSON.parse(
    await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null; __god();
    const q = STOPS.findIndex(s => s.id === 'quarry');
    GS.RUN.stop = q - 1; GS.wave = STOPS[q - 1].to; leaveStop('foot'); travelStep(); { const t = performance.now(); while (performance.now() - t < 650); }
    const fr = () => { const P = GS.P; P.hp = S.maxHp; if (GS.state === 'levelup') { GS.state = 'play'; $('levelup').hidden = true; } update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); };
    for (let i = 0; i < 30; i++) fr();
    const B = GS.blockade; if (!B || !B.cars) return JSON.stringify({ err: 'no roadblock' });
    const c0 = B.cars[0], c1 = B.cars[1], cx = (c0.x + c1.x) / 2, cy = (c0.y + c1.y) / 2;
    // wall the road off across the wrecks' line, all the way, save a gap far off: posts on the map, but the wrecks' own
    // tiles keep their drawn boxes (you can get past a wreck's end); the map's flow field goes the long way round
    const ax = c1.x - c0.x, ay = c1.y - c0.y, al = Math.hypot(ax, ay), ux = ax / al, uy = ay / al;
    for (let d = -2400; d <= 2400; d += 10) {
      const x = cx + ux * d, y = cy + uy * d, tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
      if (tx < 2 || ty < 2 || tx >= MW - 2 || ty >= MH - 2) continue;
      if (Math.abs(d) > 1100) continue; // (the long way round: open out there)
      const i = ty * MW + tx; if (!grid[i]) { grid[i] = 1; ttype[i] = 6; }
    }
    GS.flowTile = -1;
    // a body your size round the wrecks' boxes as drawn: a fine walk from one side to the other, kept as a path
    const rx = -uy, ry = ux, A = [cx - rx * 160, cy - ry * 160], Bp = [cx + rx * 160, cy + ry * 160];
    const r = 8, step = 6, W = Math.ceil(WW / step), H = Math.ceil(WH / step), prev = new Int32Array(W * H).fill(-2), qq = [];
    const free = (x, y) => !solidPt(x, y) && !solidPt(x + r, y) && !solidPt(x - r, y) && !solidPt(x, y + r) && !solidPt(x, y - r);
    const id = p => Math.floor(p[1] / step) * W + Math.floor(p[0] / step), s0 = id(A), tg = id(Bp);
    prev[s0] = -1; qq.push(s0); let h = 0, got = false;
    while (h < qq.length) { const c = qq[h++]; if (c === tg) { got = true; break; } const x = c % W, y = (c / W) | 0; for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const n = ny * W + nx; if (prev[n] !== -2) continue; prev[n] = c; if (!free((nx + 0.5) * step, (ny + 0.5) * step)) continue; qq.push(n); } }
    if (!got) return JSON.stringify({ err: 'no way past for you' });
    const path = []; for (let c = tg; c >= 0; c = prev[c]) path.unshift([(c % W + 0.5) * step, ((c / W | 0) + 0.5) * step]);
    const t0 = Math.floor(A[1] / TILE) * MW + Math.floor(A[0] / TILE);
    const out = {}; { const F = new Uint16Array(MW * MH); dijk(F, [Math.floor(Bp[1] / TILE) * MW + Math.floor(Bp[0] / TILE)], false); out.mapWay = Math.round(F[t0] / 2 * TILE); }
    out.yourWay = Math.round(path.length * step);
    // you and your people the far side; you walk the way past, they should come the same way
    const P = GS.P; P.x = A[0]; P.y = A[1];
    const add = rr => { const s = Object.assign(makeSurvivor(P.x - 40 * rx, P.y - 40 * ry), { a: 0, cd: 0, aim: 0, look: 0, tint: [1, 0.9, 0.9] }); budSetup(s, rr); GS.buddies.push(s); return s; };
    add(rollBud()); add(rollBud());
    for (let i = 0; i < 60; i++) fr();
    let k = 0;
    const back = s => (s.x - cx) * rx + (s.y - cy) * ry; // how far along the road, past the wrecks (+) or back the way you came (-)
    out.minBack = 0; out.teleported = 0; let was = GS.buddies.map(s => [s.x, s.y]);
    for (let i = 0; i < 60 * 14; i++) {
      const g = path[Math.min(path.length - 1, k)]; const dx = g[0] - P.x, dy = g[1] - P.y;
      keys.clear(); if (Math.hypot(dx, dy) < 7) k += 2; else { if (dx > 3) keys.add('d'); if (dx < -3) keys.add('a'); if (dy > 3) keys.add('s'); if (dy < -3) keys.add('w'); }
      fr();
      GS.buddies.forEach((s, j) => { out.minBack = Math.min(out.minBack, Math.round(back(s) + 160)); if (Math.hypot(s.x - was[j][0], s.y - was[j][1]) > 40) { out.teleported++; (out.jumps = out.jumps || []).push([i, Math.round(back(s)), Math.round(Math.hypot(s.x - P.x, s.y - P.y)), Math.round(Math.hypot(s.x - was[j][0], s.y - was[j][1]))]); } was[j] = [s.x, s.y]; });
    }
    keys.clear();
    out.youEnd = Math.round(back(P)); out.them = GS.buddies.map(s => [Math.round(back(s)), Math.round(Math.hypot(s.x - P.x, s.y - P.y))]);
    return JSON.stringify(out);
  })()`)
  );
  if (o.err) return check(false, o.err);
  check(
    o.mapWay > o.yourWay * 1.6,
    `the map's way round should be long, your way past short: ${o.mapWay} vs ${o.yourWay}`
  );
  check(o.youEnd > 100, `you should be through: ${o.youEnd}`);
  check(
    o.them.every(([b, d]) => b > 40 && d < 160),
    `your people should have come through after you: ${JSON.stringify(o.them)}`
  );
  check(o.minBack > -120, `not back the way you came: ${o.minBack}`);
  check(!o.teleported, `walking, not dropped in beside you: ${o.teleported} ${JSON.stringify(o.jumps)}`);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  await pg.close();
  return `map's way round ${o.mapWay}, yours ${o.yourWay}; both through after you, ${o.them.map(t => t[1]).join(' and ')} from you`;
}
